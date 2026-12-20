'use strict';

const PROFILE_ART = new Map([
  ['sheep','ひつじ'], ['squirrel','宇宙リス'], ['bunny','うさロボ'],
  ['snake','ふわへび'], ['dog','トイプー'], ['tiger','トラ']
]);
const isAvatarPhoto = value => typeof value === 'string' && /^avatar-[a-f0-9-]{36}$/.test(value);

function profileAvatar(name, className = 'person-av', choice = db.peopleProfiles?.[name]?._avatar) {
  const node = el('span', className, Array.from(name.trim())[0] || '?');
  node.setAttribute('aria-hidden','true');
  const show = src => {
    if (!src) return;
    const image = el('img','avatar-art');
    image.alt = '';
    image.onload = () => node.replaceChildren(image);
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
    preview.replaceChildren(profileAvatar(name,'prof-av',prof._avatar));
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
