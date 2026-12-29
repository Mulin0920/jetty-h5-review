'use strict';
const {chromium}=require('../web/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const origin=process.env.APP_ROOT||'http://127.0.0.1:8187';
assert(/^http:\/\/(localhost|127\.0\.0\.1):[0-9]+$/.test(origin))
const out=process.env.JETTY_PROOF||path.resolve(__dirname,'../evidence');
fs.mkdirSync(out,{recursive:true})
async function main(){
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--disable-background-networking','--disable-sync']});
 const results=[]
 try{
  for(let n=0;n<5;n++){
   const context=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-CN'})
   const p=await context.newPage(),cdp=await context.newCDPSession(p)
   const requests=[]
   p.on('request',r=>{assert.equal(new URL(r.url()).origin,origin);requests.push(new URL(r.url()).pathname)})
   await cdp.send('Network.enable')
   await cdp.send('Network.setCacheDisabled',{cacheDisabled:true})
   await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:80,downloadThroughput:500000,uploadThroughput:125000,connectionType:'cellular4g'})
   await cdp.send('Emulation.setCPUThrottlingRate',{rate:2})
   await p.goto(origin+'/?source_channel=qr',{waitUntil:'domcontentloaded'})
   await p.getByRole('checkbox').waitFor({timeout:5000})
   const info=await p.evaluate(async()=>{
    await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
    let usable=performance.now()
    await new Promise(r=>setTimeout(r,140))
    const fcp=performance.getEntriesByName('first-contentful-paint')[0]?.startTime
    const transfer=performance.getEntriesByType('resource').reduce((acc,v)=>acc+v.transferSize,0)
    return {ready_ms:Math.round(usable),fcp_ms:fcp?Math.round(fcp):null,bytes_from_resources:transfer}
   })
   assert(requests.includes('/app.js')&&info.bytes_from_resources>200000)
   results.push(info);await context.close()
  }
 }finally{await b.close()}
 const result={runs:results,configuration:{engine:'Chromium',viewport:'390x844',cold_context:true,cache:false,latency_ms:80,download_mbps:4,upload_mbps:1,cpu_throttle:2},ready_criterion:'notice consent control visible plus two animation frames',passed:results.every(x=>x.ready_ms<2000)}
 console.log(JSON.stringify(result))
 fs.writeFileSync(path.join(out,'performance.json'),JSON.stringify(result,null,2)+'\n')
 assert(result.passed)
}
main().catch(e=>{console.log(e.message.slice(0,270));process.exitCode=1})

