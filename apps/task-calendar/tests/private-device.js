// Test fixture only. The code is never persisted. A non-extractable key still
// requires a trusted origin: same-origin scripts can use it to decrypt.
const PrivateDevice=(()=>{
  async function access(uid,record) {
    const db=await new Promise((resolve,reject)=>{
      const req=indexedDB.open('taskare-device-trial',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('keys');
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>resolve(req.result);
    });
    try {
      return await new Promise((resolve,reject)=>{
        const tx=db.transaction('keys',record?'readwrite':'readonly');
        const store=tx.objectStore('keys');
        const req=record?store.add(record,uid):store.get(uid);
        tx.oncomplete=()=>resolve(req.result);
        tx.onabort=()=>reject(tx.error || Error('device storage'));
      });
    } finally { db.close(); }
  }
  function verify(uid,receipt,copy) {
    if(!uid || receipt?.uid!==uid || !Number.isSafeInteger(receipt.rev) || receipt.rev<1 ||
       receipt.rev!==copy.header.rev || receipt.hash!==copy.header.hash) throw Error('receipt');
  }
  async function enroll(uid,receipt,copy,code,check) {
    const candidate=structuredClone(copy);
    verify(uid,receipt,candidate);
    const {rev,hash}=candidate.header;
    const {wrapped}=JSON.parse(candidate.parts.join(''));
    const key=await PrivateSnapshot.recoverKey(uid,wrapped,code);
    const session=PrivateSnapshot.resume(uid,wrapped,key);
    await session.preview(candidate,rev,check);
    await access(uid,{key,wrapped:{iv:wrapped.iv,body:wrapped.body},rev,hash});
    return reopen(uid,candidate,check);
  }
  async function reopen(uid,copy,check) {
    const record=await access(uid);
    if(!record) throw Error('recovery required');
    verify(uid,{uid,rev:record.rev,hash:record.hash},copy);
    return PrivateSnapshot.resume(uid,record.wrapped,record.key).preview(copy,record.rev,check);
  }
  function promptCode(uid,receipt,copy,check) {
    const dialog=document.createElement('dialog');
    dialog.innerHTML='<form><h2>復旧コードを確認</h2><p>コードは端末の外に保管してください。すべての端末とコードを失うと、管理者も復元できません。ほかの人には渡さないでください。</p><label>控えた復旧コード<input type="password" autocomplete="off" required></label><p role="status"></p><button>復号を確認してこの端末に保存</button><button type="button">やめる</button></form>';
    const form=dialog.querySelector('form'), field=form.querySelector('input');
    let busy=false;
    dialog.oncancel=e=>{if(busy)e.preventDefault();};
    form.querySelector('[type=button]').onclick=()=>{if(!busy)dialog.close();};
    dialog.onclose=()=>{field.value='';dialog.remove();};
    form.onsubmit=async e=>{
      e.preventDefault();
      if(busy)return;
      busy=true;
      const code=field.value.trim(); field.value='';
      try {
        await enroll(uid,receipt,copy,code,check);
        dialog.close();
      } catch {
        dialog.querySelector('[role=status]').textContent='確認できませんでした。控えと端末の保存状態を確認してください。';
      } finally {busy=false;}
    };
    document.body.append(dialog);
    dialog.showModal();
  }
  return {enroll,reopen,promptCode};
})();
