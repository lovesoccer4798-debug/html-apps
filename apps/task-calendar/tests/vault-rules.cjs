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
  fs.writeFileSync(path.join(tmp,'test.rules'),rules);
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
        firebase.firestore().useEmulator('127.0.0.1',port,owner?{mockUserToken:{sub:'test-owner'}}:{});
        fbReady=true;
        if(owner) fbUser={uid:'test-owner'};
        db.settings.syncEnabled=false;
      },{owner,port});
      return page;
    }
    const [host,guest,second]=await Promise.all([true,false,true].map(client));
    const start=async (p,seed)=>p.evaluate(async seed=>{
      db.settings.syncEnabled=true;
      db.settings.syncUser={email:'test@example.invalid'};
      if(seed) db.tasks=[{id:'one',title:'test'}];
      persistLocal();
      await TaskareVault.sync();
      const before=syncStatus;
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
    assert.deepEqual(errors,[]);
    console.log('PASS emulator: owner sync across contexts, unauthenticated/cross-owner denial, immutable archive, stale revision');
  } finally {
    if(browser) await browser.close();
    server.kill();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
