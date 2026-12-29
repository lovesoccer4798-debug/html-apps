const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
(async () => {
  const root = path.resolve(__dirname, '..');
  const server = http.createServer((request, response) => {
    const name = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = path.resolve(root, '.' + (name === '/' ? '/index.html' : name));
    if (!file.startsWith(root + '/') || !fs.existsSync(file) || !fs.statSync(file).isFile()) { response.writeHead(404).end(); return; }
    const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
    response.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(response);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({ headless: true, executablePath: process.env.TASKARE_BROWSER });
    const context = await browser.newContext();
    await context.route(/^https?:/, (route) => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    const version = await page.evaluate(() => APP_VERSION);
    const count = await page.evaluate(async (version) => (await (await caches.open('task-calendar-' + version)).keys()).length, version);
    assert.ok(count >= 31);
    const guest = await context.newPage();
    await guest.goto(page.url()+'?profwrite=testcode');
    assert.equal(await guest.evaluate(async()=>!!(await caches.match(location.href))),false);
    await guest.close();
    await context.setOffline(true);
    await page.reload();
    assert.equal(await page.evaluate(() => APP_VERSION), version);
    assert.equal(await page.evaluate(async () => (await caches.match(new URL('assets/gallery.png', location.href))).status), 200);
    await page.locator('#tc-splash').waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(async () => {
      const scenes = PALETTES.filter(p => p.image);
      await Promise.all(scenes.map(async p => {
        const image = new Image();
        image.src = 'assets/scene-' + p.id + '.webp';
        await image.decode();
      }));
      return scenes.length;
    }), 8);
    await page.click('[data-nav=ledger]', { timeout: 3500 });
    await page.click('[data-ledger=input]', { timeout: 3500 });
    await page.fill('#ledger-body [name=amount]', '340');
    await page.click('.lb-primary');
    await page.reload();
    await page.locator('#tc-splash').waitFor({state:'hidden'});
    await page.click('[data-nav=ledger]', { timeout: 3500 });
    assert.equal(await page.textContent('.lb-summary .lb-out strong'),'340円');
    console.log('PASS: offline ledger write and reload');
    await page.evaluate(() => openPerson('テスト'));
    await page.waitForFunction(()=>document.querySelectorAll('.avatar-options img').length === 6, null, {timeout:3500});
    await page.evaluate(() => setScreen('settings'));
    await page.click('#design-open', { timeout: 3500 });
    await page.click('[data-setting="toggleAnimal"]', { timeout: 3500 });
    assert.equal(await page.locator('.animal-choice:visible').count(), 7);
    console.log('PASS: Service Worker activation, offline reload and wardrobe');
  } finally {
    if (browser) await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
