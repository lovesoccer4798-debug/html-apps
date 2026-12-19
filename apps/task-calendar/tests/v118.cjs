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
    await open(); await panel('cardMaterial');
    await click('[data-finish=glass]'); await back();
    await click('#design-save'); await page.fill('#design-name','ガラス'); await click('#design-form [type=submit]');
    await panel('cardMaterial'); await click('[data-finish=formal]'); await back();
    await click('#design-favorites button:first-child');
    assert.equal(await page.getAttribute('html','data-card-material'),'glass');
    await click('#design-done');
    const failures = await page.evaluate(() => {
      db.events = [{id:'e',title:'散歩',date:todayKey(),time:'10:00'}];
      db.tasks = [{id:'t',title:'読書',date:todayKey(),time:'11:00'}];
      ui.view='day'; setScreen('cal');
      const failed = [];
      for (const p of PALETTES) for (const theme of ['dark','light']) for (const styleVariant of ['round','crisp','square']) {
        Object.assign(db.settings,{palette:p.id,theme,styleVariant});
        applyTheme(); applyStyle(); applyPalette();
        for (const item of document.querySelectorAll('.tl .item')) {
          const css = getComputedStyle(item);
          if (!css.backdropFilter.includes('blur') || !css.backgroundImage.includes('gradient')) failed.push([p.id,theme,styleVariant]);
        }
      }
      return failed;
    });
    assert.deepEqual(failures,[]);
    await page.evaluate(() => {db.settings.palette='night'; applyPalette();});
    await shot('material118');
    await page.evaluate(() => { document.body.append(buildProfileEdit('テスト', personProfile('テスト'))); });
    const profile = await page.evaluate(() => {
      const name='テスト', fields=['birthday','bloodType','mbti','loveMbti','secretCrush'];
      const card=buildProfileEdit(name, personProfile(name));
      for (const key of fields) {
        const f=PROFILE_FIELDS.find(x=>x.key===key);
        const input=[...card.querySelectorAll('.prof-input')].find(x=>x.placeholder===f.ph);
        input.value=key==='birthday'?'12/20':'入力'+key;
        input.dispatchEvent(new Event('input'));
      }
      const guest = buildProfileGuestbookView(name,{_guestbook:[{answers:personProfile(name)}]});
      return [fields.every(k=>!!personProfile(name)[k]),fields.every(k=>PROFILE_GUESTBOOK_FIELDS.filter(x=>x.key===k).length===1),buildProfileView(name,personProfile(name)).innerText,guest?.textContent];
    });
    assert.deepEqual(profile.slice(0,2),[true,true]);
    assert.match(profile[2],/入力loveMbti/);
    assert.match(profile[3],/入力bloodType/);
    assert.deepEqual(errors,[]);
    console.log('PASS 168 material combinations, favorite, profile and guest fields');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
