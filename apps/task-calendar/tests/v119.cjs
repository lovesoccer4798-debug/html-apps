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
    await page.evaluate(() => {
      db.settings.hidden = {};
      ui.schedMode = true;
      ui.view = 'grid';
      setScreen('cal');
    });
    const duration = name => page.locator('.sched-bar').getByText(name,{exact:true}).click();
    await duration('120分');
    const addSlot = hour => page.evaluate(h => {
      ui.schedSlots = [];
      schedAddSlot(todayKey(),h*TG_HOUR_H);
      return ui.schedSlots[0]?.durMin;
    },hour);
    assert.equal(await addSlot(14),120);
    assert.equal(await addSlot(23),undefined);
    await duration('自由');
    await page.selectOption('.sched-limit','300');
    assert.equal(await addSlot(14),300);
    assert.equal(await addSlot(22),120);
    await page.evaluate(()=>db.events.push({id:'e',date:todayKey(),title:'夕食',time:'17:20',color:'blue'}));
    assert.equal(await addSlot(14),200);
    assert.equal(await addSlot(17.5),undefined);
    await page.selectOption('.sched-limit','90');
    assert.equal(await addSlot(14),90);
    const month = await page.evaluate(() => {
      ui.schedMode = false;
      db.tasks = [{id:'t',title:'読書',date:todayKey(),time:'00:00',color:'blue'}];
      db.events.push({id:'a',title:'休日',date:todayKey(),color:'blue'});
      ui.view='month';
      const colors = () => {
        setScreen('cal');
        return ['読書','夕食','休日'].map(title => {
          const chip = [...document.querySelectorAll('.mo-chip')].find(c => c.textContent === title);
          return [chip.style.color,chip.style.backgroundColor || chip.style.background];
        });
      };
      const tests = [];
      for (const style of ['timetree','schedule']) {
        db.settings.monthStyle = style;
        for (const theme of ['light','dark']) {
          db.settings.theme = theme; applyTheme();
          tests.push(colors());
        }
      }
      db.settings.invertEvents = true;
      return {tests,legacy:colors()};
    });
    for (const [task,event,day] of month.tests) {
      assert.deepEqual(task,event);
      assert.match(task[1],/color-mix/);
      assert.equal(task[0],day[1]);
      assert.equal(day[0],'');
    }
    assert.equal(month.legacy[1][1],'transparent');
    await page.evaluate(()=>{
      db.anniversaries = [{id:'old',title:'既存',date:todayKey(),repeat:'yearly'}];
      setScreen('anniv');
    });
    await click('.anniv-folders button');
    await page.fill('.anniv-folder-edit input','誕生日');
    await click('.anniv-folder-edit button:first-of-type');
    assert.equal(await page.locator('.anniv-card').count(),0);
    await click('#anniv-body .cta');
    const folder=await page.inputValue('#a-folder');
    assert.ok(folder);
    await page.fill('#a-title','お誕生日');
    await click('#anniv-save');
    assert.equal(await page.innerText('.anniv-title'),'お誕生日');
    await page.reload();
    await page.waitForSelector('#tc-splash',{state:'hidden'});
    await page.evaluate(()=>setScreen('anniv'));
    await page.selectOption('.anniv-folders select',folder);
    await click('.anniv-folders button:last-child');
    await page.fill('.anniv-folder-edit input','お祝い');
    await click('.anniv-folder-edit button:first-of-type');
    assert.equal(await page.innerText('.anniv-title'),'お誕生日');
    await page.selectOption('.anniv-folders select','');
    await click('.anniv-card');
    await page.selectOption('#a-folder',folder);
    await click('#anniv-save');
    assert.equal(await page.locator('.anniv-card').count(),2);
    await click('.anniv-folders button:last-child');
    page.once('dialog', dialog=>dialog.accept());
    await click('.folder-remove');
    assert.deepEqual(await page.evaluate(()=>[db.annivFolders.length,db.anniversaries.length,db.anniversaries.some(a=>a.folderId)]),[0,2,false]);
    assert.deepEqual(errors,[]);
    console.log('PASS flexible slots, timed chips, legacy setting, folder persistence and removal');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
