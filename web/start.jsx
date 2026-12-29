import React,{useState,useEffect,useRef}from 'react';
import {I,Bike}from './art.jsx'
import {channel,NOTICE,useVoice} from './service.jsx'
export function Title({s,headline,sub,prev}){
 return <div className="title"><button className="round" onClick={prev||s.back} aria-label="返回"><I n="prev"/></button><div><h1>{headline}</h1>{sub&&<p className="hint">{sub}</p>}</div></div>
}
export function Start({s}){
 const [yes,toggle]=useState(false)
 const from=({event:'活动页',poster:'海报',campus:'园区',referral:'邀请',share:'分享',qr:'扫码'})[channel]||'直接访问'
 const rules=[
  ['id','只填 7 项意向资料','出生年月、意向区域、工作方式、车辆、到岗时间、配送经验和健康证状态。'],
  ['pin','用来推荐站点和预约','无需真实姓名、电话、证件或精确定位。录用由人工决定。'],
  ['time','演示资料保留 7 天','可随时查看、更正、下载，或撤回同意并删除。']
 ]
 return <main className="intro stack">
  <div className="splash">
   <div><span className="cap">栈桥 <span>/</span> 骑手招募</span>
   <h1>就近找站点<br/>预约面试</h1></div>
   <Bike/>
  </div>
  <div className="introtext stack">
   <div className="between"><h2>开始前，请先了解</h2><span className="subtle">{from}</span></div>
   <div className="rules">{rules.map(([ico,a,b])=><div className="rule" key={a}><I n={ico} size={21}/><div><h3>{a}</h3><p>{b}</p></div></div>)}</div>
   <div className="stack narrow">
    <label className="consent"><input type="checkbox" checked={yes} onChange={e=>toggle(e.target.checked)}/><span>我已阅读并同意以上说明</span></label>
    <button className="primary" disabled={!yes||s.busy||s.offline} onClick={()=>s.start(yes)}>开始模拟报名<I n="chevron" size={19}/></button>
    <button className="plain" onClick={()=>s.nav('phone')}><I n="phone" size={16}/>不同意，改用电话咨询</button>
   </div>
   <p className="fine middle">仅使用示例资料，不会实际报名 · {NOTICE}</p>
  </div>
 </main>
}
export function Policy({s}){
 const d=s.data;
 return <div className="questions stack narrow">
  <h3><I n="book" size={18}/>先问问政策</h3>
  <div className="chips">{d.policies.map(x=><button key={x} className="question" disabled={s.busy||s.offline} onClick={()=>s.act('message',x,s.view)}>{x}</button>)}</div>
  {d.conversation.at(-1)?.source&&<Citation msg={d.conversation.at(-1)}/>}
 </div>
}
function Citation({msg}){
 return <div className="citation stack narrow" role="status"><h3>{msg.text}</h3><p>{msg.answer}</p><span className="source"><I n="book" size={15}/>{msg.source}</span><p className="fine">虚构规则。实际条件请向站点确认。</p></div>
}
export function Chat({s}){
 const d=s.data;
 const [draft,write]=useState(''),[warn,setWarn]=useState(''),[ask,open]=useState(false)
 const last=useRef(null)
 const voice=useVoice(value=>{write(value);setWarn('请核对转写内容，确认后再发送。')},setWarn)
 useEffect(()=>{if(d.progress.done>0||d.conversation.length)last.current?.scrollIntoView({block:'nearest'})},[d.version])
 useEffect(()=>{if(!s.busy&&s.err){last.current?.focus()}},[s.busy,s.err])
 function send(txt){
  const clean=txt.trim().replace(/[。?？]$/,'')
  const actual=[...d.quick_replies,...d.policies].find(c=>c.replace(/[？?]$/,'')===clean)
  if(!actual){setWarn('演示只接受列出的选项。请勿输入真实个人资料。');return}
  setWarn('');write('');open(false);s.act('message',actual,'')
 }
 const completed=Object.entries(d.fields)
 return <main className="stack dialog">
  <section className="progress stack narrow">
   <div className="between"><h1>报名进度</h1><strong className="counter">{d.progress.done} / 7</strong></div>
   <div className="bars" role="progressbar" aria-valuemin="0" aria-valuemax="7" aria-valuenow={d.progress.done} aria-label="已收集项数">{Array.from({length:7},(_,i)=><i key={i} className={i<d.progress.done?'done':''}/>)}</div>
   {completed.length>0?<button className="textbtn summary" onClick={()=>s.nav('profile')}>已填 {completed.map(([k])=>d.questions[k].label).join(' · ')}<I n="chevron" size={15}/></button>:<p className="fine">选一项即可继续，稍后可以更正。</p>}
  </section>
  <section className="bubbles stack narrow" aria-live="polite">
   {d.conversation.slice(-3).map((msg,i)=>msg.source?<Citation key={i} msg={msg}/>:<div key={i} className="user">{msg.text}{msg.answer?' · '+msg.answer:''}</div>)}
   <div className="bubble"><img alt="" src="/mark.svg" width="28" height="28"/><p>{d.policy?d.questions[Object.keys(d.questions).find(k=>!(k in d.fields))]?.prompt||'请选择一项继续报名。':d.reply}</p></div>
  </section>
  <div className="answers stack narrow" ref={last} tabIndex="-1">
   <div className="chips">{d.quick_replies.map(t=><button className="choice" key={t} disabled={s.busy||s.offline} onClick={()=>send(t)}>{t}</button>)}</div>
   <button className="textbtn self" onClick={()=>open(!ask)} aria-expanded={ask}><I n="book" size={17}/>{ask?'收起政策问题':'也可以先问政策'}</button>
   {ask&&<div className="chips">{d.policies.map(t=><button className="question" key={t} onClick={()=>send(t)} disabled={s.busy||s.offline}>{t}</button>)}</div>}
   {warn&&<p role="status" className="hint">{warn}</p>}
   <form onSubmit={e=>{e.preventDefault();send(draft)}} className="composer">
    <button type="button" className="round" onClick={()=>{setWarn('');voice.start()}} aria-label={voice.active?'结束转写':'尝试离线语音'} disabled={s.busy||s.offline}><I n="mic"/></button>
    <input type="text" maxLength="70" autoComplete="off" value={draft} aria-label="输入示例回答" onChange={e=>write(e.target.value)} placeholder={voice.active?'正在本机转写…':'输入示例回答'}/>
    <button className="round send" disabled={s.busy||s.offline||!draft.trim()} aria-label="发送"><I n="send"/></button>
   </form>
   <p className="fine">只选用虚构资料。语音仅支持已安装的离线语言包。</p>
  </div>
 </main>
}

