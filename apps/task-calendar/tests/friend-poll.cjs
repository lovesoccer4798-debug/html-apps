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
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'taskare-poll-'));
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
    const [host,a,b,c]=await Promise.all([true,false,false,false].map(client));
    await host.click('#menu-open'); await host.click('#side-sched');
    await host.waitForSelector('.friend-start');
    async function issue(limit,multi) {
      await host.evaluate(()=> {
        ui.schedSlots=[1,3,4,5,6].map(n=>({key:toKey(addDays(new Date(),n)),startMin:db.events.length ? 1170 : 840,durMin:db.events.length ? 120 : 300}));
        renderAll();
      });
      await host.click('.friend-start');
      await host.getByLabel('予定名',{exact:true}).fill('読書会');
      await host.locator('.friend-dialog input[type=number]').fill(String(limit));
      await host.locator('.friend-dialog select').selectOption(multi?'multi':'single');
      await host.tap('.friend-dialog .cta');
      await host.waitForFunction(()=>document.querySelector('.friend-dialog input[readonly]')||document.querySelector('.friend-notice').textContent);
      assert.equal(await host.innerText('.friend-notice'),'');
      return (await host.inputValue('.friend-dialog input[readonly]')).split('#')[1];
    }
    const hash=await issue(2,true);
    await host.evaluate(() => { Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      writeText: async value => { window.copied = value; }
    }}); });
    await host.getByText('案内文をコピー',{exact:true}).tap();
    const invitation = await host.evaluate(()=>window.copied);
    assert.ok(invitation.includes('読書会') && invitation.includes('#'+hash) && invitation.includes('19:00'));
    await host.getByText('リンクをコピー',{exact:true}).tap();
    assert.equal(await host.evaluate(()=>window.copied),await host.inputValue('.friend-dialog input[readonly]'));
    await host.evaluate(()=>{ navigator.clipboard.writeText = async () => {throw new Error('denied');}; });
    await host.getByText('案内文をコピー',{exact:true}).tap();
    assert.equal(await host.inputValue('.friend-preview textarea'),invitation);
    assert.equal(await host.locator('.friend-preview textarea').isVisible(),true);
    await host.tap('.friend-back');
    assert.equal(await host.inputValue('.friend-dialog input[maxlength="60"]'),'読書会');
    assert.equal(await host.inputValue('.friend-dialog input[type=number]'),'2');
    await host.getByText('読書会　›',{exact:true}).tap();
    await host.waitForSelector('.friend-dialog input[readonly]');
    async function join(page,code,name) {
      await page.evaluate(h=>{location.hash=h;},code);
      await page.locator('.friend-dialog input[maxlength="30"]').fill(name);
    }
    await Promise.all([join(a,hash,'A'),join(b,hash,'B'),join(c,hash,'C')]);
    for (const page of [a,b]) await page.locator('.friend-choice input').first().check();
    await a.locator('.friend-choice input').nth(2).check();
    await a.locator('.friend-dialog textarea').fill('19時まで参加 <test>');
    await a.locator('.friend-dialog').screenshot({path:'/tmp/friend-guest118.png'});
    await Promise.all([a,b].map(page=>page.click('.friend-dialog .cta')));
    await Promise.all([a,b].map(page=>page.getByText('回答を送信しました。',{exact:true}).waitFor()));
    await c.locator('.friend-choice input').last().check();
    await c.click('.friend-dialog .cta');
    await c.getByText('募集人数に達しました。',{exact:true}).waitFor();
    await host.getByText('回答を更新',{exact:true}).click();
    await host.getByText('全員OK',{exact:true}).waitFor();
    assert.equal(await host.locator('.friend-results td.yes').count(),3);
    assert.equal(await host.innerText('.friend-note span'),'19時まで参加 <test>');
    assert.equal(await host.evaluate(()=>db.events.length),0);
    await host.locator('.friend-dialog').screenshot({path:'/tmp/friend-results118.png'});
    await host.locator('.friend-dialog select').selectOption('0');
    await host.click('.friend-dialog .cta');
    await host.waitForFunction(()=>db.events.length===1);
    assert.equal(await host.evaluate(()=>db.events[0].time),'14:00');
    assert.equal(await host.evaluate(()=>db.events[0].timeEnd),'19:00');
    await a.getByText('回答を更新',{exact:true}).click();
    await a.locator('.friend-content strong.match').waitFor();
    await host.click('.friend-dismiss');
    const second=await issue(15,false);
    await join(c,second,'C');
    const choices=c.locator('.friend-choice input[type=radio]');
    await choices.first().check(); await choices.last().check();
    assert.equal(await c.locator('.friend-choice input:checked').count(),1);
    await c.click('.friend-dialog .cta');
    await c.getByText('回答を送信しました。',{exact:true}).waitFor();
    await join(a,second,'Ｃ');
    await a.locator('.friend-choice input').last().check();
    await a.click('.friend-dialog .cta');
    await a.locator('.friend-notice').filter({hasText:'回答済み'}).waitFor();
    await host.click('.friend-dialog .cta');
    await host.locator('.friend-hint').filter({hasText:'受付終了'}).waitFor();
    await a.locator('.friend-dialog input[maxlength="30"]').fill('D');
    await a.click('.friend-dialog .cta');
    await a.locator('.friend-notice').filter({hasText:'終了'}).waitFor();
    assert.equal(await host.evaluate(()=>db.events.length),1);
    await host.tap('.friend-dismiss');
    await host.tap('.friend-start');
    await host.tap('.friend-dialog .cta');
    await host.locator('.friend-notice').filter({hasText:'予定名を入力'}).waitFor();
    await host.fill('.friend-dialog input[maxlength="60"]','通信待ち');
    await host.evaluate(() => {
      const store = firebase.firestore();
      const batch = store.batch.bind(store);
      store.batch = () => {
        const b = batch(), commit = b.commit.bind(b);
        b.commit = () => new Promise(resolve => { window.releasePoll = () => resolve(commit()); });
        return b;
      };
    });
    await host.tap('.friend-dialog .cta');
    await host.getByText('発行中…',{exact:true}).waitFor();
    await host.tap('.friend-dismiss');
    await host.tap('.friend-start');
    assert.ok(await host.locator('.friend-dialog .cta').isDisabled());
    await host.evaluate(()=>window.releasePoll());
    await host.waitForSelector('.friend-dialog input[readonly]');
    assert.equal(await host.evaluate(()=>db.settings.friendPolls.length),3);
    const profileCode = await host.evaluate(async () => {
      ui.personName = 'テスト';
      await issueProfileRequest(ui.personName);
      return profileRequestLocalList()[0].code;
    });
    await b.evaluate(async code => {
      const doc = profileRequestDocRef(code);
      const data = (await doc.get()).data();
      const keys = data.questions.map(q=>q.key);
      const answers = {birthday:'12/20',bloodType:'B型',mbti:'INFP',loveMbti:'テスト',secretCrush:'秘密'};
      if (!Object.keys(answers).every(k=>keys.includes(k))) throw Error('missing guest field');
      await doc.update({responses:firebase.firestore.FieldValue.arrayUnion({id:'fixture',answers,submittedAt:Date.now()}),updatedAt:Date.now()});
    },profileCode);
    await host.waitForFunction(()=>personProfile('テスト')._guestbook?.[0]?.answers.loveMbti === 'テスト');
    assert.deepEqual(errors,[]);
    console.log('PASS issue, copy, manual fallback, back, history, Firestore rules, simultaneous votes, multiple/single, full, duplicate, 15 seats, close, calendar');
  } catch(e) {
    console.log(errors,log.slice(-300));
    if(browser) for(const context of browser.contexts()) for(const page of context.pages()) console.log((await page.locator('.friend-dialog').textContent({timeout:500}).catch(()=>''))?.slice(-150));
    throw e;
  } finally {
    if(browser) await browser.close();
    server.kill();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
