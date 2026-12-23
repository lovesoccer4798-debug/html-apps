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
    for (const kind of ['event','task']) {
      const open = async () => {
        await page.evaluate(kind=>{
          const key = todayKey();
          const ref = {id:'a',title:'テスト',date:key,time:'08:00',timeEnd:'09:00',place:'駅',who:['A'],
            color:'blue',memo:'メモ',diary:'日記',pin:true,pinOrder:3,done:true,minutes:60,link:'https://example.invalid'};
          db[kind+'s']=[ref];
          openItemCopy({kind,key,title:ref.title,ref});
        },kind);
        await page.tap('#copy-next');
        await page.tap('#copy-days button');
      };
      const copy = async () => {
        await page.tap('#copy-apply');
        return page.evaluate(kind=>db[kind+'s'].at(-1),kind);
      };
      await open();
      assert.equal(await page.isChecked('#copy-fields [name=memo]'),false);
      await page.tap('#copy-fields [name=memo]');
      await page.tap('#copy-fields [name=place]');
      const a = await copy();
      assert.deepEqual([a.title,a.time,a.timeEnd,a.place,a.memo,a.pin,a.pinOrder,a.diary],['テスト','08:00','09:00','','メモ',true,3,undefined]);
      await open();
      await page.tap('#copy-title-only');
      const b = await copy();
      assert.ok(!b.time && !b.timeEnd && !b.place && !b.who.length && !b.minutes && !b.color && !b.pin && !b.memo && !b.link);
      assert.equal(b.title,'テスト');
      await page.tap('#toast-undo');
      assert.equal(await page.evaluate(kind=>db[kind+'s'].length,kind),1);
    }
    await page.evaluate(()=>{
      const key=todayKey(), ref={title:'単発',date:key};
      openItemCopy({kind:'event',ref,key,title:ref.title});
    });
    assert.ok(await page.isHidden('#copy-options'));
    assert.deepEqual(errors,[]);
    console.log('PASS v134 both types, memo opt-in, priority, title only, undo and minimal form');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
