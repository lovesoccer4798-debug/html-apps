const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.TASKARE_BROWSER});
  async function boot(page) {
    await page.goto(pathToFileURL(path.join(__dirname,'../index.html')).href);
    await page.locator('#tc-splash').waitFor({state:'hidden'});
    for(const src of ['private-snapshot.js','private-device.js'])
      await page.addScriptTag({path:path.join(__dirname,src)});
    await page.evaluate(()=>{
      window.check=value=>{if(!value.notes?.day)throw Error('invalid');return value.notes.day;};
      window.record=()=>new Promise((resolve,reject)=>{
        const req=indexedDB.open('taskare-device-trial',1);
        req.onupgradeneeded=()=>req.result.createObjectStore('keys');
        req.onsuccess=()=>{
          const db=req.result,read=db.transaction('keys').objectStore('keys').get('sample');
          read.onsuccess=()=>{db.close();resolve(read.result);};
          read.onerror=()=>reject(read.error);
        };
        req.onerror=()=>reject(req.error);
      });
    });
  }
  async function device(){
    const p=await browser.newPage({viewport:{width:375,height:812}});
    await p.route(/^https?:/,r=>r.abort());
    p.setDefaultTimeout(5000);
    await boot(p);return p;
  }
  try {
    const a=await device();
    const sample=await a.evaluate(async()=>{
      const uid='sample', {code,wrapped}=await PrivateSnapshot.prepare(uid);
      const session=await PrivateSnapshot.unlock(uid,wrapped,code);
      const copy=await session.backup({notes:{day:'dummy'}},1,async(body,rev)=>{
        const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body));
        const hash=Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
        return {parts:[body],header:{hash,rev,count:1,format:2}};
      });
      return {code,uid,copy,receipt:{uid,rev:1,hash:copy.header.hash}};
    });
    const {code,...data}=sample;
    const prompt=p=>p.evaluate(({uid,copy,receipt})=>PrivateDevice.promptCode(uid,receipt,copy,check),data);
    const enter=(p,value)=>p.evaluate(value=>{
      const input=document.querySelector('dialog[open] input[type=password]');
      input.value=value;input.form.requestSubmit();
    },value);
    await prompt(a);
    await a.getByText('やめる',{exact:true}).click();
    await prompt(a);
    await enter(a,(code[0]==='A'?'B':'A')+code.slice(1));
    await a.getByText(/確認できませんでした。控え/).waitFor();
    assert.equal(await a.evaluate(()=>record()),undefined);
    await a.keyboard.press('Escape');
    await a.evaluate(async({uid,receipt,copy,code})=>{
      const reject=async f=>{try{await f();}catch{return;}throw Error('unexpected enrollment');};
      await reject(()=>PrivateDevice.enroll('other',receipt,copy,code,check));
      await reject(()=>PrivateDevice.enroll(uid,{...receipt,rev:2},copy,code,check));
      await reject(()=>PrivateDevice.enroll(uid,receipt,copy,code,()=>{throw Error('invalid');}));
      const add=IDBObjectStore.prototype.add;
      try {
        IDBObjectStore.prototype.add=()=>{throw new DOMException('full','QuotaExceededError');};
        await reject(()=>PrivateDevice.enroll(uid,receipt,copy,code,check));
      } finally {IDBObjectStore.prototype.add=add;}
      if(await record()) throw Error('unexpected key');
    },sample);
    for(const p of [a,await device()]) {
      assert.equal(await p.evaluate(()=>record()),undefined);
      await prompt(p);await enter(p,code);
      await p.locator('dialog[open] input[type=password]').waitFor({state:'detached'});
      await boot(p);
      assert.equal(await p.evaluate(async({uid,copy,receipt,code})=>{
        const saved=await record();
        if(saved.key.extractable || JSON.stringify(saved).includes(code) ||
           JSON.stringify(localStorage).includes(code) || JSON.stringify(sessionStorage).includes(code)) throw Error('key exposure');
        let duplicate=false;
        try {await PrivateDevice.enroll(uid,receipt,copy,code,check);} catch(e){duplicate=e.name==='ConstraintError';}
        if(!duplicate)throw Error('duplicate');
        return PrivateDevice.reopen(uid,copy,check);
      },sample),'dummy');
    }
    console.log('PASS recovery prompt, wrong code, stale receipt, storage failure, add-only keys, reload and new device');
  } finally {await browser.close();}
})().catch(e=>{console.error(e.name,e.message.split('\n')[0]);process.exitCode=1;});
