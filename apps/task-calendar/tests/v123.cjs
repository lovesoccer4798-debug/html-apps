const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({executablePath:process.env.TASKARE_BROWSER});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    await page.route(/^https?:/, r => r.abort());
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    page.setDefaultTimeout(4000);
    await page.locator('#tc-splash').waitFor({state:'hidden'});
    await page.evaluate(() => {
      ui.view='grid'; ui.gridDays=3; ui.schedMode=true; ui.schedDur=0; ui.schedMax=180;
      db.events=[{id:'busy',title:'予定',date:todayKey(),time:'14:30',timeEnd:'15:30'}];
      setScreen('cal');
    });
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      const r=$('.tg-col').getBoundingClientRect();
      scrollBy(0,r.top+r.height*10/24-360);
    });
    const b = await page.locator('.tg-col').first().boundingBox();
    const cdp = await page.context().newCDPSession(page);
    const slots = () => page.evaluate(() => ui.schedSlots.map(s=>[s.startMin,s.durMin]));
    const drag = async (part,minutes,cancel=false) => {
      const r=await page.locator('.tg-sched'+part).first().boundingBox();
      const x=r.x+r.width/2, y=r.y+r.height/2;
      const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
      await send('touchStart',[{x,y}]);
      if(minutes) await send('touchMove',[{x,y:y+minutes*b.height/1440}]);
      await send(cancel?'touchCancel':'touchEnd',[]);
      await page.waitForTimeout(45);
    };
    await page.touchscreen.tap(b.x+b.width/2, b.y+10*b.height/24+1);
    assert.deepEqual(await slots(),[[600,180]]);
    await drag(' .tg-h1',0);
    await drag(' .tg-h1',30);
    assert.deepEqual(await slots(),[[630,150]]);
    await drag(' .tg-h2',-15);
    assert.deepEqual(await slots(),[[630,135]]);
    await drag('',60);
    assert.deepEqual(await slots(),[[690,135]]);
    assert.match(await page.evaluate(()=>schedText()),/11:30〜13:45/);
    await page.screenshot({path:'/tmp/taskare-v123/slot.png'});
    await drag('',60);
    await drag('',-60,true);
    assert.deepEqual(await slots(),[[690,135]]);
    await drag(' .tg-h1',-90);
    assert.deepEqual(await slots(),[[645,180]]);
    await drag(' .tg-h2',-180);
    assert.deepEqual(await slots(),[[645,15]]);
    await drag(' .tg-h2',30);
    assert.deepEqual(await slots(),[[645,45]]);
    await drag('',0);
    assert.deepEqual(await slots(),[]);
    await page.evaluate(()=>{
      ui.schedSlots=[600,675,720,750,780].map(startMin=>({key:todayKey(),startMin,durMin:30}));
      renderAll();
    });
    await drag(' .tg-h2',90);
    assert.deepEqual((await slots())[0],[600,75]);
    await drag('',30);
    assert.deepEqual((await slots())[0],[600,75]);
    assert.equal((await slots()).length,5);
    await page.evaluate(()=>{ui.schedDur=60; renderAll();});
    assert.equal(await page.locator('.tg-sched .tg-handle').count(),0);
    await drag('',0);
    assert.equal((await slots()).length,4);
    assert.deepEqual(errors,[]);
    console.log('v123 touch OK');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e); process.exitCode=1;});
