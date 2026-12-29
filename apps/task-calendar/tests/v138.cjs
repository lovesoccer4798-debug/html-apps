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
    await page.evaluate(()=>{
      Object.assign(db.settings,{theme:'light',styleVariant:'crisp',palette:'four-color',monthStyle:'timetree'});
      db.events=[{id:'sample',date:todayKey(),title:'散歩',time:'08:00'}];
      applyTheme();applyPalette();setScreen('settings');
    });
    await page.tap('#design-open');
    await page.tap('[data-setting=palette]');
    const style=()=>page.getAttribute('html','data-style');
    assert.equal(await style(),'crisp');
    await page.tap('#system-ui');
    assert.equal(await style(),'system');
    if(process.env.SHOTS) await page.screenshot({path:'/tmp/ui138.png'});
    await page.tap('#design-back');
    await page.tap('[data-setting=styleVariant]');
    await page.tap('#system-ui');
    assert.equal(await style(),'crisp');
    await page.tap('#system-ui');
    await page.tap('[data-style-opt=square]');
    assert.equal(await style(),'square');
    await page.tap('#system-ui');
    await page.tap('#design-back');
    await page.tap('#design-save');
    await page.fill('#design-name','四色');
    await page.tap('#design-form [type=submit]');
    assert.equal(await page.evaluate(()=>db.settings.designFavorites[0].look.systemUI),true);
    await page.tap('#design-done');
    await page.reload();
    await page.waitForSelector('#tc-splash',{state:'hidden'});
    assert.equal(await style(),'system');
    const ids=await page.evaluate(()=>SystemPalettes.palettes.map(p=>p.id));
    assert.equal(ids.length,11);
    for (const id of ids) for(const theme of ['light','dark']) {
      const geometry=await page.evaluate(({id,theme})=>{
        Object.assign(db.settings,{palette:id,theme});
        applyPalette();applyTheme();ui.view='month';setScreen('cal');
        const root=document.documentElement;
        return [getComputedStyle(document.querySelector('.mo-cell')).borderTopLeftRadius,
          getComputedStyle(root).getPropertyValue('--ui-cell').trim(),
          document.querySelector('#scr-cal').scrollWidth<=innerWidth];
      },{id,theme});
      assert.equal(geometry[0],geometry[1],id);
      assert.ok(geometry[2],id);
      if (process.env.SHOTS && ['four-color','carbon','liquid'].includes(id)) await page.screenshot({path:'/tmp/ui138-'+id+theme+'.png',animations:'disabled'});
    }
    await page.evaluate(()=>{db.settings.palette='aquarium';applyPalette();});
    assert.equal(await style(),'square');
    await page.evaluate(()=>{db.settings.palette='liquid';applyPalette();});
    assert.equal(await style(),'system');
    assert.deepEqual(errors,[]);
    console.log('PASS v138 UI toggles, favorites, reload, 11 day/night shapes, fallback');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
