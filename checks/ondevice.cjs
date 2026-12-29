'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {chromium}=require('../web/node_modules/playwright')
const root=process.env.APP_ROOT||'http://127.0.0.1:8187'
assert(/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(root))
const dest=process.env.JETTY_PROOF||path.resolve(__dirname,'../evidence')
async function main(){
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--disable-background-networking','--disable-sync']})
 try{
  const p=await b.newPage({viewport:{width:390,height:844},locale:'zh-CN'})
  let submissions=0
  await p.route('**/*',r=>{
   assert.equal(new URL(r.request().url()).origin,root)
   if(r.request().url().endsWith('/messages'))submissions++
   return r.continue()
  })
  await p.addInitScript(()=>{
   class SyntheticRecognizer{
    get processLocally(){return this.local}
    set processLocally(x){this.local=x}
    static async available(cfg){
     if(cfg.processLocally!==true||cfg.langs[0]!=='zh-CN')throw Error('Local-only flag missing')
     return 'available'
    }
    start(){
     if(!this.processLocally)throw Error('Unexpected remote request')
     this.onresult({results:[[{transcript:'1998 年 6 月。'}]]})
     this.onend()
    }
    abort(){}
   }
   Object.defineProperty(window,'SpeechRecognition',{value:SyntheticRecognizer})
  })
  p.setDefaultTimeout(4900)
  await p.goto(root)
  await p.getByRole('checkbox').check()
  await p.getByRole('button',{name:'开始模拟报名'}).click()
  await p.getByRole('button',{name:'尝试离线语音'}).click()
  await p.getByText('请核对转写内容，确认后再发送。').waitFor()
  assert.equal(await p.getByLabel('输入示例回答').inputValue(),'1998 年 6 月')
  assert.equal(submissions,0)
  await p.getByRole('button',{name:'发送'}).click()
  await p.getByRole('button',{name:'白帆路'}).waitFor();assert.equal(submissions,1)
  await p.getByRole('button',{name:'我的资料'}).click()
  await p.getByRole('button',{name:'撤回同意并删除资料'}).click()
  await p.getByRole('button',{name:'确认撤回并删除'}).click()
  await p.getByText('资料已删除').waitFor()
  const summary={speech_recognition:'synthetic fixture, no microphone',language:'zh-CN',on_device_only:true,review_before_send:true,number_sent:submissions}
  fs.mkdirSync(dest,{recursive:true})
  fs.writeFileSync(path.join(dest,'ondevice.json'),JSON.stringify(summary,null,2)+'\n')
  console.log('Voice input mock: review before send and local-only request verified.')
 }finally{await b.close()}
}
main().catch(e=>{console.error(e.message.slice(0,160));process.exitCode=1})

