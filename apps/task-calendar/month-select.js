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

function monthRoutineGroups(days,past) {
  const groups=new Map(), today=todayKey();
  for (const [kind,items] of [['task',db.tasks],['event',db.events]]) {
    if (past && kind==='event') continue;
    for (const e of items) {
      if (!e.id || !e.routineId || !e.repeat || e.gcalId || e.pushGoogle || e.mirrorOf ||
          e.attendees?.length || e.meetCode || isSharedCal(e.calendarId) ||
          !showInMonth({ref:e}) || !passFilter({kind,ref:e})) continue;
      const routine=db.routines.find(r=>r.id===e.routineId);
      if (!routine) continue;
      for (const key of days) {
        if ((past && key>=today) || !occursOn(e,key) || taskDoneOn(e,key) ||
            (db.running?.taskId===e.id && db.running.dateKey===key) || subsFor(e,key).some(s=>s.done)) continue;
        const note=e.memoDates?.[key] || e.diaryDates?.[key];
        if (past && note) continue;
        const name=titleForKey(e,key), start=timeOn(e,key);
        const detail=[routine.title || routine.name,kind==='task'?'未完了':'予定',start,note && 'メモ・日記あり'].filter(Boolean).join(' · ');
        if (!groups.has(name)) groups.set(name,[]);
        groups.get(name).push({e,key,start,detail,date:key+'（'+WD_JA[fromKey(key).getDay()]+'）',name});
      }
    }
  }
  return groups;
}

function openMonthSelect() {
  let busy = false, title = null, snapshot, groups;
  const {body,close,dialog} = openUtilityDialog('予定・ルーティンを整理',{canClose:()=>!busy});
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
  const mode=el('select','ms-mode');
  mode.setAttribute('aria-label','整理する対象');
  for (const [value,label] of [['events','予定'],['routine','ルーティンを選んで外す'],['past','過去の未完了ルーティンを一括選択']]) {
    mode.add(new Option(label,value));
  }
  mode.onchange=()=>{ title=null; search.value=''; refresh(); };
  const state=()=>mode.value==='events'?JSON.stringify(db.events):
    JSON.stringify([db.tasks,db.events,db.routines,db.settings.calendarFilter,db.settings.monthHideRoutines,
      db.running?.taskId,db.running?.dateKey,todayKey()]);
  body.append(mode,range,search,actions,list,status,submit);
  function refresh() {
    const days = [];
    if (from.value && to.value) {
      for (let d=fromKey(from.value); toKey(d)<=to.value && days.length<=366; d=addDays(d,1)) days.push(toKey(d));
    }
    snapshot = state();
    search.placeholder=mode.value==='events'?'予定名で検索':'タスク・予定名で検索';
    groups = days.length && days.length<=366 ? (mode.value==='events'?monthGroups(days):monthRoutineGroups(days,mode.value==='past')) : null;
    draw();
  }
  function draw() {
    actions.replaceChildren(); list.replaceChildren(); list.scrollTop=0;
    const routine=mode.value!=='events', past=mode.value==='past';
    search.hidden = past || title!==null; submit.hidden=true;
    status.textContent='月表示で表示対象の個人予定を検索します。Google連携・共有・招待・予約は個別に編集してください。複数日の予定は開始日で検索し、全日程をまとめて扱います。';
    if (routine) status.textContent=past?'期間内で月に表示中の昨日までの未完了タスクを選びました。予定型・日別メモや日記付き・一部チェック済み・実行中は含みません。':'月に表示中のルーティンから、選んだ回だけを外します。完了・一部チェック済み・実行中は残ります。';
    if (!groups) { status.textContent='開始日から終了日までを366日以内で指定してください。'; return; }
    if (!past && title===null) {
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
    if (!past) actions.append(back);
    actions.append(el('strong','',past?'過去の未完了':title),all);
    const rows=(past?[...groups.values()].flat():groups.get(title)||[]).sort((a,b)=>(a.key+(a.start||'')).localeCompare(b.key+(b.start||'')));
    if (!rows.length) { all.disabled=true; list.append(el('p','','この期間にはありません')); return; }
    const selected=()=>rows.filter(row=>row.box.checked);
    function count() {
      const n=selected().length;
      submit.textContent=n+(routine?'件を外す前に確認':'件の削除を確認'); submit.disabled=!n;
      all.textContent=n===rows.length?'全解除':'全選択';
    }
    all.onclick=()=>{ const value=selected().length!==rows.length; rows.forEach(r=>r.box.checked=value); count(); };
    for (const row of rows) {
      const label=el('label','ms-row'), text=el('span','',row.date);
      row.box=el('input'); row.box.type='checkbox'; row.box.checked=past; row.box.onchange=count;
      text.append(el('small','',(past?row.name+' · ':'')+row.detail)); label.append(row.box,text); list.append(label);
    }
    submit.hidden=false; count();
    submit.onclick=async()=>{
      const picked=selected();
      if (busy || !picked.length) return;
      if (routine) {
        const summary=picked.slice(0,10).map(r=>r.date+' '+r.name+' '+r.detail).join('\n');
        if (!confirm(picked.length+'件をカレンダーから外しますか？\nルーティン本体と完了記録は残ります。外した回のメモ・日記は予定から見えなくなります。\n\n'+summary+(picked.length>10?'\nほか'+(picked.length-10)+'件':''))) return;
      } else if (!confirm('「'+title+'」'+picked.length+'件を削除しますか？\n単発の予定に付いたメモ・日記も削除されます。繰り返しは選んだ回だけ外します。\n\n'+picked.map(r=>r.date+' '+r.detail).join('\n'))) return;
      busy=true; body.inert=true;
      try {
        await TaskareVault.protect(routine?'ルーティン整理前':'予定の一括削除前');
        if (!dialog.open || state()!==snapshot || picked.some(r=>routine ? !db.tasks.includes(r.e) && !db.events.includes(r.e) : !db.events.includes(r.e) || !selectableEvent(r.e))) {
          refresh(); status.textContent='予定が更新されました。選び直してください。'; return;
        }
        const exclusions=new Map();
        for (const {e,key} of picked) {
          if (!exclusions.has(e)) exclusions.set(e,[]);
          exclusions.get(e).push(key);
        }
        const before={events:db.events,tasks:db.tasks};
        const exclude=items=>items.filter(e=>!exclusions.has(e)||e.repeat).map(e=>exclusions.has(e)
          ? {...e,exDates:[...(e.exDates||[]),...exclusions.get(e)]} : e);
        const next={events:exclude(db.events),tasks:routine?exclude(db.tasks):db.tasks};
        if (!storeMonthItems(next)) { status.textContent='保存できませんでした。変更を中止しました。'; return; }
        const after=state();
        close(true); renderAll();
        showUndoToast(picked.length+(routine?'件を外しました':'件を削除しました'),()=>{
          if (state()!==after) return flashToast('予定が更新されたため、取り消せません');
          if (!storeMonthItems({...before,tasks:routine?before.tasks:db.tasks})) return flashToast('取り消しを保存できませんでした');
          renderAll();
        });
      } catch { status.textContent='控えを作成できません。同期状態と空き容量を確認してください。'; }
      finally { busy=false; body.inert=false; }
    };
  }
  refresh();
}

function storeMonthItems({events,tasks}) {
  const previous=db.events, previousTasks=db.tasks, stamp=db.updatedAt;
  db.events=events; db.tasks=tasks;
  if (save()) return true;
  db.events=previous; db.tasks=previousTasks; db.updatedAt=stamp;
  return false;
}
