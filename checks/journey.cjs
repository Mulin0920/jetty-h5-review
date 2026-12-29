'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('../web/node_modules/playwright');
const origin=process.env.APP_ROOT||'http://127.0.0.1:8187';
const u=new URL(origin);
assert(['127.0.0.1','localhost'].includes(u.hostname)&&u.protocol==='http:'&&u.origin===origin);
const out=process.env.JETTY_PROOF||path.resolve(__dirname,'../evidence');
fs.mkdirSync(out,{recursive:true});
const report={runs:[],blocked_external:0,errors:[],voice:'Deterministic unavailability and local mock transcript. No microphone is used.'};
const textnorm=s=>s.replace(/\s+/g,'');
async function run(b,width,scale,scheme,full){
 const name=width+'-'+scale
 const context=await b.newContext({viewport:{width,height:width<400?812:886},isMobile:width<600,hasTouch:width<600,locale:'zh-CN',colorScheme:scheme,deviceScaleFactor:1,timezoneId:'Asia/Shanghai',reducedMotion:'reduce'});
 let p=await context.newPage();
 p.setDefaultTimeout(4700);
 const mark=p.getByRole('checkbox');
 let posted=[],actions=[],bad=[],reads=[],seen=0;
 const events=[];
 p.on('pageerror',e=>bad.push(e.message));
 p.on('console',e=>{if(e.type()==='error'&&!e.text().includes('ERR_INTERNET_DISCONNECTED'))bad.push(e.text().slice(0,180))})
 await context.route('**/*',r=>{
  const req=r.request();
  if(new URL(req.url()).origin!==origin){report.blocked_external++;return r.abort()}
  if(req.method()==='POST'&&req.url().endsWith('/agent/sessions'))posted.push(req.postDataJSON())
  if(req.method()==='POST'&&req.url().endsWith('/messages'))actions.push(req.postDataJSON())
  return r.continue()
 })
 await p.addInitScript(scale=>{
  // Force the failure branch without touching device permissions.
  Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:null})
  Object.defineProperty(window,'webkitSpeechRecognition',{configurable:true,value:null})
  new MutationObserver(()=>{if(document.documentElement)document.documentElement.style.fontSize=scale+'%'}).observe(document,{childList:true,subtree:true})
 },scale)
 const btn=name=>p.getByRole('button',{name,exact:true})
 const click=async t=>btn(t).click()
 async function screen(stage,capture=true){
  await p.locator('main').waitFor()
  const snap=await p.evaluate(()=>{
   const v=document.documentElement.clientWidth;
   const over=[...document.querySelectorAll('main,section,h1,h2,h3,button,label,.idstrip,.topbar,.chips,.composer,.hint,.pass,.flash,.confirm,.record')].filter(el=>{
    let r=el.getBoundingClientRect();
    return r.width>1&&(r.left<-1.2||r.right>v+1.2||el.scrollWidth>el.clientWidth+2)
   }).map(x=>x.className+' '+x.tagName);
   return {viewport:v,width:document.body.scrollWidth,over,font:getComputedStyle(document.body).fontSize,identity:document.querySelector('.idstrip')?.textContent,top:document.querySelector('.idstrip').getBoundingClientRect().top}
  });
  assert.equal(snap.width,width,stage+JSON.stringify(snap))
  assert.equal(snap.font,scale===100?'16px':'24px')
  assert.deepEqual(snap.over,[],stage+' '+JSON.stringify(snap));
  assert(snap.identity.includes('本服务由 AI 提供 · 可随时转人工')&&snap.top>=-1&&snap.top<=(width>950?33:1),stage+' agency');
  seen++;
  if(capture&&[375,390,414].includes(width)){
   await p.evaluate(()=>window.scrollTo(0,0))
   await p.screenshot({path:path.join(out,name+'-'+stage+'.png'),fullPage:true,animations:'disabled'})
  }
 }
 try{
  await p.goto(origin+'/?source_channel=poster',{waitUntil:'load'})
  await mark.waitFor();
  await screen('01-notice')
  assert(await btn('开始模拟报名').isDisabled())
  await click('不同意，改用电话咨询')
  await click('模拟拨打虚拟号')
  await p.getByText(/本机模拟接通/).waitFor()
  await screen('02-no-consent',false)
  await click('返回报名')
  assert.equal(posted.length,0)
  await mark.check();await click('开始模拟报名')
  await btn('1998 年 6 月').waitFor()
  assert.equal(posted.length,1)
  assert.equal(posted[0].source_channel,'poster')
  assert.equal(posted[0].consent,true)
  assert.equal(posted[0].consent_version,'DEMO-1.2')
  assert(Number.isFinite(Date.parse(posted[0].consent_at)))
  await click('尝试离线语音')
  await p.getByText(/本机离线语音不可用/).waitFor()
  await p.getByLabel('输入示例回答').fill('不可录入的测试标记')
  await click('发送')
  await p.getByText(/演示只接受列出的选项/).waitFor();assert.equal(actions.length,0)
  await p.getByLabel('输入示例回答').fill('1998 年 6 月');await click('发送')
  await click('白帆路');await click('兼职')
  await btn('自备车辆').waitFor()
  await screen('03-three')
  if(full){
   await context.setOffline(true)
   const off=Date.now()
   await p.getByText(/网络已断开/).waitFor()
   assert(await btn('自备车辆').isDisabled())
   await screen('04-offline')
   await p.waitForTimeout(10040)
   await context.setOffline(false)
   await p.getByText(/网络已恢复/).waitFor()
   const elapsed=Date.now()-off;assert(elapsed>=10000)
   assert.equal(textnorm(await p.locator('.counter').innerText()),'3/7')
   events.push({test:'offline',duration_ms:elapsed,before:'3/7',after:'3/7'})
  }
  await p.reload();await btn('自备车辆').waitFor()
  assert.equal(textnorm(await p.locator('.counter').innerText()),'3/7')
  await click('也可以先问政策');await click('收入怎么算？')
  await p.getByText('演示手册 4.1 · 结算',{exact:true}).waitFor()
  assert.equal(textnorm(await p.locator('.counter').innerText()),'3/7')
  await screen('05-policy',full)
  await click('自备车辆');await click('下周');await click('第一次尝试');await click('办理中')
  await btn('查看附近站点').waitFor()
  await screen('06-complete',false)
  await click('面试要带什么？');await p.locator('.citation .source').waitFor()
  await screen('07-citation',full)
  await click('查看附近站点');await p.locator('.station').first().waitFor()
  assert.equal(await p.locator('.station').count(),3)
  assert.equal(await p.locator('.station h2').first().innerText(),'白帆路东站')
  await p.locator('.station').first().getByRole('button').first().click()
  await screen('08-slots');await click('确认预约')
  await p.getByText('模拟预约成功').waitFor()
  await screen('09-pass')
  const expected=['1998 年 6 月','白帆路','兼职','自备车辆','下周','第一次尝试','办理中']
  assert.deepEqual(actions.filter(x=>!x.text.endsWith('？')).map(v=>v.text),expected)
  await click('到站导航');await p.locator('.map').waitFor();await screen('10-route',false)
  await click('返回预约');await click('联系站长');await click('模拟拨打虚拟号');await click('结束模拟通话')
  await click('返回预约');await click('更改预约')
  await p.locator('.station').nth(1).getByRole('button').nth(2).click()
  await click('确认改约')
  await p.getByText('模拟预约成功').waitFor()
  assert.equal(await p.locator('.pass h1').innerText(),'青屿栈桥站')
  await click('取消预约');await click('确认取消预约');await btn('查看附近站点').waitFor()
  await click('我的资料')
  await p.locator('.record').filter({hasText:'工作方式'}).click()
  await click('全职');await p.getByText('资料已更正。').waitFor()
  await screen('11-rights')
  const pending=p.waitForEvent('download')
  await click('下载资料副本')
  const file=await pending,copy=JSON.parse(fs.readFileSync(await file.path(),'utf8'))
  assert.equal(copy.candidate.job_type,'fulltime')
  assert.equal(copy.candidate.source_channel,'poster')
  assert.equal(Date.parse(copy.candidate.consent_at),Date.parse(posted[0].consent_at))
  assert.equal(copy.booking,null);assert.equal(copy.history.length,2)
  assert.equal(Object.keys(copy.answers).length,7)
  assert(copy.history.every(x=>x.status==='cancelled'))
  assert(!JSON.stringify(copy).includes('不可录入'))
  assert(!JSON.stringify(copy).includes('signature'))
  await click('转人工');await click('确认转人工')
  await btn('继续自助办理').waitFor();await screen('12-handoff',false)
  await click('继续自助办理');await btn('查看附近站点').waitFor()
  await click('我的资料');await click('撤回同意并删除资料');await click('确认撤回并删除')
  await p.getByText('资料已删除').waitFor();await screen('13-deleted',full)
  assert(await p.evaluate(()=>sessionStorage.length===0&&localStorage.length===0))
  await p.reload();await mark.check();await click('开始模拟报名');await click('未满 18 岁')
  await p.getByText('本次演示已结束').waitFor();assert(await p.evaluate(()=>sessionStorage.length===0&&localStorage.length===0))
  await screen('14-minor',false)
  assert.equal(bad.length,0,bad.join('\n'))
  report.runs.push({width,scale,theme:scheme,screens:seen,consent:true,answers:7,policies:2,restored:true,booked:true,rescheduled:true,cancelled:true,export:true,delete:true,minor:true,handoff:true,events})
  console.log(name,'OK',seen,'screens')
 }catch(e){
  await p.screenshot({path:path.join(out,'fail-'+name+'.png'),fullPage:true}).catch(()=>{})
  console.error(name,bad,e.message.slice(0,312))
  throw e
 }finally{await context.close()}
}
async function main(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,args:['--disable-background-networking','--disable-sync','--no-first-run','--no-default-browser-check']})
 try{
  report.engine=browser.version()
  const sizes=process.env.SMOKE?[[390,100,'light',false]]:[[390,100,'light',true],[375,100,'light'],[414,100,'light'],[375,150,'dark'],[390,150,'light'],[414,150,'dark'],[320,150,'light'],[1180,100,'light']]
  for(const [w,t,m,q] of sizes)await run(browser,w,t,m,q)
  assert.equal(report.blocked_external,0)
  fs.writeFileSync(path.join(out,'journey.json'),JSON.stringify(report,null,2)+'\n')
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e.stack?.slice(0,600));process.exitCode=1});

