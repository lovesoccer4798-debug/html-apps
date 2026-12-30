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
    const page=await device();
    await page.addScriptTag({path:path.resolve(__dirname,'private-budget.js')});
    const result=await page.evaluate(async()=>{
      const uid='trial', {code,wrapped}=await PrivateSnapshot.prepare(uid);
      const session=await PrivateSnapshot.unlock(uid,wrapped,code);
      const server=await PrivateHandoff.connect(uid);
      const connect=()=>PrivateBudget.connect(uid,session,Trial.checked);
      let client=await connect();
      const usage={plan:'spark',fresh:true,storage:0,reads:0,writes:0,egress:0};
      const source=defaultDb();source.originNotes=[];
      const records=Trial.pack(source,null);
      const value=msg=>({...records,notes:{day:msg}});
      let writes=0;
      const remote={latest:server.latest,append:(copy,prior)=>{
        writes++;
        return server.append(copy,prior,code,Trial.checked);
      }};
      async function blocked(action,reason) {
        const before=JSON.stringify(await client.pending());
        try {await action();} catch(e) {
          if(e.message!==reason || before!==JSON.stringify(await client.pending())) throw e;
          return;
        }
        throw Error('unexpected success: '+reason);
      }
      const stage=(msg,base)=>client.stage(value(msg),base,Trial.encodeParts);
      const receipt=async()=>{const {rev,hash}=(await server.latest()).header;return {uid,rev,hash};};
      await blocked(()=>stage('あ'.repeat(420000)),'size');
      const hash=await stage('dummy-only'.repeat(68000));
      const queued=JSON.stringify(await client.pending());
      if(queued.includes(code)||queued.includes('dummy-only')) throw Error('plaintext');
      await blocked(()=>stage('other'),'changed');
      client.close();client=await connect();
      if((await client.pending()).copy.header.hash!==hash) throw Error('queue lost');
      for(const [field,limit] of Object.entries({reads:39999,writes:15999,storage:858993458,egress:8589934591})) {
        await blocked(()=>client.flush(remote,{...usage,[field]:limit}),field);
      }
      for(const bad of [null,{...usage,plan:'other'},{...usage,fresh:false},{...usage,reads:NaN}])
        await blocked(()=>client.flush(remote,bad),'unknown usage');
      await blocked(()=>client.flush({...remote,latest:async()=>{throw Error('offline');}},usage),'offline');
      if(writes!==0) throw Error('budget bypass');
      await blocked(()=>client.flush({...remote,append:async(...args)=>{
        await remote.append(...args);
        throw Error('lost response');
      }},usage),'lost response');
      client.close();client=await connect();
      if(await client.flush(remote,usage)!=='confirmed' || writes!==1 || await client.pending()) throw Error('duplicate');
      const first=await server.latest();
      for(let i=2;i<=24;i++) {
        await stage('record'+i,await receipt());
        await client.flush(remote,usage);
      }
      const base=await receipt();
      await stage('pending-25',base);
      await blocked(()=>client.flush(remote,usage),'generations');
      await blocked(()=>client.flush({...remote,latest:async()=>first},usage),'conflict');
      if((await receipt()).hash!==base.hash || writes!==24) throw Error('head changed');
      const old=await session.preview(first,1,Trial.checked);
      const pending=await session.preview((await client.pending()).copy,25,Trial.checked);
      server.close();client.close();
      return old.notes.day.length===680000 && pending.notes.day==='pending-25';
    });
    assert.equal(result,true);
    console.log('PASS capacity, usage guards, offline persistence, lost response, no duplicate, generation cap, conflict preservation');
  } finally {await browser.close();}
})().catch(e=>{console.error(e.message.slice(0,240));process.exitCode=1;});
