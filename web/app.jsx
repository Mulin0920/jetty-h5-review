import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Bike,I} from './art.jsx'
import {useService} from './service.jsx'
import {Start,Chat} from './start.jsx'
import {Ready,Stations,Booked,Profile,Utility} from './appointment.jsx'
import './style.css'

function Root(){
 const s=useService(),[theme,paint]=useState(''),[note,show]=useState(false)
 const Pages={start:Start,chat:Chat,ready:Ready,stations:Stations,booked:Booked,profile:Profile}
 const Page=Pages[s.view]||Utility
 const dark=theme?theme==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches
 useEffect(()=>{window.scrollTo(0,0);show(false)},[s.view])
 function change(){const t=dark?'light':'dark';document.documentElement.dataset.theme=t;paint(t)}
 return <div className="wrap">
  <aside className="desktop">
   <div className="brandline"><img src="/mark.svg" alt="" width="40" height="40"/><strong>栈桥</strong></div>
   <h2>骑手报名<br/>和面试预约</h2>
   <p>本机体验版，全流程使用模拟数据。</p>
   <Bike large/>
   <ol>{['阅读报名说明','填写七项资料','选择站点和时段','管理预约'].map((x,i)=>
    <li key={x} className={(s.data?.booking?3:s.data?.progress.done===7?2:s.data?1:0)===i?'now':''}>{x}</li>)}</ol>
  </aside>
  <div className="phone">
   <header>
    <div className="idstrip"><I n="agent" size={16}/><span>本服务由 AI 提供 · 可随时转人工</span></div>
    <div className="topbar">
     <button className="navbrand" aria-label="返回当前步骤" onClick={s.back} disabled={s.view==='load'}><img src="/mark.svg" alt="" width="30" height="30"/><b>栈桥</b><span className="mini">演示</span></button>
     <div className="right">
      <button className="round" onClick={change} aria-label={dark?'浅色模式':'深色模式'}><I n={dark?'sun':'moon'} size={18}/></button>
      {s.data&&<button className="round" onClick={()=>s.nav('profile')} aria-label="我的资料"><I n="person" size={19}/></button>}
      <button className="assist" disabled={s.busy} onClick={()=>(s.data&&!s.data.handoff)?show(true):s.nav('phone')}>转人工</button>
     </div>
    </div>
    {note&&<div className="assistask stack narrow"><p>转人工后会暂停自动问答。只在本机演示排队。</p><div className="duo">
     <button className="outline" onClick={()=>show(false)}>继续自助</button>
     <button className="primary" disabled={s.busy||s.offline} onClick={()=>{show(false);s.act('message','转人工')}}>确认转人工</button></div></div>}
    {s.offline?<div className="flash" role="status">网络已断开，已填进度保留。恢复后自动同步。</div>:s.err?<div className="flash" role="alert">{s.err}</div>:s.notice&&<div className="flash ok" role="status">{s.notice}</div>}
   </header>
   <Page s={s} key={s.view}/>
  </div>
 </div>
}
createRoot(document.getElementById('root')).render(<Root/>)

