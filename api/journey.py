"""Deterministic substitutes for application, booking and privacy services. No inference or calls to third parties."""
from datetime import date,datetime,timedelta,timezone
import re,secrets,uuid,hashlib
from records import now,reject,token_id
BJ=timezone(timedelta(hours=8))
VERSION='DEMO-1.2'
ENDPOINTS=('direct','poster','qr','share','campus','event','referral')
FIELDS=[
 ('birth_ym','出生年月','请选一组演示出生年月。只记录年月，先确认是否已满 18 岁。',{'1998 年 6 月':'1998-06','2001 年 9 月':'2001-09','未满 18 岁':'minor'}),
 ('area_text','意向区域','想在哪个片区跑单？站点会按你选的片区排序。',{'栈桥北街':'栈桥北街','白帆路':'白帆路','灯湾街':'灯湾街'}),
 ('job_type','工作方式','你更想怎么安排工作？',{'全职':'fulltime','兼职':'parttime','先了解':'undecided'}),
 ('has_ebike','车辆情况','现在有可用的电动车吗？',{'自备车辆':True,'还没有':False,'暂不确定':None}),
 ('start_text','到岗时间','合适的话，什么时候可以开始？',{'三天内':'三天内','下周':'下周','面谈再定':'面谈再定'}),
 ('experience_text','配送经验','之前做过配送吗？',{'第一次尝试':'第一次尝试','一年以内':'一年以内','一年以上':'一年以上'}),
 ('health_cert','健康证状态','最后一项，只需选择状态，无需上传证件。',{'已有':'holding','办理中':'processing','还没有':'none','不确定':'unknown'})]
DATA={k:(name,q,opts)for k,name,q,opts in FIELDS}
POLICY={
 '车辆怎么准备？':('站点可介绍自备和租用两种方案。演示不收押金，也不要求购买车辆。','演示手册 2.1 · 车辆'),
 '面试要带什么？':('请提前 10 分钟到站，向接待人员出示预约页。演示中无需提交证件或照片。','演示手册 3.2 · 到站'),
 '收入怎么算？':('演示不设保底收入。结算方式、计价规则和补贴条件需与站点当面核对。','演示手册 4.1 · 结算'),
 '健康证怎么办？':('先记录当前状态。所需证明和办理要求由面试人员说明。请勿在对话里上传材料。','演示手册 2.3 · 材料')}
LOCATIONS=(
 ('青屿栈桥站','栈桥北街','模拟街区 A · 北门访客台',8,1,'从北门进，沿蓝线走到第一个路口，右转到访客台。'),
 ('白帆路东站','白帆路','模拟街区 B · 东侧接待处',5,2,'从东门进，直走过两个路口，接待处在左侧。'),
 ('灯湾南站','灯湾街','模拟街区 C · 南门服务台',3,3,'从南门进，沿指示牌左转，到一层服务台。'))
def stations(area):
    ref=now().astimezone(BJ)
    result=[]
    for i,(name,district,site,quota,code,walk)in enumerate(LOCATIONS):
        slots=[(ref+timedelta(days=j)).replace(hour=h,minute=30,second=0,microsecond=0).isoformat()for j,h in ((1,9),(1,14),(2,10),(2,15))]
        rank=list(DATA['area_text'][2]).index(area)if area in DATA['area_text'][2]else 0
        result.append(dict(id=str(uuid.uuid5(uuid.NAMESPACE_URL,'jetty-demo-station-'+str(i))),name=name,area=district,address=site,lat=.102+i*.008,lng=.201+i*.008,open_quota=quota,
             distance_km=round(.7+.2*i+abs(rank-i)*1.6,1),slots=slots,route=walk,virtual_extension='7%02d'%code))
    return sorted(result,key=lambda item:item['distance_km'])
def reset_session(channel,at):
    t=now();sid=str(uuid.uuid4());token=secrets.token_urlsafe(33)
    until=(t+timedelta(days=7)).isoformat()
    c=dict(id=str(uuid.uuid4()),name_token='demo_name_'+secrets.token_hex(8),phone_token='demo_phone_'+secrets.token_hex(8),
        source_channel=channel,station_id=None,status='new',consent_version=VERSION,consent_at=at,retention_until=until,
        created_at=t.isoformat(),updated_at=t.isoformat(),**{k:None for k in DATA})
    return dict(sid=sid,digest=token_id(token),candidate=c,until=until,version=0,answers={},booking=None,past=[],last_id=None,
            handoff=False,interactions=[],outbox=[],audit=[],last_action=[]),token
def question(d):
    for k,title,q,opts in FIELDS:
        if k not in d['answers']:return {'field':k,'title':title,'prompt':q,'choices':list(opts)}
    return None
def small(d):
    c=d['candidate']
    return {'done':len(d['answers']),'total':7,'fields':list(d['answers'])}
