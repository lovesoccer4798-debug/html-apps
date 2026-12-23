const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const fs = require('node:fs');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.TASKARE_BROWSER});
  try {
    const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true});
    page.setDefaultTimeout(4500);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route(/^https?:/,r=>r.abort());
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    const dir=fs.mkdtempSync('/tmp/taskare-daylight-');
    console.log(dir);
    await page.locator('#tc-splash').waitFor({state:'hidden'});
    await page.evaluate(()=>{
      db.tasks=[{id:'a',date:todayKey(),done:true,title:'sample'}];
      Object.assign(db.settings,{theme:'light',palette:'cosmos'});
      applyTheme();applyPalette();renderAll();
    });
    await page.screenshot({path:dir+'/atlas.png'});
    await page.evaluate(()=>openSidebar());
    await page.waitForTimeout(400);
    await page.screenshot({path:dir+'/sidebar.png'});
    await page.tap('#side-arrange');
    await page.keyboard.press('Escape');
    await page.evaluate(()=>{
      ui.screen='settings';renderAll();
      db.peopleProfiles={甲:{nick:'あかね',realName:'山田 茜'},乙:{nick:'あかね',surname:'石田'},'原（あかね）':{},赤根:{furigana:'あかね'}};
      openSheet('add',{type:'event',dateKey:todayKey()});
    });
    await page.fill('#f-title','sample');
    await page.focus('#f-who');
    const ime=await page.context().newCDPSession(page);
    await ime.send('Input.imeSetComposition',{text:'あ',selectionStart:1,selectionEnd:1});
    const labels=await page.locator('.who-suggest').allTextContents();
    assert.deepEqual(labels.sort(),['あかね（山田）','あかね（石田）','原（あかね）'].sort());
    await page.tap('.who-suggest[data-name="乙"]');
    await page.tap('#sheet-save');
    assert.deepEqual(await page.evaluate(()=>db.events.at(-1).who),['乙']);
    await page.evaluate(()=>{ui.screen='settings';renderAll();});
    await page.locator('.acc-head').filter({hasText:'振り返りの話し方'}).tap();
    for(const v of ['standard','kansai','osaka','tsugaru','hiroshima','hakata']) {
      await page.selectOption('#recap-voice',v);
      assert.equal(await page.innerText('#voice-preview'),await page.evaluate(()=>TaskareVoice.line[2]));
    }
    await page.reload();
    await page.evaluate(()=>{ui.screen='insights';renderAll();});
    assert.match(await page.innerText('.recap'),/守れとるね/);
    assert.deepEqual(await page.evaluate(()=>{
      const user={uid:'fake',email:'example@example.invalid'};
      preparePersonalSync(user);
      const first=db.settings.syncEnabled;
      fbUser=user;
      db.settings.syncUser={email:user.email};
      window.confirm=()=>false;
      renderSyncCard();
      document.querySelector('#sync-body .sync-toggle input').click();
      const cancel=db.settings.syncEnabled;
      db.settings.syncEnabled=true;
      preparePersonalSync(user);
      return [first,cancel,db.settings.syncEnabled];
    }),[false,false,true]);
    assert.deepEqual(errors,[]);
    console.log('PASS v132 sidebar, IME, nickname, voice preference, sync consent');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
