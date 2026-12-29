'use strict';

const PROFILE_ART = new Map([
  ['sheep','ひつじ'], ['squirrel','宇宙リス'], ['bunny','うさロボ'],
  ['snake','ふわへび'], ['dog','トイプー'], ['tiger','トラ']
]);
const isAvatarPhoto = value => typeof value === 'string' && /^avatar-[a-f0-9-]{36}$/.test(value);

function profileAvatar(name, className = 'person-av', choice = db.peopleProfiles?.[name]?._avatar, zoomable = false) {
  const node = el('span', className, Array.from(name.trim())[0] || '?');
  node.setAttribute('aria-hidden','true');
  const show = src => {
    if (!src) return;
    const image = el('img','avatar-art');
    image.alt = '';
    image.onload = () => {
      node.replaceChildren(image);
      if (!zoomable) return;
      node.removeAttribute('aria-hidden');
      node.setAttribute('role','button');
      node.setAttribute('aria-label',name+'の画像を拡大');
      node.tabIndex=0;
      node.onclick=()=>viewProfileImage(name,src);
      node.onkeydown=e=>{
        if (e.key==='Enter' || e.key===' ') { e.preventDefault(); node.click(); }
      };
    };
    image.src = src;
  };
  if (PROFILE_ART.has(choice)) show('assets/avatar-' + choice + '.svg');
  else if (isAvatarPhoto(choice)) vbImageUrl(choice).then(show);
  return node;
}

function profileAvatarPicker(name, prof) {
  const box = el('fieldset','avatar-picker');
  const row = el('div','avatar-summary');
  const preview = el('span');
  const options = el('div','avatar-options');
  const file = el('input');
  file.type = 'file';
  file.accept = 'image/*';
  file.hidden = true;
  const upload = el('button','avatar-upload','写真を選ぶ');
  upload.type = 'button';
  upload.onclick = () => file.click();
  const note = el('p','hint','写真はこの端末だけに保存されます。');
  note.setAttribute('role','status');
  const reset = el('button','avatar-reset','頭文字に戻す');
  reset.type = 'button';
  reset.onclick = () => choose('');
  row.append(preview,upload,reset);
  box.append(el('legend','f-label','アイコン'),row,options,file,note);
  function refresh() {
    preview.replaceChildren(profileAvatar(name,'prof-av',prof._avatar,true));
    reset.disabled = !prof._avatar;
    for (const button of options.children) button.setAttribute('aria-pressed',String(prof._avatar === button.value));
  }
  function choose(value) {
    const previous = prof._avatar;
    if (value === previous) return;
    if (value) prof._avatar = value;
    else delete prof._avatar;
    if (!save()) {
      if (previous) prof._avatar = previous;
      else delete prof._avatar;
      if (isAvatarPhoto(value)) vbDel(value).catch(() => {});
      note.textContent = '変更を保存できませんでした。端末の空き容量を確認してください。';
      return;
    }
    refresh();
    note.textContent = '写真はこの端末だけに保存されます。';
    if (isAvatarPhoto(previous)) {
      if (vbUrlCache.has(previous)) URL.revokeObjectURL(vbUrlCache.get(previous));
      vbUrlCache.delete(previous);
      vbDel(previous).catch(() => { note.textContent = '以前の写真を端末から削除できませんでした。'; });
    }
  }
  for (const [id,title] of PROFILE_ART) {
    const button = el('button');
    button.type = 'button';
    button.value = id;
    button.append(profileAvatar(name,'person-av',id),el('span','',title));
    button.onclick = () => choose(id);
    options.append(button);
  }
  file.onchange = async () => {
    const photo = file.files[0];
    if (!photo) return;
    file.value = '';
    box.disabled = true;
    note.textContent = '写真を準備中…';
    try {
      const key = 'avatar-' + crypto.randomUUID();
      const blob = await vbShrink(photo,320,true);
      await vbPut(key,blob);
      if (!box.isConnected || db.peopleProfiles?.[name] !== prof) {
        await vbDel(key);
        return;
      }
      choose(key);
    } catch {
      note.textContent = '写真を保存できませんでした。別の写真や端末の空き容量を確認してください。';
    } finally { box.disabled = false; }
  };
  refresh();
  return box;
}

