// Isolated browser prototype. No storage, network, or live application entry point.
const PrivateSnapshot = (() => {
  const utf8=new TextEncoder(), text=new TextDecoder('utf-8',{fatal:true});
  const random=n=>crypto.getRandomValues(new Uint8Array(n));
  function encode(bytes) {
    let raw='';
    for(let i=0;i<bytes.length;i+=8192) raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(raw).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  }
  function decode(s,n) {
    if(typeof s!=='string' || !/^[a-zA-Z0-9_-]+$/.test(s)) throw Error('format');
    const bytes=Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
    if((n && bytes.length!==n) || encode(bytes)!==s) throw Error('format');
    return bytes;
  }
  const key=bytes=>crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt']);
  function params(iv,uid,kind,rev) {
    if(!uid || typeof uid!=='string' || !Number.isSafeInteger(rev) || rev<1) throw Error('identity');
    return {name:'AES-GCM',iv,additionalData:utf8.encode(JSON.stringify(['taskare-v2',uid,kind,rev]))};
  }
  async function seal(k,uid,kind,rev,bytes) {
    const iv=random(12);
    const encrypted=await crypto.subtle.encrypt(params(iv,uid,kind,rev),k,bytes);
    return {iv:encode(iv),body:encode(new Uint8Array(encrypted))};
  }
  async function open(k,uid,kind,rev,box) {
    return new Uint8Array(await crypto.subtle.decrypt(params(decode(box.iv,12),uid,kind,rev),k,decode(box.body)));
  }
  async function prepare(uid) {
    const code=encode(random(32)), raw=random(32);
    try { return {code,wrapped:await seal(await key(decode(code,32)),uid,'key',1,raw)}; }
    finally { raw.fill(0); }
  }
  async function recoverKey(uid,wrapped,code) {
    const raw=await open(await key(decode(code,32)),uid,'key',1,wrapped);
    try {
      if(raw.length!==32) throw Error('key');
      return await key(raw);
    } finally { raw.fill(0); }
  }
  async function unlock(uid,wrapped,code) {
    return resume(uid,wrapped,await recoverKey(uid,wrapped,code));
  }
  function resume(uid,wrapped,dataKey) {
      if(dataKey.extractable!==false || dataKey.algorithm.name!=='AES-GCM' ||
        dataKey.algorithm.length!==256 || dataKey.type!=='secret') throw Error('device key');
      return {
        async backup(value,rev,split) {
          const box=await seal(dataKey,uid,'records',rev,utf8.encode(JSON.stringify(value)));
          const body=JSON.stringify({version:2,wrapped,box});
          return split(body,rev,Date.now());
        },
        async preview({header,parts},expectedRev,check) {
          if(header.format!==2 || header.rev!==expectedRev || ![1,2].includes(header.count) ||
            parts.length!==header.count || !parts.every(p=>typeof p==='string' && p.length>0 && p.length<=850000)) throw Error('parts');
          const body=parts.join('');
          if(body.length>1650000) throw Error('size');
          const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',utf8.encode(body))),b=>b.toString(16).padStart(2,'0')).join('');
          if(hash!==header.hash) throw Error('integrity');
          const entry=JSON.parse(body);
          if(entry.version!==2 || entry.wrapped.iv!==wrapped.iv || entry.wrapped.body!==wrapped.body) throw Error('version');
          return check(JSON.parse(text.decode(await open(dataKey,uid,'records',expectedRev,entry.box))));
        }
      };
  }
  return {prepare,unlock,recoverKey,resume};
})();
