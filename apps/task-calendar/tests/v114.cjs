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
    async function timePoint(hour) {
      // The calendar restores its scroll offset in the frame after rendering.
      return page.evaluate(async hour => {
        const painted = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        await painted();
        const col = document.querySelector('.tg-col');
        const lines = col.querySelectorAll('.tg-line');
        const top = i => lines[i-1].getBoundingClientRect().top;
        const step = top(2) - top(1);
        const y = () => top(Math.floor(hour)) + hour % 1 * step;
        scrollBy(0, y() - 500);
        await painted();
        const rect = col.getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: y() + 3, step };
      }, hour);
    }
    for (const size of ['small', 'medium', 'large']) {
      for (const hour of [14, 1, 21.5]) {
        await page.evaluate(size => {
          delete db.settings.hidden['view:grid']; db.settings.fontSize = size; applySize();
          ui.view = 'grid'; ui.schedMode = true; ui.schedDur = 60; ui.schedSlots = [];
          setScreen('cal');
        }, size);
        const point = await timePoint(hour);
        await page.touchscreen.tap(point.x, point.y);
        assert.equal(await page.evaluate(() => ui.schedSlots[0]?.startMin), hour * 60, size + ' ' + hour);
      }
    }
    await page.evaluate(() => {
      db.settings.fontSize = 'small'; applySize();
      ui.gridDays = 1; ui.schedMode = false; ui.schedSlots = []; renderAll();
    });
    const pos = await timePoint(14);
    await page.touchscreen.tap(pos.x, pos.y);
    const draft = page.locator('.tg-dlbl');
    assert.equal(await draft.innerText(), '14:00〜15:00');
    for (const target of ['.tg-h2','.tg-draft']) {
      const b = await page.locator(target).boundingBox();
      const x = b.x + b.width/2, y = b.y + b.height/2;
      await page.mouse.move(x,y); await page.mouse.down();
      await page.mouse.move(x,y+pos.step); await page.mouse.up();
    }
    assert.equal(await draft.innerText(), '15:00〜17:00');
    await page.evaluate(() => {
      db.settings.fontSize = 'large'; applySize();
      db.tasks = [{id:'r',date:todayKey(),title:'読書',time:'09:00',timeEnd:'09:30'}];
      db.events = [{id:'c',date:todayKey(),title:'打ち合わせ',time:'11:00',timeEnd:'12:00'}];
      db.settings.monthStyle = 'timetree';
    });
    for (const width of [390,1440]) {
      await page.setViewportSize({width,height:844});
      for (const palette of ['aquarium','woodland','cosmos','gallery','collage']) {
        for (const theme of ['light','dark']) {
          const fail = await page.evaluate(({palette,theme}) => {
            Object.assign(db.settings,{palette,theme}); applyPalette(); applyTheme();
            ui.view = 'month'; setScreen('cal');
            for (const font of ['rounded','gothic','mono','mincho']) {
              db.settings.font = font; applyFont();
              if (getComputedStyle(document.querySelector('#cal-title')).fontFamily !== getComputedStyle(document.body).fontFamily) return font;
            }
            db.settings.font = 'rounded'; applyFont();
            const check = s => [...document.querySelectorAll(s)].every(e => getComputedStyle(e).backgroundColor === 'rgba(0, 0, 0, 0)');
            if (!document.querySelector('.mo-grid.timetree .mo-chip') || !check('.mo-grid.timetree,.mo-grid.timetree .mo-cell,.mo-head.timetree')) return 'month';
            ui.view = 'day'; setScreen('cal');
            if (!document.querySelector('.tl-gap') || !check('.tl-gap,.tl-start,.tl-end')) return 'day';
            return '';
          }, {palette,theme});
          assert.equal(fail, '', [width,palette,theme,fail].join(' '));
          if (width === 390 && ((palette === 'aquarium' && theme === 'light') || (palette === 'cosmos' && theme === 'dark'))) {
            for (const view of ['day','month']) {
              await page.evaluate(view => { ui.view = view; renderCal(); scrollTo(0,0); }, view);
              await page.waitForTimeout(270);
              await page.screenshot({path:'/tmp/v114-' + palette + '-' + view + '.png',animations:'disabled'});
            }
          }
        }
      }
    }
    const key = await page.evaluate(() => {
      ui.view = 'day'; ui.cursor = addDays(new Date(), -1);
      const key = toKey(ui.cursor);
      db.dayLogs[key] = '昨日の記録';
      db.dayLogs[todayKey()] = '今日の記録';
      renderCal();
      return key;
    });
    assert.equal(await page.locator('.notion-day-send').count(), 0);
    await page.evaluate(() => {
      db.settings.notion = { url: 'https://example.invalid', secret: 'test-only', dbId: 'sample-id', on: false };
      window.sent = [];
      window.fetch = async (url, options) => {
        window.sent.push(JSON.parse(options.body));
        return {ok:true, json:async () => ({ok:true})};
      };
      renderCal();
    });
    await page.click('.notion-day-send');
    const sent = await page.evaluate(() => window.sent);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].date, key);
    assert.ok(sent[0].diary.includes('昨日の記録') && !sent[0].diary.includes('今日の記録'));
    await page.evaluate(() => { setScreen('settings'); document.querySelector('#notion-body').closest('.acc').classList.add('is-open'); });
    assert.equal(await page.locator('#notion-dbId').isVisible(), false);
    await page.click('.notion-connection summary');
    for (const id of ['dbId','secret']) assert.equal(await page.locator('#notion-' + id).getAttribute('type'), 'password');
    await page.click('.notion-shortcut');
    await page.waitForFunction(() => !notionBacklogRunning);
    assert.deepEqual(await page.evaluate(() => window.sent.map(p => p.date)), [key, await page.evaluate(() => todayKey())]);
    assert.ok(await page.isDisabled('.notion-shortcut'));
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(() => {
      db.settings.notion = {};
      db.settings.palette = 'polar'; db.settings.theme = 'light'; applyPalette(); applyTheme();
      db.tasks = []; db.events = [];
      setScreen('cal'); openSheet('add',{type:'task',dateKey:todayKey()});
    });
    await page.fill('#f-title','本を買う');
    await page.fill('#f-place','池袋');
    await page.click('#sheet-save');
    assert.equal(await page.evaluate(() => db.tasks[0].place),'池袋');
    await page.evaluate(() => openSheet('edit', {item:itemsFor(todayKey())[0]}));
    assert.equal(await page.inputValue('#f-place'),'池袋');
    await page.fill('#f-place','池袋 / 書店');
    await page.click('#sheet-save');
    await page.reload(); await page.locator('#tc-splash').waitFor({state:'hidden'});
    assert.equal(await page.evaluate(() => db.tasks[0].place),'池袋 / 書店');
    await page.evaluate(() => {
      const day = n => toKey(addDays(new Date(),n));
      db.tasks[0].done = true;
      db.events = [
        {id:'a',title:'夕食',place:'池袋 / 焼き鳥店',who:['友人'],date:day(0)},
        {id:'b',title:'食事会',place:'池袋　/ 焼き鳥店 ',who:['友人'],date:day(-2),endDate:day(-1)},
        {id:'next',title:'未来',place:'池袋',date:day(1)},
      ];
      db.tasks.push({id:'r',title:'ノート整理',place:'自宅',repeat:'daily',startDate:day(-3),exDates:[day(-2)],placeDates:{[day(-1)]:'図書館',[day(0)]:''}});
      setScreen('insights');
    });
    assert.equal(await page.locator('.place-history[open]').count(),0);
    await page.click('.place-history summary');
    await page.locator('.place-query').waitFor();
    assert.equal(await page.locator('.place-group').count(),4);
    await page.fill('.place-query','池袋');
    assert.equal(await page.locator('.place-group').count(),2);
    await page.click('.place-more');
    assert.match(await page.innerText('.place-total'),/2日・3件/);
    assert.match(await page.innerText('.place-results'),/完了タスク/);
    await page.click('.place-back');
    await page.fill('.place-query','焼き鳥');
    await page.click('.place-group');
    assert.match(await page.innerText('.place-total'),/2日・2件/);
    assert.match(await page.innerText('.place-results'),/友人/);
    await page.locator('.place-history').screenshot({path:'/tmp/v114-places.png',animations:'disabled'});
    await page.locator('.place-entry').last().click();
    assert.match(await page.innerText('.tl .item.is-selected'),/食事会/);
    assert.equal(await page.evaluate(() => toKey(ui.cursor) === toKey(addDays(new Date(),-2))),true);
    assert.deepEqual(errors, []);
    console.log('PASS schedule taps, 5 photo themes, transparent days/months, fonts, Notion shortcuts, place history');
  } finally { await browser.close(); }
})();
