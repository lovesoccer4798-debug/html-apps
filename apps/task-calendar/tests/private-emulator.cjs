// Invoked only by vault-rules.cjs --private-trial, with localhost-only browser contexts.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

function compose(rules) {
  const trial=fs.readFileSync(path.join(__dirname,'private-emulator.rules'),'utf8');
  const start=rules.indexOf('match /taskareVaults/');
  const end=rules.indexOf('match /shared/');
  assert.ok(start>0 && end>start);
  const guarded=rules.slice(start,end)
    .replace(/(allow (?:create, update|create|update): if ownVault\(\))/g,'$1 && legacyWritable(uid)')
    .replace('allow read, write: if request.auth != null && request.auth.uid == uid;',
      'allow read: if request.auth != null && request.auth.uid == uid; allow write: if request.auth != null && request.auth.uid == uid && legacyWritable(uid);');
  assert.equal(guarded.split('legacyWritable(uid)').length-1,8);
  return rules.slice(0,start)+trial+guarded+rules.slice(end);
}

async function run(client,root) {
  const [a,b,other,guest]=await Promise.all([true,true,'other',false].map(client));
  for(const page of [a,b,other,guest]) {
    await page.addScriptTag({path:path.join(__dirname,'private-snapshot.js')});
    const vault=fs.readFileSync(path.join(root,'vault.js'),'utf8');
    await page.addScriptTag({content:vault.replace('const TaskareVault =','const Trial =').replace('return {protect,load','return {checked,encodeParts,protect,load')});
    await page.evaluate(()=>{
      const store=firebase.firestore(), uid='test-owner';
      const head=store.doc('privateTrial/'+uid);
      const old=store.doc('taskareVaults/'+uid), user=store.doc('users/'+uid);
      const history=old.collection('history').doc('2026-01-01');
      const version=h=>head.collection('versions').doc(h);
      const get=async r=>(await r.get({source:'server'})).data();
      const deny=async fn=>{
        try {await fn();} catch(e) {if(e.code==='permission-denied') return; throw e;}
        throw Error('unexpected grant');
      };
      function write(copy,previous='',legacyRev=2) {
        const header={...copy.header,previous,legacyRev};
        const ref=version(header.hash);
        const batch=store.batch().set(head,header).set(ref,header);
        copy.parts.forEach((body,i)=>batch.set(ref.collection('parts').doc(String(i)),{rev:header.rev,body}));
        return batch;
      }
      async function read(hash) {
        const ref=version(hash), header=await get(ref);
        const parts=await Promise.all(Array.from({length:header.count},async(_,i)=>
          (await get(ref.collection('parts').doc(String(i)))).body));
        return {header,parts};
      }
      window.trial={store,uid,head,old,user,history,version,get,deny,write,read};
    });
  }
  const {code,hash}=await a.evaluate(async()=>{
    const {uid,head,old,user,history,get,deny,write,version}=trial;
    const legacy={rev:1,at:1,body:'dummy-original'};
    await old.set(legacy); await user.set(legacy); await history.set(legacy);
    const source=defaultDb();
    source.originNotes=[];
    source.notes={example:'dummy-note'.repeat(68000)};
    const {code,wrapped}=await PrivateSnapshot.prepare(uid);
    const session=await PrivateSnapshot.unlock(uid,wrapped,code);
    const copy=await session.backup(Trial.checked(Trial.pack(source,null)),1,Trial.encodeParts);
    const hash=copy.header.hash;
    if(copy.parts.length!==2) throw Error('split');
    await deny(()=>write({...copy,parts:copy.parts.slice(0,1)},'',1).commit());
    if(await get(head) || await get(version(hash))) throw Error('partial commit');
    const cycle=old.collection('cycles').doc('d0');
    const split=await Trial.encodeParts('split-'.repeat(145000),2,2);
    const prior=await Trial.encodeParts(legacy.body,1,1);
    const put=(batch,ref,entry,extra={})=>{
      batch.set(ref,{...entry.header,...extra});
      entry.parts.forEach((body,i)=>batch.set(ref.collection('parts').doc(String(i)),{rev:entry.header.rev,body}));
      return batch;
    };
    const batch=put(trial.store.batch(),old,split);
    put(batch,cycle,prior,{bucket:1,day:'2026-01-01'});
    await batch.commit();
    const later=await Trial.encodeParts('next',3,3);
    await deny(()=>write(copy,'',1).commit());
    await deny(()=>put(write(copy),old,later).commit());
    await write(copy).commit();
    const outdated=put(trial.store.batch(),old,later);
    put(outdated,cycle,split,{bucket:2,day:'2026-01-08'});
    await deny(()=>outdated.commit());
    await deny(()=>put(trial.store.batch(),old,later).commit());
    await deny(()=>old.collection('parts').doc('1').delete());
    await deny(()=>user.set({body:'legacy write'}));
    await deny(()=>history.delete());
    await deny(()=>head.delete());
    await deny(()=>version(hash).delete());
    await deny(()=>version(hash).collection('parts').doc('0').update({body:'changed'}));
    await deny(()=>version(hash).collection('parts').doc('1').delete());
    await deny(()=>head.collection('versions').get());
    return {code,hash};
  });
  for(const page of [other,guest]) await page.evaluate(async hash=>{
    const {deny,head,version,get,old}=trial;
    for(const ref of [head,version(hash),version(hash).collection('parts').doc('0'),old]) {
      await deny(()=>get(ref));
      await deny(()=>ref.set({body:'dummy'}));
    }
  },hash);
  await other.evaluate(async()=>{
    await trial.store.doc('taskareVaults/other').set({rev:1,at:1,body:'unrelated'});
  });
  const outcomes=await Promise.all([a,b].map((page,i)=>page.evaluate(async({code,hash,i})=>{
    const {uid,read,write,deny}=trial;
    const copy=await read(hash);
    if(copy.header.hash!==hash || copy.parts.join('').includes('dummy-note')) throw Error('snapshot');
    const session=await PrivateSnapshot.unlock(uid,JSON.parse(copy.parts.join('')).wrapped,code);
    const data=await session.preview(copy,1,Trial.checked);
    if(data.notes.example!=='dummy-note'.repeat(68000)) throw Error('restore');
    data.notes.example='device-'+i;
    const next=await session.backup(data,2,Trial.encodeParts);
    await deny(()=>write(next,'0'.repeat(64)).commit());
    try {await write(next,hash).commit(); return next.header.hash;}
    catch(e) {if(e.code==='permission-denied') return null; throw e;}
  },{code,hash,i})));
  assert.equal(outcomes.filter(Boolean).length,1);
  await b.evaluate(async({hash,code,winner})=>{
    const {get,head,old,history,user,read,uid,deny,write}=trial;
    if((await get(head)).hash!==winner || (await get(old)).rev!==2 ||
      (await get(history)).body!=='dummy-original' || (await get(user)).body!=='dummy-original') throw Error('preservation');
    const cycle=old.collection('cycles').doc('d0');
    const part=async(ref,i)=>(await get(ref.collection('parts').doc(i))).body;
    if((await part(old,'0'))+(await part(old,'1'))!=='split-'.repeat(145000) ||
      (await get(cycle)).bucket!==1 || await part(cycle,'0')!=='dummy-original') throw Error('legacy archive');
    const original=await read(hash), latest=await read(winner);
    const session=await PrivateSnapshot.unlock(uid,JSON.parse(original.parts.join('')).wrapped,code);
    if((await session.preview(original,1,Trial.checked)).notes.example.length!==680000) throw Error('history');
    if(!/^device-[01]$/.test((await session.preview(latest,2,Trial.checked)).notes.example)) throw Error('winner');
    await deny(()=>write(original).commit());
  },{hash,code,winner:outcomes.find(Boolean)});
  console.log('PASS emulator: encrypted split, owner isolation, legacy freeze, migration conflict, concurrent updates and recovery');
}
module.exports={compose,run};
