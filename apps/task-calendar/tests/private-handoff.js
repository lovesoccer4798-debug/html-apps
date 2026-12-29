// Isolated IndexedDB model for a separate, append-only encrypted collection.
// A receipt must come directly from the already verified device.
const PrivateHandoff=(()=>{
  function request(r) {
    return new Promise((resolve,reject)=>{
      r.onsuccess=()=>resolve(r.result);
      r.onerror=()=>reject(r.error);
    });
  }
  async function connect(uid) {
    if(!uid || typeof uid!=='string') throw Error('identity');
    const open=indexedDB.open('taskare-isolated-handoff',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('snapshots');
    const db=await request(open);
    const range=IDBKeyRange.bound([uid,0],[uid,Number.MAX_SAFE_INTEGER]);
    async function latest() {
      const store=db.transaction('snapshots').objectStore('snapshots');
      return (await request(store.openCursor(range,'prev')))?.value;
    }
    function receipt(copy) {
      const {rev,hash}=copy.header;
      return {uid,rev,hash};
    }
    async function verify(copy,trusted,code,check) {
      if(!trusted || trusted.uid!==uid || trusted.hash!==copy.header.hash ||
         trusted.rev!==copy.header.rev || !Number.isSafeInteger(trusted.rev) || trusted.rev<1) throw Error('stale');
      const {wrapped}=JSON.parse(copy.parts.join(''));
      const session=await PrivateSnapshot.unlock(uid,wrapped,code);
      const preview=await session.preview(copy,trusted.rev,check);
      return {session,preview};
    }
    // Persist only an authenticated candidate. Recheck the head in the write transaction.
    async function append(candidate,base,code,check) {
      const {format,rev,at,count,hash}=candidate.header;
      const copy={header:{format,rev,at,count,hash},parts:[...candidate.parts]};
      if(!Number.isSafeInteger(at)) throw Error('timestamp');
      const entry=JSON.parse(copy.parts.join(''));
      const fields=box=>({iv:box.iv,body:box.body});
      if(JSON.stringify({version:2,wrapped:fields(entry.wrapped),box:fields(entry.box)})!==copy.parts.join('')) throw Error('fields');
      const prior=base && {...base};
      const next=receipt(copy);
      if(next.rev!==(prior?prior.rev+1:1)) throw Error('sequence');
      await verify(copy,next,code,check);
      if(prior) {
        const current=await latest();
        if(!current) throw Error('missing base');
        if(current.header.rev===next.rev && current.header.hash===next.hash) return next;
        const {session}=await verify(current,prior,code,check);
        await session.preview(copy,next.rev,check);
      }
      return new Promise((resolve,reject)=>{
        const tx=db.transaction('snapshots','readwrite');
        tx.oncomplete=()=>resolve(next);
        tx.onabort=()=>reject(tx.error || Error('conflict'));
        const store=tx.objectStore('snapshots');
        const cursor=store.openCursor(range,'prev');
        cursor.onsuccess=()=>{
          const head=cursor.result?.value.header;
          if(head && head.rev===next.rev && head.hash===next.hash) return;
          if(prior ? head?.rev!==prior.rev || head.hash!==prior.hash : !!head) return tx.abort();
          store.add(copy,[uid,next.rev]);
        };
      });
    }
    return {latest,append,verify,close:()=>db.close()};
  }
  return {connect};
})();
