const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({executablePath:process.env.TASKARE_BROWSER});
  try {
    const page = await browser.newPage({viewport:{width:375,height:812},hasTouch:true});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route(/^https?:/,route=>route.abort());
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    page.setDefaultTimeout(4000);
    await page.locator('#tc-splash').waitFor({state:'hidden'});
    let accept=false;
    page.on('dialog',d=>accept?d.accept():d.dismiss());
    await page.evaluate(()=>{
      ui.cursor=new Date(2026,11,14); ui.view='month'; ui.screen='cal';
      db.settings.hidden={}; db.settings.monthStyle='timetree';
      db.events=[
        {id:'r',title:'仕事',startDate:'2026-12-14',repeat:'weekday',repeatEnd:'2026-12-18',exDates:[]},
        ...[8,21,23].map(n=>({id:String(n),title:'仕事',date:'2026-12-'+String(n).padStart(2,'0')})),
        {id:'g',title:'仕事',date:'2026-12-08',gcalId:'external'},
        {id:'x',title:'仕事帰り',date:'2026-12-08',time:'12:00',color:'blue'}
      ];
      db.people=['あい','ゆい']; save(); renderAll();
    });
    const start=async()=>{
      await page.tap('#month-select');
      await page.fill('.month-picker input[type=search]','仕事');
      assert.equal(await page.locator('.month-picker button.ms-row').count(),2);
      await page.locator('.month-picker button.ms-row').first().tap();
    };
    await start();
    const boxes=page.locator('.month-picker input[type=checkbox]');
    assert.equal(await boxes.count(),8);
    for(const i of [0,2,4]) await boxes.nth(i).check();
    await page.tap('.month-picker .cta');
    assert.equal(await page.evaluate(()=>db.events.length),6);
    accept=true;
    await page.tap('.month-picker .cta');
    await page.waitForSelector('#toast-undo');
    assert.deepEqual(await page.evaluate(()=>[db.events.length,db.events[0].exDates,db.events.some(e=>e.id==='g')]),[5,['2026-12-15','2026-12-17'],true]);
    await page.tap('#toast-undo');
    assert.deepEqual(await page.evaluate(()=>[db.events.length,db.events[0].exDates]),[6,[]]);
    await start();
    await page.locator('.ms-range input').first().fill('2026-12-14');
    await page.locator('.ms-range input').last().fill('2026-12-18');
    await page.getByText('全選択',{exact:true}).last().tap();
    assert.equal(await boxes.count(),5);
    await page.evaluate(()=>db.events[0].place='変更');
    await page.tap('.month-picker .cta');
    await page.waitForFunction(()=>document.querySelector('.month-picker').textContent.includes('選び直し'));
    assert.deepEqual(await page.evaluate(()=>db.events[0].exDates),[]);
    await page.getByText('全選択',{exact:true}).last().tap();
    await page.tap('.month-picker .cta');
    await page.waitForSelector('#toast-undo');
    assert.equal(await page.evaluate(()=>db.events[0].exDates.length),5);
    await page.tap('#toast-undo');
    await page.evaluate(()=>{setScreen('anniv'); openAnnivSheet();});
    await page.fill('#a-title','ふたりの日');
    await page.tap('#a-links summary');
    for(const box of await page.locator('#a-people input').all()) await box.check();
    await page.evaluate(()=>$('#anniv-form').requestSubmit());
    assert.equal(await page.locator('.anniv-person').count(),2);
    await page.locator('.anniv-person').first().tap();
    await page.tap('#person-anniversaries button');
    await page.tap('#a-links summary');
    await page.locator('#a-people input').first().uncheck();
    await page.evaluate(()=>$('#anniv-form').requestSubmit());
    assert.ok(await page.isHidden('#person-anniversaries'));
    await page.evaluate(()=>{openPerson('ゆい')});
    assert.ok(await page.isVisible('#person-anniversaries button'));
    for(const type of ['event','task']){
      await page.evaluate(type=>{
        setScreen('cal'); ui.view='month'; ui.cursor=new Date(2026,11,14); renderAll();
        openSheet('add',{type,dateKey:'2026-12-14',time:'09:00'});
      },type);
      await page.fill('#f-title',type);
      await page.tap('#opt-solid');
      await page.evaluate(()=>$('#sheet-form').requestSubmit());
      assert.equal(await page.evaluate(type=>db[type+'s'].at(-1).solidTimed,type),true);
      assert.equal(await page.locator('.mo-chip').filter({hasText:type}).first().evaluate(e=>e.style.color),'rgb(255, 255, 255)');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS v135 selection, cancel, undo, stale changes, linked people, timed colors');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
