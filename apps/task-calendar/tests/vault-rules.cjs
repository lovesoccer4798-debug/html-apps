const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const root = path.resolve(__dirname,'..');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'taskare-vault-'));
  const spec = fs.readFileSync(path.join(root,'specs/task-calendar-firebase-sync.md'),'utf8');
  const rules = spec.slice(spec.indexOf("rules_version =")).split(String.fromCharCode(96).repeat(3))[0];
  const block=fs.readFileSync(path.join(root,'specs/firestore-shared-v133.txt'),'utf8').trim();
  assert.equal(rules.slice(rules.indexOf('match /shared/'),rules.indexOf('// スケジュール調整のリンク予約')).trim(),block);
  const trial=process.argv.includes('--private-trial') && require('./private-emulator.cjs');
  fs.writeFileSync(path.join(tmp,'test.rules'),trial ? trial.compose(rules) : rules);
  const listener = net.createServer();
  await new Promise(resolve => listener.listen(0,'127.0.0.1',resolve));
  const port = listener.address().port;
  await new Promise(resolve => listener.close(resolve));
  const jar = process.env.FIRESTORE_EMULATOR_JAR || path.join(os.homedir(),'.cache/firebase/emulators/cloud-firestore-emulator-v1.20.2.jar');
  const server = spawn('java',['-jar',jar,'--host','127.0.0.1','--port',String(port),'--project_id','demo-taskare','--rules','test.rules'],{cwd:tmp});
  let log = '', browser;
  for (const stream of [server.stderr,server.stdout]) stream.on('data',data=>{log+=data;});
  const errors=[];
  try {
    for (let n=0;n<80;n++) {
      if (server.exitCode != null) throw new Error(log.slice(-500));
      try { if ((await fetch('http://127.0.0.1:'+port)).ok) break; } catch {}
      await new Promise(r => setTimeout(r,150));
    }
    browser = await chromium.launch({headless:true,executablePath:process.env.TASKARE_BROWSER});
    async function client(owner=false) {
      const context=await browser.newContext({viewport:{width:375,height:812},hasTouch:true,reducedMotion:'reduce'});
      await context.route(/^https?:/,r=>new URL(r.request().url()).origin==='http://127.0.0.1:'+port ? r.continue() : r.abort());
      const page=await context.newPage();
      page.on('pageerror',e=>errors.push(e.message));
      page.on('dialog',d=>d.accept());
      page.setDefaultTimeout(8000);
      await page.goto(pathToFileURL(path.join(root,'index.html')).href);
      await page.locator('#tc-splash').waitFor({state:'hidden'});
      for(const sdk of ['app','firestore']) await page.addScriptTag({path:path.join(root,'vendor/firebase-'+sdk+'-compat.js')});
      await page.evaluate(({owner,port})=>{
        firebase.initializeApp({projectId:'demo-taskare',apiKey:'test',appId:'test'});
        firebase.firestore().useEmulator('127.0.0.1',port,owner?{mockUserToken:{sub:typeof owner==='string'?owner:'test-owner'}}:{});
        fbReady=true;
        if(owner) fbUser={uid:typeof owner==='string'?owner:'test-owner'};
        db.settings.syncEnabled=false;
      },{owner,port});
      return page;
    }
    if(trial) {
      await trial.run(client,root);
      assert.deepEqual(errors,[]);
      return;
    }
    const [host,guest,second]=await Promise.all([true,false,true].map(client));
    const member=await client('member');
    await host.evaluate(async()=>{
      const ref=firebase.firestore().doc('shared/TEST');
      await ref.set({ownerUid:fbUser.uid,members:{},tasks:[],events:[],updatedAt:1});
      await ref.collection('photos').doc('p').set({by:fbUser.uid,bin:firebase.firestore.Blob.fromUint8Array(new Uint8Array([1]))});
    });
    const readShared=p=>p.evaluate(async()=>{
      const ref=firebase.firestore().doc('shared/TEST');
      const photos=ref.collection('photos');
      return Promise.all([ref.get({source:'server'}),photos.doc('p').get({source:'server'}),photos.get({source:'server'})].map(x=>x.then(()=>true,e=>e.code)));
    });
    const denied=Array(3).fill('permission-denied');
    for(const p of [guest,member]) assert.deepEqual(await readShared(p),denied);
    const tryWrite=()=>member.evaluate(async()=>{
      const ref=firebase.firestore().doc('shared/TEST');
      const attempt=async fn=>{try {await fn();return true;} catch(e){return e.code;}};
      return [
        await attempt(()=>ref.update({'members.member':{role:'editor',email:'changed@example.invalid'}})),
        await attempt(()=>ref.update({ownerUid:'member'})),
        await attempt(()=>ref.collection('photos').doc('p').delete()),
        await attempt(()=>ref.update({events:[{title:'sample'}],updatedAt:2})),
        await attempt(()=>ref.collection('photos').doc('own').set({by:'member',bin:firebase.firestore.Blob.fromUint8Array(new Uint8Array([2]))})),
      ];
    });
    assert.deepEqual(await tryWrite(),Array(5).fill('permission-denied'));
    await host.evaluate(async()=>{
      const saved=window.prompt;
      window.prompt=()=> 'member';
      try { await memberInvite('TEST').onclick(); } finally { window.prompt=saved; }
    });
    assert.deepEqual(await readShared(member),[true,true,true]);
    assert.deepEqual(await tryWrite(),Array(5).fill('permission-denied'));
    await host.evaluate(()=>firebase.firestore().doc('shared/TEST').update({'members.member':{role:'editor'}}));
    assert.deepEqual(await tryWrite(),[...denied,true,true]);
    await member.evaluate(()=>firebase.firestore().doc('shared/TEST').update({'members.member':firebase.firestore.FieldValue.delete()}));
    assert.deepEqual(await readShared(member),denied);
    assert.deepEqual(await member.evaluate(async()=>{
      const ref=firebase.firestore().doc('shared/TEST');
      return ref.get({source:'server'}).then(()=>true,e=>e.code);
    }),'permission-denied');
    assert.deepEqual(await host.evaluate(async()=>{
      const ref=firebase.firestore().doc('shared/TEST');
      const target='s:TEST';
      db.sharedJoined=['TEST'];
      shApplyRemote('TEST',(await ref.get()).data());
      db.events.push({id:'local',date:todayKey(),calendarId:target,title:'sample'});
      await shPush('TEST');
      const saved=(await ref.get()).data().events.length;
      await ref.update({events:[{id:'remote',title:'other'}]});
      db.events.at(-1).title='changed';
      const stopped=await shPush('TEST').then(()=>false,()=>true);
      const preserved=(await ref.get()).data().events[0].id;
      db.sharedJoined=[];db.sharedCache={};db.events=[];persistLocal();
      return [saved,stopped,preserved];
    }),[2,true,'remote']);
    console.log('PASS shared invite, viewer, editor, photo access, exit and stale update');
    const start=async (p,seed)=>p.evaluate(async seed=>{
      db.settings.syncEnabled=true;
      db.settings.syncUser={email:'test@example.invalid'};
      if(seed) db.tasks=[{id:'one',title:'test'}];
      else db.updatedAt=Date.now()+86400000;
      persistLocal();
      await TaskareVault.sync();
      const before=syncStatus;
      if(!seed) {
        const ref=firebase.firestore().collection('taskareVaults').doc(fbUser.uid);
        const head=(await ref.get({source:'server'})).data();
        if(head.rev!==1 || JSON.parse(head.body).tasks.length!==1 || db.tasks.length!==0 || db.updatedAt<=head.at)
          throw Error('Unexpected initial write or automatic replacement');
      }
      const show=HTMLDialogElement.prototype.showModal;
      HTMLDialogElement.prototype.showModal=function(){
        show.call(this);
        this.querySelector('[data-choice=local]').click();
      };
      try {await TaskareVault.sync(true);} finally {HTMLDialogElement.prototype.showModal=show;}
      return [before,syncStatus,db.tasks.length,syncErrCode];
    },seed);
    assert.deepEqual(await start(host,true),['review','synced',1,'']);
    assert.deepEqual(await start(second,false),['review','synced',1,'']);
    assert.deepEqual(await second.evaluate(async()=>{
      const head=(await firebase.firestore().collection('taskareVaults').doc(fbUser.uid).get({source:'server'})).data();
      renderSyncCard();
      const hints=document.querySelector('#sync-body').textContent;
      const found=['端末とクラウドを比較・同期','クラウドの控えを確認'].map(q=>{
        renderHelp(q);
        return [...document.querySelectorAll('#help-list .help-q-t')].some(t=>t.textContent.includes(q));
      });
      return [head.rev,db.tasks[0].id,hints.includes('結合後'),hints.includes('保存日'),...found];
    }),[1,'one',true,true,true,true]);
    const check=p=>p.evaluate(async()=>{
      const ref=firebase.firestore().collection('taskareVaults').doc('test-owner');
      const archive=ref.collection('history').doc(todayKey());
      const body={rev:1,at:1,body:'{}'};
      const ops=[ref.get(),archive.get(),ref.set(body),archive.set(body),ref.delete(),archive.delete(),
        firebase.firestore().collection('taskareVaults').doc('other').set(body),
        firebase.firestore().collection('taskareVaults').get()];
      return Promise.all(ops.map(o=>o.then(()=>true,e=>e.code)));
    });
    const deny='permission-denied';
    assert.deepEqual(await check(guest),Array(8).fill(deny));
    assert.deepEqual(await check(host),[true,true,...Array(6).fill(deny)]);
    await host.evaluate(async()=>{
      db.notes[todayKey()]='test';save();
      await TaskareVault.sync();
    });
    await second.waitForFunction(()=>db.notes[todayKey()]==='test');
    assert.equal(await second.evaluate(async()=>{
      const ref=firebase.firestore().collection('taskareVaults').doc(fbUser.uid);
      return (await ref.collection('history').doc(todayKey()).get()).data().rev;
    }),1);
    assert.deepEqual(await second.evaluate(async()=>{
      db.updatedAt=Date.now()+172800000;
      db.notes['2026-01-02']='desktop';
      persistLocal();
      await TaskareVault.sync();
      return [syncStatus,db.tasks[0].id];
    }),['synced','one']);
    await host.waitForFunction(()=>db.notes['2026-01-02']==='desktop' && db.tasks[0]?.id==='one');
    const upgrade=await host.evaluate(async()=>{
      const ref=firebase.firestore().collection('taskareVaults').doc(fbUser.uid);
      const levels=[];
      for(const n of [10,640000,770000,860000]) {
        db.notes['2026-01-03']='x'.repeat(n);
        renderSyncCard();
        levels.push(document.querySelector('.vault-capacity').dataset.level);
      }
      db.notes['2026-01-03']='星🌸'.repeat(140000);
      persistLocal();
      const show=HTMLDialogElement.prototype.showModal;
      HTMLDialogElement.prototype.showModal=function(){
        show.call(this);
        this.querySelector('[data-choice=local]').click();
      };
      try { await TaskareVault.sync(true,true); } finally { HTMLDialogElement.prototype.showModal=show; }
      const header=(await ref.get()).data();
      return [levels,syncStatus,syncErrCode,header.format,header.count,(await ref.collection('cycles').get()).size];
    });
    assert.deepEqual(upgrade,[['0','70','85','95'],'synced','',2,2,3]);
    await second.waitForFunction(()=>syncStatus==='review');
    assert.equal(await second.evaluate(()=>db.notes['2026-01-03']),undefined);
    await second.evaluate(()=>{
      document.querySelector('#sync-body button').click();
    });
    await second.locator('[data-choice=local]').click();
    await second.waitForFunction(()=>syncStatus==='synced');
    assert.ok(await second.evaluate(()=>db.notes['2026-01-03']==='星🌸'.repeat(140000) && db.tasks[0].id==='one'));
    const archivedRev=await host.evaluate(async()=>{
      const ref=firebase.firestore().collection('taskareVaults').doc(fbUser.uid);
      const rev=(await ref.get()).data().rev;
      db.people=['Demo'];
      db.peopleProfiles={Demo:{nick:'initial'}};
      persistLocal();await TaskareVault.sync();
      return rev-1;
    });
    await second.waitForFunction(()=>db.peopleProfiles.Demo?.nick==='initial');
    await second.evaluate(()=>{
      window.prompts=[];
      flashToast=s=>prompts.push(s);
      openPerson('Demo');
    });
    await second.locator('.prof-edit-mini').click();
    const realName=second.getByLabel('本名（任意）',{exact:true});
    await realName.fill('phone');
    assert.ok(await second.evaluate(()=>JSON.parse(localStorage.getItem('nest.task-calendar.v3')).db.peopleProfiles.Demo.realName==='phone'));
    await host.evaluate(async()=>{
      db.peopleProfiles.Demo.nick='computer';
      persistLocal();await TaskareVault.sync();
    });
    await second.waitForFunction(()=>syncStatus==='editing');
    await realName.blur();
    await second.waitForFunction(()=>syncStatus==='synced' && db.peopleProfiles.Demo.nick==='computer');
    await host.waitForFunction(()=>db.peopleProfiles.Demo.realName==='phone');
    assert.deepEqual(await second.evaluate(()=>[db.peopleProfiles.Demo.realName,prompts.length]),['phone',0]);
    await second.evaluate(()=>{TaskareVault.stop();renderSyncCard();});
    for(const action of ['open','legacy']) {
      await second.evaluate(()=>Array.from(document.querySelectorAll('#sync-body button')).find(b=>b.textContent==='クラウドの控えを確認').click());
      await second.locator('[data-choice='+action+']').click();
      await second.locator('[data-choice=merge]').waitFor();
      await second.keyboard.press('Escape');
      assert.ok(await second.evaluate(()=>db.notes['2026-01-03']==='星🌸'.repeat(140000)));
    }
    await second.evaluate(()=>{db.settings.syncEnabled=false;});
    assert.deepEqual(await host.evaluate(async()=>{
      const ref=firebase.firestore().collection('taskareVaults').doc(fbUser.uid);
      const head=(await ref.get()).data();
      const part=ref.collection('parts').doc('0');
      const attempts=[ref.set({rev:head.rev+1,body:'{}',at:1}),part.set({rev:head.rev,body:'x'}),part.delete()];
      return Promise.all(attempts.map(p=>p.then(()=>true,e=>e.code)));
    }),Array(3).fill(deny));
    assert.deepEqual(await host.evaluate(async archivedRev=>{
      const ref=firebase.firestore().collection('taskareVaults').doc(fbUser.uid);
      TaskareVault.stop();
      const before=(await ref.get()).data().rev;
      db.notes['2026-01-04']='a'.repeat(800000);
      persistLocal();
      await TaskareVault.sync();
      const stopped=syncStatus==='error' && (await ref.get()).data().rev===before;
      delete db.notes['2026-01-04'];
      const first=todayKey();
      const counts=[];
      for(const n of [0,1,7,28,365,371]) {
        const day=new Date(Date.parse(first)+n*86400000).toISOString().slice(0,10);
        TaskareVault.stop();
        todayKey=()=>day;
        db.notes['2026-01-05']=String(n);
        persistLocal();
        await TaskareVault.sync();
        if(syncStatus!=='synced') throw Error(n+' '+syncStatus+' '+syncErrCode);
        const docs=(await ref.collection('cycles').get()).docs;
        counts.push(docs.length);
        if(n===0 && docs.some(d=>d.data().rev!==archivedRev)) throw Error('same day overwrite');
      }
      const latest=(await ref.collection('cycles').get()).docs.find(d=>d.data().day===todayKey());
      const parts=await Promise.all(['0','1'].map(i=>latest.ref.collection('parts').doc(i).get()));
      const archived=JSON.parse(parts.map(p=>p.data().body).join(''));
      return [stopped,counts[0],counts[1]>=4,counts.every(c=>c<=23),archived.notes['2026-01-05'],(await ref.collection('history').doc(first).get()).data().rev];
    },archivedRev),[true,3,true,true,'365',1]);
    assert.deepEqual(await host.evaluate(async()=>{
      const ref=firebase.firestore().collection('taskareVaults').doc(fbUser.uid);
      const head=(await ref.get()).data();
      const batch=firebase.firestore().batch();
      batch.set(ref,{...head,rev:head.rev+1});
      for(const id of ['0','1']) batch.set(ref.collection('parts').doc(id),{rev:head.rev+1,body:'x'});
      await batch.commit();
      await TaskareVault.sync();
      return [syncStatus,syncErrCode.includes('分割データ'),db.tasks[0].id,db.notes['2026-01-05']];
    }),['error',true,'one','371']);
    assert.deepEqual(errors,[]);
    console.log('PASS emulator: owner sync across contexts, unauthenticated/cross-owner denial, immutable archive, stale revision');
  } finally {
    if(browser) await browser.close();
    server.kill();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
