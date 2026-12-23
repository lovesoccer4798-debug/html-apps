// Isolated format experiment. Never loaded by the app or connected to Firestore.
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const { subtle } = webcrypto;
const bytes = size => webcrypto.getRandomValues(new Uint8Array(size));
const encode = value => Buffer.from(value).toString('base64url');
const decode = value => Buffer.from(value,'base64url');
const importKey = secret => subtle.importKey('raw',decode(secret),'AES-GCM',false,['encrypt','decrypt']);
const options = (iv,uid,rev) => ({
  name:'AES-GCM', iv, tagLength:128,
  additionalData:Buffer.from(JSON.stringify(['taskare-private-v1',uid,rev])),
});
async function seal(secret,uid,rev,value) {
  const iv=bytes(12);
  const body=await subtle.encrypt(options(iv,uid,rev),await importKey(secret),Buffer.from(JSON.stringify(value)));
  return {version:1,iv:encode(iv),body:encode(body)};
}
async function open(secret,uid,rev,entry) {
  assert.equal(entry.version,1);
  const plain=await subtle.decrypt(options(decode(entry.iv),uid,rev),await importKey(secret),decode(entry.body));
  return JSON.parse(Buffer.from(plain).toString());
}
(async()=>{
  const secret=encode(bytes(32));
  const sample={diary:'テスト用の記録🌸',ledger:[1,2],people:['sample']};
  const entry=await seal(secret,'dummy',1,sample);
  assert.deepEqual(await open(secret,'dummy',1,JSON.parse(JSON.stringify(entry))),sample);
  assert.notEqual(entry.iv,(await seal(secret,'dummy',1,sample)).iv);
  await assert.rejects(open(encode(bytes(32)),'dummy',1,entry));
  await assert.rejects(open(secret,'other',1,entry));
  await assert.rejects(open(secret,'dummy',2,entry));
  const changed=decode(entry.body);
  changed[0]^=1;
  await assert.rejects(open(secret,'dummy',1,{...entry,body:encode(changed)}));
  console.log('PASS isolated envelope round trip and rejection checks');
})().catch(error=>{console.error(error.name);process.exitCode=1;});
