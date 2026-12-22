const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.TASKARE_BROWSER});
  const errors=[];
  async function device(head=null) {
    const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(5000);
    await p.route(/^https?:/,r=>r.abort());
    await p.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await p.evaluate(seed=>{
      window.mock={head:seed,writes:0,archive:null,legacy:null};
      const snap=x=>({exists:!!x,data:()=>structuredClone(x)});
      const ref={
        get:async options=>{
          if(options.source!=='server'||mock.fail) throw Error('network');
          return snap(mock.head);
        },
        collection:name=>({doc:key=>({name,key,get:async()=>snap(mock.archive)})})
      };
      const service={
        collection:name=>({doc:uid=>{
          if(uid!=='demo') throw Error('uid');
          if(name==='users') return {get:async()=>snap(mock.legacy)};
          if(name!=='taskareVaults') throw Error('path');
          return ref;
        }}),
        runTransaction:async fn=>{
          if(mock.race) { mock.head=mock.race;mock.race=null; }
          const pending=[];
          const result=await fn({
            get:async target=>snap(target===ref?mock.head:mock.archive),
            set:(target,x)=>pending.push([target,x])
          });
          for(const [target,x] of pending){
            if(target===ref){ mock.head=x; mock.writes++; }
            else if(target.name==='history'&&!mock.archive) mock.archive=x;
            else throw Error('archive overwrite');
          }
          return result;
        }
      };
      window.firebase={firestore:()=>service};
      fbReady=true;fbUser={uid:'demo'};
      db.settings.syncUser={email:'test@example.invalid'};
      db.settings.syncEnabled=true;
      db.updatedAt=Date.now()+100000;
      persistLocal();
      window.approve=async (key='local')=>{
        const show=HTMLDialogElement.prototype.showModal;
        HTMLDialogElement.prototype.showModal=function(){
          show.call(this); this.querySelector('[data-choice="'+key+'"]').click();
        };
        try {await TaskareVault.sync(true);} finally {HTMLDialogElement.prototype.showModal=show;}
      };
    },head);
    return p;
  }
  try {
    const pc=await device();
    const original=await pc.evaluate(async()=>{
      db.people=['Demo'];
      db.peopleProfiles={Demo:{nick:'first',_links:{x:'a'},_meta:{favorite:false}}};
      persistLocal();
      await approve();
      return mock.head;
    });
    const phone=await device(original);
    await phone.evaluate(async()=>{await approve();window.alerts=[];flashToast=t=>alerts.push(t);});
    const update=await pc.evaluate(async()=>{
      db.peopleProfiles.Demo.nick='PC';
      db.peopleProfiles.Demo._links.x='b';
      persistLocal();
      await TaskareVault.sync();
      return mock.head;
    });
    const busy=await phone.evaluate(async head=>{
      mock.head=head;
      const input=document.createElement('textarea');
      document.body.append(input);input.focus();
      await TaskareVault.sync();
      await TaskareVault.sync();
      const state=[alerts.length,syncStatus,db.peopleProfiles.Demo.nick];
      input.blur();input.remove();
      return state;
    },update);
    assert.deepEqual(busy,[0,'editing','first']);
    await phone.waitForFunction(()=>syncStatus==='synced' && db.peopleProfiles.Demo.nick==='PC');
    const parallel=await pc.evaluate(async()=>{
      db.peopleProfiles.Demo.nick='second';
      db.peopleProfiles.Demo._meta.favorite=true;
      persistLocal();
      await TaskareVault.sync();
      return mock.head;
    });
    const combined=await phone.evaluate(async head=>{
      mock.head=head;
      db.peopleProfiles.Demo.realName='phone';
      db.peopleProfiles.Demo._meta.pinned=true;
      persistLocal();
      await TaskareVault.sync();
      return [syncStatus,db.peopleProfiles.Demo,alerts.length,mock.head];
    },parallel);
    assert.equal(combined[0],'synced');
    assert.equal(combined[1].realName,'phone');
    assert.equal(combined[1].nick,'second');
    assert.deepEqual(combined[1]._meta,{favorite:true,pinned:true});
    assert.equal(combined[2],0);
    const clash=await pc.evaluate(async head=>{
      mock.head=head;
      await TaskareVault.sync();
      db.peopleProfiles.Demo.nick='desktop';
      db.peopleProfiles.Demo.realName='desktop name';
      persistLocal();
      await TaskareVault.sync();
      return mock.head;
    },combined[3]);
    assert.deepEqual(await phone.evaluate(async head=>{
      mock.head=head;
      db.peopleProfiles.Demo.nick='mobile';
      db.peopleProfiles.Demo.realName='phone name';
      persistLocal();
      const writes=mock.writes;
      for(let i=0;i<3;i++) await TaskareVault.sync();
      return [syncStatus,alerts.length,mock.writes-writes];
    },clash),['review',1,0]);
    await phone.evaluate(()=>{window.manual=TaskareVault.sync(true);});
    const submit=phone.locator('#vault-dialog [data-choice=local]');
    await submit.waitFor();
    assert.ok(await submit.isDisabled());
    assert.equal(await phone.locator('.vault-conflict').count(),2);
    await phone.keyboard.press('Escape');
    await phone.evaluate(async()=>{await window.manual;window.manual=TaskareVault.sync(true);});
    await phone.locator('.vault-conflict').filter({hasText:'desktop name'}).locator('input[value=cloud]').check();
    await phone.locator('.vault-conflict').filter({hasText:'mobile'}).locator('input[value=local]').check();
    await submit.click();
    const resolved=await phone.evaluate(async()=>{
      await window.manual;
      const writes=mock.writes;
      await TaskareVault.sync();
      return [syncStatus,db.peopleProfiles.Demo.nick,db.peopleProfiles.Demo.realName,alerts.length,mock.writes-writes];
    });
    assert.deepEqual(resolved,['synced','mobile','desktop name',1,0]);
    await pc.close();await phone.close();
    const a=await device();
    const first=await a.evaluate(async()=>{
      for(let i=0;i<210;i++){
        const date=toKey(new Date(2026,0,1+i));
        db.events.push({id:'e'+i,date,title:'test',time:'10:00',gcalId:'g'+i});
        db.tasks.push({id:'t'+i,date,title:'task'});
        db.sleep[date]={wake:'08:00'};
        db.dayLogs[date]={note:'test'};
      }
      db.peopleProfiles.test={name:'test'};
      db.originNotes.push({id:'value1',title:'test'});
      db.routines.push({id:'routine1',title:'test'});
      const book={categories:[{id:'c1',name:'Test',type:'out',icon:'本',color:1},{id:'c2',name:'Test',type:'in',icon:'本',color:2}],
        entries:[{id:'t1',date:'2026-01-01',amount:100,categoryId:'c1',memo:''}],budgets:{'2026-01':{total:200}}};
      TaskareVault.writeLedger(book,'null');
      TaskareVault.stop();
      await TaskareVault.sync();
      const before=[mock.writes,syncStatus];
      await approve();
      return {before,head:mock.head,status:syncStatus,err:syncErrCode,archive:mock.archive?.rev};
    });
    assert.deepEqual(first.before,[0,'review']);
    assert.equal(first.status,'synced',first.err);
    assert.equal(first.archive,1);
    const b=await device(first.head);
    const pulled=await b.evaluate(async()=>{
      await TaskareVault.sync();
      const before=[db.events.length,mock.writes,syncStatus];
      await approve();
      return {before,status:syncStatus,err:syncErrCode,writes:mock.writes,
        counts:[db.events.length,db.tasks.length,Object.keys(db.sleep).length,Object.keys(db.dayLogs).length,
          db.originNotes.length,db.routines.length,Object.keys(db.peopleProfiles).length,TaskareVault.book()?.entries.length],
        different:TaskareVault.validOwner('other')};
    });
    assert.deepEqual(pulled.before,[0,0,'review']);
    assert.equal(pulled.status,'synced',pulled.err);
    assert.deepEqual(pulled.counts,[210,210,210,210,1,1,1,1]);
    assert.equal(pulled.different,false);
    assert.equal(pulled.writes,0);
    const next=await a.evaluate(async()=>{
      db.notes['2026-01-01']='offline';persistLocal();mock.fail=true;
      await TaskareVault.sync();
      const failed=[syncStatus,mock.head.rev];
      mock.fail=false;await TaskareVault.sync();
      return {failed,head:mock.head,archive:mock.archive.rev};
    });
    assert.deepEqual(next.failed,['error',1]);
    assert.equal(next.head.rev,2);
    assert.equal(next.archive,1);
    const race=await b.evaluate(async concurrent=>{
      db.notes['2026-01-02']='other';persistLocal();mock.race=concurrent;
      await TaskareVault.sync();
      const before=[syncStatus,mock.writes,mock.head.rev];
      TaskareVault.stop();
      await TaskareVault.sync();
      const after=[syncStatus,mock.writes,Object.keys(db.notes).length];
      const base=TaskareVault.pack(),left=structuredClone(base),right=structuredClone(base);
      left.tasks[0].title='a';right.tasks[0].title='b';
      const conflict=TaskareVault.plan(left,right,base,'cloud');
      db.events=[];persistLocal();await TaskareVault.sync();
      return {before,after,conflict:[conflict.conflicts.length,conflict.data.tasks[0].title],
        loss:[syncStatus,JSON.parse(mock.head.body).events.length,mock.writes]};
    },next.head);
    assert.deepEqual(race.before,['pending',0,2]);
    assert.deepEqual(race.after,['synced',1,2]);
    assert.deepEqual(race.conflict,[1,'b']);
    assert.deepEqual(race.loss,['review',210,1]);
    const copy=await a.evaluate(()=>{
      const file=TaskareVault.backup();
      delete file.payload.ledger;
      file.payload.db.notes['2026-04-04']='ok';
      return file;
    });
    await a.setInputFiles('#backup-file',{name:'dummy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(copy))});
    await Promise.all([
      a.waitForEvent('load',{timeout:8000}),
      a.locator('#vault-dialog [data-choice=merge]').click()
    ]);
    await a.waitForFunction(()=>typeof TaskareVault!=='undefined' && TaskareVault.needsReview());
    const restored=await a.evaluate(async()=>{
      const date='2026-01-01';
      db.settings.gcal={on:true};
      gcalEnsureMonth=()=>{};
      gcalEvents[date]=[{id:'g0',time:'12:00',title:'different'}];
      return [db.notes['2026-04-04'],db.events.length,db.settings.syncEnabled,TaskareVault.book()?.entries.length,
        gcalItemsFor(date).length,TaskareVault.ok()];
    });
    assert.deepEqual(restored,['ok',210,false,1,0,true]);
    const reconnect=await a.evaluate(async head=>{
      let writes=0;
      fbReady=true;fbUser={uid:'demo'};
      window.firebase={firestore:()=>({
        collection:()=>({doc:()=>({get:async()=>({exists:true,data:()=>head})})}),
        runTransaction:()=>{writes++;throw Error('unexpected');}
      })};
      await TaskareVault.sync();
      const held=!TaskareVault.enabled();
      db.settings.syncEnabled=true;
      TaskareVault.toggle(true);
      await TaskareVault.sync();
      return [held,syncStatus,writes,db.events.length];
    },next.head);
    assert.deepEqual(reconnect,[true,'review',0,210]);
    const legacy=await browser.newPage();
    await legacy.route(/^https?:/,r=>r.abort());
    await legacy.goto(a.url());
    const old=await legacy.evaluate(seed=>{
      const raw=JSON.stringify({tasks:[{id:'old',title:'legacy'}],settings:{}});
      localStorage.setItem(STORAGE_V2,raw);
      localStorage.setItem('taskare-ledger-v1',JSON.stringify(JSON.parse(seed.body).ledger));
      return raw;
    },first.head);
    await legacy.reload();
    assert.deepEqual(await legacy.evaluate(()=>{
      const stored=persistLocal();
      return [stored,db.tasks.length,TaskareVault.backup().payload.ledger?.entries.length,
        localStorage.getItem(STORAGE_V2),!!localStorage.getItem('taskare-ledger-v1')];
    }),[true,1,1,old,true]);
    const c=await device();
    assert.deepEqual(await c.evaluate(async()=>{
      mock.legacy={tasks:[{id:'old',title:'test'}]};
      await TaskareVault.sync();
      const before=[mock.writes,syncStatus];
      await approve();
      return [...before,db.tasks.length,mock.writes];
    }),[0,'review',1,1]);
    assert.deepEqual(errors,[]);
    console.log('PASS v124: first login, legacy migration, ledger, offline retry, race, deletion hold, restore, Google ID');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
