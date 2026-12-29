"""Black-box tests. Use only against a fresh, disposable local Jetty server."""
import json,os,uuid,re,sys
from urllib.request import urlopen,Request
from urllib.error import HTTPError
from datetime import datetime,timedelta,timezone
from pathlib import Path
root=os.getenv('APP_ROOT','http://127.0.0.1:8187')
assert re.fullmatch(r'http://(?:127\.0\.0\.1|localhost):[0-9]+',root)
prefix=root+'/api/v1/'
count=0
def send(path,expected=200,method='GET',body=None,token=None,extra=None):
    global count
    headers={'Content-Type':'application/json','Accept':'application/json'}
    if token:headers['X-Session-Token']=token
    headers.update(extra or {})
    r=Request(prefix+path,data=(json.dumps(body).encode()if body is not None else None),headers=headers,method=method)
    try:
        with urlopen(r,timeout=8)as x:status,head,ans=x.status,x.headers,json.load(x)
    except HTTPError as e:status,head,ans=e.code,e.headers,json.load(e)
    assert status==expected,(path.split('/')[0],expected,status)
    assert head.get('Cache-Control')=='no-store'
    if expected>=400:assert set(ans)=={'code','message'} and all(isinstance(t,str)for t in ans.values())
    count+=1
    return ans,head
def session():
    d,h=send('agent/sessions',201,'POST',consent)
    assert set(d)=={'session_id'}
    return d['session_id'],h['X-Session-Token']
def row(t,v):return {'X-Request-Id':t,'If-Match':str(v)}
def request(msg,code=200,extra=None):
    z=send(log+'/messages',code,'POST',{'text':msg},secret,extra)[0]
    if code==200:assert {'reply','quick_replies','progress','actions'}<=z.keys()and z['progress']['total']==7
    return z
def tick(name):print('ok',name,flush=True)
health=send('health')[0]
assert health['mode']=='synthetic'
openapi=send('openapi.json')[0];assert openapi['openapi'].startswith('3.')
for x in ['agent/sessions','agent/sessions/{id}/messages','bookings/{id}','rights/{id}/copy','vault/tokenize','vault/detokenize']:
    assert '/api/v1/'+x in openapi['paths']
if os.environ.get('WRITE_OPENAPI'):
    Path(os.environ['WRITE_OPENAPI']).write_text(json.dumps(openapi,ensure_ascii=False,indent=2)+'\n')
t=datetime.now(timezone.utc)
consent=dict(source_channel='poster',consent=True,consent_at=t.isoformat(),consent_version='DEMO-1.2')
for code,change in [(403,{'consent':False}),(409,{'consent_version':'0'}),(422,{'source_channel':'not-a-channel'}),(422,{'another_field':'disabled'}),(422,{'consent_at':(t-timedelta(days=3)).isoformat()})]:
    send('agent/sessions',code,'POST',{**consent,**change})
tick('consent required, current notice and valid source')
id,secret=session()
log='agent/sessions/'+id
book='bookings/'+id
my='rights/'+id
x=send(log,token=secret)[0]
assert x['progress']['done']==0 and x['candidate']['source_channel']=='poster'
assert x['candidate']['consent_at']==consent['consent_at']
assert (datetime.fromisoformat(x['candidate']['retention_until'])-t).days==7
# The second server-issued test session cannot read the first synthetic record.
id2,secret2=session()
send(log,401,token=secret2)
send(log,401)
send(my+'/copy',401,token=secret2)
send(my,401,'DELETE',{'confirm':True},secret2)
send(book,409,'POST',{'station_id':str(uuid.uuid4()),'slot_start':t.isoformat()},secret)
tick('separate sessions and no appointment before completion')
r=send('agent/sessions/'+id2+'/messages',200,'POST',{'text':'未满 18 岁'},secret2)[0]
assert r['actions']==['end_minor'] and 'candidate'not in r
send('agent/sessions/'+id2,401,token=secret2)
tick('end_minor and erase')
forbidden='DEMO-DO-NOT-STORE-00000000000'
request(forbidden,422)
assert forbidden not in json.dumps(send(my+'/copy',token=secret)[0])
unique=str(uuid.uuid4())
q=request('1998 年 6 月',extra=row(unique,0))
assert q['progress']['done']==1
dup=request('1998 年 6 月',extra=row(unique,0))
assert dup['version']==q['version']==1 and dup['progress']['done']==1
request('白帆路',409,row(str(uuid.uuid4()),0))
tick('disallowed input, duplicate operation and stale state')
for label in ['收入怎么算？','车辆怎么准备？','健康证怎么办？','面试要带什么？']:
    q=request(label)
    assert q['policy']['source'].startswith('演示手册')and q['policy']['notice'] and q['progress']['done']==1
