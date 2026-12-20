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
    const checks = await page.evaluate(() => {
      db.calendars.push({id:'second',name:'仕事',color:'blue'});
      const failed = [];
      for (const view of ['day','month']) {
        ui.view = view; setScreen('cal');
        for (const p of PALETTES) for (const theme of ['light','dark']) {
          Object.assign(db.settings,{palette:p.id,theme}); applyPalette(); applyTheme();
          for (const node of document.querySelectorAll('.screen > .appbar,.cal-chips')) {
            const c = getComputedStyle(node);
            if (c.backgroundColor !== 'rgba(0, 0, 0, 0)' || c.backgroundImage !== 'none' || c.backdropFilter !== 'none') failed.push([p.id,theme,node.parentNode.id]);
          }
        }
      }
      return failed;
    });
    assert.deepEqual(checks,[]);
    await page.evaluate(() => {
      Object.assign(db.settings,{palette:'aquarium',theme:'dark',monthStyle:'timetree'});
      applyPalette(); applyTheme(); setScreen('cal');
    });
    await shot('cal117');
    await page.evaluate(() => scrollTo(0,110));
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.cal-chips')).backdropFilter.includes('blur'));
    for (const stickyHeader of ['min','off']) {
      const filters = await page.evaluate(mode => {
        db.settings.stickyHeader = mode; applyStickyHeader();
        return ['.appbar','.appbar-top','.cal-chips'].map(s => {
          const node = document.querySelector('#scr-cal '+s);
          for (const transition of node.getAnimations()) if (transition.transitionProperty === 'backdrop-filter') transition.finish();
          return getComputedStyle(node).backdropFilter;
        });
      },stickyHeader);
      assert.deepEqual(filters, ['none',stickyHeader === 'min' ? 'blur(20px) saturate(1.2)' : 'none','none']);
    }
    await page.evaluate(() => { db.settings.stickyHeader = 'on'; applyStickyHeader(); scrollTo(0,0); setScreen('settings'); });
    await shot('settings117');
    await open(); await panel('navStyle');
    await click('[data-nav-choice=glass]');
    const sets = new Set();
    for (const style of ['standard','minimal','round','geo','solid']) {
      await click('[data-icons='+style+']');
      assert.equal(await page.locator('#bottomnav button svg').count(),9);
      sets.add(await page.locator('#bottomnav svg').first().innerHTML());
      assert.equal(await page.getAttribute('html','data-nav'),'glass');
    }
    assert.equal(sets.size,5);
    await page.locator('#nav-icons').screenshot({path:'/tmp/wardrobe-icons117.png',scale:'css'});
    await back(); await click('#design-save'); await page.fill('#design-name','試験'); await click('#design-form [type=submit]');
    await panel('navStyle'); await click('[data-icons=minimal]'); await back();
    await click('#design-favorites button:first-child'); await click('#design-done');
    assert.equal(await page.getAttribute('#bottomnav svg','fill'),'currentColor');
    await page.reload(); await page.locator('#tc-splash').waitFor({state:'hidden'});
    assert.equal(await page.getAttribute('#bottomnav svg','fill'),'currentColor');
    await page.evaluate(() => {
      const startDate = toKey(addDays(new Date(),-130)), yesterday = toKey(addDays(new Date(),-1));
      const end = toKey(addDays(new Date(),-100));
      db.settings.hidden = {};
      db.routines = [
        {id:'past',title:'春の読書',startDate,periodStart:startDate,periodEnd:end,targetPerWeek:1},
        {id:'y',title:'昨日まで',startDate,periodEnd:yesterday,type:'event'},
        {id:'now',title:'本日まで',startDate,periodEnd:todayKey()},
        {id:'free',title:'期限なし',startDate,pausedFrom:yesterday}
      ];
      db.tasks = [{id:'book',title:'読む',routineId:'past',repeat:'daily',startDate,doneDates:{[end]:10}}];
      db.settings.palette='waterglass'; applyPalette(); setScreen('routines'); scrollTo(0,0);
    });
    const titles = () => page.locator('.r-title').allTextContents();
    assert.deepEqual(await titles(),['本日まで','期限なし']);
    await click('#routine-status button:last-child');
    assert.deepEqual(await titles(),['昨日まで','春の読書']);
    await shot('ended117');
    await page.locator('.r-head').last().click();
    assert.equal(await page.locator('.r-history .rdot.done').count(),1);
    await page.locator('.r-actions [aria-label=編集]').last().click();
    await page.fill('#r-end',await page.evaluate(() => todayKey()));
    await click('#r-save');
    assert.deepEqual(await titles(),['春の読書','本日まで','期限なし']);
    assert.equal(await page.evaluate(() => Object.values(db.tasks.find(t=>t.id==='book').doneDates)[0]),10);
    await page.evaluate(() => { db.routines[2].periodEnd=toKey(addDays(new Date(),-1)); document.querySelector('#routines-body').dataset.day='old'; refreshRoutineDay(); });
    assert.deepEqual(await titles(),['春の読書','期限なし']);
    assert.deepEqual(errors,[]);
    console.log('PASS 36 palettes day/night, transparent headers + filters, sticky blur, five icon sets + favorites, archive dates, history and extension');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
