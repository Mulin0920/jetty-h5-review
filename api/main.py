"""Jetty synthetic applicant journey. All external dependencies are fixtures."""
import asyncio,os,secrets,uuid
from contextlib import asynccontextmanager,suppress
from pathlib import Path
from datetime import datetime
from fastapi import FastAPI,HTTPException,Header,Response,Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse,FileResponse
from pydantic import BaseModel,ConfigDict,Field
from starlette.exceptions import HTTPException as StarletteError
from records import Repository,reject,now
from contract import describe
import journey as j

store=Repository()
@asynccontextmanager
async def running(app):
    await store.connect()
    async def expire():
        while True:
            await asyncio.sleep(60)
            await store.sweep()
    task=asyncio.create_task(expire())
    try:yield
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):await task
        await store.disconnect()
app=FastAPI(title='栈桥报名 · 合成数据服务',version='1.0',docs_url=None,redoc_url=None,openapi_url='/api/v1/openapi.json',lifespan=running)
prefix='/api/v1'
site=Path(os.getenv('WEB_ROOT',Path(__file__).resolve().parents[1]/'web/dist'))
class Input(BaseModel):
    model_config=ConfigDict(extra='forbid',str_strip_whitespace=True)
class Start(Input):
    consent:bool=Field(strict=True)
    consent_version:str
    consent_at:datetime
    source_channel:str='direct'
class Text(Input):
    text:str=Field(min_length=1,max_length=140)
class Change(Input):
    field:str
    value:str
class Reserve(Input):
    station_id:uuid.UUID
    slot_start:datetime
    previous_id:uuid.UUID|None=None
class Clear(Input):
    confirm:bool=Field(strict=True)
class Identity(Input):
    type:str
    value:str
class TokenRef(Input):
    token:str
    reason:str=Field(min_length=2,max_length=60)
class Err(BaseModel):
    code:str
    message:str
class Progress(BaseModel):
    done:int
    total:int
    fields:list[str]
class Reply(BaseModel):
    model_config=ConfigDict(extra='allow')
    reply:str
    quick_replies:list[str]
    progress:Progress
    actions:list[str]
class NewSession(BaseModel):session_id:uuid.UUID

@app.middleware('http')
async def local(request:Request,call_next):
    result=await call_next(request)
    result.headers['Cache-Control']='no-store'
    result.headers['Referrer-Policy']='no-referrer'
    result.headers['X-Content-Type-Options']='nosniff'
    result.headers['Content-Security-Policy']="default-src 'self'; connect-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; object-src 'none'; frame-ancestors 'none'"
    result.headers['Permissions-Policy']='geolocation=(), camera=(), payment=(), microphone=(self)'
    return result
@app.exception_handler(StarletteError)
async def failure(req,e):
    detail=e.detail if isinstance(e.detail,dict)else {'code':'REQUEST','message':'入口不存在或操作不可用。'}
    return JSONResponse(detail,status_code=e.status_code)
@app.exception_handler(RequestValidationError)
async def invalid(req,e):
    return JSONResponse({'code':'VALIDATION','message':'格式不符合演示要求，请使用示例选项。'},status_code=422)
@app.exception_handler(Exception)
async def internal(req,e):
    return JSONResponse({'code':'SERVICE','message':'演示服务暂时不可用，稍后可重试。'},status_code=503)
@app.get(prefix+'/health')
async def health():
    if store.pg:
        assert await store.pg.fetchval('SELECT 1')==1
        assert await store.cache.ping()
    return dict(ok=True,mode='synthetic',store=store.mode)
@app.post(prefix+'/agent/sessions',status_code=201,response_model=NewSession)
async def start(b:Start,response:Response):
    if not b.consent:reject(403,'CONSENT_REQUIRED','请先选择是否同意。')
    if b.consent_version!=j.VERSION:reject(409,'NOTICE','说明版本已更新，请刷新阅读。')
    if b.consent_at.tzinfo is None or abs((b.consent_at-now()).total_seconds())>300:reject(422,'CLOCK','请校准时间后重试。')
    if b.source_channel not in j.ENDPOINTS:reject(422,'CHANNEL','未知渠道。')
    d,token=j.reset_session(b.source_channel,b.consent_at.isoformat())
    store.emit(d,'candidate.created')
    await store.insert(d)
    response.headers['X-Session-Token']=token
    return {'session_id':d['sid']}
