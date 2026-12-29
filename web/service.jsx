import React,{useState,useRef,useEffect,useCallback}from 'react';
const KEY='jetty:notice-1';
const source=new URL(location.href).searchParams.get('source_channel');
export const channel=['poster','qr','share','campus','event','referral'].includes(source)?source:'direct';
export const NOTICE='DEMO-1.2';
function saved(){try{let v=JSON.parse(sessionStorage.getItem(KEY));return v?.id&&v?.token?v:null}catch{return null}}
function keep(v){try{if(v)sessionStorage.setItem(KEY,JSON.stringify(v));else sessionStorage.removeItem(KEY)}catch{}}
export function useService(){
 const ref=useRef(saved()),rev=useRef(null),active=useRef(false),seq=useRef(0);
 const [view,go]=useState(ref.current?'load':'start'),[data,setData]=useState(null),[err,error]=useState(''),[busy,setBusy]=useState(false);
 const [offline,setOffline]=useState(!navigator.onLine),[notice,inform]=useState('');
 const clear=useCallback((to='start')=>{
  seq.current++;ref.current=null;rev.current=null;keep(null);setData(null);error('');inform('');setBusy(false);go(to)
 },[])
 const call=useCallback(async(path,method='GET',body,cfg={})=>{
  let headers={'Accept':'application/json'};
  if(body)headers['Content-Type']='application/json'
  if(ref.current)headers['X-Session-Token']=ref.current.token;
  if(method!=='GET'&&rev.current!==null){
   headers['If-Match']=String(rev.current);
   headers['X-Request-Id']=cfg.rid||crypto.randomUUID()
  }
  let ctr=new AbortController(),timer=setTimeout(()=>ctr.abort(),5600)
  try{
   const r=await fetch('/api/v1/'+path,{headers,method,body:body?JSON.stringify(body):undefined,cache:'no-store',signal:ctr.signal})
   let value=await r.json();
   if(!r.ok){let e=new Error(value.message||'演示服务暂时不可用。');e.code=value.code;throw e}
   return {value,token:r.headers.get('x-session-token')}
  } finally {clearTimeout(timer)}
 },[])
 function commit(d){
  if(d.actions?.includes('end_minor')){clear('minor');return false}
  if(d.version!==undefined){rev.current=d.version;setData(d)}
  return true
 }
 function choose(d){return d.handoff?'human':d.booking?'booked':d.progress.done===7?'ready':'chat'}
 const run=useCallback(async(fn)=>{
  if(active.current)return;
  active.current=true;const key=seq.current;setBusy(true);error('');inform('');
  try{
   if(!navigator.onLine)throw Error();
   await fn()
  }catch(e){
   if(key!==seq.current)return
   if(['EXPIRED','SESSION'].includes(e.code)){clear();error(e.message);return}
   if(e.code==='VERSION'&&ref.current){
    try{const {value}=await call('agent/sessions/'+ref.current.id);commit(value);go(choose(value))}catch{}
   }
   error(e.code?e.message:'连接中断，已保存的步骤不会丢失。联网后重试。')
  }finally{active.current=false;setBusy(false)}
 },[call,clear])
 const reload=useCallback((reconnect=false)=>run(async()=>{
  if(!ref.current){go('start');return}
  const {value}=await call('agent/sessions/'+ref.current.id)
  if(!commit(value))return
  if(reconnect)inform('网络已恢复，报名进度已同步。')
  go(v=>(!reconnect||v==='load'||value.handoff)?choose(value):v)
 }),[call,run])
 useEffect(()=>{
  if(ref.current)reload();
  function up(){setOffline(false);if(ref.current)reload(true);else error('')}
  function down(){setOffline(true);inform('')}
  window.addEventListener('online',up);window.addEventListener('offline',down)
  return()=>{window.removeEventListener('online',up);window.removeEventListener('offline',down)}
 },[reload])
 const start=consent=>run(async()=>{
  if(!consent)return error('先阅读说明，选择同意后再开始。');
  const {value,token}=await call('agent/sessions','POST',{consent:true,consent_version:NOTICE,consent_at:new Date().toISOString(),source_channel:channel})
  if(!token)throw Error('Missing session')
  ref.current={id:value.session_id,token};keep(ref.current);go('load')
  const info=await call('agent/sessions/'+value.session_id)
  if(commit(info.value))go('chat')
 })
 const act=(type,payload,next)=>run(async()=>{
  let id=ref.current.id;
  const opts={
   message:['agent/sessions/'+id+'/messages','POST',{text:payload}],
   amend:['rights/'+id,'PATCH',payload],
   book:['bookings/'+id,'POST',payload],
   cancel:['bookings/'+id+'/'+payload,'DELETE'],
   resume:['rights/'+id+'/resume','POST'],
   revoke:['rights/'+id,'DELETE',{confirm:true}]
  }
  const {value}=await call(...opts[type]);
  if(type==='revoke'){clear('deleted');return}
  if(!commit(value))return
  if(type==='amend')inform('资料已更正。')
  if(type==='cancel')inform('预约已取消，可以重新选站。')
  go(next||choose(value))
 })
 const download=()=>run(async()=>{
  const {value}=await call('rights/'+ref.current.id+'/copy')
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}))
  a.download='jetty-sample.json';a.href=url;document.body.appendChild(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),1000);inform('已生成当前资料副本。')
 })
 function nav(to){error('');inform('');go(to)}
 function back(){nav(data?choose(data):'start')}
 return {view,nav,back,data,err,error,busy,start,act,download,offline,reload,notice,inform,clear}
}
export function useVoice(onResult,onWarn){
 const [active,setActive]=useState(false),rec=useRef(null);
 useEffect(()=>()=>{if(rec.current){rec.current.onend=null;rec.current.abort()}},[])
 async function start(){
  if(rec.current&&active){rec.current.stop();return}
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition
  const fail=()=>{setActive(false);onWarn('本机离线语音不可用，请输入文字或选择快捷回答。')}
  if(!SR||!('processLocally'in SR.prototype)||!SR.available)return fail()
  try{
   const check=await SR.available({langs:['zh-CN'],processLocally:true})
   if(check!=='available')return fail();
   const item=rec.current=new SR();item.processLocally=true
   if(item.processLocally!==true)return fail();
   item.lang='zh-CN';item.continuous=false;item.interimResults=false
   item.onresult=e=>onResult(e.results[0][0].transcript.replace(/[。！？]$/,''))
   item.onerror=fail;item.onend=()=>setActive(false);
   setActive(true);item.start()
  }catch{fail()}
 }
 return {active,start}
}
