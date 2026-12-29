const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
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
    await open();
    await shot('start');
    await panel('palette');
    const seen = [];
    for (const b of await page.locator('#design-categories button').all()) {
      await b.click();
      seen.push(...await page.locator('.palette-card:visible').evaluateAll(cards => cards.map(c => c.dataset.material)));
    }
    const registered = await page.evaluate(()=>PALETTES.map(p=>p.id));
    assert.deepEqual(seen.sort(),registered.sort());
    await page.locator('#design-categories').getByText('すりガラス',{exact:true}).click();
    await click('[data-material="polar"]');
    assert.equal(await page.locator('.palette-card:visible').count(), 6);
    await shot('palette');
    await back();
    await panel('toggleAnimal');
    for (const id of ['sky','mono','match','poodle']) {
      await click('#toggle-animals [data-animal="' + id + '"]');
      assert.equal(await page.locator('#sample-toggle .eclipse-toggle').getAttribute('data-animal'), id);
    }
    await shot('switch');
    await back();
    for (const [key, option] of [['theme','[data-theme-opt=dark]'],['font','[data-font-opt=mincho]'],['styleVariant','[data-style-opt=crisp]'],['accent','.accent-swatch[aria-label="ピンク"]']]) {
      await panel(key); await click(option); await back();
    }
    const look = () => page.evaluate(() => ['palette','theme','toggleAnimal','font','styleVariant','accent'].map(k => db.settings[k]));
    const expected = ['polar','dark','poodle','mincho','crisp','pink'];
    assert.deepEqual(await look(), expected);
    for (let i = 0; i < 5; i++) {
      if (i) { await panel('theme'); await click('[data-theme-opt=light]'); await back(); }
      await click('#design-save');
      await page.fill('#design-name', ['夜の読書','朝時間','おでかけ','休日','カフェ'][i]);
      await click('#design-form [type=submit]');
    }
    await shot('full');
    assert.equal(await page.locator('#design-favorites [aria-pressed=true]').count(), 1);
    await click('#design-save');
    assert.equal(await page.locator('#design-editor[open]').count(), 0);
    await click('#design-favorites button:nth-child(2)');
    await page.fill('#design-name', '仕事用');
    await page.fill('#design-emoji', '🐾');
    assert.equal(await page.isChecked('#design-replace input'), true);
    await click('#design-form [type=submit]');
    await click('#design-edit');
    await click('#design-favorites button:last-child');
    page.once('dialog', d => d.accept());
    await click('#design-delete');
    assert.equal(await page.evaluate(() => db.settings.designFavorites.length), 4);
    await page.reload(); await page.locator('#tc-splash').waitFor({ state: 'hidden' });
    await page.evaluate(() => { ui.view = 'month'; setScreen('cal'); db.settings.userName = 'sample'; });
    await page.locator('#theme-toggle').tap();
    assert.equal((await look())[1], 'dark');
    await page.locator('#theme-toggle').tap();
    await page.locator('#theme-toggle').click({ delay: 710 });
    assert.equal((await look())[1], 'light');
    await shot('quick');
    assert.equal(await page.locator('#quick-list .fav-name').nth(1).innerText(), '仕事用');
    await click('#quick-list button:first-child');
    assert.deepEqual(await look(), expected);
    assert.equal(await page.evaluate(() => db.settings.userName), 'sample');
    await shot('cal');
    const touch = await context.newCDPSession(page);
    const box = await page.locator('#theme-toggle').boundingBox();
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + 15, y: box.y + 14 }] });
    await page.waitForTimeout(700);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.equal(await page.locator('#design-quick').isVisible(), true);
    assert.deepEqual(await look(), expected);
    await click('#quick-close');
    await open(); await shot('dark');
    await panel('toggleAnimal'); await shot('night-switch'); await back();
    await panel('palette');
    await page.getByRole('button', { name: 'シンプル', exact: true }).click();
    await click('[data-material="deepink"]');
    assert.equal(await page.locator('#theme-toggle').getAttribute('data-animal'), 'poodle');
    await back();
    for (const width of [320,390,1440]) {
      await page.setViewportSize({width,height:844});
      for (const key of ['palette','theme','toggleAnimal','styleVariant','accent','font']) {
        await panel(key);
        assert.ok(await page.evaluate(() => { const s = document.querySelector('.design-scroll'); return s.scrollWidth <= s.clientWidth + 1; }), key + width);
        await back();
      }
    }
    await panel('theme');
    await click('[data-theme-opt=auto]');
    await back();
    await click('#design-save');
    await page.fill('#design-name', '端末に合わせる');
    await click('#design-form [type=submit]');
    await click('#design-favorites button:first-child');
    await click('#design-favorites button:last-child');
    assert.equal((await look())[1], 'auto');
    for (const colorScheme of ['dark', 'light']) {
      await page.emulateMedia({ colorScheme });
      await page.waitForFunction(mode => document.querySelector('#sample-toggle .eclipse-toggle').dataset.mode === mode, colorScheme);
    }
    await click('#design-done');
    await page.evaluate(() => { ui.view = 'month'; setScreen('cal'); });
    const checks = await page.evaluate(() => {
      const failures = [];
      for (const p of PALETTES) for (const theme of ['light','dark']) for (const styleVariant of ['round','square','crisp']) {
        Object.assign(db.settings, { palette: p.id, theme, styleVariant });
        applyTheme(); applyPalette(); applyStyle();
        const css = getComputedStyle(document.querySelector('.mo-cell:not(.is-today)'));
        if (css.borderTopLeftRadius !== (styleVariant === 'round' ? '10px' : '2px') ||
            (styleVariant === 'crisp' && (parseFloat(css.borderTopWidth) < 1 || css.borderTopColor === 'rgba(0, 0, 0, 0)'))) failures.push([p.id,theme,styleVariant,css.borderRadius,css.borderWidth]);
      }
      return failures;
    });
    assert.deepEqual(checks, []);
    assert.deepEqual(errors, []);
    console.log('PASS all registered palettes and style combinations, 5 favorites, edit/delete/reload/hold and 3 widths');
  } finally { await browser.close(); }
})();
