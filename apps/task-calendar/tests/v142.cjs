const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({executablePath:process.env.TASKARE_BROWSER});
  try {
    const page = await browser.newPage({viewport:{width:375,height:812},hasTouch:true});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route(/^https?:/,route=>route.abort());
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    page.setDefaultTimeout(4000);
    await page.locator('#tc-splash').waitFor({state:'hidden'});
    page.on('dialog',d=>d.accept());
    const keys=await page.evaluate(()=>{
      const keys=Array.from({length:8},(_,i)=>toKey(addDays(fromKey(todayKey()),i-6)));
      ui.cursor=fromKey(keys[2]); ui.screen='cal'; ui.view='month';
      db.settings.hidden={}; db.settings.monthHideRoutines=false;
      db.routines=[{id:'r1',title:'朝',periodStart:keys[0],periodEnd:keys[7]}];
      const base={routineId:'r1',title:'読む',repeat:'daily',startDate:keys[0],exDates:[]};
      db.tasks=[{...base,id:'t1',doneDates:{[keys[0]]:123},memoDates:{[keys[1]]:'memo'},
        diaryDates:{[keys[2]]:'diary'},subsDates:{[keys[3]]:[{done:true}]}},
        {...base,id:'t2',routineId:null},{...base,id:'t3',gcalId:'remote'}];
      db.events=[{...base,id:'e1',title:'集まり'}];
      save();renderAll();return keys;
    });
    async function choose(mode) {
      await page.tap('#month-select');
      await page.fill('.ms-range input:first-of-type >> nth=1',keys[7]);
      await page.locator('.ms-range input').first().fill(keys[0]);
      await page.selectOption('.ms-mode',mode);
    }
    await choose('past');
    const boxes=page.locator('.month-picker input[type=checkbox]');
    assert.equal(await boxes.count(),2);
    assert.equal(await boxes.first().isChecked(),true);
    await page.tap('.month-picker .cta');
    await page.waitForSelector('#toast-undo');
    assert.deepEqual(await page.evaluate(()=>[...db.tasks,...db.events].map(x=>x.exDates)),[keys.slice(4,6),[],[],[]]);
    await page.tap('#toast-undo');
    assert.deepEqual(await page.evaluate(()=>db.tasks[0].exDates),[]);
    await choose('routine');
    await page.locator('button.ms-row').filter({hasText:'集まり'}).tap();
    await boxes.first().check(); await boxes.last().check();
    await page.tap('.month-picker .cta'); await page.waitForSelector('#toast-undo');
    assert.deepEqual(await page.evaluate(()=>db.events[0].exDates),[keys[0],keys[7]]);
    await choose('past');
    await page.evaluate(key=>db.tasks[0].doneDates[key]=456,keys[4]);
    await page.tap('.month-picker .cta');
    await page.getByText(/選び直してください/).waitFor();
    assert.equal(await boxes.count(),1);
    await page.evaluate(()=>{TaskareVault.protect=async()=>{throw Error('full');};});
    await page.tap('.month-picker .cta');
    await page.getByText(/控えを作成できません/).waitFor();
    assert.deepEqual(await page.evaluate(()=>db.tasks[0].exDates),[]);
    await page.evaluate(()=>localStorage.setItem('taskare-buddy-v1',JSON.stringify({enabled:true})));
    await page.reload();
    await page.locator('#tc-splash').waitFor({state:'hidden'});
    const launcher=page.locator('.buddy-launcher');
    const cd=await page.context().newCDPSession(page);
    async function pinch(start,end) {
      const rect=await launcher.boundingBox(),x=rect.x+rect.width/2,y=rect.y+rect.height/2;
      const touch=(type,d)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:d?[{x:x-d,y,id:1},{x:x+d,y,id:2}]:[]});
      await touch('touchStart',start);await touch('touchMove',end);await touch('touchEnd',0);
      assert.equal(await page.locator('.buddy-dialog').isVisible(),false);
      return Math.round((await launcher.boundingBox()).width);
    }
    assert.equal(await pinch(10,28),86);
    assert.equal(await pinch(28,10),58);
    await page.reload(); await page.locator('#tc-splash').waitFor({state:'hidden'});
    assert.equal(Math.round((await launcher.boundingBox()).width),58);
    await launcher.tap(); await page.locator('.buddy-dialog').waitFor();
    assert.deepEqual(errors,[]);
    console.log('PASS routine date selection, protected days, undo, stale edits, failed backup, Buddy pinch, reload and tap');
  } finally { await browser.close(); }
})();
