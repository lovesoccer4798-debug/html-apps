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
    const dir = '/tmp/taskare-v111';
    fs.mkdirSync(dir, { recursive: true });
    await page.evaluate(() => { setScreen('settings'); document.querySelector('#design-open').click(); });
    await page.click('[data-setting="palette"]');
    await page.getByRole('button', { name: 'すりガラス', exact: true }).click();
    await page.locator('[data-material="polar"]').click({ timeout: 3000 });
    await page.reload();
    await page.locator('#tc-splash').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('html').getAttribute('data-palette'), 'polar');
    const toggle = page.locator('#theme-toggle');
    assert.equal(await toggle.getAttribute('data-animal'), 'bird');
    for (const animal of ['bird', 'squirrel', 'sheep', 'poodle']) {
      await page.evaluate(() => { setScreen('settings'); document.querySelector('#design-open').click(); });
      await page.click('[data-setting="toggleAnimal"]');
      const choice = page.locator('.animal-choice').filter({ has: page.locator('[data-animal="' + animal + '"]') });
      await choice.click({ timeout: 3000 });
      assert.equal(await choice.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('.animal-choice[aria-pressed=true]').count(), 1);
      if (animal === 'poodle') {
        await page.locator('#toggle-animals').screenshot({ animations: 'disabled', path: dir + '/animals.png' });
        await page.setViewportSize({ width: 320, height: 844 });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      await page.click('#design-done');
      await page.evaluate(() => { db.settings.theme = 'light'; applyTheme(); setScreen('cal'); });
      assert.equal(await toggle.getAttribute('data-animal'), animal);
      for (const theme of ['light', 'dark']) {
        assert.equal(await toggle.getAttribute('data-mode'), theme);
        await toggle.screenshot({ animations: 'disabled', path: dir + '/' + animal + '-' + theme + '.png' });
        await toggle.click({ timeout: 3000 });
      }
    }
    await page.reload();
    await page.locator('#tc-splash').waitFor({ state: 'hidden' });
    assert.equal(await toggle.getAttribute('data-animal'), 'poodle');
    for (const width of [390, 320, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      for (const palette of ['polar', 'pearl', 'tidal', 'amber', 'silver']) {
        for (const mode of ['light', 'dark', 'auto']) {
          await page.emulateMedia({ colorScheme: mode === 'dark' ? 'light' : 'dark' });
          const result = await page.evaluate(({ palette, mode }) => {
            db.settings.palette = palette; db.settings.theme = mode;
            applyPalette(); applyTheme(); ui.view = 'month'; setScreen('cal');
            const root = document.documentElement, style = getComputedStyle(root);
            return [root.hasAttribute('data-glass'), root.scrollWidth <= innerWidth,
              style.getPropertyValue('--tc-bg').trim(), document.querySelector('#theme-toggle').dataset.mode];
          }, { palette, mode });
          const expected = mode === 'light' ? 'light' : 'dark';
          const bg = await page.evaluate(theme => getComputedStyle(document.documentElement).getPropertyValue('--palette-bg-' + theme).trim(), expected);
          assert.deepEqual(result, [true, true, bg, expected]);
          if (width === 390 && mode !== 'auto') await page.screenshot({ animations: 'disabled', path: dir + '/' + palette + '-' + mode + '.png' });
        }
      }
    }
    await page.locator('#theme-toggle').click({ timeout: 3000 });
    assert.equal(await page.locator('#theme-toggle').getAttribute('data-mode'), 'light');
    await page.evaluate(() => { db.settings.palette = 'skyglass'; applyPalette(); });
    assert.equal(await page.locator('html[data-glass]').count(), 0);
    assert.deepEqual(errors, []);
    console.log('PASS 45 combinations, persistence, toggle, legacy palette');
  } finally { await browser.close(); }
})();