function createBookProfile() {
  const {body,close}=openUtilityDialog('プロフを作る');
  const form=el('form','profile-create');
  const input=el('input');
  input.id='profile-new-name'; input.maxLength=40; input.required=true;
  input.placeholder='例：あかね（山田）'; input.autocomplete='off';
  const label=el('label','f-label','名前・呼び名');
  label.htmlFor=input.id;
  const info=el('p','hint');
  info.setAttribute('role','status');
  const submit=el('button','cta');
  let existing=false;
  function check() {
    const name=input.value.trim();
    const invalid=Object.hasOwn(Object.prototype,name);
    existing=allPeopleNames().includes(name) && !db.peopleProfiles?.[name]?._removed;
    submit.disabled=!name || invalid;
    submit.textContent=existing?'登録済みのプロフを開く':'作成して編集';
    info.textContent=invalid?'別の呼び名を入力してください。':existing?'同じ名前が登録されています。別の人なら名字などを加えてください。':'予定を作らずに登録できます。あとから「誰と」でも選べます。';
  }
  input.oninput=check;
  form.onsubmit=event=>{
    event.preventDefault();
    const name=input.value.trim(), wasExisting=existing;
    check();
    if (submit.disabled || wasExisting!==existing) return;
    if (!existing) {
      const prior=db.peopleProfiles;
      const groups=peopleGroups().includes(ui.peopleGroup)?[ui.peopleGroup]:[];
      const profile={...prior?.[name],_meta:{...prior?.[name]?._meta,groups}};
      delete profile._removed;
      db.peopleProfiles={...prior,[name]:profile};
      if (!save()) {
        db.peopleProfiles=prior;
        info.textContent='保存できませんでした。空き容量と同期状態を確認してください。';
        return;
      }
      ui.peopleQuery=''; ui.peopleKana='';
      if (!groups.length) ui.peopleGroup='all';
    }
    close(); openPerson(name);
  };
  form.append(label,input,info,submit); body.append(form);
  check(); input.focus();
}

function viewProfileImage(name,src) {
  const {dialog,body,close}=openUtilityDialog(name+'のアイコン');
  dialog.classList.add('avatar-viewer');
  const stage=el('div','avatar-stage'), image=el('img'), bar=el('div','avatar-controls');
  image.alt=name+'のアイコン'; image.src=src; image.draggable=false;
  const minus=el('button','pill-btn','−'), reset=el('button','pill-btn','100%'), plus=el('button','pill-btn','＋');
  minus.setAttribute('aria-label','縮小'); plus.setAttribute('aria-label','拡大');
  reset.setAttribute('aria-label','元の大きさに戻す');
  stage.append(image); bar.append(minus,reset,plus); body.append(stage,bar);
  const points=new Map();
  let scale=1,x=0,y=0;
  const bound=(n,max)=>Math.max(-max,Math.min(max,n));
  function draw(next,dx=0,dy=0) {
    const size=stage.clientWidth;
    scale=Math.max(1,Math.min(4,next));
    const max=size*(scale-1)/2;
    x=bound(x+dx,max); y=bound(y+dy,max);
    image.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
    reset.textContent=Math.round(scale*100)+'%';
    minus.disabled=scale===1; plus.disabled=scale===4;
  }
  minus.onclick=()=>draw(scale-.5); plus.onclick=()=>draw(scale+.5);
  reset.onclick=()=>draw(1);
  stage.ondblclick=()=>draw(scale>1?1:2);
  stage.onpointerdown=e=>{
    if (points.size>=2) return;
    stage.setPointerCapture(e.pointerId); points.set(e.pointerId,e);
  };
  stage.onpointermove=e=>{
    const old=points.get(e.pointerId);
    if (!old) return;
    points.set(e.pointerId,e);
    const other=[...points.values()].find(p=>p.pointerId!==e.pointerId);
    if (!other) return draw(scale,e.clientX-old.clientX,e.clientY-old.clientY);
    const distance=p=>Math.hypot(other.clientX-p.clientX,other.clientY-p.clientY);
    if (distance(old)>1) draw(scale*distance(e)/distance(old));
  };
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=e=>points.delete(e.pointerId);
  dialog.onclick=e=>{
    if (e.target!==dialog) return;
    const r=dialog.getBoundingClientRect();
    if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) close();
  };
  draw(1);
}
