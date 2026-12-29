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
      db.events=[{id:'test',title:'朝の散歩',date:todayKey(),time:'08:00',timeEnd:'09:00'}];
      db.settings.theme='light'; applyTheme(); setScreen('settings');
    });
    await page.tap('#design-open');
    await page.tap('[data-setting="palette"]');
    await page.locator('#design-categories button').filter({hasText:'デザインシステム'}).tap();
    const cards=page.locator('#palette-grid .palette-card:visible');
    assert.equal(await cards.count(),10);
    assert.equal(await cards.locator('.ds-pair span').count(),20);
    if (process.env.SHOTS) await page.screenshot({path:'/tmp/ds137.png'});
    for (let i=0;i<10;i++) {
      await cards.nth(i).click();
      assert.equal(await page.getAttribute('html','data-system'),await cards.nth(i).getAttribute('data-material'));
    }
    await page.tap('#design-done');
    await page.reload();
    await page.locator('#tc-splash').waitFor({state:'hidden'});
    await page.locator('#tc-splash').waitFor({state:'hidden'});
    assert.equal(await page.getAttribute('html','data-system'),'primer');
    const ids=await page.evaluate(()=>SystemPalettes.palettes.map(p=>p.id));
    for(const width of [375,1280]) {
      await page.setViewportSize({width,height:812});
      for(const id of ids) {
        const seen=new Set();
        for(const theme of ['light','dark']) {
          const result=await page.evaluate(({id,theme})=>{
            Object.assign(db.settings,{theme,palette:id}); applyPalette(); applyTheme(); ui.view='day'; setScreen('cal');
            const root=document.documentElement;
            return [getComputedStyle(root).backgroundColor,getComputedStyle(document.body,'::before').backgroundImage,root.scrollWidth<=innerWidth];
          },{id,theme});
          assert.notEqual(result[1],'none',id);
          assert.ok(result[2],id);
          seen.add(result[0]);
          if (process.env.SHOTS && width===375) await page.screenshot({path:'/tmp/ds137-'+id+'-'+theme+'.png',animations:'disabled'});
        }
        assert.equal(seen.size,2,id);
      }
    }
    await page.evaluate(()=>{db.settings.palette='aquarium'; applyPalette();});
    assert.equal(await page.getAttribute('html','data-system'),null);
    assert.deepEqual(errors,[]);
    console.log('PASS v137 10 previews, selection, persistence, 40 layouts, reset');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
