const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.TASKARE_BROWSER});
  try {
    const page = await browser.newPage({viewport:{width:375,height:812},hasTouch:true});
    page.setDefaultTimeout(3500);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route(/^https?:/, route => route.abort());
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await page.tap('.arrange-note .arrange-btn');
    await page.getByText('小さな習慣を続けたい',{exact:true}).tap();
    await page.tap('dialog input[value="month"]');
    assert.match(await page.innerText('.arrange-preview'),/ルーティン/);
    await page.tap('dialog .arrange-btn');
    await page.reload();
    assert.deepEqual(await page.evaluate(() => [ui.view,!!db.settings.hidden['nav:routines'],db.settings.hidden['nav:ledger']]),['month',false,true]);
    await page.evaluate(() => {
      db.peopleProfiles = {朝:{furigana:'あさ'}, 朝子:{realName:'森　朝子',nick:'あさこ'}, アサ:{}, 明日:{furigana:'はな あした'}, あさみ:{}, 朝美:{furigana:'あさみ',surname:'林',nick:'あさこ'}};
      db.tasks = [{id:'done',date:todayKey(),title:'test',done:true}];
      db.dayLogs[todayKey()] = {diary:'test'};
      persistLocal();
      document.querySelector('#settings-arrange').click();
    });
    await page.tap('.arrange-options input[type=checkbox]');
    await page.tap('dialog .arrange-btn');
    await page.reload();
    assert.deepEqual(await page.evaluate(() => [db.tasks.length,db.dayLogs[todayKey()].diary,!!document.querySelector('.arrange-note')]),[1,'test',false]);
    for (const type of ['task','event']) {
      await page.evaluate(type => openSheet('add',{type,dateKey:todayKey()}),type);
      await page.fill('#f-title','test');
      await page.fill('#f-who','あ');
      const names = () => page.locator('.who-suggest').evaluateAll(nodes=>nodes.map(n=>n.dataset.name).sort());
      assert.deepEqual(await names(),['朝子','あさみ','朝美'].sort());
      await page.fill('#f-who','あさ');
      assert.deepEqual(await names(),['朝','朝子','アサ','あさみ','朝美'].sort());
      await page.getByText('あさこ（森）',{exact:true}).last().tap();
      await page.tap('#sheet-save');
      assert.deepEqual(await page.evaluate(t=>db[t+'s'].at(-1).who,type),['朝子']);
    }
    await page.evaluate(() => {
      db.events.push({id:'next',date:toKey(addDays(new Date(),1)),title:'next',who:['future']});
      ui.screen='insights';
      renderAll();
    });
    const recap=await page.innerText('.recap');
    assert.match(recap,/1件のタスク/);
    assert.match(recap,/朝子さんと1回/);
    assert.doesNotMatch(recap,/future/);
    await page.setViewportSize({width:1280,height:800});
    await page.evaluate(()=>document.querySelector('#side-arrange').click());
    await page.tap('.arrange-options input[type=checkbox]');
    await page.evaluate(()=>localStorage.setItem('nest.task-calendar.v3','stale'));
    await page.tap('dialog .arrange-btn');
    assert.match(await page.innerText('.arrange-preview'),/保存できません/);
    assert.deepEqual(errors,[]);
    console.log('PASS v131 setup, retention, people, recap, stale storage');
  } finally { await browser.close(); }
})().catch(error=>{ console.error(error);process.exitCode=1; });
