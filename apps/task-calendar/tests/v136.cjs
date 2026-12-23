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
      db.settings.gcal={token:'test',exp:Date.now()+600000,on:false};
      window.TC_GCAL_CLIENT_ID='test';
      db.events=[2,3,4,5,6].map(n=>({id:'e'+n,title:'仕事',date:'2026-12-0'+n,memo:'備考',diary:'日記',who:['A']}));
      db.events[2].time='12:00';
      db.events[3].attendees=['test@example.invalid'];
      db.events[4].gcalId='old';
      db.events.push({...db.events[0],id:'dup'});
      save();
      const event=(n,id)=>({id,summary:'仕事',start:{date:'2026-12-0'+n},status:'confirmed',
        creator:{self:true},organizer:{self:true},eventType:'default',etag:'"v1"'});
      window.remote=[event(2,'other'),{...event(7,'invite'),attendees:[{}]},{...event(8,'series'),recurringEventId:'r'}];
      window.calls=[];
      window.fetch=async(url,opt)=>{
        const u=new URL(url);
        if (!u.hostname.endsWith('googleapis.com')) throw Error('unexpected');
        const method=opt.method||'GET';
        if(method==='GET'){
          if(window.fail) return new Response('',{status:503});
          return Response.json(u.searchParams.has('pageToken')?{items:remote,summary:'test'}:{items:[],nextPageToken:'next',summary:'test'});
        }
        calls.push([method,opt.headers['If-Match'],opt.body && JSON.parse(opt.body)]);
        if(method==='DELETE') return new Response(null,{status:204});
        const item=JSON.parse(opt.body);
        remote.push({...event(4,item.id),...item});
        return Response.json(item);
      };
      renderGcalCard(); $('#google-review-open').click();
    });
    const panel=page.locator('.google-review');
    await panel.locator('input[type=date]').fill('2026-12-01');
    const scan=async()=>{ await panel.locator('.ghost').click(); await page.waitForFunction(()=>!document.querySelector('.google-review').inert); };
    const apply=()=>panel.locator('.google-results .cta').click();
    const boxes=panel.locator('.ms-list input');
    await scan();
    assert.equal(await boxes.count(),2);
    await panel.locator('.pill-btn').click();
    await apply();
    assert.equal(await page.evaluate(()=>calls.length),0);
    accept=true;
    await page.evaluate(()=>remote.push({...remote[0],id:'new',start:{date:'2026-12-03'}}));
    await apply();
    await page.waitForFunction(()=>document.querySelector('.google-review').textContent.includes('追加 1件'));
    const calls=await page.evaluate(()=>window.calls);
    assert.equal(calls.length,1);
    assert.equal(calls[0][0],'POST');
    assert.equal(calls[0][2].start.dateTime,'2026-12-04T12:00:00');
    assert.ok(!calls[0][2].description && !calls[0][2].attendees);
    assert.equal(await page.evaluate(()=>db.events[2].gcalId),calls[0][2].id);
    await scan();
    assert.equal(await boxes.count(),0);
    await panel.locator('select').first().selectOption('remove');
    await scan();
    assert.equal(await boxes.count(),3);
    await boxes.last().check();
    await apply();
    await page.waitForFunction(()=>window.calls.length===2);
    assert.deepEqual(await page.evaluate(()=>[window.calls[1].slice(0,2),db.events.length,!!db.events[2].gcalId]),[['DELETE','"v1"'],6,false]);
    await scan();
    await boxes.first().check();
    await page.evaluate(()=>remote[0].etag='"v2"');
    await apply();
    await page.waitForFunction(()=>document.querySelector('.google-review').textContent.includes('見送り 1件'));
    await scan(); await boxes.first().check();
    await page.evaluate(()=>window.fail=true);
    await apply();
    await page.waitForFunction(()=>document.querySelector('.google-review').textContent.includes('中断'));
    assert.equal(await page.evaluate(()=>window.calls.length),2);
    assert.deepEqual(errors,[]);
    console.log('PASS v136 pagination, duplicate, recheck, privacy, delete, etag, failed request');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
