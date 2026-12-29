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
    await page.evaluate(()=>{
      db.settings.hidden={};
      db.people=Array.from({length:30},(_,i)=>'test'+i);
      setScreen('peoplebook');
    });
    const add=async()=>{
      await page.tap('.profile-create-open');
      await page.fill('#profile-new-name','あお');
      await page.tap('.profile-create .cta');
    };
    await add();
    assert.deepEqual(await page.evaluate(()=>[ui.personName,db.people.length,whoNameUniverse().includes('あお'),db.events.length]),['あお',30,true,0]);
    await page.tap('.avatar-options [value=sheep]');
    await page.tap('.prof-done-btn');
    await page.tap('.prof-hero [role=button]');
    await page.tap('.avatar-controls button:last-child');
    assert.equal(await page.innerText('.avatar-controls button:nth-child(2)'),'150%');
    await page.keyboard.press('Escape');
    await page.tap('#person-back');
    await page.tap('.peoplebook-row [role=button]');
    await page.tap('.avatar-viewer .iconbtn');
    await add();
    assert.equal(await page.evaluate(()=>db.peopleProfiles['あお']._avatar),'sheep');
    await page.tap('.prof-edit-mini');
    await page.locator('.avatar-picker input[type=file]').setInputFiles(path.resolve(__dirname,'../assets/aquarium.png'));
    await page.tap('.avatar-crop .iconbtn');
    assert.equal(await page.evaluate(()=>db.peopleProfiles['あお']._avatar),'sheep');
    await page.locator('.avatar-picker input[type=file]').setInputFiles(path.resolve(__dirname,'../assets/aquarium.png'));
    await page.tap('.avatar-crop [aria-label="拡大"]');
    assert.equal(await page.locator('.avatar-crop .avatar-controls button').nth(1).textContent(),'150%');
    await page.click('.crop-accept');
    await page.waitForSelector('.avatar-summary img[src^="blob:"]');
    await page.tap('.avatar-summary .prof-av');
    await page.waitForSelector('.avatar-stage img[src^="blob:"]');
    const stage=page.locator('.avatar-stage');
    const rect=await stage.boundingBox();
    const cx=rect.x+rect.width/2,cy=rect.y+rect.height/2;
    const client=await page.context().newCDPSession(page);
    const touch=(type,d)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:d?[{x:cx-d,y:cy,id:1},{x:cx+d,y:cy,id:2}]:[]});
    await touch('touchStart',25); await touch('touchMove',75); await touch('touchEnd',0);
    await page.waitForFunction(()=>parseInt(document.querySelector('.avatar-controls button:nth-child(2)').textContent)>150);
    await page.keyboard.press('Escape');
    await page.reload();
    await page.locator('#tc-splash').waitFor({state:'hidden'});
    await page.evaluate(()=>setScreen('peoplebook'));
    await page.waitForSelector('.peoplebook-row img[src^="blob:"]');
    const results=await page.evaluate(()=>{
      const codes=new Set(Array.from({length:100},()=>newPublicCode()));
      return [codes.size,[...codes].every(c=>/^[0-9a-f]{32}$/.test(c)),profileRequestUrl('oldcode').endsWith('?profwrite=oldcode')];
    });
    assert.deepEqual(results,[100,true,true]);
    for(const theme of ['dark','light']) for(const view of ['day','week','grid','month','year']){
      const state=await page.evaluate(({theme,view})=>{
        db.events=[{id:'sample',title:'散歩',date:todayKey(),time:'08:00'}];
        Object.assign(db.settings,{palette:'four-color',theme,monthStyle:'timetree'});
        ui.view=view;applyPalette();applyTheme();setScreen('cal');
        const header=getComputedStyle($('.cal-stick'));
        return [header.backgroundImage,header.backgroundColor,view==='day'?getComputedStyle($('.tl-time')).backgroundColor:null,
          view==='month'?getComputedStyle($('.mo-grid')).backgroundColor:null];
      },{theme,view});
      assert.deepEqual(state.slice(0,2),['none','rgba(0, 0, 0, 0)']);
      if(view==='day') assert.equal(state[2],'rgba(0, 0, 0, 0)');
      if(view==='month') assert.notEqual(state[3],'rgba(0, 0, 0, 0)');
      if(process.env.SHOTS && theme==='dark' && ['day','month'].includes(view)) await page.screenshot({path:'/tmp/test139-'+view+'.png'});
    }
    assert.deepEqual(errors,[]);
    console.log('PASS v139 standalone profile, duplicate, character, photo pinch, reload, codes and headers');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
