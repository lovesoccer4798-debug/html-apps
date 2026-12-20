const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.TASKARE_BROWSER });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route(/^https?:/, route => route.abort());
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href);
    page.setDefaultTimeout(3500);
    await page.locator('#tc-splash').waitFor({ state: 'hidden' });
    const nav = page.locator('#bottomnav [data-nav=memories]');
    assert.ok(await nav.isHidden());
    await page.evaluate(() => {
      fbUser = { uid: 'demo', displayName: 'テスト' };
      db.settings.syncUser = 'demo';
      db.settings.hidden = {};
      db.sharedJoined = ['DEMOONLY','SAMPLEAB'];
      db.sharedCache = {
        DEMOONLY: { kind: 'memory', title: '週末のおでかけ', role: 'editor' },
        SAMPLEAB: { kind: 'memory', title: '家族の記録', role: 'viewer' },
      };
      db.events = [
        {id:'old',title:'秋の散歩',calendarId:'s:DEMOONLY',date:'2026-11-03',memo:'公園で紅葉を見た。'},
        {id:'new',title:'喫茶店めぐり',calendarId:'s:DEMOONLY',date:'2026-12-12',time:'14:00',place:'池袋',who:['あおい'],memo:'季節のパフェを半分こ。'},
        {id:'view',title:'お祝い',calendarId:'s:SAMPLEAB',date:'2026-12-06'},
      ];
      renderAll();
    });
    await nav.click();
    assert.deepEqual(await page.locator('.mem-title').allTextContents(),['喫茶店めぐり','秋の散歩']);
    await page.locator('.mem-stamp-more').first().click();
    await page.locator('.mem-stamp').first().click();
    await page.locator('.mem-cm-form input').first().fill('次も行こう！');
    await page.locator('.mem-cm-go').first().click();
    assert.equal(await page.locator('.mem-cm-text').textContent(), '次も行こう！');
    await page.screenshot({ path: '/tmp/taskare-v122/memories.png' });
    const checks = await page.evaluate(() => {
      const ref = db.events[1];
      ref.notePriv = 'private';
      ref.photos = [{id:'example'}];
      const shared = shItemsFor('DEMOONLY').events[1];
      const hidden = memHiddenHere(ref);
      db.settings.memShowInCal.DEMOONLY = true;
      return [hidden,memHiddenHere(ref),'memo' in shared,shared.photos.length,shared.stamps.length,shared.comments.length];
    });
    assert.deepEqual(checks,[true,false,false,1,1,1]);
    await page.locator('.mem-cal-chip').last().click();
    assert.ok(await page.getByRole('button',{name:'＋ 思い出を追加'}).isDisabled());
    assert.equal(await page.locator('.mem-cm-form').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS demo timeline, tabs, role controls, stamps, comments, private notes and photo visibility');
  } finally { await browser.close(); }
})();
