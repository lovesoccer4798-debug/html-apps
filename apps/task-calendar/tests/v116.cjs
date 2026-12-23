const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.TASKARE_BROWSER });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, reducedMotion: 'reduce' });
    await context.route(/^https?:/, (route) => route.abort());
    const page = await context.newPage(), errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href);
    await page.locator('#tc-splash').waitFor({ state: 'hidden' });
    page.setDefaultTimeout(3500);
    page.on('pageerror', e => console.log(e.message));
    const click = s => page.click(s);
    const shot = async name => { await page.waitForTimeout(250); return page.screenshot({ path: '/tmp/wardrobe-' + name + '.png', animations: 'disabled', scale: 'css' }); };
    const panel = key => click('[data-setting="' + key + '"]');
    const back = () => click('#design-back');
    const open = async () => { await page.evaluate(() => setScreen('settings')); await click('#design-open'); };
    await page.evaluate(() => {
      db.tasks = [{id:'a',title:'読書',date:todayKey(),time:'08:00',minutes:30,done:true,subs:[{id:'s',title:'一章',done:true}]}];
      db.events = [{id:'b',title:'朝の散歩',time:'09:00',date:todayKey()}];
      Object.assign(db.settings,{palette:'aquarium',theme:'dark',monthStyle:'timetree'});
      applyPalette(); applyTheme(); ui.view='month'; setScreen('cal');
    });
    await page.locator('.mo-chip').filter({hasText:'読書'}).tap();
    await click('#detail-copy');
    await click('#copy-next');
    await click('#copy-days button');
    await click('#copy-apply');
    const t = await page.evaluate(() => db.tasks.at(-1));
    assert.deepEqual([t.title,t.minutes,t.done,t.subs[0].title,t.subs[0].done],['読書',30,false,'一章',false]);
    assert.equal(await page.evaluate(() => db.events.length),1);
    await click('#toast-undo');
    assert.equal(await page.evaluate(() => db.tasks.length),1);
    await page.evaluate(() => setScreen('settings'));
    await shot('photo116');
    await open(); await panel('navStyle');
    for (const nav of ['formal','line','glass']) {
      await click('[data-nav-choice="'+nav+'"]');
      assert.equal(await page.getAttribute('html','data-nav'),nav);
    }
    await shot('nav116');
    await click('#design-done');
    const fails = await page.evaluate(() => {
      const fail = [];
      for (const palette of ['aquarium','woodland','cosmos','gallery','collage']) {
        db.settings.palette=palette; applyPalette();
        for (const theme of ['light','dark']) {
          db.settings.theme=theme; applyTheme();
          for (const monthStyle of ['dots','schedule','timetree']) {
            db.settings.monthStyle=monthStyle; ui.view='month'; setScreen('cal');
            for (const s of ['.mo-head','.preview-head','.settings-cat']) {
              const node=document.querySelector(s);
              if (!node || getComputedStyle(node).backgroundColor!=='rgba(0, 0, 0, 0)') fail.push([palette,s]);
            }
          }
        }
      }
      return fail;
    });
    assert.deepEqual(fails,[]);
    await page.evaluate(() => { db.settings.palette='woodland'; applyPalette(); });
    await shot('forest116');
    await open(); await panel('palette'); await page.locator('#design-categories button').filter({hasText:'すりガラス'}).click();
    await click('[data-material="waterglass"]'); await click('#design-done');
    for (const theme of ['light','dark']) {
      const gradients = [];
      for (const accent of ['blue','pink']) {
        gradients.push(await page.evaluate(({theme,accent}) => {
          Object.assign(db.settings,{theme,accent}); applyTheme(); ui.view='day'; setScreen('cal'); scrollTo(0,0);
          return getComputedStyle(document.querySelector('.tl .item')).backgroundImage;
        },{theme,accent}));
        if (accent==='blue') await shot('water116-'+theme);
      }
      assert.notEqual(...gradients);
    }
    const swipe = page.locator('.tl .swipe-content').first();
    const rect = await swipe.boundingBox();
    const reveal = () => page.locator('.tl .swipe-actions').first().evaluate(node => getComputedStyle(node).clipPath);
    assert.match(await reveal(),/100%/);
    await page.mouse.move(rect.x+rect.width-10,rect.y+20);
    await page.mouse.down(); await page.mouse.move(rect.x+15,rect.y+20); await page.mouse.up();
    await page.waitForTimeout(300);
    assert.match(await reveal(),/144px/);
    assert.deepEqual(errors,[]);
    console.log('PASS task copy, reset, undo, photo headings, nav options and accent glass');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
