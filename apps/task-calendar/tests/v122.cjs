const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.TASKARE_BROWSER });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', timezoneId: 'Asia/Tokyo' });
    await page.route(/^https?:/, route => route.abort());
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href);
    page.setDefaultTimeout(4500);
    const ready = () => page.locator('#tc-splash').waitFor({ state: 'hidden' });
    const paint = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const shot = async id => { await paint(); await page.screenshot({ path: '/tmp/taskare-v122/' + id + '.png', animations: 'disabled' }); };
    await ready();
    await page.evaluate(() => {
      const start = new Date(2026, 11, 31, 15).getTime();
      for (const [interval, hrs] of Object.entries({ 3:3, 6:6, 12:12, 24:24, day:9, threeDays:57 })) {
        const config = { palette:'sakura', paletteRotation:{ interval, start, ids:['sakura','momiji','yukinko'] } };
        const next = start + hrs * 3600000;
        if (paletteAt(config, start).next !== next || paletteAt(config, next-1).id !== 'sakura' ||
            paletteAt(config, next).id !== 'momiji') throw Error(interval);
      }
      setScreen('settings');
    });
    const palette = async () => {
      await page.click('#design-open');
      await page.click('[data-setting=palette]');
      await page.click('#rotation summary');
    };
    await palette();
    await page.selectOption('#rotation-interval', '3');
    await page.selectOption('#rotation-group', '春夏秋冬');
    await shot('rotation');
    await page.evaluate(() => {
      db.settings.paletteRotation.start -= 3 * 3600000 - 500;
      save(); refreshRotation();
    });
    await page.waitForFunction(() => document.documentElement.dataset.palette === 'seasalt');
    await page.reload(); await ready();
    assert.equal(await page.evaluate(() => currentPalette()), 'seasalt');
    await page.evaluate(() => setScreen('settings')); await palette();
    await page.selectOption('#rotation-interval', 'off');
    assert.equal(await page.evaluate(() => db.settings.palette), 'seasalt');
    await page.selectOption('#rotation-interval', 'day');
    await page.click('[data-material=sakura]');
    assert.equal(await page.evaluate(() => !!db.settings.paletteRotation), false);
    await page.click('#design-done');
    await page.evaluate(() => {
      db.settings.designFavorites = [{ name:'テスト', emoji:'☆', look:{ palette:'fuurin' } }];
    });
    await page.click('#design-open');
    await page.click('[data-setting=palette]');
    await page.selectOption('#rotation-interval','6');
    await page.click('#design-back');
    await page.click('#design-favorites button');
    assert.equal(await page.evaluate(() => !db.settings.paletteRotation && currentPalette() === 'fuurin'), true);
    await page.click('#design-done');
    console.log('PASS intervals, automatic change, reload, stop and manual selection');

    await page.evaluate(() => {
      db.people = ['あおい','かえで','さくら'];
      setScreen('peoplebook');
    });
    const names = () => page.locator('.peoplebook-row .person-name').allTextContents();
    await page.click('[aria-label="さくらをお気に入りにする"]');
    assert.deepEqual(await names(), ['あおい','かえで','さくら']);
    await page.click('[aria-label="かえでをすべての先頭にピン留め"]');
    assert.deepEqual(await names(), ['かえで','あおい','さくら']);
    await shot('profiles');
    await page.getByRole('button', { name: 'お気に入り', exact: true }).click();
    assert.deepEqual(await names(), ['さくら']);
    await page.evaluate(() => openPerson('さくら'));
    await page.getByLabel('本名（任意）').fill('山田さくら');
    await page.evaluate(() => { save(); });
    await page.reload(); await ready();
    await page.evaluate(() => setScreen('peoplebook'));
    assert.deepEqual(await names(), ['かえで','あおい','さくら']);
    await page.fill('#peoplebook-search','山田');
    assert.deepEqual(await names(), ['さくら']);
    await page.click('.peoplebook-open');
    assert.equal(await page.textContent('.prof-realname'), '山田さくら');
    console.log('PASS favorite filter, pin order, name search and persistence');

    await page.setViewportSize({width:1360,height:850});
    await page.evaluate(() => {
      ui.view = 'grid'; ui.gridDays = 3; ui.schedMode = true; ui.schedDur = 0;
      db.events = [{id:'test',title:'予定',date:todayKey(),time:'14:30',timeEnd:'15:30'}];
      setScreen('cal');
    });
    await paint();
    const slots = () => page.evaluate(() => ui.schedSlots.map(s => [s.startMin, s.durMin]));
    async function drag(start,end,mode='') {
      await page.evaluate(start => {
        const b = $('.tg-col').getBoundingClientRect();
        window.scrollBy(0,b.top + start*b.height/1440 - 330);
      },start);
      await paint();
      const b = await page.locator('.tg-col').first().boundingBox();
      const move = m => page.mouse.move(b.x+b.width/2,b.y+m*b.height/1440);
      await move(start); await page.mouse.down();
      if (end !== start) {
        await move(end);
        if (mode === 'cancel') await page.keyboard.press('Escape');
        if (mode === 'preview') {
          assert.equal(await page.textContent('.tg-sched.is-preview span'), '09:15〜10:45');
          await shot('drag');
        }
      }
      await page.mouse.up(); await paint();
    }
    await drag(555,645,'preview');
    await drag(780,930);
    await drag(450,600);
    await drag(960,1020,'cancel');
    assert.deepEqual(await slots(),[[555,90],[780,90],[450,105]]);
    await page.selectOption('.sched-limit','60');
    await drag(960,1080); await drag(1110,1110);
    await drag(1200,1260);
    assert.deepEqual(await slots(),[[555,90],[780,90],[450,105],[960,60],[1110,60]]);
    await page.locator('.tg-sched').first().click();
    assert.equal((await slots()).length,4);
    console.log('PASS free mouse selection, preview, collision, Escape, cap, click and removal');

    await page.evaluate(() => {
      hideToast(); ui.schedMode = false; ui.schedSlots = []; ui.view = 'month'; db.settings.monthStyle = 'timetree';
      db.settings.palette = 'fuurin'; db.settings.navStyle = 'glass'; applyPalette(); renderAll();
    });
    const failures = [];
    for (const [width,height] of [[844,390],[667,375],[568,320],[932,430]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(() => window.scrollTo(0,0));
      await paint();
      await shot('month'+width);
      const dims = await page.evaluate(() => [$('.app').offsetWidth, $('#bottomnav').offsetWidth, document.body.scrollWidth]);
      assert.ok(dims[0] >= width - 1 && dims[1] < 100 && dims[2] <= width+1, JSON.stringify(dims));
      await page.evaluate(() => {
        db.tasks = [{id:'task',title:'読書の時間',date:todayKey(),minutes:25}];
        if (!db.running) startTimer(itemsFor(todayKey()).find(it => it.ref.id === 'task'));
        else openFocus();
      });
      for (const style of await page.evaluate(() => TIMER_STYLES.map(t => t.id))) {
        await page.evaluate(style => {
          db.settings.timerStyle = style;
          buildFocusArt(); updateTimerUI();
        },style);
        await paint();
        const bad = await page.evaluate(() => {
          const rect = sel => $(sel).getBoundingClientRect();
          const selectors = ['#focus-close','#timer-stop','#timer-toggle','#timer-done','#timer-plus1',
            $('#focus-art').hidden ? '#focus-time' : '.fa-time'];
          return selectors.filter(s => {
            const b = rect(s);
            return !b.height || b.left < 0 || b.right > innerWidth || b.top < 0 || b.bottom > innerHeight;
          });
        });
        if (bad.length) failures.push([width,style,bad]);
        if (['bubbles','pudding','koi','signal','metro',''].includes(style)) await shot((style || 'ring')+width);
      }
      await page.click('#focus-close');
    }
    assert.deepEqual(failures,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS landscape calendar and 17 timers at 4 sizes');
  } finally { await browser.close(); }
})();
