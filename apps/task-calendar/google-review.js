'use strict';

const GoogleReview = (() => {
  const endpoint='https://www.googleapis.com/calendar/v3/calendars/primary/events';
  const normalize=s=>String(s||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
  const matchKey=e=>e.date+'|'+normalize(e.title);
  const local=e=>!e.repeat && !isSharedCal(e.calendarId) && !e.mirrorOf && !e.attendees?.length &&
    !e.meetCode && !e.routineId && !e.hangoutLink && !e.meetUrl;
  function period(key,months) {
    const start=fromKey(key), end=new Date(start);
    end.setDate(1); end.setMonth(end.getMonth()+months);
    const last=new Date(end.getFullYear(),end.getMonth()+1,0).getDate();
    end.setDate(Math.min(start.getDate(),last+1));
    return {key,until:toKey(end),timeMin:start.toISOString(),timeMax:end.toISOString()};
  }
  function current(token) {
    if (!token || token!==gcalToken() || !TaskareVault.ok() || TaskareVault.needsReview()) throw Error('state');
  }
  async function request(token,path='',options={}) {
    current(token);
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),30000);
    try {
      const response=await fetch(endpoint+path,{...options,signal:controller.signal,cache:'no-store',
      headers:{Authorization:'Bearer '+token,...options.headers}});
      if (!response.ok) throw Error(String(response.status));
      return response.status===204 ? null : await response.json();
    } finally { clearTimeout(timer); }
  }
  async function read(token,range) {
    const query=new URLSearchParams({timeMin:range.timeMin,timeMax:range.timeMax,timeZone:TC_TZ,
      singleEvents:'true',maxResults:'2500',maxAttendees:'2',
      fields:'summary,nextPageToken,items(id,etag,summary,status,start,end,location,creator(self),organizer(self),attendees(self),attendeesOmitted,recurringEventId,eventType,locked,conferenceData(conferenceId),hangoutLink)'});
    const items=[], seen=new Set();
    let calendar;
    while (true) {
      const data=await request(token,'?'+query);
      if (!Array.isArray(data?.items)) throw Error('incomplete');
      calendar=data.summary;
      for (const item of data.items) {
        if (item.status==='cancelled') continue;
        const date=item.start?.date || item.start?.dateTime?.slice(0,10);
        if (!date || !item.id) throw Error('incomplete');
        items.push({remote:item,date,title:item.summary||'',time:item.start.dateTime?.slice(11,16),place:item.location});
      }
      if (!data.nextPageToken) return {calendar,items};
      if (seen.has(data.nextPageToken)) throw Error('incomplete');
      seen.add(data.nextPageToken); query.set('pageToken',data.nextPageToken);
    }
  }
  function plan(range,items,remove) {
    const inside=e=>e.date>=range.key && e.date<range.until;
    if (remove) return items.filter(e=>{
      const r=e.remote;
      const linked=[...db.events,...db.tasks].filter(x=>x.gcalId===r.id);
      return inside(e) && r.etag && r.creator?.self && r.organizer?.self && !r.attendees?.length &&
        !r.attendeesOmitted && !r.recurringEventId && !r.locked && !r.conferenceData && !r.hangoutLink &&
        r.eventType==='default' && r.status==='confirmed' && linked.length<=1 &&
        linked.every(x=>db.events.includes(x) && local(x) && matchKey(x)===matchKey(e));
    });
    const known=new Set(items.map(matchKey)), seen=new Set();
    const rows=[];
    for (const e of db.events) {
      if (!inside(e) || !local(e) || !e.id || !normalize(e.title) || e.gcalId) continue;
      const key=matchKey(e);
      if (known.has(key) || seen.has(key)) continue;
      seen.add(key); rows.push(e);
    }
    return rows;
  }
  async function payload(e,memo) {
    const body=gcalEventBody({date:e.date,endDate:e.endDate,time:e.time,timeEnd:e.timeEnd,
      title:e.title,place:e.place,memo:memo && notePrivOf(e)==='open' ? e.memo : ''},e.date,false);
    // A retry after an uncertain network response must reuse the same Google ID.
    const seed=JSON.stringify([e.id,e.googleGeneration||'']);
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(seed));
    body.id='ta'+Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
    return body;
  }
  function describe(e) {
    const until=e.remote?.end;
    const endDate=until?.date ? toKey(addDays(fromKey(until.date),-1)) : until?.dateTime?.slice(0,10) || e.endDate;
    const endTime=until?.dateTime?.slice(11,16) || e.timeEnd;
    const end=[endDate && endDate!==e.date ? endDate : '',endTime].filter(Boolean).join(' ');
    return e.date+' '+(e.time||'終日')+(end?'〜'+end:'');
  }
  function open() {
    let busy=false;
    const {dialog,body}=openUtilityDialog('Googleカレンダーの整理',{canClose:()=>!busy});
    body.classList.add('month-picker','google-review');
    const mode=el('select'), start=el('input'), months=el('select'), rangeText=el('p','hint');
    mode.add(new Option('未登録の予定をGoogleへ追加','add'));
    mode.add(new Option('Google側だけ削除','remove'));
    mode.setAttribute('aria-label','操作');
    start.type='date'; start.value=todayKey(); start.setAttribute('aria-label','開始日');
    for (const m of [1,2,3]) months.add(new Option(m+'か月',m));
    months.setAttribute('aria-label','期間');
    const dates=el('div','ms-range'); dates.append(start,months);
    const scan=el('button','cta ghost','Googleと照合する'), view=el('div','google-results'), status=el('p','hint');
    status.setAttribute('role','status');
    body.append(mode,el('span','f-label','開始日と期間'),dates,rangeText,scan,status,view);
    function reset() {
      view.replaceChildren(); status.textContent=''; scan.disabled=!start.value;
      if (!start.value) { rangeText.textContent='開始日を選んでください'; return; }
      const range=period(start.value,Number(months.value));
      rangeText.textContent=start.value+' 〜 '+toKey(addDays(fromKey(range.until),-1))+'（開始日基準）'+
        (mode.value==='remove'?'。自分が作成・主催した招待なしの単発予定のみ。TaskAREには残ります。':
          '。個人の単発予定が対象です。同じ日に同じ名前があれば時刻が違っても送りません。');
    }
    mode.onchange=start.onchange=months.onchange=reset; reset();
    const snapshot=()=>JSON.stringify([db.events,db.tasks,db.settings.notePrivDefault]);
    function lock(value) { busy=value; body.inert=value; }
    scan.onclick=async()=>{
      if (busy || !start.value) return;
      reset(); lock(true); status.textContent='照合中…';
      try {
        const token=gcalToken() || await gcalRefreshIfNeeded();
        const range=period(start.value,Number(months.value)), remove=mode.value==='remove';
        const {calendar,items}=await read(token,range);
        current(token);
        const rows=plan(range,items,remove).sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')));
        const original=snapshot();
        status.textContent=(calendar||'メインカレンダー')+' · '+(remove?'削除候補':'追加候補')+' '+rows.length+'件';
        if (!rows.length) return;
        const search=el('input'), list=el('div','ms-list'), action=el('button','cta'), selected=new Set();
        search.type='search'; search.placeholder='予定名で絞り込み';
        const memo=el('input'), option=el('label','ms-row');
        memo.type='checkbox'; option.append(memo,'公開可能な予定メモも送る');
        const all=el('button','pill-btn','表示中を全選択');
        function count() {
          all.textContent=selected.size && selected.size===list.childElementCount?'全解除':'表示中を全選択';
          action.disabled=!selected.size;
          action.textContent=selected.size+'件をGoogle'+(remove?'から削除':'へ追加')+'する前に確認';
        }
        function paint() {
          selected.clear(); list.replaceChildren();
          for (const e of rows.filter(x=>normalize(x.title).includes(normalize(search.value)))) {
            const row=el('label','ms-row'), box=el('input'), name=el('span','',e.title||'（タイトルなし）');
            box.type='checkbox';
            box.onchange=()=>{ if (box.checked) selected.add(e); else selected.delete(e); count(); };
            name.append(el('small','',[describe(e),e.place].filter(Boolean).join(' · ')));
            row.append(box,name); list.append(row);
          }
          count(); all.textContent='表示中を全選択';
        }
        search.oninput=paint;
        all.onclick=()=>{
          const toggle=selected.size!==list.childElementCount;
          for (const box of list.querySelectorAll('input')) { box.checked=toggle; box.onchange(); }
          all.textContent=toggle?'全解除':'表示中を全選択';
        };
        view.append(search);
        if (!remove) view.append(all);
        view.append(list);
        if (!remove) view.append(option,el('p','hint','タイトル・日時・場所を送信します。日記と同行者は送りません。追加後は個別編集・削除もGoogleに反映されます。'));
        view.append(action); paint();
        action.onclick=async()=>{
          const picked=[...selected];
          if (busy || !picked.length) return;
          const question=remove?'Googleから削除します。TaskAREの予定は残し、連携を解除します。ここからは取り消せません。':
            'Googleへ追加します。'+(memo.checked?'公開可能な予定メモを含めます。':'メモは送りません。');
          if (remove && picked.length>20) { window.alert('削除は一度に20件までです。'); return; }
          if (!confirm((calendar||'メインカレンダー')+' · '+picked.length+'件を'+question+'\n\n'+picked.map(e=>describe(e)+' '+(e.title||'（タイトルなし）')).join('\n'))) return;
          lock(true);
          let complete=0, skipped=0, previous=original;
          try {
            status.textContent='変更がないか再確認中…';
            await TaskareVault.protect('Google連携前');
            const fresh=await read(token,range);
            if (fresh.calendar!==calendar) throw Error('changed');
            const allowed=plan(range,fresh.items,remove);
            for (const e of picked) {
              current(token);
              if (!dialog.open || previous!==snapshot()) throw Error('changed');
              status.textContent='処理中 '+(complete+skipped+1)+' / '+picked.length;
              let createdId;
              if (remove) {
                if (!allowed.some(x=>x.remote.id===e.remote.id && x.remote.etag===e.remote.etag)) { skipped++; continue; }
                await request(token,'/'+encodeURIComponent(e.remote.id),{method:'DELETE',headers:{'If-Match':e.remote.etag}});
              } else {
                if (!allowed.includes(e)) { skipped++; continue; }
                const data=await payload(e,memo.checked);
                if (previous!==snapshot()) throw Error('changed');
                const result=await request(token,'?sendUpdates=none',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
                if (result?.id!==data.id) throw Error('unknown');
                createdId=result.id;
              }
              current(token);
              if (previous!==snapshot()) throw Error('changed');
              const ref=remove?db.events.find(x=>x.gcalId===e.remote.id):e;
              if (ref) {
                if (!db.events.includes(ref)) throw Error('changed');
                const old={...ref};
                if (remove) { delete ref.gcalId; ref.pushGoogle=false; ref.googleGeneration=newId('g'); }
                else { ref.gcalId=createdId; ref.pushGoogle=true; }
                if (!save()) {
                  for (const key of Object.keys(ref)) if (!(key in old)) delete ref[key];
                  Object.assign(ref,old); throw Error('storage');
                }
              }
              previous=snapshot(); complete++;
            }
            status.textContent=(remove?'削除':'追加')+' '+complete+'件 · 重複や変更で見送り '+skipped+'件';
          } catch {
            status.textContent=complete+'件完了後に中断。最後の操作がGoogleに反映済みの場合があります。Google側と端末の保存・連携状態を確認し、再照合してください。';
          } finally {
            gcalEvents={}; gcalFetched={}; view.replaceChildren(); lock(false);
          }
        };
      } catch { status.textContent='照合できませんでした。通信と同期状態、Googleの再連携を確認してください。'; }
      finally { lock(false); }
    };
  }
  return {open,period,plan};
})();
