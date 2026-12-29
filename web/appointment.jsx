import React,{useState}from 'react'
import {I}from './art.jsx'
import {Policy,Title} from './start.jsx'
const timeLabel=v=>{
 const date=new Date(Date.parse(v)+28800000)
 return (date.getUTCMonth()+1)+'月'+date.getUTCDate()+'日 '+date.toISOString().substring(11,16)
}
const channels={event:'活动页',poster:'海报',campus:'园区',referral:'邀请链接',share:'分享链接',qr:'扫码',direct:'直接访问'}
function Aside({kind,title,desc,children}){
 return <div className="notice stack narrow"><I n={kind} size={34}/><h1>{title}</h1><p className="hint">{desc}</p>{children}</div>
}
export function Ready({s}){
 return <main className="stack"><Aside kind="check" title="七项资料已填完" desc="已找到 3 个演示站点。现在可以预约面谈，也可以先了解规则。">
  <button className="textbtn self" onClick={()=>s.nav('profile')}>核对我的资料<I n="chevron" size={16}/></button>
 </Aside>
 <Policy s={s}/>
 <button className="primary" onClick={()=>s.nav('stations')}>查看附近站点<I n="pin" size={19}/></button>
 </main>
}
export function Stations({s}){
 const d=s.data,[slot,setSlot]=useState(null)
 const old=d.booking
 return <main className="stack">
  <Title s={s} headline={old?'选择新时段':'选择面试时段'} sub={'按离'+d.candidate.area_text+'的模拟距离排序 · 北京时间'}/>
  <div className="stationList">{d.stations.map((a,i)=><section className="station stack narrow" key={a.id}>
   <div className="between"><h2>{a.name}</h2><span className="km">{a.distance_km.toFixed(1)} km</span></div>
   <p className="hint">{a.address} · 在招 {a.open_quota} 人</p>
   <div className="slots">{a.slots.map(v=>{
    const selected=slot?.station_id===a.id&&slot.slot_start===v
    const busy=old?.station_id===a.id&&old.slot_start===v
    return <button className="choice" key={v} disabled={busy} aria-pressed={selected} onClick={()=>setSlot({station_id:a.id,slot_start:v,name:a.name})}>
    {timeLabel(v)}{busy?' 已约':''}{selected&&<I n="check" size={16}/>}</button>
   })}</div>
   {slot?.station_id===a.id&&<div className="confirm stack narrow">
     <p>{slot.name} · {timeLabel(slot.slot_start)}</p>
     <button className="primary" disabled={s.busy||s.offline} onClick={()=>s.act('book',{station_id:slot.station_id,slot_start:slot.slot_start,previous_id:old?.id})}>{old?'确认改约':'确认预约'}</button>
   </div>}
  </section>)}</div>
 </main>
}
export function Booked({s}){
 const d=s.data,b=d.booking
 if(!b)return <Ready s={s}/>;
 const a=d.stations.find(x=>x.id===b.station_id)
 return <main className="stack">
  <div className="pass stack">
   <div className="success"><I n="check" size={18}/>模拟预约成功</div>
   <div><h1>{a.name}</h1><p>{a.address}</p></div>
   <div className="ticketline stack narrow">
   <strong className="when">{timeLabel(b.slot_start)}</strong>
   <span>北京时间 · 仅供流程演示</span></div>
   <div className="duo">
    <button className="outline" onClick={()=>s.nav('route')}><I n="route" size={18}/>到站导航</button>
    <button className="outline" onClick={()=>s.nav('phone')}><I n="phone" size={17}/>联系站长</button>
   </div>
  </div>
  <div className="stack narrow"><h2>到站须知</h2>
   <p className="hint">建议提前 10 分钟到访客台出示预约页。如需更改时间，请提前改约。请勿携带或提交真实证件。</p>
   <span className="source">演示手册 3.2 · 到站</span>
  </div>
  <div className="duo"><button className="outline" onClick={()=>s.nav('stations')}>更改预约</button>
   <button className="plain danger" onClick={()=>s.nav('cancel')}>取消预约</button></div>
  <Policy s={s}/>
 </main>
}
export function Profile({s}){
 const d=s.data,[key,set]=useState(''),q=d.questions[key];
 const fields=Object.entries(d.fields)
 return <main className="stack">
  <Title s={s} headline="我的报名资料" sub={'已填写 '+d.progress.done+' 项，均为演示资料。'}/>
  <section className="list">{fields.length>0?fields.map(([k,v])=>
   <div key={k} className="stack narrow">
    <button className="record" onClick={()=>set(key===k?'':k)} aria-expanded={key===k}>
      <span>{d.questions[k].label}</span><b>{v}</b><I n="edit" size={16}/>
    </button>
    {key===k&&<div className="chips">{q.choices.map(x=><button key={x} className="choice" disabled={s.busy||s.offline||x===v} onClick={()=>{s.act('amend',{field:k,value:x},'profile');set('')}}>{x}</button>)}</div>}
   </div>):<p className="hint">暂时还没有填过资料。</p>}</section>
  <div className="stack narrow">
   <h3>授权与保存</h3>
   <p className="hint">同意版本 {d.candidate.consent_version}，有效至 {timeLabel(d.candidate.retention_until)}。来自{channels[d.candidate.source_channel]}。</p>
   <button className="outline" disabled={s.busy||s.offline} onClick={s.download}><I n="save" size={18}/>下载资料副本</button>
   <button className="outline" onClick={()=>s.nav('phone')}><I n="agent" size={18}/>联系人工</button>
   <button className="plain danger" onClick={()=>s.nav('revoke')}>撤回同意并删除资料</button>
  </div>
 </main>
}
export function Utility({s}){
 const b=s.data?.booking,selected=b&&s.data.stations.find(x=>x.id===b.station_id);
 const [sim,set]=useState(false)
 const back=<button className="outline" onClick={s.back}>返回{b?'预约':'报名'}</button>
 if(s.view==='phone')return <main className="stack"><Title s={s} headline={b?'联系站长':'人工电话咨询'}/>
  <Aside kind="phone" title={b?selected.name:'演示咨询台'} desc="此处只演示虚拟分机拨号。不会拨打真实电话，也不会请求通讯录。">
   <strong className="when">分机 {b?selected.virtual_extension:'700'}</strong>
  </Aside>
  <button className="primary" onClick={()=>set(!sim)}>{sim?'结束模拟通话':'模拟拨打虚拟号'}</button>
  {sim&&<p role="status">已在本机模拟接通。没有发出通话请求。</p>}
  {back}</main>
 if(s.view==='route'&&selected)return <main className="stack">
  <Title s={s} headline="到站导航" sub="虚构街区示意，无需定位。"/>
  <div className="map">
   <svg viewBox="0 0 300 146" aria-label="从入口到接待台的示意路线" role="img">
    <path d="M-10 72H310M72 -8V156M192 -10V165M-10 22H310M-10 124H310" stroke="var(--panel)" strokeWidth="10" fill="none"/>
    <path d="M24 124H72V72H192V22H261" stroke="var(--key)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
    <circle cx="24" cy="124" r="7" fill="var(--key)"/><circle cx="261" cy="22" r="9" fill="var(--gold)" stroke="var(--navy)" strokeWidth="3"/>
   </svg>
  </div>
  <h2>{selected.name}</h2><p>{selected.route}</p><p className="fine">路线为方向示意，实际到站须以站点通知为准。</p>{back}</main>
 if(s.view==='human')return <main className="stack"><Aside kind="agent" title="已转入人工演示队列" desc="自动问答已暂停，资料和预约进度仍保留。此演示不会联系真实人员。"/>
  <button className="primary" onClick={()=>s.act('resume',{})} disabled={s.busy||s.offline}>继续自助办理</button>
  <button className="plain" onClick={()=>s.nav('phone')}>查看电话咨询方式</button></main>
 if(s.view==='minor'||s.view==='deleted')return <main className="stack"><Aside kind="shield" title={s.view==='minor'?'本次演示已结束':'资料已删除'} desc={s.view==='minor'?'未满 18 岁不再继续报名。已清除本次示例信息。':'已撤回同意，报名信息、对话和相关预约已从本机演示服务及当前页面清除。'}/>
  <button className="primary" onClick={()=>s.clear('start')}>回到首页</button></main>
 if(s.view==='cancel'||s.view==='revoke'){
  const revoke=s.view==='revoke'
  return <main className="stack"><Aside kind={revoke?'shield':'calendar'} title={revoke?'撤回同意并删除？':'确定取消这次预约？'} desc={revoke?'这将删除报名资料、对话和预约记录，无法恢复。':'保留报名资料，稍后可以重新选站和时段。'}/>
   <button className="primary alert" disabled={s.busy||s.offline} onClick={()=>revoke?s.act('revoke'):s.act('cancel',b.id)}>{revoke?'确认撤回并删除':'确认取消预约'}</button>
   <button className="plain" onClick={s.back}>{revoke?'保留资料':'保留预约'}</button></main>
 }
 return <main className="stack"><p>正在恢复报名进度…</p><button disabled={s.busy||s.offline} className="outline" onClick={()=>s.reload()}>重试</button></main>
}