def state(d):
    q=question(d);c=d['candidate'];b=d['booking']
    stop=d['handoff']
    options=stations(c['area_text'])if q is None else []
    return {'version':d['version'],'candidate':c,'progress':small(d),'fields':d['answers'],
        'questions':{k:{'label':title,'choices':list(opts),'prompt':prompt}for k,title,prompt,opts in FIELDS},
        'actions':d['last_action'],'stations':options,'booking':b,'handoff':stop,
        'policies':list(POLICY),'conversation':d['interactions'][-36:],
        'quick_replies':q['choices']if q and not stop else [],
        'reply':('已转入人工演示队列。'if stop else q['prompt']if q else
                 '七项已填完。可以先问政策，或直接选择附近站点。' if not b else '预约已保存。'),
        'service':'演示 · 不提交真实报名'}
def events(d):
    return [{'event':v['body']['event'],'at':v['body']['at']}for v in d['outbox']]
def export(d):
    return {k:v for k,v in {'candidate':d['candidate'],'answers':d['answers'],'booking':d['booking'],'history':d['past'],
        'events':events(d),'consent':{k:d['candidate'][k]for k in ('consent_at','consent_version','retention_until')},'messages':d['interactions'],'mode':'synthetic'}.items()}
def record(d,text,answer=None,citation=None):
    d['interactions']=(d['interactions']+[{'text':text,'answer':answer,'source':citation}])[-36:]
def finish(d,store):
    q=question(d)
    d['candidate']['status']='handoff' if d['handoff']else 'booked' if d['booking']else'complete' if q is None else 'collecting'
    d['candidate']['updated_at']=now().isoformat()
    store.emit(d,'candidate.updated')
    if q is None and d.get('just_completed'):
        d.pop('just_completed')
        store.emit(d,'candidate.completed')
        d['last_action']=['show_stations']
def answer(d,field,val,store,change=False):
    if field not in DATA or (change and field not in d['answers']):reject(422,'FIELD','请在已填写的项目中选择要更正的字段。')
    title,_,opts=DATA[field]
    if val not in opts:reject(422,'CHOICE','演示仅接受下方示例选项，请不要填写个人资料。')
    raw=opts[val]
    if raw=='minor':
        d['purge']=True
        return {'reply':'未满 18 岁，已结束本次演示并删除会话。','quick_replies':[],'progress':{'done':0,'total':7,'fields':[]},'actions':['end_minor']}
    if change:
        record(d,'更正'+title,val)
    else:
        record(d,val)
        d['just_completed']=len(d['answers'])==6
    d['answers'][field]=val
    d['candidate'][field]=raw
    finish(d,store)
    return state(d)
def chat(d,text,store):
    if d['handoff']:reject(409,'HANDOFF','正在等待人工接待。可先查看报名资料。')
    text=text.strip()
    if text=='转人工':
        d['handoff']=True;d['last_action']=['handoff'];record(d,text,'请求已记录在本机模拟队列，不会联系真实工作人员。')
        finish(d,store);store.emit(d,'handoff.requested');return state(d)
    source=next((k for k in POLICY if k.rstrip('？')==text.rstrip('？?。')),None)
    if source:
        reply,note=POLICY[source]
        record(d,source,reply,note)
        return {**state(d),'reply':reply,'policy':{'source':note,'body':reply,'notice':'虚构规则，只用于演示，具体条件请向站点确认。'}}
    q=question(d)
    if not q:reject(422,'CHOICE','请从常见问题中选择，或转人工演示。')
    return answer(d,q['field'],text,store)
def reserve(d,b,store):
    if d['handoff']:reject(409,'HANDOFF','人工接待期间请先返回报名。')
    if question(d):reject(409,'INCOMPLETE','请先填完七项报名资料。')
    cap=d['candidate']
    s=next((s for s in stations(cap['area_text'])if s['id']==str(b.station_id)),None)
    if not s or b.slot_start.isoformat()not in s['slots']:reject(409,'SLOT','这个时段已失效，请刷新后重新选择。')
    previous=d['booking']
    if previous and b.previous_id!=uuid.UUID(previous['id']):reject(409,'CURRENT','已有预约，请从改约入口操作。')
    if b.previous_id and not previous:reject(409,'CURRENT','预约已更新，请重新查看。')
    if previous:
        if previous['station_id']==s['id']and previous['slot_start']==b.slot_start.isoformat():return state(d)
        cancel(d,str(b.previous_id),store)
    d['booking']=dict(id=str(uuid.uuid4()),candidate_id=cap['id'],station_id=s['id'],slot_start=b.slot_start.isoformat(),status='booked')
    cap['station_id']=s['id'];d['last_action']=['booking_confirmed'];finish(d,store)
    store.emit(d,'booking.created')
    return state(d)
def cancel(d,bid,store):
    if not d['booking']or d['booking']['id']!=bid:reject(409,'CURRENT','预约不存在或已经取消。')
    d['past'].append({**d['booking'],'status':'cancelled'})
    d['candidate']['station_id']=None;d['booking']=None;d['last_action']=['show_stations']
    finish(d,store);store.emit(d,'booking.cancelled')
    return state(d)

