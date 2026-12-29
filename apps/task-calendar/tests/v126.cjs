const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.TASKARE_BROWSER});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route(/^https?:/,r=>r.abort());
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    page.setDefaultTimeout(4500);
    await page.locator('#tc-splash').waitFor({state:'hidden'});
    const dir=fs.mkdtempSync('/tmp/taskare-stars-');
    console.log(dir);
    const shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
    const frame=()=>page.evaluate(()=>document.querySelector('.star-field').toDataURL());
    await page.evaluate(()=>{
      db.tasks=[{id:'test',title:'星の図鑑を読む',date:todayKey(),minutes:25}];
      ui.view='day';renderAll();renderTimerStyleList();
    });
    assert.equal(await page.locator('.timer-group').count(),6);
    assert.equal(await page.locator('.timer-group button').count(),31);
    for(const id of ['sidereal','velvet','firefly','mimosa','iris']){
      for(const theme of ['light','dark']){
        await page.evaluate(({id,theme})=>{
          Object.assign(db.settings,{palette:id,theme});applyTheme();applyPalette();renderAll();
        },{id,theme});
        await page.waitForTimeout(140);
        assert.equal(await page.locator('canvas.star-field').count(),1);
        const before=await frame();
        await shot(id+theme);
        await page.waitForTimeout(130);
        assert.ok(before!==await frame());
      }
    }
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForTimeout(120);
    const frozen=await frame();
    await page.waitForTimeout(150);
    assert.ok(frozen===await frame());
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.evaluate(()=>{
      startTimer(itemsFor(todayKey()).find(it=>it.ref.id==='test'));
      db.running.endAt-=480000;
    });
    for(const id of await page.evaluate(()=>SystemTimers.styles.map(t=>t.id))){
      await page.evaluate(id=>{db.settings.timerStyle=id;buildFocusArt();updateTimerUI();},id);
      assert.equal(await page.textContent('.sys-face .fa-time'),await page.textContent('#focus-time'));
      const state=await page.evaluate(()=>{
        const bar=document.querySelector('.sys-level,.sys-progress');
        const read=()=>getComputedStyle(bar)[bar.matches('.sys-level')?'clipPath':'strokeDasharray'];
        updateFocusArt(1,'25:00');const full=read();
        updateFocusArt(.5,'12:30');const half=read();
        updateFocusArt(0,'00:00');const empty=read();
        updateTimerUI();
        return [full,half,empty];
      });
      assert.equal(new Set(state).size,3,id);
      await shot(id);
    }
    for(const id of ['polaris','petal','ember']){
      await page.evaluate(id=>{db.settings.timerStyle=id;buildFocusArt();updateTimerUI();},id);
      await page.waitForTimeout(200);
      await shot(id);
      assert.equal(await page.locator('#focus canvas.star-field').count(),1);
      assert.equal(await page.textContent('#focus-art .fa-time'),await page.textContent('#focus-time'));
      await page.evaluate(()=>{pauseTimer(); updateTimerUI();});
      await page.waitForTimeout(80);
      const paused=await frame();
      await page.waitForTimeout(180);
      assert.ok(paused===await frame());
      await page.evaluate(()=>{resumeTimer();updateTimerUI();});
    }
    await page.evaluate(()=>{stopTimer();db.settings.palette='';applyPalette();});
    assert.equal(await page.locator('canvas.star-field').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS 5 palettes, both modes, motion, reduced motion, timer categories, pause, cleanup');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
