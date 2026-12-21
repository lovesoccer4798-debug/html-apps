const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.TASKARE_BROWSER });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: 'light' });
    await page.route(/^https?:/, route => route.abort());
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href);
    await page.locator('#tc-splash').waitFor({ state: 'hidden' });
    page.setDefaultTimeout(4000);
    const shot = name => page.screenshot({ path: '/tmp/taskare-v121/' + name + '.png', animations: 'disabled' });
    await page.evaluate(() => setScreen('settings'));
    await page.getByRole('button', { name: 'タイマーのデザイン', exact: true }).click();
    await page.locator('#timerstyle-list summary').filter({hasText:'小さな風景'}).click();
    await page.locator('#timerstyle-list').getByText('シャボン日和').click();
    await page.click('#design-open');
    await page.click('[data-setting="palette"]');
    for (const group of ['春夏秋冬', '風林火山']) {
      await page.locator('#design-categories').getByText(group).click();
      assert.equal(await page.locator('.scene-pair:visible').count(), 4);
      await page.locator('.scene-pair:visible').evaluateAll(nodes => Promise.all(nodes.map(node => {
        const img = new Image();
        img.src = getComputedStyle(node).backgroundImage.split('"')[1];
        return img.decode();
      })));
      await shot(group);
    }
    await page.click('[data-material=fuurin]');
    await page.reload();
    assert.equal(await page.evaluate(() => db.settings.palette), 'fuurin');
    assert.equal(await page.evaluate(() => timerStyleId()), 'bubbles');
    await page.locator('#tc-splash').waitFor({ state: 'hidden' });
    await page.evaluate(() => {
      db.settings.theme = 'auto';
      applyTheme();
      ui.view = 'month'; db.settings.monthStyle = 'timetree'; setScreen('cal');
    });
    const side = () => page.evaluate(() => getComputedStyle(document.body, '::before').backgroundPositionX);
    const day = await side();
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.waitForFunction(() => document.documentElement.dataset.appearance === 'dark');
    assert.notEqual(await side(), day);
    const ids = await page.evaluate(() => PALETTES.filter(p => p.image).map(p => p.id));
    assert.equal(ids.length, 8);
    for (const id of ids) {
      for (const theme of ['light', 'dark']) {
        await page.evaluate(async ({ id, theme }) => {
          Object.assign(db.settings, { palette: id, theme });
          applyPalette(); applyTheme(); renderAll();
          const img = new Image();
          img.src = getComputedStyle(document.body, '::before').backgroundImage.split('"')[1];
          await img.decode();
          if (!img.src.includes(id + '.webp') || img.width !== img.height) throw Error(id);
        }, { id, theme });
        assert.equal(await side() === day, theme === 'light');
        await shot(id + '-' + theme);
      }
    }
    await page.evaluate(() => {
      db.settings.palette = 'aquarium'; applyPalette();
      if (!getComputedStyle(document.body, '::before').backgroundImage.includes('aquarium.png')) throw Error('stale image');
      db.tasks = [{ id: 'focus-test', title: '読書の時間', date: todayKey(), minutes: 25 }];
      startTimer(itemsFor(todayKey()).find(it => it.ref.id === 'focus-test'));
      db.running.endAt -= 600000;
      renderTimerStyleList();
    });
    for (const style of ['bubbles', 'koi', 'signal', 'pudding']) {
      await page.evaluate(id => document.querySelector('[data-timer-style="'+id+'"]').click(), style);
      assert.equal(await page.locator('#focus').getAttribute('data-timer'), style);
      await page.evaluate(() => { pauseTimer(); updateTimerUI(); });
      assert.ok(await page.evaluate(() => Math.abs(+$('#focus-art').style.getPropertyValue('--remaining') - .6) < .01));
      assert.equal(await page.textContent('#focus-art .fa-time'), await page.textContent('#focus-time'));
      assert.ok(await page.evaluate(() => $('#focus-art').getAnimations({ subtree: true }).every(a => a.playState === 'paused')));
      for (const [width, height] of [[320,568],[844,390],[390,844]]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
        const fits = await page.evaluate(() => ['.fa-time','.fa-task','#timer-plus1','#timer-toggle'].every(sel => {
          const b = $(sel).getBoundingClientRect();
          return b.width && b.top >= 0 && b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight;
        }));
        assert.ok(fits, style + width);
        await shot(style + width);
      }
      await page.evaluate(() => { resumeTimer(); updateTimerUI(); });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.waitForFunction(() => matchMedia('(prefers-reduced-motion: reduce)').matches &&
        !$('#focus-art').getAnimations({ subtree: true }).length);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
    }
    await page.evaluate(() => {
      db.running.mode = 'countup'; buildFocusArt();
      if (!$('#focus-art').hidden || $('#focus-ring').hidden) throw Error('countup');
      db.running.mode = 'countdown'; buildFocusArt(); finishTimer();
    });
    assert.equal(await page.textContent('#focus-art .fa-time'), '00:00');
    assert.equal(await page.evaluate(() => $('#focus-art').style.getPropertyValue('--remaining')), '0');
    assert.deepEqual(errors, []);
    console.log('PASS 8 day/night pairs, automatic theme, reload, 4 timers at 3 sizes, pause, reduced motion, countup and finish');
  } finally { await browser.close(); }
})();
