'use strict';

function kanaText(value) {
  return value.normalize('NFKC').trim().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
}

// Track matched offsets instead of materializing every reading of the title.
function matchesReading(title, query) {
  const text = kanaText(title).replace(/^[^\p{L}\p{N}]+/u, '');
  if (text.startsWith('取引族') && 'とりきぞく'.startsWith(query)) return true;
  if (text.startsWith(query)) return true;
  let offsets = new Set([0]);
  for (const c of text) {
    const options = (KANJI_READINGS[c] || c).split(' ');
    const next = new Set();
    for (const offset of offsets) {
      for (const reading of options) {
        if (reading.startsWith(query.slice(offset))) return true;
        if (query.startsWith(reading, offset)) next.add(offset + reading.length);
      }
    }
    if (!next.size) return false;
    offsets = next;
  }
  return false;
}

function resetTitleSuggestions() {
  const input = $('#f-title');
  const list = $('#title-suggestions');
  list.replaceChildren();
  let recent;
  function suggest(value) {
    list.replaceChildren();
    const query = kanaText(value);
    if (!/^[ぁ-ゖー]{3,}$/.test(query)) return;
    if (!recent) {
      recent = new Map();
      for (const row of historyRecords('suggest')) {
        if (row.title && !recent.has(row.title)) recent.set(row.title, row);
      }
    }
    for (const { ref, key, title, place } of recent.values()) {
      if (!matchesReading(title, query)) continue;
      const time = timeOn(ref, key), end = timeEndOn(ref, key);
      const button = el('button', 'title-option');
      button.type = 'button';
      button.append(el('strong', '', title), el('small', '', [key, time, place, ...(ref.who || [])].filter(Boolean).join(' · ')));
      button.onpointerdown = e => e.preventDefault();
      button.onclick = () => {
        input.blur();
        input.value = title;
        const startField = $('#f-time'), endField = $('#f-time-end');
        if (!startField.value && time && (!endField.value || time <= endField.value)) startField.value = time;
        if (!endField.value && end && startField.value && end >= startField.value) endField.value = end;
        if (!$('#f-place').value.trim()) $('#f-place').value = place;
        if (!$('#f-who').value.trim() && !$('#f-who-chips .is-on')) buildWhoChips(ref.who || []);
        list.replaceChildren();
      };
      list.append(button);
      if (list.childElementCount === 5) break;
    }
  }
  input.oninput = () => suggest(input.value);
  input.suggestComposition = suggest;
}

document.getElementById('f-title').addEventListener('compositionupdate', e => {
  e.target.suggestComposition?.(e.data || e.target.value);
});

