const {chromium}=require('playwright');
const fs=require('node:fs'), path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.TASKARE_BROWSER});
  async function device(){
    const page=await browser.newPage();
    await page.route(/^https?:/,r=>r.abort());
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await page.addScriptTag({path:path.resolve(__dirname,'private-snapshot.js')});
    const vault=fs.readFileSync(path.resolve(__dirname,'../vault.js'),'utf8');
    await page.addScriptTag({content:vault.replace('const TaskareVault =','const Trial =').replace('return {protect,load','return {checked,encodeParts,protect,load')});
    await page.addScriptTag({path:path.resolve(__dirname,'private-handoff.js')});
    return page;
  }
  try {
    const a=await device();
    const {code,copy,original,receipt}=await a.evaluate(async()=>{
      const source=defaultDb();
      source.originNotes=[];
      source.peopleProfiles={sample:{nickname:'demo'}};
      source.notes={'2026-12-29':'dummy-only🌸'.repeat(58000)};
      const ledger={categories:[{id:'ca',type:'in',name:'a',color:0,icon:'食事'},{id:'cb',type:'out',name:'b',color:1,icon:'本'}],
        entries:[{id:'e1',date:'2026-12-29',amount:123,memo:'demo',categoryId:'cb'}],budgets:{}};
      const original=Trial.checked(Trial.pack(source,ledger));
      const {code,wrapped}=await PrivateSnapshot.prepare('dummy');
      const session=await PrivateSnapshot.unlock('dummy',wrapped,code);
      const copy=await session.backup(original,7,Trial.encodeParts);
      const before=JSON.stringify(copy);
      const tooBig={...original,notes:{large:'あ'.repeat(420000)}};
      let stopped=false;
      try { await session.backup(tooBig,8,Trial.encodeParts); } catch(e) { stopped=e.message==='size'; }
      if(!stopped || before!==JSON.stringify(copy)) throw Error('capacity');
      return {code,copy,original,receipt:{uid:'dummy',rev:7,hash:copy.header.hash}};
    });
    assert.equal(copy.parts.length,2);
    assert.ok(!JSON.stringify(copy).includes(code) && !JSON.stringify(copy).includes('dummy-only'));
    await a.close();
    const b=await device();
    const result=await b.evaluate(async({code,copy,receipt})=>{
      const {wrapped}=JSON.parse(copy.parts.join(''));
      async function reject(fn) {
        try { await fn(); } catch { return; }
        throw Error('accepted invalid snapshot');
      }
      await reject(()=>PrivateSnapshot.unlock('other',wrapped,code));
      await reject(()=>PrivateSnapshot.unlock('dummy',wrapped,(code[0]==='A'?'B':'A')+code.slice(1)));
      const session=await PrivateSnapshot.unlock('dummy',wrapped,code);
      const preview=(data,rev=7)=>session.preview(data,rev,Trial.checked);
      await reject(()=>preview(copy,8));
      await reject(()=>preview({...copy,parts:copy.parts.slice(1)}));
      await reject(()=>preview({...copy,parts:copy.parts.slice().reverse()}));
      const changed=JSON.parse(copy.parts.join(''));
      changed.box.body=(changed.box.body[0]==='A'?'B':'A')+changed.box.body.slice(1);
      const corrupted=await Trial.encodeParts(JSON.stringify(changed),7,0);
      await reject(()=>preview(corrupted));
      const first=await PrivateHandoff.connect('dummy');
      const second=await PrivateHandoff.connect('dummy');
      await reject(()=>first.verify(copy,null,code,Trial.checked));
      await reject(()=>first.verify(copy,{...receipt,hash:'mismatch'},code,Trial.checked));
      const verified=await first.verify(copy,receipt,code,Trial.checked);
      const sample={...verified.preview,notes:{test:'sample'}};
      const make=(value,rev)=>verified.session.backup(value,rev,Trial.encodeParts);
      const seed=await make(sample,1);
      const append=(db,candidate,base)=>db.append(candidate,base,code,Trial.checked);
      await reject(()=>first.append(seed,null,'invalid',Trial.checked));
      await reject(()=>append(first,sample,null));
      if(await first.latest()) throw Error('unexpected initialization');
      const base=await append(first,seed,null);
      const changes=await Promise.all(['one','two'].map(test=>make({...sample,notes:{test}},2)));
      const writes=await Promise.allSettled([append(first,changes[0],base),append(second,changes[1],base)]);
      if(writes.filter(w=>w.status==='fulfilled').length!==1) throw Error('race');
      const winner=await first.latest();
      const next=await append(second,winner,base);
      await reject(()=>append(first,seed,null));
      await reject(()=>first.verify(seed,next,code,Trial.checked));
      await reject(()=>append(first,{rev:3,body:'legacy'},next));
      if((await second.latest()).header.hash!==next.hash) throw Error('changed head');
      const saved=await new Promise((resolve,reject)=>{
        const req=indexedDB.open('taskare-isolated-handoff');
        req.onsuccess=()=>{
          const db=req.result, read=db.transaction('snapshots').objectStore('snapshots').getAll();
          read.onsuccess=()=>{ resolve(read.result); db.close(); };
          read.onerror=()=>reject(read.error);
        };
        req.onerror=()=>reject(req.error);
      });
      if(saved.length!==2 || JSON.stringify(saved).includes(code)) throw Error('history');
      await first.verify(saved[0],base,code,Trial.checked);
      first.close();second.close();
      return verified.preview;
    },{code,copy,receipt});
    assert.ok(JSON.stringify(result)===JSON.stringify(original),'restored records differ');
    console.log('PASS separate browser recovery, ledger, split, capacity refusal, damaged or stale backup');
  } finally {await browser.close();}
})().catch(e=>{console.error(e.message.slice(0,300));process.exitCode=1;});
