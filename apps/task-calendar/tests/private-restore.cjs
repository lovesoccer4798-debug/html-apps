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
    const a=await device(), b=await device();
    for(const page of [a,b]) {
      page.setDefaultTimeout(6000);
      await page.locator('#tc-splash').waitFor({state:'hidden'});
    }
    await a.addScriptTag({path:path.resolve(__dirname,'private-budget.js')});
    await b.addScriptTag({path:path.resolve(__dirname,'private-device.js')});
    const ledger={categories:[{id:'c1',name:'Test',type:'out',icon:'本',color:1},{id:'c2',name:'Test',type:'in',icon:'本',color:2}],
      entries:[{id:'t1',date:'2026-01-01',amount:100,categoryId:'c1',memo:'test'}],budgets:{'2026-01':{total:200}}};
    const sample=await a.evaluate(async book=>{
      for(let i=0;i<210;i++) {
        const date=toKey(new Date(2026,0,1+i));
        db.events.push({id:'e'+i,date,title:'test',time:'10:00',gcalId:'g'+i});
        db.tasks.push({id:'t'+i,date,title:'task',done:i%2===0});
        db.sleep[date]={wake:'08:00'};
        db.dayLogs[date]={note:'test\n🌙'.repeat(120)};
      }
      db.peopleProfiles.test={name:'test'};
      db.originNotes=[{id:'value1',title:'test'}];
      db.routines.push({id:'routine1',title:'test'});
      if(!TaskareVault.store(db,book)) throw Error('source storage');
      const uid='trial', {code,wrapped}=await PrivateSnapshot.prepare(uid);
      const session=await PrivateSnapshot.unlock(uid,wrapped,code);
      const server=await PrivateHandoff.connect(uid);
      const client=await PrivateBudget.connect(uid,session,Trial.checked);
      const usage={plan:'spark',fresh:true,storage:0,reads:0,writes:0,egress:0};
      const remote={latest:server.latest,append:(copy,prior)=>server.append(copy,prior,code,Trial.checked)};
      const stage=prior=>client.stage(TaskareVault.pack(),prior,Trial.encodeParts);
      const first=await stage(null);
      try {
        await client.flush({...remote,latest:async()=>{throw Error('offline');}},usage);
        throw Error('unexpected success');
      } catch(e) { if(e.message!=='offline') throw e; }
      db.notes['2026-01-01']='offline edit';
      if(!TaskareVault.store(db,book)) throw Error('offline storage');
      try { await stage(null);throw Error('overwrote queue'); }
      catch(e) { if(e.message!=='changed') throw e; }
      if((await client.pending()).copy.header.hash!==first) throw Error('lost pending');
      await client.flush(remote,usage);
      const hash=await stage({uid,rev:1,hash:first});
      await client.flush(remote,usage);
      const copy=await server.latest();
      client.close();server.close();
      return {uid,code,copy,receipt:{uid,rev:2,hash}};
    },ledger);
    const read=p=>p.evaluate(()=>TaskareVault.pack());
    const expected=await read(a);
    assert.equal(expected.notes['2026-01-01'],'offline edit');
    assert.equal(expected.events.length,210);
    await b.evaluate(book=>{
      db.notes['2026-01-02']='before';
      book.entries[0].amount=999;
      if(!TaskareVault.store(db,book)) throw Error('destination storage');
    },ledger);
    const original=await read(b);
    const file=await b.evaluate(async({uid,code,copy,receipt})=>{
      const enroll=(r,c)=>PrivateDevice.enroll(uid,r,c,code,Trial.checked);
      const damaged=structuredClone(copy);
      damaged.parts[0]=damaged.parts[0].slice(2);
      for(const [r,c] of [[{...receipt,rev:1},copy],[receipt,damaged]]) {
        let rejected=false;
        try {await enroll(r,c);} catch {rejected=true;}
        if(!rejected) throw Error('invalid copy accepted');
      }
      const {ledger,...records}=await enroll(receipt,copy);
      return TaskareVault.backup({...defaultDb(),...records},ledger);
    },sample);
    assert.deepEqual(await read(b),original);
    b.on('dialog',d=>d.accept());
    async function restore(data,choice) {
      await b.setInputFiles('#backup-file',{name:'dummy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
      await Promise.all([b.waitForEvent('load'),b.click('#vault-dialog [data-choice='+choice+']')]);
      await b.locator('#tc-splash').waitFor({state:'hidden'});
      assert.deepEqual(await b.evaluate(()=>[db.settings.syncEnabled,db.settings.gcalAutoPush,db.settings.timerNotify,
        JSON.parse(localStorage.getItem('nest.task-calendar.v3')).meta.review]),[false,false,false,true]);
    }
    const copies=()=>b.evaluate(async()=>{
      const get=req=>new Promise((resolve,reject)=>{
        req.onsuccess=()=>resolve(req.result);
        req.onerror=()=>reject(req.error);
      });
      const h=await get(indexedDB.open('taskare-vault-history'));
      const store=()=>h.transaction('copies').objectStore('copies');
      const keys=(await get(store().getAllKeys())).filter(k=>k.includes(':復元前:'));
      const files=await Promise.all(keys.map(k=>get(store().get(k))));
      h.close();
      return files;
    });
    await restore(file,'replace');
    assert.deepEqual(await read(b),expected);
    const [rollback]=await copies();
    assert.equal(rollback.payload.ledger.entries[0].amount,999);
    await restore(file,'merge');
    assert.deepEqual(await read(b),expected);
    await restore(rollback,'replace');
    assert.deepEqual(await read(b),original);
    const history=await copies();
    assert.equal(history.length,3);
    assert.deepEqual(history[0],rollback);
    assert.deepEqual(await read(a),expected);
    console.log('PASS 210 days, offline edit, second browser, invalid copies, restore, repeat merge, rollback, preserved history');
  } finally {await browser.close();}
})().catch(e=>{console.error(e.message.slice(0,400));process.exitCode=1;});