function openItemCopy({kind, ref, key, title, span}) {
  const task = kind === 'task';
  const collection = task ? 'tasks' : 'events';
  const dialog = $('#copy-dialog');
  const from = $('#copy-from'), to = $('#copy-to'), apply = $('#copy-apply');
  const manual = new Set(), weekdays = new Set(), excluded = new Set();
  const calendarId = isSharedCal(ref.calendarId) ? 'c-default' : ref.calendarId || 'c-default';
  const target = db.calendars.find(c => c.id === calendarId)?.name || 'マイカレンダー';
  const time = timeOn(ref, key), timeEnd = timeEndOn(ref, key);
  const week = [1,2,3,4,5,6,0];
  let month = fromKey(key);
  month.setDate(1);
  from.min = from.value = todayKey();
  to.min = from.min;
  to.value = toKey(addDays(new Date(), 27));
  $('#copy-weekly').open = false;
  $('#copy-source').textContent = title;
  $('#copy-target').textContent = 'コピー先　' + target + (task ? '　／　未完了で追加' : '　／　招待・日記なし');
  const place = placeOn(ref,key);
  const minutes = task && minutesOn(ref,key);
  const memo = canEditNotes(ref) && memoFor({ref,key});
  const subs = canEditNotes(ref) ? subsFor(ref,key) : [];
  const fields = $('#copy-fields');
  fields.replaceChildren();
  const inputs = new Map();
  const include = name => inputs.get(name)?.checked === true;
  function option(name, label, checked = true) {
    const row = el('label');
    const check = el('input');
    check.type = 'checkbox';
    check.name = name;
    check.checked = checked;
    inputs.set(name, check);
    row.append(check, el('span','',label));
    fields.append(row);
  }
  if (time) option('time', '時刻 ' + time + (timeEnd ? '〜' + timeEnd : ''));
  if (place) option('place', '場所 · ' + place);
  if (ref.who?.length) option('who', '誰と · ' + ref.who.join('、'));
  if (time && ref.solidTimed) option('solidTimed', '白文字で塗りつぶす');
  if (ref.pin) option('pin', '月表示で優先');
  if (memo) option('memo', 'メモ', false);
  if (minutes) option('minutes', '所要時間 ' + minutes + '分');
  if (span?.dayCount > 1) option('span', '期間 ' + span.dayCount + '日間');
  if (ref.color) option('color', '指定した色');
  if (subs.length) option('subs', 'チェック項目 ' + subs.length + '件', task);
  if (ref.link) option('link', 'リンク', false);
  $('#copy-options').hidden = !inputs.size;
  fields.onchange = paint;
  $('#copy-title-only').onclick = () => {
    for (const input of inputs.values()) input.checked = false;
    paint();
  };
  $('#copy-close').onclick = () => dialog.close();

  function duplicate(date) {
    return date === key || date === ref.date || db[collection].some(e =>
      (e.calendarId || 'c-default') === calendarId && occursOn(e, date) &&
      titleForKey(e, date) === title && timeOn(e, date) === (include('time') ? time : ''));
  }
  function selection() {
    const dates = new Set(manual);
    if (weekdays.size) {
      const start = from.value < todayKey() ? todayKey() : from.value;
      if (!from.value || !to.value || to.value < start || to.value.length !== 10) return null;
      const end = fromKey(to.value);
      for (let day = fromKey(start); day <= end; day = addDays(day, 1)) {
        const date = toKey(day);
        if (weekdays.has(day.getDay()) && !excluded.has(date)) dates.add(date);
        if (dates.size > 366) return [...dates];
      }
    }
    return [...dates].sort().filter(date => !duplicate(date));
  }
  function button(label, toggle) {
    const b = el('button', '', label);
    b.type = 'button';
    b.onclick = () => { toggle(); paint(); };
    return b;
  }
  function paint() {
    const dates = selection();
    const days = $('#copy-days');
    days.replaceChildren(...week.map(i => el('span', '', WD_JA[i])));
    $('#copy-month').textContent = month.getFullYear() + '年' + (month.getMonth()+1) + '月';
    for (let day = month; day.getMonth() === month.getMonth(); day = addDays(day, 1)) {
      const date = toKey(day);
      const selected = dates?.includes(date) || false;
      const b = button(day.getDate(), () => {
        if (selected) { manual.delete(date); excluded.add(date); }
        else { excluded.delete(date); manual.add(date); }
      });
      if (day === month) b.style.gridColumnStart = week.indexOf(day.getDay()) + 1;
      b.setAttribute('aria-label', date);
      b.setAttribute('aria-pressed', String(selected));
      if (date === todayKey()) b.setAttribute('aria-current','date');
      b.disabled = duplicate(date);
      days.append(b);
    }
    $('#copy-weekdays').replaceChildren(...week.map(i => {
      const b = button(WD_JA[i], () => {
        if (weekdays.has(i)) weekdays.delete(i); else weekdays.add(i);
        for (const date of excluded) if (fromKey(date).getDay() === i) excluded.delete(date);
      });
      b.setAttribute('aria-pressed', String(weekdays.has(i)));
      b.setAttribute('aria-label', '毎週' + WD_JA[i] + '曜日');
      return b;
    }));
    const error = !dates ? '今日以降の期間を指定してください' : dates.length > 366 ? '一度に選べるのは366件までです' : '';
    $('#copy-status').textContent = error || (dates.length ? dates[0] + (dates.length > 1 ? ' 〜 ' + dates.at(-1) : '') : '元の日と同名・同時刻の登録日は除きます');
    apply.disabled = !!error || !dates?.length;
    apply.textContent = !apply.disabled ? dates.length + '件をコピー' : '日付を選択';
    apply.onclick = () => {
      // Recheck after midnight or a background sync, before committing the preview.
      if (apply.disabled || !dialog.open) return;
      if (selection()?.join() !== dates.join()) { paint(); return; }
      const copies = dates.map(date => ({
        id: newId(task ? 't' : 'e'), title, calendarId, date,
        time: include('time') ? time : '', timeEnd: include('time') ? timeEnd : null,
        ...(task ? {done:false, doneAt:null, minutes:include('minutes') ? minutes : null} : {}),
        ...(include('subs') ? {subs:subs.map(s => ({id:newId('s'), title:s.title, done:false}))} : {}),
        ...(include('span') ? {endDate:toKey(addDays(fromKey(date), span.dayCount - 1))} : {}),
        ...(include('time') && include('solidTimed') ? {solidTimed:true} : {}),
        ...(include('pin') ? {pin:true, pinOrder:ref.pinOrder || ref.createdAt || Date.now()} : {}),
        ...(include('memo') ? {memo, notePriv:notePrivOf(ref)} : {}),
        ...(include('link') ? {link:ref.link} : {}),
        place: include('place') ? place : '', who: include('who') ? [...ref.who] : [],
        color: include('color') ? ref.color : null,
        createdAt: Date.now()
      }));
      const ids = new Set(copies.map(e => e.id));
      db[collection].push(...copies);
      if (!save()) {
        db[collection] = db[collection].filter(e => !ids.has(e.id));
        flashToast('保存できませんでした。コピー先をご確認ください');
        return;
      }
      dialog.close();
      $('#detail-scrim').hidden = true;
      renderAll();
      showUndoToast(copies.length + '件をコピーしました', () => {
        db[collection] = db[collection].filter(e => !ids.has(e.id));
        save();
        renderAll();
      });
    };
  }
  from.onchange = to.onchange = () => {
    if (from.value && from.value < todayKey()) from.value = todayKey();
    to.min = from.value || todayKey();
    paint();
  };
  $('#copy-prev').onclick = () => { month.setMonth(month.getMonth()-1); paint(); };
  $('#copy-next').onclick = () => { month.setMonth(month.getMonth()+1); paint(); };
  paint();
  dialog.showModal();
  dialog.scrollTop = 0;
}
