'use strict';

// v3 keeps the calendar and ledger atomic. Legacy clients cannot write this key.
const TaskareVault = (() => {
  const KEY = 'nest.task-calendar.v3';
  const SETTINGS = ('profilePaper theme accent font monthStyle fontSize sleepMode zoomLock styleVariant systemUI monthEdge monthHideRoutines invertEvents monthChipCenter startView timerStyle notePrivDefault appIcon userName senderName peopleGroups hidden edgeCals edgePeople dayLogName cardMaterial designFavorites favPresets navIcons navStyle palette paletteRotation schedTemplate stickyHeader tintTimed toggleAnimal bookingTemplate bookingInvitationTemplate').split(' ');
  const json = JSON.stringify;
  const clone = value => JSON.parse(json(value));
  const same = (a,b) => json(a) === json(b);
  const object = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const select = (src,keys) => Object.fromEntries(keys.filter(k=>Object.hasOwn(src,k)).map(k=>[k,src[k]]));
  let raw = null, ledger = null, meta = {}, blocked = false, legacyLedger;
  let historyDB, dailyKey, historyError = false, running = false, epoch = 0, unsubscribe, notified, editTimer;
  let again = false, restoring = false;
  const stale = () => blocked || localStorage.getItem(KEY)!==raw;
  function validate(data, strict=false) {
    if (!object(data) || !Array.isArray(data.tasks) || !object(data.settings)) throw Error('format');
    const shape = defaultDb();
    for (const [k,v] of Object.entries({...shape,originNotes:[]})) {
      if (!(k in data) && !strict) continue;
      if (Array.isArray(v) && !Array.isArray(data[k])) throw Error('array');
      if (object(v) && !object(data[k])) throw Error('object');
    }
    for (const x of [...data.tasks,...(data.events||[])]) {
      if (!x?.id || typeof x.title!=='string') throw Error('item');
    }
    return data;
  }
  function load() {
    try {
      raw=localStorage.getItem(KEY);
      if(raw!==null) {
        const state=JSON.parse(raw);
        if(state.schema!==3 || !object(state.meta)) throw Error('schema');
        meta=state.meta;
        ledger=state.ledger;
        if(ledger!==null && !TaskareLedger.valid(ledger)) throw Error('ledger');
        return validate(state.db,true);
      }
      legacyLedger=localStorage.getItem('taskare-ledger-v1');
      if(legacyLedger!==null) {
        ledger=JSON.parse(legacyLedger);
        if(!TaskareLedger.valid(ledger)) throw Error('ledger');
      }
      const previous=localStorage.getItem(STORAGE_V2);
      if(previous!==null) return validate(JSON.parse(previous));
      const first=localStorage.getItem(STORAGE_V1);
      if(first!==null) {
        const tasks=JSON.parse(first).tasks;
        if(!Array.isArray(tasks)) throw Error('legacy');
        return {tasks:tasks.map(t=>({time:null,...t}))};
      }
    } catch {
      blocked=true;
    }
    return null;
  }
  function alertStorage() {
    const bar=$('#vault-alert');
    bar.hidden=false;
    bar.textContent='端末の保存内容を確認できません。上書きと同期を停止しました。別タブの変更や空き容量を確認し、画面を閉じる前に未保存の内容を控えてください。';
  }
  function store(next,book=ledger,info=meta) {
    try {
      if(stale() || (raw===null && localStorage.getItem('taskare-ledger-v1')!==legacyLedger)) throw Error('stale');
      const updated=json({schema:3,db:next,ledger:book,meta:info});
      localStorage.setItem(KEY,updated);
      raw=updated;
      ledger=book;
      meta=info;
      daily();
      return true;
    } catch {
      blocked=true;
      stop();
      alertStorage();
      return false;
    }
  }
  function writeLedger(next,prior) {
    if(blocked || json(ledger)!==prior) return false;
    const saved=store({...db,updatedAt:Date.now()},next);
    if(saved) {
      db.updatedAt=JSON.parse(raw).db.updatedAt;
      scheduleCloudPush();
    }
    return saved;
  }
  function history() {
    if(!historyDB) historyDB=new Promise((resolve,reject)=>{
      const request=indexedDB.open('taskare-vault-history',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('copies');
      request.onsuccess=()=>resolve(request.result);
      request.onerror=request.onblocked=()=>reject(Error('history'));
    });
    return historyDB;
  }
  async function record(key,value) {
    const h=await history();
    return new Promise((resolve,reject)=>{
      const tx=h.transaction('copies',value===undefined?'readonly':'readwrite');
      const s=tx.objectStore('copies');
      const req=key===null?s.getAllKeys():s.get(key);
      req.onsuccess=()=>{
        if(value!==undefined && req.result===undefined) s.add(value,key);
        else if(value!==undefined && !same(value,req.result) && !key.startsWith('day:')) tx.abort();
      };
      tx.oncomplete=()=>resolve(req.result);
      tx.onerror=tx.onabort=()=>reject(Error('history'));
    });
  }
  function backup(current=db,book=ledger) {
    const clean=clone(current);
    clean.settings={...select(clean.settings,SETTINGS),syncEnabled:false,timerNotify:false,gcalAutoPush:false};
    clean.running=null;
    return {taskareRestore:124,savedAt:new Date().toISOString(),payload:{db:clean,ledger:book}};
  }
  function daily() {
    const key='day:'+todayKey()+':'+(meta.owner||'local');
    if(key===dailyKey || blocked) return;
    dailyKey=key;
    record(key,backup(JSON.parse(raw).db)).catch(()=>{historyError=true;dailyKey=null;});
  }
  async function checkpoint(reason) {
    const stamp=Date.now();
    const key='copy:'+stamp+':'+(meta.owner||'local')+':'+reason+':'+newId('v');
    await record(key,backup());
    return stamp;
  }
  const idOf = item => typeof item==='string'?item:item?.id;
  function keyed(items) {
    const map=new Map();
    for(const item of items||[]) {
      const key=idOf(item);
      if(!key || map.has(key)) throw Error('duplicate');
      map.set(key,item);
    }
    return map;
  }
  function pack(source=db,book=ledger) {
    const data=select(source,[...SYNC_KEYS_ARR,...SYNC_KEYS_OBJ]);
    for(const k of ['events','tasks']) data[k]=data[k].filter(x=>!isSharedCal(x.calendarId));
    data.settings=select(source.settings,SETTINGS);
    data.ledger=book;
    return clone(data);
  }
  function checked(x) {
    if(!object(x) || !object(x.settings)) throw Error('shape');
    for(const k of SYNC_KEYS_ARR) {
      if(!Array.isArray(x[k])) throw Error('array');
      keyed(x[k]);
    }
    for(const k of SYNC_KEYS_OBJ) if(!object(x[k])) throw Error('map');
    if(x.ledger!==null && !TaskareLedger.valid(x.ledger)) throw Error('ledger');
    validate(x);
    return pack(x,x.ledger);
  }
  function stats(x) {
    return Object.fromEntries(Object.entries({
      '予定':x.events,'タスク':x.tasks,'日記':x.dayLogs,'ひとこと':x.notes,'睡眠':x.sleep,
      'プロフィール':x.peopleProfiles,'ルーティン':x.routines,'原点ノート':x.originNotes,
      '記念日':x.anniversaries,'目標':x.goals,'家計簿':x.ledger?.entries,'月別予算':x.ledger?.budgets
    }).map(([k,v])=>[k,Object.keys(v||{}).length]));
  }
  // Unrelated additions always survive. Only a common base can establish a deletion.
  function plan(local,cloud,base,prefer='local') {
    const conflicts=[], details=[];
    let removed=0, significant=false;
    function conflict(a,b,path,key,field) {
      conflicts.push(path);
      const index=details.push({a,b,path,key,field})-1;
      return (Array.isArray(prefer)?prefer[index]:prefer)==='cloud'?b:a;
    }
    function choose(a,b,c,path,key,field) {
      if(same(a,b)) return a;
      if(base && path==='originNotes' && c!==undefined && (a===undefined || b===undefined)) {
        significant=true;
        return conflict(a,b,path,key,field);
      }
      if(base && same(a,c)) return b;
      if(base && same(b,c)) return a;
      if(!base && (a===undefined || b===undefined)) return a===undefined?b:a;
      if(path==='peopleProfiles' && object(a) && object(b) && (!c || object(c)) &&
          !a._removed && !b._removed && (!field || field==='_links' || field==='_meta')) {
        const entries=[];
        for(const k of new Set([...Object.keys(b),...Object.keys(a),...Object.keys(c||{})])) {
          const own=x=>x && Object.hasOwn(x,k)?x[k]:undefined;
          const v=choose(own(a),own(b),own(c),path,key,field?field+'.'+k:k);
          if(v!==undefined) entries.push([k,v]);
        }
        return Object.fromEntries(entries);
      }
      return conflict(a,b,path,key,field);
    }
    function rows(a,b,c,path) {
      const items=new Map();
      let lost=0;
      for(const key of new Set([...b.keys(),...a.keys(),...c.keys()])) {
        const v=choose(a.get(key),b.get(key),c.get(key),path,key);
        if(v!==undefined) items.set(key,v);
        else if(a.has(key)||b.has(key)) lost++;
      }
      removed+=lost;
      if(lost && (path==='originNotes' || lost>=5 || lost*3>=Math.max(a.size,b.size))) significant=true;
      return items;
    }
    const arr=(a,b,c,k)=>Array.from(rows(keyed(a),keyed(b),keyed(c),k).values());
    const map=v=>new Map(Object.entries(v||{}));
    const obj=(a,b,c,k)=>Object.fromEntries(rows(map(a),map(b),map(c),k));
    const result={};
    for(const k of SYNC_KEYS_ARR) result[k]=arr(local[k],cloud[k],base?.[k],k);
    for(const k of [...SYNC_KEYS_OBJ,'settings']) result[k]=obj(local[k],cloud[k],base?.[k],k);
    const a=local.ledger,b=cloud.ledger,c=base?.ledger;
    result.ledger=(!a||!b)?a||b:{
      entries:arr(a.entries,b.entries,c?.entries,'明細'),
      categories:arr(a.categories,b.categories,c?.categories,'カテゴリ'),
      budgets:obj(a.budgets,b.budgets,c?.budgets,'予算')
    };
    return {data:checked(result),conflicts,details,removed,significant};
  }
  function combined(data) {
    const result={...db,...select(data,[...SYNC_KEYS_ARR,...SYNC_KEYS_OBJ]),settings:{...db.settings,...data.settings}};
    for(const k of ['events','tasks']) result[k]=data[k].concat(db[k].filter(x=>isSharedCal(x.calendarId)));
    return result;
  }
  const fmt = t => t ? new Date(t).toLocaleString('ja-JP') : '未記録';
  function conflictFields(sheet,review,submit) {
    const labels={peopleProfiles:'プロフィール',dayLogs:'日記',notes:'メモ',tasks:'タスク',events:'予定',
      originNotes:'原点ノート',sleep:'睡眠',routines:'ルーティン',settings:'設定',anniversaries:'記念日',
      people:'人物',calendars:'カレンダー',goals:'目標',periodNotes:'振り返り',_avatar:'アイコン',
      '_meta.favorite':'お気に入り','_meta.pinned':'ピン留め','_meta.groups':'グループ',_guestbook:'回答',_requests:'依頼履歴'};
    const fields={title:'タイトル',date:'日付',time:'開始',end:'終了',endTime:'終了',who:'誰と',place:'場所',
      color:'色',memo:'メモ',reason:'理由',reflection:'ひとこと',pinned:'固定',updatedAt:'更新日時',
      createdAt:'作成日時',bed:'就寝',wake:'起床',done:'完了',amount:'金額',name:'名前'};
    const show=(v,other)=>{
      if(v===null) return '未設定';
      if(v===undefined || v?._removed) return '削除する';
      if(typeof v==='boolean') return v?'オン':'オフ';
      if(typeof v==='string') return v || '空欄';
      if(object(v)) {
        const keys=[...new Set([...Object.keys(v),...Object.keys(other||{})])].filter(k=>!['id','code','requestCode'].includes(k) && !same(v[k],other?.[k]));
        if(keys.length) return keys.map(k=>{
          const label=fields[k]||PROFILE_FIELDS.find(f=>f.key===k)?.label||labels[k]||k;
          const value=k==='url' && v.code?'リンク発行済み':/^(createdAt|updatedAt)$/.test(k) && typeof v[k]==='number'?fmt(v[k]):show(v[k]);
          return label+'　'+value;
        }).join('\n');
        return v.title||v.name||'変更のない項目のみ';
      }
      if(Array.isArray(v)) return v.map(item=>show(item)).join('、')||'なし';
      return String(v);
    };
    const hint=el('p','hint','');
    hint.setAttribute('aria-live','polite');
    const cells=sheet.querySelectorAll('table tr td:last-child');
    function update() {
      const left=review.selected.filter(v=>!v).length;
      submit.disabled=left>0;
      const preview=left?null:review.preview();
      hint.textContent=left?'あと'+left+'件、残す内容を選んでください。':
        preview.removed?'削除が反映される記録が'+preview.removed+'件あります。':'選んだ内容と、それ以外の変更をまとめます。';
      const counts=preview?Object.values(stats(preview.data)):[];
      cells.forEach((cell,i)=>{cell.textContent=left?'—':String(counts[i]);});
    }
    review.details.forEach(({a,b,key,path,field},i)=>{
      const box=el('fieldset','vault-conflict');
      const name=[...PROFILE_FIELDS,...PROFILE_SOCIAL_FIELDS].find(f=>f.key===field?.replace(/^_links\./,''))?.label;
      box.append(el('legend','',[labels[path]||path,a?.title||b?.title||key,name||labels[field]||field].filter(Boolean).join(' ・ ')));
      for(const [side,label,value] of [['local','この端末',a],['cloud','クラウド',b]]) {
        const row=el('label');
        const radio=el('input');
        radio.type='radio';radio.name='resolve-'+i;radio.value=side;
        radio.onchange=()=>{review.selected[i]=side;update();};
        row.append(radio,el('strong','',label),el('span','',show(value,side==='local'?b:a)));
        box.append(row);
      }
      sheet.insertBefore(box,submit);
    });
    sheet.insertBefore(hint,submit);
    update();
  }
  function dialog(title,desc,actions,columns=[],review=null) {
    const sheet=$('#vault-dialog');
    if(sheet.open) return Promise.resolve(null);
    sheet.replaceChildren(el('h2','',title),el('p','',desc));
    if(columns.length) {
      const table=el('table');
      const header=el('tr');
      header.append(el('th','','項目'),...columns.map(c=>el('th','',c[0])));
      table.append(header);
      const counts=columns.map(c=>stats(c[1]));
      for(const k of Object.keys(counts[0])) {
        const tr=el('tr');
        tr.append(el('td','',k),...counts.map(x=>el('td','',String(x[k]))));
        table.append(tr);
      }
      sheet.append(table);
    }
    return new Promise(resolve=>{
      sheet.returnValue='';
      for(const [key,label] of [...actions,['','キャンセル']]) {
        const b=el('button','cta'+(key?'':' ghost'),label);
        b.type='button';
        b.dataset.choice=key;
        b.onclick=()=>sheet.close(key);
        sheet.append(b);
      }
      if(review) conflictFields(sheet,review,sheet.querySelector('[data-choice=local]'));
      sheet.onclose=()=>{
        const result=sheet.returnValue;
        sheet.replaceChildren();
        resolve(result||null);
      };
      sheet.showModal();
      sheet.scrollTop=0;
    });
  }
  function refresh() {
    applyTheme(); applyFont(); applySize(); applyStyle(); applyPalette(); applyZoomLock(); applyStickyHeader();
    renderAll();
  }
  function stop() {
    epoch++;
    clearTimeout(fbPushTimer);
    unsubscribe?.(); unsubscribe=null;
    again=false; notified=null; clearTimeout(editTimer);
  }
  function errorText(e) {
    if(/permission|denied/i.test(e?.code||'')) return '保護用の保存先にアクセスできません。設定を確認してください。';
    if(e.message==='parts') return '分割データが一致しません。反映を停止しました。再比較してください。';
    if(e.message==='clock') return '控えの日付を確認できません。端末の時計を確認してください。';
    if(e.message==='size') return '同期容量の上限です。ファイルを書き出してください。';
    if(e.message==='changed') return '同期中に変更がありました。再比較してください。';
    if(e.message==='revision' || e.message==='missing') return 'クラウドの世代が一致しません。同期を停止しました。';
    if(e.message==='owner') return '別アカウントの記録です。同期を停止しました。';
    if(e.message==='history') return '保護用コピーを保存できません。端末の空き容量を確認してください。';
    return '同期できませんでした。接続と保存状態を確認してください。';
  }
  function mark(status,message='') {
    if(status==='synced') notified=null;
    syncErrCode=message;
    setSyncStatus(status);
  }
  function enabled() {
    return !blocked && !restoring && fbUser && fbReady && db.settings.syncEnabled!==false
      && (!meta.owner || meta.owner===fbUser.uid);
  }
  function observe(ref) {
    if(unsubscribe || !ref.onSnapshot) return;
    unsubscribe=ref.onSnapshot(snap=>{
      if(!enabled() || snap.metadata?.fromCache || snap.metadata?.hasPendingWrites) return;
      if((snap.data()?.rev||0)!==meta.rev) schedule(300);
    },()=>{unsubscribe=null;mark('error','他の端末の変更を確認できません。');});
  }
  function schedule(ms=2500) {
    if(!enabled()) return;
    clearTimeout(fbPushTimer);
    mark('pending');
    fbPushTimer=setTimeout(()=>sync(),ms);
  }
  function baseKey(uid,rev) { return 'base:'+uid+':'+rev; }
  const encoder=new TextEncoder();
  const limit=split=>split?1650000:900000;
  function slots(day) {
    const d=Date.parse(day+'T00:00:00Z')/86400000;
    const month=Number(day.slice(0,4))*12+Number(day.slice(5,7))-1;
    return [['d',d,7],['w',Math.floor((d-4)/7),4],['m',month,12]]
      .map(([prefix,bucket,n])=>({id:prefix+(bucket%n),bucket}));
  }
  async function digest(bytes) {
    const hash=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
  }
  async function encodeParts(body,rev,at) {
    const bytes=encoder.encode(body);
    if(bytes.length>limit(true)) throw Error('size');
    let cut=Math.min(850000,bytes.length);
    while((bytes[cut]&192)===128) cut--;
    const decode=b=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b);
    const parts=[decode(bytes.subarray(0,cut))];
    if(cut<bytes.length) parts.push(decode(bytes.subarray(cut)));
    return {header:{format:2,rev,at,count:parts.length,hash:await digest(bytes)},parts};
  }
  function putParts(tx,ref,encoded,extra={}) {
    const {header,parts}=encoded;
    tx.set(ref,{...header,...extra});
    parts.forEach((body,i)=>tx.set(ref.collection('parts').doc(String(i)),{rev:header.rev,body}));
  }
  function headerOf(snapshot) {
    if(snapshot.metadata?.fromCache || snapshot.metadata?.hasPendingWrites) throw Error('cache');
    if(!snapshot.exists) return null;
    const e=snapshot.data();
    if(!Number.isSafeInteger(e.rev) || e.rev<1) throw Error('format');
    if(e.format===2) {
      if(![1,2].includes(e.count) || !/^[a-f0-9]{64}$/.test(e.hash)) throw Error('format');
    } else if(e.format!==undefined || typeof e.body!=='string') throw Error('format');
    return e;
  }
  async function cloudRead(snapshot) {
    const e=headerOf(snapshot);
    if(!e) return null;
    let body=e.body;
    if(e.format===2) {
      const pieces=await Promise.all(Array.from({length:e.count},async (_,i)=>{
        const snap=await snapshot.ref.collection('parts').doc(String(i)).get({source:'server'});
        const part=snap.data();
        if(snap.metadata.fromCache || snap.metadata.hasPendingWrites || part?.rev!==e.rev || typeof part.body!=='string') throw Error('parts');
        return part.body;
      }));
      body=pieces.join('');
      if(await digest(encoder.encode(body))!==e.hash) throw Error('parts');
    }
    return {...e,body,data:checked(JSON.parse(body))};
  }
  async function publish(service,ref,head,data,guard,split) {
    const body=json(data);
    if(encoder.encode(body).length>limit(split)) throw Error('size');
    const rev=(head?.rev||0)+1;
    const day=todayKey();
    const next=split?await encodeParts(body,rev,Date.now()):null;
    const prior=split && head?await encodeParts(head.body,head.rev,head.at):next;
    return service.runTransaction(async tx=>{
      const current=headerOf(await tx.get(ref));
      if(current?.rev!==head?.rev || current?.format!==head?.format ||
        (split && head?.format===2 ? current.hash!==head.hash : current?.body!==head?.body)) throw Error('changed');
      if(split) {
        const pending=[];
        for(const {id,bucket} of slots(day)) {
          const dest=ref.collection('cycles').doc(id);
          const saved=headerOf(await tx.get(dest));
          if(saved && (!Number.isSafeInteger(saved.bucket) || saved.bucket>bucket || saved.day>day)) throw Error('clock');
          if(!saved || saved.bucket<bucket) pending.push({dest,bucket});
        }
        guard();
        for(const {dest,bucket} of pending) putParts(tx,dest,prior,{bucket,day});
        putParts(tx,ref,next);
      } else {
        const archive=ref.collection('history').doc(day);
        const copy=await tx.get(archive);
        guard();
        const entry={rev,body,at:Date.now()};
        if(!copy.exists) tx.set(archive,current?{rev:current.rev,body:current.body,at:current.at}:entry);
        tx.set(ref,entry);
      }
      return rev;
    });
  }
  function formBusy() {
    return !!document.querySelector('dialog[open],.scrim.is-open') ||
      /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || TaskareLedger.editing();
  }
  function deferEdit() {
    mark('editing');
    clearTimeout(editTimer);
    const token=epoch;
    function resume() {
      if(token!==epoch || !enabled() || syncStatus!=='editing') return;
      if(formBusy()) editTimer=setTimeout(resume,800);
      else schedule(300);
    }
    editTimer=setTimeout(resume,800);
  }
  function review(uid) {
    if(notified!==uid) {
      notified=uid;
      flashToast('設定の「アカウントと同期」で記録の比較が必要です');
    }
    mark('review');
  }
  async function sync(manual=false,upgrade=false) {
    if(!enabled()) return;
    if(running) { again=true; return; }
    if(!navigator.onLine) {mark('offline');return;}
    running=true;
    const token=epoch, uid=fbUser.uid, stamp=raw;
    const guard=()=>{
      if(epoch!==token || !enabled() || fbUser.uid!==uid || stamp!==raw || stale()) throw Error('changed');
    };
    try {
      guard();
      mark('loading');
      const service=window.firebase.firestore();
      const ref=service.collection('taskareVaults').doc(uid);
      const head=await cloudRead(await ref.get({source:'server'}));
      if(meta.split && head?.format!==2) throw Error('revision');
      const split=upgrade || head?.format===2;
      if(upgrade && (!manual || !head || !meta.rev)) throw Error('missing');
      guard();
      let remote=head?.data, rev=head?.rev||0;
      let old;
      if(!head) {
        if(meta.rev) throw Error('missing');
        const legacy=await userDocRef().get({source:'server'});
        guard();
        if(legacy.metadata?.fromCache) throw Error('cache');
        if(legacy.exists) {
          old=legacy.data();
          remote=checked(pack({...defaultDb(),originNotes:[],...select(old,[...SYNC_KEYS_ARR,...SYNC_KEYS_OBJ])},null));
        }
      }
      const local=checked(pack());
      const base=meta.owner===uid && meta.rev && !meta.review ? await record(baseKey(uid,meta.rev)) : null;
      guard();
      if(meta.rev && (rev<meta.rev || (base && rev===meta.rev && !same(base,remote)))) throw Error('revision');
      const initial=!base || !head;
      let merged=remote?plan(local,remote,base):{data:local,conflicts:[],removed:0};
      const needsReview=(split && !meta.split) || initial || meta.confirmSync || merged.significant || merged.conflicts.length || meta.review;
      let changes=!same(local,merged.data);
      if(!manual && !needsReview && !changes && same(remote,merged.data) && rev===meta.rev) {
        mark('synced');
        observe(ref);
        return;
      }
      const send=!head || !same(remote,merged.data);
      if(!manual && (changes || needsReview) && formBusy()) {deferEdit();return;}
      if(!manual && needsReview) {review(uid);return;}
      if(manual) {
        notified=uid;
        mark('review');
        const source=head?'クラウド':old?'旧クラウド':'新規';
        const details=merged.details||[];
        const selected=Array(details.length).fill(null);
        const preview=()=>plan(local,remote,base,selected);
        const description=[
          upgrade?'分割保存に切り替えます。先に全端末を更新し、ファイルを保存してください。旧版は同期できなくなり、通常保存には戻せません。':'',
          'この端末 '+fmt(db.updatedAt)+' ／ '+source+' '+fmt(head?.at||old?.updatedAt)+'。',
          details.length?'内容の異なる項目だけ、残す方を選んでください。クラウドには別の端末から同期した内容も含まれます。':'端末とクラウドの変更を一つにまとめます。',
          !details.length && merged.removed?'削除反映 '+merged.removed+'件。':'',
          '家計簿も同期し、同期前の控えを端末に残します。'
        ].join('');
        const choice=await dialog('同期する内容を確認',description,
          [['local',upgrade?'分割保存に切り替えて同期する':details.length?'選んだ内容で同期する':'内容を確認して同期する']],
          [['端末',local],...(remote?[[source,remote]]:[]),['結合後',merged.data]],
          details.length?{details,selected,preview}:null);
        if(!choice || selected.some(v=>!v)) return;
        guard();
        if(details.length) {
          merged=preview();
          changes=!same(local,merged.data);
        }
      }
      const firstCopy=upgrade || initial || changes || send || needsReview;
      const copied=firstCopy?await checkpoint('同期前'):meta.copied;
      guard();
      if((upgrade && head.format!==2) || !head || !same(remote,merged.data)) {
        rev=await publish(service,ref,head,merged.data,guard,split);
      }
      guard();
      if(meta.rev!==rev || initial) await record(baseKey(uid,rev),merged.data);
      guard();
      if(!manual && changes && formBusy()) {deferEdit();return;}
      const next=combined(merged.data);
      next.settings.lastSyncAt=Date.now();
      next.settings.syncEnabled=true;
      if(!store(next,merged.data.ledger,{owner:uid,rev,copied,split})) return;
      if(changes) db=next;
      else Object.assign(db.settings,{lastSyncAt:next.settings.lastSyncAt,syncEnabled:true});
      if(!same(local.ledger,ledger)) TaskareLedger.reset();
      if(!same(local.sharedJoined,merged.data.sharedJoined) && merged.data.sharedJoined.length) shListenAll();
      if(changes) refresh();
      mark('synced');
      observe(ref);
    } catch(e) {
      if(epoch===token) {
        if(e.message==='changed' && !stale()) again=true;
        mark('error',errorText(e));
      }
    } finally {
      running=false;
      if(again && enabled()) { again=false; schedule(700); }
    }
  }
  function safeData(file) {
    const payload=file.taskareRestore===124?file.payload:{db:file.taskCalendarBackup?file.db:file};
    const source=validate(payload.db);
    const next={...defaultDb(),originNotes:[],...source,settings:{...defaultDb().settings,...select(source.settings,SETTINGS),
      syncEnabled:false,timerNotify:false,gcalAutoPush:false,mirrorShared:false},running:null};
    const book=payload.ledger??ledger;
    checked(pack(next,book));
    return {next,book};
  }
  async function restore(file) {
    if(restoring) return;
    try {
      if(blocked || stale() || running || restoring) throw Error('busy');
      const {next,book}=safeData(file);
      restoring=true;
      clearTimeout(fbPushTimer);
      const before=raw;
      const token=epoch;
      const local=pack(), incoming=pack(next,book);
      const keep=plan(incoming,local,null).data;
      const choice=await dialog('端末内に復元',`この端末 ${fmt(db.updatedAt)} ／ ファイル ${fmt(file.savedAt?Date.parse(file.savedAt):null)}。復元前の控えを作り、同期を停止します。結合では同じ項目はファイルを優先します。ファイルに家計簿がない場合は今の家計簿を残します。`,
        [['merge','今の記録も残して結合'],['replace','ファイルの内容に入れ替える']],
        [['端末',local],['ファイル',incoming],['結合後',keep]]);
      if(!choice) return;
      if(choice==='replace' && !confirm('端末の内容を入れ替えます。復元前の控えは端末に残ります。よろしいですか？')) return;
      if(token!==epoch || running || raw!==before || stale()) throw Error('changed');
      stop();
      const copied=await checkpoint('復元前');
      if(raw!==before || stale()) throw Error('changed');
      const nextDb=choice==='merge'?{...next,...select(keep,[...SYNC_KEYS_ARR,...SYNC_KEYS_OBJ]),settings:{...next.settings,...keep.settings}}:next;
      if(choice==='merge') for(const k of ['tasks','events']) nextDb[k].push(...db[k].filter(x=>isSharedCal(x.calendarId)));
      if(fbUser || db.settings.syncUser) nextDb.settings.syncUser={email:fbUser?.email||db.settings.syncUser?.email||''};
      const info={owner:meta.owner||fbUser?.uid||null,copied,split:!!meta.split,review:true,rev:meta.rev};
      if(!store(nextDb,choice==='merge'?keep.ledger:book,info)) return;
      shUnlistenAll();
      location.reload();
    } catch(e) {
      flashToast(e.message==='changed'?'別の変更がありました。再確認してください。':e.message==='busy'?'保存状態または同期中の処理を確認してください。':'復元できません。ファイルと端末の空き容量を確認してください。');
    } finally { restoring=false; }
  }
  async function cloudHistory() {
    const token=epoch;
    try {
      if(!fbUser || !navigator.onLine || meta.owner!==fbUser.uid) return flashToast('同期したアカウントで接続してください');
      const root=window.firebase.firestore().collection('taskareVaults').doc(fbUser.uid);
      const ref=root.collection('history');
      const cycles=meta.split?(await root.collection('cycles').get({source:'server'})).docs:[];
      if(token!==epoch) return;
      const dates=[...new Set(cycles.map(s=>s.data().day))].sort().reverse();
      const input=document.createElement('input');
      input.type='date';
      input.value=dates[0]||todayKey();
      input.setAttribute('aria-label','保存日');
      const actions=[['open','この日の控えを確認']];
      if(dates.length) actions.push(['legacy','切り替え前の控えを確認']);
      const answer=dialog('クラウドの控え','その日に最初に書き込む直前の記録です。新規作成日は最初の記録です。書き込みのない日は控えがありません。'+(dates.length?' 分割保存の控え　'+dates.join('、')+'。以前の控えも日付指定で確認できます。':''),actions);
      $('#vault-dialog p').after(input);
      const choice=await answer;
      if(!choice || !input.value || token!==epoch) return;
      const selected=choice==='open' && cycles.find(s=>s.data().day===input.value);
      const copy=await cloudRead(selected || await ref.doc(input.value).get({source:'server'}));
      if(token!==epoch) return;
      if(!copy) return flashToast('この日の控えはありません');
      await restore({taskareRestore:124,savedAt:new Date(copy.at).toISOString(),
        payload:{db:combined(copy.data),ledger:copy.data.ledger}});
    } catch { flashToast('クラウドの控えを読み取れませんでした'); }
  }
  async function findOrigins() {
    if(meta.owner && fbUser && meta.owner!==fbUser.uid) return flashToast('元のアカウントで確認してください');
    const {dialog,body}=openUtilityDialog('原点ノートの控え');
    const info=el('p','hint','端末内を確認しています。閉じると中止できます。');
    body.append(info);
    const token=epoch;
    const found=new Map();
    const current=new Set(db.originNotes.map(n=>n.id));
    try {
      const keys=(await record(null)).filter(k=>{
        const [type,value,owner]=k.split(':');
        return type==='base' ? value===meta.owner :
          ['day','copy'].includes(type) && (owner==='local'||owner===meta.owner);
      });
      for(const key of keys) {
        if(!dialog.open || token!==epoch) return;
        const copy=await record(key);
        const notes=key.startsWith('base:')?copy?.originNotes:copy?.payload?.db?.originNotes;
        for(const n of notes||[]) {
          if(!n?.id || current.has(n.id)) continue;
          const old=found.get(n.id);
          if(!old || (old.updatedAt||0)<(n.updatedAt||0)) found.set(n.id,n);
        }
      }
      if(token!==epoch || !dialog.open) return;
      info.textContent=found.size?'今の一覧にない記録です。必要な文章をコピーできます。表示だけでは復元されません。':'この端末の控えに、今の一覧にない記録は見つかりませんでした。';
      for(const n of found.values()) {
        const item=el('details');
        const text=[n.title,n.reason,...(n.sources||[]).map(s=>[s.title,s.url].filter(Boolean).join(' ')),n.reflection].filter(Boolean).join('\n\n');
        const preview=el('textarea','prof-input');
        preview.readOnly=true;preview.value=text;preview.rows=7;
        const copy=el('button','cta ghost','文章をコピー');
        copy.onclick=async()=>{
          try { await navigator.clipboard.writeText(text);copy.textContent='コピーしました'; }
          catch { preview.focus();preview.select();copy.textContent='選択した文章をコピーしてください'; }
        };
        item.append(el('summary','',n.title),preview,copy);
        body.append(item);
      }
    } catch { info.textContent='端末の控えをすべて確認できませんでした。'; }
  }
  async function browse() {
    try {
      const keys=(await record(null)).filter(k=>/^(copy|day):/.test(k) && (k.split(':')[2]===(meta.owner||'local') || k.split(':')[2]==='local'));
      const stamps=keys.map(k=>{
        const [kind,value,,label]=k.split(':');
        const t=kind==='day'?Date.parse(value):Number(value);
        return {t,k,label:(label||'日次')+'　'+fmt(t)};
      }).sort((a,b)=>b.t-a.t);
      if(!stamps.length) return flashToast('端末に保存した控えはまだありません');
      const id=await dialog('保存時点を選択','選択後に件数を確認できます。',stamps.map(x=>[x.k,x.label]));
      if(id) await restore(await record(id));
    } catch { flashToast('保存した控えを読み取れませんでした'); }
  }
  function boot() {
    if(blocked) alertStorage();
    else if(raw) daily();
    $('#vault-history').onclick=browse;
    $('#origin-history').onclick=findOrigins;
    window.addEventListener('storage',e=>{
      if(e.key===KEY || e.key===null) {
        if(stale()) {blocked=true;stop();alertStorage();}
      }
    });
    window.addEventListener('online',()=>{if(enabled())schedule(500);});
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden && enabled() && syncStatus!=='synced') schedule(900);
    });
  }
  function describe() {
    if(blocked) return '保存停止中';
    if(meta.owner && fbUser && meta.owner!==fbUser.uid) return '別アカウントのため停止中';
    if(!db.settings.syncUser || db.settings.syncEnabled===false) return '端末のみ・同期停止中';
    return {synced:'同期済み',error:'同期失敗　'+syncErrCode,offline:'オフライン・未同期',pending:'端末保存済み・未同期',
      editing:'入力が終わると自動で同期します',loading:'確認中…',review:'同期前の確認が必要です',off:'接続待ち'}[syncStatus];
  }
  function capacity(wrap) {
    if(blocked) return;
    const bytes=encoder.encode(json(pack())).length;
    const max=limit(meta.split), pct=bytes*100/max;
    const level=[95,85,70].find(n=>pct>=n)||0;
    const box=el('div','vault-capacity');
    box.dataset.level=String(level);
    const bar=document.createElement('progress');
    bar.max=max;
    bar.value=bytes;
    bar.setAttribute('aria-label','同期データの使用率');
    box.append(el('strong','',`${meta.split?'分割保存':'通常保存'}　${Math.floor(pct*10)/10}%`),bar,
      el('p','hint',`${bytes.toLocaleString('ja-JP')} / ${max.toLocaleString('ja-JP')} バイト。端末の同期対象量です。Firebase全体の使用率とは異なります。`));
    if(level) {
      const msg=bytes>max?'上限超過。新しい変更は同期できません。':level===95?'残りわずかです。今すぐバックアップを書き出してください。':level===85?'上限が近づいています。バックアップを書き出してください。':'同期容量の70%に達しました。';
      const warning=el('p','',msg+(meta.split?'':' 分割保存への切り替えを検討してください。'));
      warning.setAttribute('role','status');
      box.append(warning);
    }
    wrap.append(box);
  }
  function panel(wrap) {
    capacity(wrap);
    wrap.append(el('p','hint',`最終同期　${fmt(db.settings.lastSyncAt)}　控え　${fmt(meta.copied)}${historyError?'　日次保存失敗':''}`));
    const button=el('button','cta ghost','端末とクラウドを比較・同期');
    button.type='button';
    button.onclick=async()=>{
      if(blocked) return alertStorage();
      if(!fbUser || meta.owner && meta.owner!==fbUser.uid) return flashToast('元のアカウントでログインしてください');
      if(db.settings.syncEnabled===false) return flashToast('先に記録の同期をオンにしてください');
      await sync(true);
    };
    wrap.append(button,el('p','hint','この端末とクラウドの件数を比べます。初めて使う端末では「結合後」を確認してください。同じ欄を両方で変更した場合は、残す内容を個別に選べます。'));
    if(meta.owner && meta.owner===fbUser.uid) {
      if(!meta.split && meta.rev && enabled()) {
        const upgrade=el('button','cta ghost','分割保存に切り替える');
        upgrade.type='button';
        upgrade.onclick=()=>running?flashToast('同期後にもう一度お試しください'):sync(true,true);
        wrap.append(upgrade,el('p','hint','全端末と保存ルールの更新後に使えます。比較して確定するまで変更されません。'));
      }
      if(meta.split) wrap.append(el('p','hint','更新前の控えを日次7・週次4・月次12枠で管理します。以前の控えも残ります。'));
      const historyButton=el('button','cta ghost','クラウドの控えを確認');
      historyButton.type='button';
      historyButton.onclick=cloudHistory;
      wrap.append(historyButton,el('p','hint','過去の記録を戻したいときに、保存日を選んで件数を確認できます。日付を選ぶだけでは復元されません。'));
    }
  }
  async function protect(reason) {
    if(stale() || running || restoring) throw Error('busy');
    const stamp=raw, token=epoch;
    await checkpoint(reason);
    if(stale() || stamp!==raw || epoch!==token || running || restoring) throw Error('changed');
  }
  return {protect,load,store,boot,schedule,sync,enabled,stop,backup,restore,describe,panel,pack,plan,
    book:()=>ledger, writeLedger,toggle:on=>store(db,ledger,{...meta,confirmSync:on}),
    linked:uid=>!!uid && meta.owner===uid,
    validOwner:(uid,email)=>meta.owner?meta.owner===uid:!db.settings.syncUser?.email||db.settings.syncUser.email===email,ok:()=>!blocked,
    needsReview:()=>restoring || !!meta.review};
})();