tick('policy sources and notice, no field advancement')
for n,m in enumerate(['白帆路','兼职','暂不确定','下周','第一次尝试','办理中'],2):
    q=request(m)
    assert q['progress']['done']==n
assert q['actions']==['show_stations']and len(q['stations'])==3
candidate_fields=set('id name_token phone_token birth_ym area_text job_type has_ebike start_text experience_text health_cert source_channel station_id status consent_version consent_at retention_until created_at updated_at'.split())
assert candidate_fields==set(q['candidate'])
assert q['candidate']['has_ebike']is None and 'has_ebike'in q['progress']['fields']
assert q['candidate']['status']=='complete'
assert set('id name lat lng open_quota'.split())<=q['stations'][0].keys()
tick('seven fields, nullable vehicle status and station contract')
s1,s2=q['stations'][:2]
def choose(s):return dict(station_id=s['id'],slot_start=s['slots'][0])
send(book,409,'POST',{**choose(s1),'slot_start':t.isoformat()},secret)
b=send(book,200,'POST',choose(s1),secret)[0]
assert b['actions']==['booking_confirmed']and b['booking']['status']=='booked'
assert set('id candidate_id station_id slot_start status'.split())==b['booking'].keys()
send(book,409,'POST',choose(s2),secret)
r=send(book,200,'POST',{**choose(s2),'previous_id':b['booking']['id']},secret)[0]
assert r['booking']['id']!=b['booking']['id'] and r['booking']['station_id']==s2['id']
send(book+'/'+b['booking']['id'],409,'DELETE',token=secret)
c=send(book+'/'+r['booking']['id'],200,'DELETE',token=secret)[0]
assert c['booking']is None and c['candidate']['status']=='complete'
tick('reserve, reschedule, cancel and stale booking')
q=send(my,200,'PATCH',{'field':'job_type','value':'全职'},secret)[0]
assert q['candidate']['job_type']=='fulltime'
assert request('转人工')['actions']==['handoff']
request('收入怎么算？',409)
assert not send(my+'/resume',200,'POST',{},secret)[0]['handoff']
export,head=send(my+'/copy',token=secret)
assert export['candidate']['job_type']=='fulltime'and len(export['history'])==2 and 'attachment'in head['Content-Disposition']
assert set(u['event']for u in export['events'])==set('candidate.created candidate.updated candidate.completed booking.created booking.cancelled handoff.requested'.split())
assert not {'digest','outbox','key','signature'}&export.keys()
tick('amend, pause, resume, copy and all six event types')
send('vault/tokenize',403,'POST',{'type':'phone','value':'DEMO-PHONE'})
key=os.getenv('JETTY_LOCAL_FIXTURE_KEY')
if key:
    extra={'X-Fixture-Key':key}
    z=send('vault/tokenize',200,'POST',{'type':'phone','value':'DEMO-PHONE'},extra=extra)[0]
    send('vault/detokenize',422,'POST',{**z,'reason':' '},extra=extra)
    assert send('vault/detokenize',200,'POST',{**z,'reason':'本机验收'},extra=extra)[0]['value']=='DEMO-PHONE'
    tick('internal-only fixed data sample and reason')
send(my,409,'DELETE',{'confirm':False},secret)
assert send(my,200,'DELETE',{'confirm':True},secret)[0]['deleted']
send(log,401,token=secret)
send(my+'/copy',401,token=secret)
tick('withdrawal invalidates session and access to copy')
print('PASS',count,'requests',health['store'])

