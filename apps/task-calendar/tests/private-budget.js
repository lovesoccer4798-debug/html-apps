// Trial only. Usage is injected by the test, never inferred from a device's records.
// Reserve 20% of the project allowance for estimation error and other clients.
const PrivateBudget=(()=>{
  const caps={storage:2**30,reads:50000,writes:20000,egress:10*2**30};
  function checkBudget(usage,cost) {
    if(!usage || usage.plan!=='spark' || usage.fresh!==true) throw Error('unknown usage');
    for(const [key,limit] of Object.entries(caps)) {
      const used=usage[key];
      if(!Number.isSafeInteger(used) || used<0) throw Error('unknown usage');
      if(used+(cost[key]||0)>=limit*.8) throw Error(key);
    }
  }
  // Only one outstanding candidate per account per device. Never replace a pending edit.
  async function connect(uid,session,validate) {
    if(!uid || typeof uid!=='string') throw Error('account');
    const db=await new Promise((resolve,reject)=>{
      const r=indexedDB.open('taskare-budget-trial',1);
      r.onupgradeneeded=()=>r.result.createObjectStore('pending');
      r.onsuccess=()=>resolve(r.result);
      r.onerror=()=>reject(r.error);
    });
    function transact(mode,operation) {
      return new Promise((resolve,reject)=>{
        const tx=db.transaction('pending',mode);
        tx.onabort=()=>reject(tx.error||Error('changed'));
        const store=tx.objectStore('pending'), read=store.get(uid);
        tx.oncomplete=()=>resolve(read.result);
        read.onsuccess=()=>operation(read.result,store,tx);
      });
    }
    const pending=()=>transact('readonly',()=>{});
    async function stage(value,base,split) {
      if(base && (base.uid!==uid || !Number.isSafeInteger(base.rev) || base.rev<1 ||
        !/^[0-9a-f]{64}$/.test(base.hash))) throw Error('invalid base');
      const prior=base?{uid,rev:base.rev,hash:base.hash}:null;
      const rev=(prior?.rev||0)+1;
      const copy=await session.backup(value,rev,split);
      await session.preview(copy,rev,validate);
      await transact('readwrite',(old,store,tx)=>{
        if(old) return tx.abort();
        store.add({copy,prior},uid);
      });
      return copy.header.hash;
    }
    async function flush(remote,usage) {
      const item=await pending();
      if(!item) return 'empty';
      const {copy,prior}=item;
      const {rev,hash,count}=copy.header;
      await session.preview(copy,rev,validate);
      const bytes=copy.parts.reduce((n,p)=>n+p.length,0);
      if(bytes>1650000 || count>2) throw Error('size');
      // Budget for two reads of the split snapshot and rule-dependent reads.
      const readCost={reads:32,egress:2*(1650000+16384)};
      checkBudget(usage,readCost);
      const current=await remote.latest();
      const matches=(entry,stamp)=>entry?.header.rev===stamp.rev && entry.header.hash===stamp.hash;
      let confirmed=current;
      if(!matches(current,copy.header)) {
        if(prior ? prior.uid!==uid || !matches(current,prior) : !!current) throw Error('conflict');
        if(current) await session.preview(current,prior.rev,validate);
        // Stop rather than evict a backup until retention is explicitly approved.
        if(rev>24) throw Error('generations');
        checkBudget(usage,{...readCost,writes:2+count,storage:bytes*2+16384});
        await remote.append(copy,prior);
        confirmed=await remote.latest();
      }
      if(!matches(confirmed,copy.header)) throw Error('unconfirmed');
      await session.preview(confirmed,rev,validate);
      await transact('readwrite',(saved,store,tx)=>{
        if(saved?.copy.header.hash!==hash) return tx.abort();
        store.delete(uid);
      });
      return 'confirmed';
    }
    return {stage,pending,flush,close:()=>db.close()};
  }
  return {connect};
})();
