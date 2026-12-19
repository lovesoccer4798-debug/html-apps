const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.TASKARE_BROWSER });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
    await context.route(/^https?:/, (r) => r.abort());
    const page = await context.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href);
    await page.locator('#tc-splash').waitFor({ state: 'hidden' });
    page.setDefaultTimeout(4000);
    const checks = await page.evaluate(() => {
      db.settings.monthStyle = 'timetree';
      ui.view = 'month'; setScreen('cal');
      const failures = [];
      for (const p of PALETTES) {
        const colors = [];
        for (const theme of ['light','dark']) {
          Object.assign(db.settings, {palette:p.id, theme});
          applyPalette(); applyTheme();
          const css = getComputedStyle(document.documentElement);
          colors.push(['--tc-bg','--tc-surface','--tc-ink'].map(k => css.getPropertyValue(k)));
          for (const styleVariant of ['round','square','crisp']) {
            db.settings.styleVariant = styleVariant; applyStyle();
            const cells = [...document.querySelectorAll('.mo-grid.timetree .mo-cell')];
            if (!cells.length || cells.some(cell => {
              const c = getComputedStyle(cell);
              return c.borderBottomWidth !== '1px' || c.borderBottomColor === 'rgba(0, 0, 0, 0)' || c.borderRadius !== '0px';
            })) failures.push([p.id,theme,styleVariant]);
          }
        }
        if (colors[0].some((v,i) => v === colors[1][i])) failures.push([p.id,colors]);
      }
      return failures;
    });
    assert.deepEqual(checks, []);
    await page.evaluate(() => {
      const yesterday = toKey(addDays(new Date(), -1));
      db.tasks = [{id:'t1',title:'連絡',date:yesterday}];
      db.events = [
        {id:'a',title:'鳥貴族｜夕食',date:yesterday,time:'18:00',timeEnd:'19:00',place:'駅前',who:['友人']},
        {id:'b',title:'鳥貴族｜夕食',date:toKey(addDays(new Date(),-4))},
        {id:'c',title:'連絡',date:todayKey()},
        {id:'d',title:'連絡',date:toKey(addDays(new Date(),1))},
        {id:'e',title:'読書会',repeat:'daily',startDate:toKey(addDays(new Date(),-2)),exDates:[yesterday]}
      ];
      setScreen('insights');
    });
    await page.click('.title-history summary');
    await page.waitForSelector('.title-history .place-group');
    assert.equal(await page.locator('.title-history .place-group').count(),2);
    await page.fill('.title-history .place-query','鳥貴');
    await page.click('.title-history .place-group');
    assert.match(await page.innerText('.title-history .place-total'),/2日・2件/);
    await page.click('.title-history .place-entry');
    assert.equal(await page.evaluate(() => ui.selectedItemId),await page.evaluate(() => 'a@'+db.events[0].date));
    await page.evaluate(() => openSheet('add',{type:'event',time:'17:00'}));
    await page.fill('#f-place','入力済み');
    await page.fill('#f-title','とり');
    assert.equal(await page.locator('.title-option').count(),0);
    await page.evaluate(() => document.querySelector('#f-title').dispatchEvent(new CompositionEvent('compositionupdate',{data:'とりき'})));
    await page.tap('.title-option');
    assert.equal(await page.inputValue('#f-title'),'鳥貴族｜夕食');
    assert.equal(await page.inputValue('#f-time'),'17:00');
    assert.equal(await page.inputValue('#f-place'),'入力済み');
    await page.evaluate(() => { closeSheet(); openSheet('add',{type:'task',dateKey:todayKey()}); });
    await page.fill('#f-title','とりき');
    await page.tap('.title-option');
    await page.click('#sheet-save');
    const task = await page.evaluate(() => db.tasks.at(-1));
    assert.equal(task.date,await page.evaluate(() => todayKey()));
    assert.deepEqual([task.title,task.place,task.who,task.time,task.timeEnd],['鳥貴族｜夕食','駅前',['友人'],'18:00','19:00']);
    assert.deepEqual(errors, []);
    console.log('PASS day/night and weekly rules');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
