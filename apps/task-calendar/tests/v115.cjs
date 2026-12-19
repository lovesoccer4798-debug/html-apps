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
    assert.deepEqual(errors, []);
    console.log('PASS day/night and weekly rules');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
