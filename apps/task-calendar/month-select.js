'use strict';

function selectableEvent(e) {
  return e.id && !e.hideMonth && passFilter({kind:'event',ref:e}) && !isSharedCal(e.calendarId) && !e.mirrorOf && !e.gcalId && !e.pushGoogle &&
    !e.attendees?.length && !e.meetCode && !e.routineId;
}

function monthGroups(days) {
  const groups = new Map();
  const ids = new Set();
  const duplicate = new Set();
  for (const e of db.events) {
    if (ids.has(e.id)) duplicate.add(e.id);
    ids.add(e.id);
  }
  for (const e of db.events) {
    if (!selectableEvent(e) || duplicate.has(e.id)) continue;
    if (!e.repeat && (e.date < days[0] || e.date > days.at(-1) || !e.date)) continue;
    for (const key of e.repeat ? days : [e.date]) {
      if (!occursOn(e,key)) continue;
      const title = titleForKey(e,key);
      if (!groups.has(title)) groups.set(title,[]);
      const start = timeOn(e,key), end = timeEndOn(e,key);
      const cal = db.calendars.find(c=>c.id===(e.calendarId || 'c-default'));
      const span = e.endDate && e.endDate > key ? '〜' + e.endDate : '';
      const detail = [start ? start + (end ? '〜'+end : '') : '終日', placeOn(e,key), cal?.name, e.repeat && 'この回のみ'].filter(Boolean).join(' · ');
      groups.get(title).push({e,key,start,detail,date:key+'（'+WD_JA[fromKey(key).getDay()]+'）'+span});
    }
  }
  return groups;
}

function openMonthSelect() {
  let busy = false, title = null, snapshot, groups;
  const {body,close,dialog} = openUtilityDialog('予定をまとめて削除',{canClose:()=>!busy});
  body.classList.add('month-picker');
  const range = el('div','ms-range');
  function field(label,date) {
    const wrap = el('label','',label), input = el('input');
    input.type = 'date'; input.value = toKey(date);
    input.onchange = refresh;
    wrap.append(input); range.append(wrap);
    return input;
  }
  const y = ui.cursor.getFullYear(), m = ui.cursor.getMonth();
  const from = field('開始日',new Date(y,m,1)), to = field('終了日',new Date(y,m+1,0));
  const search = el('input');
  search.type = 'search'; search.placeholder = '予定名で検索'; search.oninput = draw;
  const actions = el('div','ms-actions'), list = el('div','ms-list'), status = el('p','anniv-sub');
  const submit = el('button','cta');
  body.append(range,search,actions,list,status,submit);
  function refresh() {
    const days = [];
    if (from.value && to.value) {
      for (let d=fromKey(from.value); toKey(d)<=to.value && days.length<=366; d=addDays(d,1)) days.push(toKey(d));
    }
    snapshot = JSON.stringify(db.events);
    groups = days.length && days.length<=366 ? monthGroups(days) : null;
    draw();
  }
  function draw() {
    actions.replaceChildren(); list.replaceChildren(); list.scrollTop=0;
    search.hidden = title!==null; submit.hidden=true;
    status.textContent='月表示で表示対象の個人予定を検索します。Google連携・共有・招待・予約は個別に編集してください。複数日の予定は開始日で検索し、全日程をまとめて扱います。';
    if (!groups) { status.textContent='開始日から終了日までを366日以内で指定してください。'; return; }
    if (title===null) {
      const query=search.value.trim().toLowerCase();
      for (const [name,rows] of groups) {
        if (!name.toLowerCase().includes(query)) continue;
        const btn=el('button','ms-row',name);
        btn.append(el('small','',rows.length+'件 ›'));
        btn.onclick=()=>{ title=name; draw(); };
        list.append(btn);
      }
      if (!list.childElementCount) list.append(el('p','','対象の予定がありません'));
      return;
    }
    const back=el('button','pill-btn','‹ 予定名'), all=el('button','pill-btn','全選択');
    back.onclick=()=>{ title=null; draw(); };
    actions.append(back,el('strong','',title),all);
    const rows=(groups.get(title)||[]).sort((a,b)=>(a.key+(a.start||'')).localeCompare(b.key+(b.start||'')));
    if (!rows.length) { all.disabled=true; list.append(el('p','','この期間にはありません')); return; }
    const selected=()=>rows.filter(row=>row.box.checked);
    function count() {
      const n=selected().length;
      submit.textContent=n+'件の削除を確認'; submit.disabled=!n;
      all.textContent=n===rows.length?'全解除':'全選択';
    }
    all.onclick=()=>{ const value=selected().length!==rows.length; rows.forEach(r=>r.box.checked=value); count(); };
    for (const row of rows) {
      const label=el('label','ms-row'), text=el('span','',row.date);
      row.box=el('input'); row.box.type='checkbox'; row.box.onchange=count;
      text.append(el('small','',row.detail)); label.append(row.box,text); list.append(label);
    }
    submit.hidden=false; count();
    submit.onclick=async()=>{
      const picked=selected();
      if (busy || !picked.length || !confirm('「'+title+'」'+picked.length+'件を削除しますか？\n単発の予定に付いたメモ・日記も削除されます。繰り返しは選んだ回だけ外します。\n\n'+picked.map(r=>r.date+' '+r.detail).join('\n'))) return;
      busy=true; body.inert=true;
      try {
        await TaskareVault.protect('予定の一括削除前');
        if (!dialog.open || JSON.stringify(db.events)!==snapshot || picked.some(r=>!db.events.includes(r.e) || !selectableEvent(r.e))) {
          refresh(); status.textContent='予定が更新されました。選び直してください。'; return;
        }
        const exclusions=new Map();
        for (const {e,key} of picked) {
          if (!exclusions.has(e)) exclusions.set(e,[]);
          exclusions.get(e).push(key);
        }
        const before=db.events;
        const next=before.filter(e=>!exclusions.has(e)||e.repeat).map(e=>exclusions.has(e)
          ? {...e,exDates:[...(e.exDates||[]),...exclusions.get(e)]} : e);
        if (!storeMonthEvents(next)) { status.textContent='保存できませんでした。削除を中止しました。'; return; }
        const after=JSON.stringify(db.events);
        close(true); renderAll();
        showUndoToast(picked.length+'件を削除しました',()=>{
          if (JSON.stringify(db.events)!==after) return flashToast('予定が更新されたため、取り消せません');
          if (!storeMonthEvents(before)) return flashToast('取り消しを保存できませんでした');
          renderAll();
        });
      } catch { status.textContent='控えを作成できません。同期状態と空き容量を確認してください。'; }
      finally { busy=false; body.inert=false; }
    };
  }
  refresh();
}

function storeMonthEvents(events) {
  const previous=db.events, stamp=db.updatedAt;
  db.events=events;
  if (save()) return true;
  db.events=previous; db.updatedAt=stamp;
  return false;
}