@app.get(prefix+'/agent/sessions/{id}',response_model=Reply)
async def read(id:uuid.UUID,x_session_token:str=Header('')):
    async with store.open(str(id),x_session_token)as d:return j.state(d)
async def modify(id,request,fn):
    token=request.headers.get('X-Session-Token')
    op=request.headers.get('X-Request-Id')
    base=request.headers.get('If-Match')
    if op:
        try:uuid.UUID(op)
        except ValueError:reject(422,'REQUEST_ID','请生成新的请求标识。')
    async with store.open(str(id),token,True)as d:
        if op and op==d.get('last_id'):return j.state(d)
        if base is not None and str(d['version'])!=base:reject(409,'VERSION','资料有变化，请先载入最新进度。')
        d['version']+=1;d['last_id']=op;d['last_action']=[]
        return fn(d)
@app.post(prefix+'/agent/sessions/{id}/messages',response_model=Reply)
async def chat(id:uuid.UUID,b:Text,request:Request):return await modify(id,request,lambda d:j.chat(d,b.text,store))
@app.patch(prefix+'/rights/{id}',response_model=Reply)
async def change(id:uuid.UUID,b:Change,request:Request):return await modify(id,request,lambda d:j.answer(d,b.field,b.value,store,True))
@app.get(prefix+'/rights/{id}/copy')
async def copy(id:uuid.UUID,x_session_token:str=Header('')):
    async with store.open(str(id),x_session_token)as d:
        return JSONResponse(j.export(d),headers={'Content-Disposition':'attachment; filename=jetty-sample.json'})
@app.delete(prefix+'/rights/{id}')
async def delete(id:uuid.UUID,b:Clear,x_session_token:str=Header('')):
    if not b.confirm:reject(409,'CONFIRM','请先确认撤回并删除。')
    async with store.open(str(id),x_session_token,True)as d:d['purge']=True
    return dict(deleted=True)
@app.post(prefix+'/bookings/{id}',response_model=Reply)
async def book(id:uuid.UUID,b:Reserve,request:Request):return await modify(id,request,lambda d:j.reserve(d,b,store))
@app.delete(prefix+'/bookings/{id}/{bid}',response_model=Reply)
async def cancel(id:uuid.UUID,bid:uuid.UUID,request:Request):return await modify(id,request,lambda d:j.cancel(d,str(bid),store))
@app.post(prefix+'/rights/{id}/resume',response_model=Reply)
async def resume(id:uuid.UUID,request:Request):
    def resume0(d):
        d['handoff']=False;j.finish(d,store);return j.state(d)
    return await modify(id,request,resume0)
# Task 5 fixtures only permit fixed synthetic entries. H5 has no access to cleartext vault responses.
VAULT={'name':'示例甲','phone':'DEMO-PHONE'}
def internal_mock(request):
    k=os.getenv('JETTY_LOCAL_FIXTURE_KEY','')
    if not k or not secrets.compare_digest(request.headers.get('X-Fixture-Key',''),k):reject(403,'DENIED','只允许本机接口测试。')
@app.post(prefix+'/vault/tokenize')
async def tokenize(b:Identity,request:Request):
    internal_mock(request)
    if VAULT.get(b.type)!=b.value:reject(422,'SYNTHETIC_ONLY','仅允许固定的合成值。')
    return {'token':'token_fixture_'+b.type}
@app.post(prefix+'/vault/detokenize')
async def detokenize(b:TokenRef,request:Request):
    internal_mock(request)
    k=b.token.removeprefix('token_fixture_')
    if k not in VAULT or b.token!='token_fixture_'+k:reject(404,'NOT_FOUND','未找到模拟令牌。')
    if b.reason!='本机验收':reject(422,'REASON','请输入约定的合成测试理由。')
    app.state.mock_audit=(getattr(app.state,'mock_audit',[])+[dict(action='fixture.read',field=k,reason=b.reason,at=now().isoformat())])[-64:]
    return {'value':VAULT[k]}
@app.get('/',include_in_schema=False)
async def page():return FileResponse(site/'index.html')
@app.get('/{resource}',include_in_schema=False)
async def assets(resource:str):
    if resource not in ('app.js','app.css','mark.svg'):reject(404,'NOT_FOUND','没有此文件。')
    return FileResponse(site/resource)

describe(app)

