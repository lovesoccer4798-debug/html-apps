const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

(async () => {
  const browser=await chromium.launch({executablePath:process.env.TASKARE_BROWSER});
  try {
    const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route(/^https?:/,r=>r.abort());
    page.setDefaultTimeout(5000);
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await page.locator('#tc-splash').waitFor({state:'hidden'});
    const diary='テスト🌸\n'+ '文'.repeat(5100);
    await page.evaluate(diary=>{
      db.dayLogs[todayKey()]=diary;
      db.dayLogs[TaskareReminders.add(todayKey(),-7)]='out of range';
      db.notes[todayKey()]='hidden';
      db.settings.notion.secret='omit';
      db.anniversaries=[{id:'sample',title:'テスト'.repeat(10)+'\nATTENDEE:x',date:TaskareReminders.add(todayKey(),6),repeat:'once',reminders:[2,3]}];
      ui.screen='settings';renderAll();
    },diary);
    async function download(label,id) {
      await page.locator('.acc-head').filter({hasText:label}).tap();
      await page.tap('#'+id);
      const event=page.waitForEvent('download');
      await page.tap('dialog[open] .cta');
      const file=await event;
      const text=fs.readFileSync(await file.path(),'utf8');
      await page.keyboard.press('Escape');
      return text;
    }
    const text=await download('Notion連携','journal-file');
    assert.equal(text,(await page.evaluate(()=>todayKey()))+'\n【日記】\n'+diary);
    const ics=await download('大切な日の通知','calendar-alerts');
    assert.equal(ics.match(/BEGIN:VALARM/g).length,2);
    assert.ok(!ics.includes('\nATTENDEE:'));
    assert.ok(ics.split('\r\n').every(x=>Buffer.byteLength(x)<=75));
    for (const n of [3,4]) assert.ok(ics.includes('DTSTART:'+await page.evaluate(n=>TaskareReminders.add(todayKey(),n).replaceAll('-',''),n)+'T000000Z'));
    assert.deepEqual(await page.evaluate(()=>{
      document.querySelector('#clock-option').click();
      db.running={title:'sample',mode:'countdown',totalMs:60000,endAt:Date.now()+60000};
      document.querySelector('#focus').hidden=false;
      updateTimerUI();
      const shown=!document.querySelector('#clock-start').hidden;
      db.running.paused=true;
      updateTimerUI();
      db.running=null;
      return [shown,document.querySelector('#clock-start').hidden];
    }),[true,true]);
    assert.deepEqual(await page.evaluate(async()=>{
      fbUser={uid:'owner'};
      db.sharedJoined=['DEMO'];
      const data={ownerUid:'owner',members:{},tasks:[],events:[{id:'first',title:'remote',date:todayKey()}]};
      ui.screen='cal';
      shApplyRemote('DEMO',data);
      db.events[0].title='local';
      persistLocal();
      const changed={...data,events:[{...data.events[0],title:'other'}]};
      await acceptSharedSnapshot('DEMO',data,()=>true);
      const kept=db.events[0].title;
      window.confirm=()=>false;
      await acceptSharedSnapshot('DEMO',changed,()=>true);
      return [kept,db.events[0].title,!!shSnap.DEMO];
    }),['local','local',false]);
    assert.deepEqual(errors,[]);
    console.log('PASS local diary scope, ICS dates and escaping, timer control, pending shared edits');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
