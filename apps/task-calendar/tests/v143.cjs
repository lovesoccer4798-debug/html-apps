const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser=await chromium.launch({executablePath:process.env.TASKARE_BROWSER});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route(/^https?:/,r=>r.abort());
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    page.setDefaultTimeout(4000);
    const click=s=>page.click(s);
    const open=async()=>{
      await page.locator('#tc-splash').waitFor({state:'hidden'});
      await click('[data-nav=ledger]');
    };
    const tab=id=>click('[data-ledger='+id+']');
    const book=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('nest.task-calendar.v3'))?.ledger??null);
    const fill=(name,value)=>page.fill('#ledger-body [name='+name+']',value);
    const add=async(date,amount,name,memo='',income=false)=>{
      await tab('input');
      if (income) await click('.lb-switch .lb-in');
      await fill('date','2026-12-'+date);
      await fill('amount',amount);
      await fill('memo',memo);
      await page.locator('.lb-categories button',{hasText:name}).first().click();
      await click('.lb-primary');
    };
    await open();
    await add('01','120','食費','ランチ');
    await add('21','500','食費','ランチ');
    await add('21','400','給与','東京駅',true);
    await add('30','250','食費','東京駅');
    await add('31','100','食費','らんど');
    assert.equal(await page.locator('.lb-date').count(),31);
    assert.equal(await page.locator('.lb-entry').count(),5);
    assert.equal(await page.locator('#lb-2026-12-21 .lb-entry').count(),2);
    for(const day of ['31','01','21','22']){
      const date='2026-12-'+day;
      await page.tap('.lb-day[data-date="'+date+'"]');
      await page.waitForFunction(id=>{
        const active=document.activeElement,rect=active.getBoundingClientRect();
        return active.id===id && active.matches('.is-selected') && rect.top>=0 && rect.top<innerHeight-90;
      },'lb-'+date);
    }
    await page.tap('#lb-2026-12-22 button');
    assert.equal(await page.inputValue('[name=date]'),'2026-12-22');
    await fill('amount','150');
    const options=page.locator('.lb-suggestions button');
    await fill('memo','ら');
    assert.equal(await options.count(),0);
    await fill('memo','らん');
    assert.deepEqual(await options.allTextContents(),['ランチ']);
    await page.tap('.lb-suggestions button');
    assert.equal(await page.inputValue('[name=memo]'),'ランチ');
    assert.equal(await page.inputValue('[name=amount]'),'150');
    assert.equal((await book()).entries.length,5);
    await fill('memo','');
    await page.locator('[name=memo]').evaluate(input=>input.dispatchEvent(new CompositionEvent('compositionupdate',{data:'とう'})));
    assert.deepEqual(await options.allTextContents(),['東京駅']);
    await tab('calendar');
    await fill('month','2028-02');
    assert.equal(await page.locator('.lb-date').count(),29);
    assert.equal(await page.locator('.lb-entry').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS ledger date jump, empty day, month boundaries, kana, kanji, frequency and IME');
  } finally {await browser.close();}
})();
