const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function workerTest() {
  const source=fs.readFileSync(path.resolve(__dirname,'../notion-worker.js'),'utf8');
  const worker=(await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))).default;
  const blocks=[];
  let props;
  const original=global.fetch;
  global.fetch=async (url,opts)=>{
    const body=JSON.parse(opts.body||'{}');
    assert.ok(Buffer.byteLength(opts.body||'')<500000);
    if(url.endsWith('/query')) return Response.json({results:[{id:'test'}]});
    if(url.includes('/pages/')) {props=body.properties;return Response.json({id:'test'});}
    if(url.includes('children?')) return Response.json({results:blocks});
    for(const b of body.children) {
      for(const t of b.paragraph.rich_text) {
        assert.ok(t.text.content.length<=2000 && t.text.content.isWellFormed());
        t.plain_text=t.text.content;
      }
      blocks.push(b);
    }
    return Response.json({});
  };
  try {
    const diary='あ'.repeat(1899)+'🌱\n'+ '星🌸。\n'.repeat(44000);
    for(let i=0;i<2;i++) {
      const res=await worker.fetch(new Request('https://example.invalid/',{method:'POST',headers:{'X-TC-Secret':'dummy'},body:JSON.stringify({dbId:'demo',date:'2026-01-01',diary,archiveDiary:true})}),{TC_SHARED_SECRET:'dummy',NOTION_TOKEN:'dummy'});
      assert.equal((await res.json()).archived,true);
      assert.equal(props['日記'],undefined);
      assert.ok(blocks.flatMap(b=>b.paragraph.rich_text.slice(1)).map(t=>t.plain_text).join('')===diary);
    }
  } finally {global.fetch=original;}
}

(async()=>{
  await workerTest();
  const browser=await chromium.launch({executablePath:process.env.TASKARE_BROWSER});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
    const errors=[];
    page.setDefaultTimeout(4500);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('dialog',d=>d.accept());
    await page.route(/^https?:/,r=>r.abort());
    const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
    await page.goto(url);
    await page.locator('#tc-splash').waitFor({state:'hidden'});
    await page.evaluate(()=>{
      const k=todayKey();
      ui.dayLogEditKey=k;
      const ta=buildDayLogCard(k).querySelector('textarea');
      if(ta.maxLength!==-1) throw Error('maxlength');
      ta.value='あ🌸\n'.repeat(3000);ta.dispatchEvent(new Event('input'));
      db.people=['A','B'];db.settings.peopleGroups=['友だち'];
      db.events=[{id:'e',title:'test',date:k,who:['A']}];
      db.annivFolders=[{id:'f',name:'誕生日'}];
      db.anniversaries=['a','b'].map(id=>({id,title:id,date:k,repeat:'yearly'}));
      save();setScreen('peoplebook');
    });
    for(const width of [320,390,1024,1440]) {
      await page.setViewportSize({width,height:844});
      await page.evaluate(width=>{
        db.settings.theme=width===390||width===1440?'dark':'light';
        db.settings.palette=db.settings.theme==='dark'?'velvet':'';
        applyTheme();applyPalette();renderAll();
        const rect=q=>document.querySelector(q).getBoundingClientRect();
        const select=rect('#peoplebook-select'), first=rect('.peoplebook-row');
        const tools=rect('.peoplebook-tools'),actions=rect('.peoplebook-actions');
        if(rect('.peoplebook-card').top<tools.bottom+10 || select.height<44 || select.bottom+10>first.top || actions.right>tools.right || tools.right>width ||
          rect('.peoplebook-actions button').right>=select.left) throw Error('profile layout '+width);
      },width);
      if(process.env.TASKARE_LAYOUT) await page.screenshot({path:process.env.TASKARE_LAYOUT+width+'.png'});
    }
    await page.setViewportSize({width:390,height:844});
    await page.locator('#peoplebook-search').fill('no-match-9999');
    assert.ok(await page.locator('#peoplebook-select').isDisabled());
    await page.locator('#peoplebook-search').fill('A');
    await page.locator('#peoplebook-select').click();
    assert.equal(await page.locator('.paper-list input').count(),1);
    await page.keyboard.press('Escape');
    await page.locator('#peoplebook-search').fill('');
    await page.getByRole('button',{name:'着せ替え',exact:true}).click();
    assert.equal(await page.locator('.paper-option').count(),7);
    await page.locator('.paper-option[value=soda]').click();
    if(process.env.TASKARE_PREVIEW) await page.screenshot({path:process.env.TASKARE_PREVIEW});
    await page.getByText('この用紙にする',{exact:true}).click();
    for(const people of [true,false]) {
      const selector=people?'#peoplebook-body':'#anniv-body';
      if(!people) await page.evaluate(()=>{delete db.settings.hidden['nav:anniv'];setScreen('anniv');});
      for(const del of [false,true]) {
        await page.locator(selector).getByText('選択',{exact:true}).click();
        await page.getByText('すべて選択',{exact:true}).click();
        if(!del) await page.locator('dialog [aria-label=移動先]').selectOption('1');
        await page.getByText(del?'2件を削除':'2件を移動',{exact:true}).click();
        await page.locator('.utility-dialog').waitFor({state:'hidden'});
        assert.ok(await page.evaluate(({people,del})=>people?
          del?db.people.length===0&&db.events[0].who[0]==='A'&&!document.querySelector('.peoplebook-row'):
          db.people.every(n=>personMeta(n).groups[0]==='友だち'):
          del?!db.anniversaries.length:db.anniversaries.every(a=>a.folderId==='f'),{people,del}));
      }
    }
    await page.reload();
    assert.ok(await page.evaluate(()=>db.dayLogs[todayKey()]==='あ🌸\n'.repeat(3000) && db.settings.profilePaper==='soda'));
    await page.evaluate(()=>{
      const base=TaskareVault.pack();
      base.originNotes=Array.from({length:8},(_,i)=>({id:'o'+i,kind:'value',title:'test'}));
      const cloud=structuredClone(base);cloud.originNotes.pop();
      const plan=TaskareVault.plan(base,cloud,base);
      if(!plan.significant || plan.data.originNotes.length!==8 || !plan.conflicts.includes('originNotes')) throw Error('deletion');
      if(TaskareVault.plan(cloud,base,base,'cloud').data.originNotes.length!==8) throw Error('cloud recovery');
      openOrigin();
      db.originNotes=base.originNotes;
    });
    await page.evaluate(async()=>{
      await TaskareVault.protect('test');
      db.originNotes=[];
      save();renderOrigin();
    });
    await page.locator('#origin-history').click();
    await page.locator('.utility-dialog summary').first().waitFor();
    assert.equal(await page.locator('.utility-dialog summary').count(),8);
    assert.equal(await page.evaluate(()=>db.originNotes.length),0);
    await page.keyboard.press('Escape');
    await page.evaluate(()=>{
      editOrigin();
      TaskareVault.store=()=>false;
    });
    await page.getByLabel('言葉・行動',{exact:true}).fill('残す');
    await page.locator('.origin-form button[type=submit]').click();
    assert.equal(await page.getByLabel('言葉・行動',{exact:true}).inputValue(),'残す');
    await page.goto(url+'?profwrite=demo&paper=orbit');
    assert.equal(await page.locator('.prof-public-card').getAttribute('data-paper'),'orbit');
    assert.deepEqual(errors,[]);
    console.log('PASS long diary, mocked Notion replay, papers, bulk move/delete, origin save failure and deletion hold');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
