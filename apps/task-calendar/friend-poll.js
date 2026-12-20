'use strict';

// A poll has an owner-only header and one existing open -> picked document per guest.
const FriendPoll = (() => {
  const MAX = 30;
  const validCode = code => /^[0-9a-f]{32}$/.test(code);
  const ref = (code, i) => meetDocRef('poll_' + code + (i == null ? '' : '_' + i));
  const link = code => location.origin + location.pathname + '#friends=' + code;
  const label = s => (s.key.slice(0,4) === todayKey().slice(0,4) ? '' : s.key.slice(0,4) + '年 ') + schedSlotLine(s);
  const expired = s => fromKey(s.key).getTime() + s.startMin * 60000 <= Date.now();
  const validSlot = s => s && typeof s.key === 'string' && /^\d{4}-\d\d-\d\d$/.test(s.key) &&
    toKey(fromKey(s.key)) === s.key && Number.isInteger(s.startMin) && s.startMin >= 0 &&
    Number.isInteger(s.durMin) && s.durMin >= 15 && s.durMin <= 720 && s.startMin + s.durMin <= 1440;
  const validName = v => typeof v === 'string' && v.trim().length > 0 && v.length <= 30;
  const nameKey = v => v.normalize('NFKC').trim().toLowerCase();
  const validPicks = (p, picks) => Array.isArray(picks) && picks.length <= (p.multi ? p.slots.length : 1) &&
    picks.every(i => Number.isInteger(i) && !!p.slots[i]) && new Set(picks).size === picks.length;
  class Notice extends Error {}
  function check(ok, message) { if (!ok) throw new Notice(message); }
  const pending = new Map();
  function explain(err) {
    if (err instanceof Notice) return err.message;
    if (['permission-denied','unauthenticated'].includes(err?.code)) return '権限を確認できません。設定の「アカウントと同期」でログインを確認してください。';
    if (err?.code === 'resource-exhausted') return '利用上限に達しました。時間をおいてお試しください。';
    return '通信できませんでした。接続を確認してもう一度お試しください。';
  }
  async function bounded(work, ms = 12000) {
    let timer;
    try {
      return await Promise.race([work, new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Notice('応答がありません。接続を確認して、もう一度お試しください。')), ms);
      })]);
    } finally { clearTimeout(timer); }
  }
  function readPoll(snapshot) {
    const p = snapshot.data();
    check(p?.kind === 'friends' && ['poll','closed'].includes(p.status) && typeof p.multi === 'boolean' &&
      typeof p.title === 'string' && p.title.length <= 60 && Number.isInteger(p.limit) && p.limit > 0 && p.limit <= MAX &&
      Array.isArray(p.slots) && p.slots.length > 0 && p.slots.length <= 5 && p.slots.every(validSlot),
    'この調整リンクは利用できません。');
    return p;
  }
  function readAnswer(p, snapshot) {
    const d = snapshot.data();
    check(d && d.ownerUid === p.ownerUid, '回答欄を読み込めません。');
    if (d.status === 'open' || d.status === 'closed') return null;
    const a = d.picked;
    check(d.status === 'picked' && validName(a?.name) && validPicks(p, a.picks), '形式が正しくない回答があります。');
    return { name:a.name, picks:a.picks, note:typeof a.note === 'string' ? a.note.slice(0,200).trim() : '' };
  }
  async function create(title, limit, multi, slots) {
    check(fbReady && fbUser, '発行には「設定」→「アカウントと同期」からログインしてください。');
    check(title && title.length <= 60, '予定名を入力してください。');
    check(Number.isInteger(limit) && limit >= 1 && limit <= MAX, '人数は1〜30人で指定してください。');
    check(slots.length && slots.length <= 5 && slots.every(s => validSlot(s) && !expired(s)), 'これからの候補を1〜5件選んでください。');
    check(!slots.some(slotBusy), '重なる予定があります。候補を選び直してください。');
    check(navigator.onLine, 'オンラインで発行してください。');
    const code = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2,'0')).join('');
    const ownerUid = fbUser.uid;
    const p = {kind:'friends', ownerUid, status:'poll', title, limit, multi, slots, createdAt:Date.now()};
    const batch = firebase.firestore().batch();
    batch.set(ref(code), p);
    for (let i = 0; i < limit; i++) batch.set(ref(code,i), {ownerUid, status:'open', slots:[], picked:null});
    await batch.commit();
    check(fbUser?.uid === ownerUid, 'ログイン状態が変わりました。発行時のアカウントで開いてください。');
    db.settings.friendPolls = [{code, title, ownerUid}, ...(db.settings.friendPolls || [])];
    const saved = persistLocal();
    return {code, p, answers:[], saved};
  }
  async function load(code) {
    const get = doc => doc.get({source:'server'});
    const p = readPoll(await get(ref(code)));
    const seats = await Promise.all(Array.from({length:p.limit}, (_,i) => get(ref(code,i))));
    return {p, answers:seats.map(s => readAnswer(p,s)).filter(Boolean)};
  }
  async function submit(code, name, picks, note, previous = -1) {
    let attempted = -1;
    check(note.length <= 200, '備考は200文字以内で入力してください。');
    check(validName(name), 'ニックネームを入力してください。');
    return firebase.firestore().runTransaction(async tx => {
      const p = readPoll(await tx.get(ref(code)));
      check(p.status === 'poll', '受付は終了しました。');
      check(validPicks(p,picks) && !p.slots.every(expired) && !picks.some(i => expired(p.slots[i])), '選べる日時を確認してください。');
      // Read before writing. Concurrent guests compete for the same first free seat.
      const seats = await Promise.all(Array.from({length:p.limit}, (_,i) => tx.get(ref(code,i))));
      const answers = seats.map(s => readAnswer(p,s));
      check(!answers.some(a => a && nameKey(a.name) === nameKey(name)), 'この名前は回答済みです。同名の方は別の呼び名を使ってください。');
      const index = answers.indexOf(null);
      check(index >= 0, '募集人数に達しました。');
      attempted = index;
      tx.update(ref(code,index), {status:'picked', picked:{name:name.trim(), picks, note}});
    }).catch(async err => {
      // A concurrent write can trigger the one-shot rule before the SDK retries.
      if (err.code !== 'permission-denied' || attempted <= previous) throw err;
      const current = (await ref(code,attempted).get({source:'server'})).data();
      if (current?.status !== 'picked' && current?.status !== 'closed') throw err;
      return submit(code,name,picks,note,attempted);
    });
  }
  async function close(code, selected) {
    return firebase.firestore().runTransaction(async tx => {
      const p = readPoll(await tx.get(ref(code)));
      check(fbUser && p.ownerUid === fbUser.uid && p.status === 'poll', '受付状況を更新してください。');
      if (selected !== null) check(p.slots[selected] && !expired(p.slots[selected]), '過去の日時は確定できません。');
      const seats = await Promise.all(Array.from({length:p.limit}, (_,i) => tx.get(ref(code,i))));
      seats.forEach((s,i) => { if (s.data()?.status === 'open') tx.update(ref(code,i), {status:'closed'}); });
      tx.update(ref(code), {status:'closed', selected});
    });
  }

  const dialog = el('dialog','friend-dialog');
  dialog.setAttribute('aria-labelledby','friend-title');
  const heading = el('h2');
  heading.id = 'friend-title';
  const content = el('div','friend-content');
  const notice = el('p','friend-notice');
  notice.setAttribute('role','status');
  const header = el('div','friend-header');
  let generation = 0;
  function button(text, fn, cls = 'friend-action') {
    const b = el('button',cls,text);
    b.type = 'button';
    b.onclick = async () => {
      const current = generation;
      b.disabled = true;
      notice.textContent = '';
      try { await fn(); }
      catch (err) {
        if (current === generation) { notice.textContent = explain(err); notice.scrollIntoView({block:'nearest'}); }
      } finally { b.disabled = false; }
    };
    return b;
  }
  const dismiss = button('×', () => dialog.close(), 'friend-dismiss');
  dismiss.setAttribute('aria-label','閉じる');
  let returnToForm;
  const back = button('戻る', () => returnToForm?.(), 'friend-back');
  back.hidden = true;
  header.append(back,heading,dismiss);
  dialog.append(header,notice,content);
  document.body.append(dialog);
  dialog.onclose = () => { generation++; returnToForm = null; };
  function page(title) {
    generation++;
    heading.textContent = title;
    back.hidden = true;
    content.replaceChildren();
    notice.textContent = '';
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    return generation;
  }
  function field(text, input) {
    const wrap = el('label','friend-field',text);
    wrap.append(input);
    return wrap;
  }
  const hint = text => el('p','friend-hint',text);
  function open(source, draft = {}) {
    const slots = source.map(({key,startMin,durMin}) => ({key,startMin,durMin}))
      .sort((a,b) => a.key.localeCompare(b.key) || a.startMin-b.startMin);
    const token = page('友達と調整');
    const title = el('input');
    title.maxLength = 60; title.placeholder = '例：みんなでごはん';
    const limit = el('input');
    limit.type = 'number'; limit.min = '1'; limit.max = String(MAX); limit.value = '5'; limit.inputMode = 'numeric';
    const mode = el('select');
    mode.append(new Option('複数選択OK','multi'), new Option('1つだけ','single'));
    title.value = draft.title || '';
    limit.value = draft.limit ?? '5';
    mode.value = draft.mode || 'multi';
    const owner = fbUser?.uid;
    returnToForm = () => open(slots, owner === fbUser?.uid ? {title:title.value,limit:limit.value,mode:mode.value} : {});
    const row = el('div','friend-row');
    row.append(field('回答人数の上限',limit),field('選べる日時',mode));
    if (slots.length) {
      content.append(field('予定名',title),row,el('strong','','候補日時'));
      title.required = true;
      for (const s of slots) content.append(el('div','friend-time',label(s)));
      content.append(hint('リンクを知る全員に予定名・日時・ニックネーム・回答・備考が表示されます。投票だけでは予定は確定せず、メールも送りません。'));
      const issue = button('調整リンクを発行',async () => {
        if (!title.value.trim()) { title.focus(); throw new Notice('予定名を入力してください。'); }
        if (!limit.value || !limit.checkValidity()) { limit.focus(); throw new Notice('人数は1〜30人で指定してください。'); }
        const uid = fbUser?.uid;
        if (pending.has(uid)) throw new Notice('前のリンクを発行中です。発行後に履歴から開けます。');
        const work = create(title.value.trim(), Number(limit.value), mode.value === 'multi', slots);
        pending.set(uid,work);
        try { await waitForIssue(work); }
        finally { pending.delete(uid); }
      },'cta');
      async function waitForIssue(work) {
        issue.disabled = true;
        issue.textContent = '発行中…';
        for (const field of [title,limit,mode]) field.disabled = true;
        const timer = setTimeout(() => {
          if (token === generation) notice.textContent = '発行の確認に時間がかかっています。閉じても、完了後に「友達と調整」の履歴から開けます。';
        }, 8000);
        try {
          const result = await work;
          if (token === generation && dialog.open) await show(result.code,true,false,result);
        } finally {
          clearTimeout(timer);
          issue.disabled = false;
          issue.textContent = '調整リンクを発行';
          for (const field of [title,limit,mode]) field.disabled = false;
        }
      }
      content.append(issue);
      if (pending.has(owner)) waitForIssue(pending.get(owner)).catch(err => {
        if (token === generation) notice.textContent = explain(err);
      });
    } else content.append(hint('時間割で候補を1〜5件選んでから、もう一度ここを開いてください。'));
    if (!slots.length && pending.has(owner)) {
      content.append(hint('発行の完了を待っています…'));
      pending.get(owner).then(result => {
        if (token === generation && dialog.open) show(result.code,true,false,result);
      }).catch(err => { if (token === generation) notice.textContent = explain(err); });
    }
    const previous = (db.settings.friendPolls || []).filter(o => o.ownerUid === fbUser?.uid && validCode(o.code));
    if (!owner) content.append(hint('発行と履歴の確認には、設定 → 連携・同期 → アカウントと同期でログインしてください。'));
    if (previous.length) {
      content.append(el('strong','','この端末で発行したリンク'));
      for (const o of previous) content.append(button(o.title + '　›', () => show(o.code,true)));
    }
  }

  function results(p, answers, voting) {
    const box = el('div','friend-results');
    const table = el('table');
    const head = table.insertRow();
    head.append(el('th','','回答者'));
    const totals = answers.length && table.insertRow();
    if (totals) totals.append(el('th','','参加可能'));
    p.slots.forEach((s,i) => {
      head.append(el('th','',String(i+1)));
      const n = answers.filter(a => a.picks.includes(i)).length;
      const all = n > 0 && n === answers.length;
      const row = el('div','friend-time' + (all ? ' match' : ''));
      row.append(el('span','',(i+1) + '. ' + label(s)),el('b','',all ? (n === p.limit ? '全員OK' : '回答者全員OK') : n+'人'));
      if (!voting) box.append(row);
      if (totals) totals.append(el('td',all ? 'match' : '', n+'人'));
    });
    for (const a of answers) {
      const tr = table.insertRow();
      tr.append(el('th','',a.name));
      p.slots.forEach((s,i) => {
        const yes = a.picks.includes(i);
        tr.append(el('td',yes ? 'yes' : '',yes ? '○' : '×'));
      });
    }
    if (answers.length) {
      const scroll = el('div','friend-table');
      scroll.append(table);
      box.append(scroll);
      for (const a of answers.filter(answer => answer.note)) {
        const note = el('p','friend-note');
        note.append(el('strong','',a.name), el('span','',a.note));
        box.append(note);
      }
    }
    return box;
  }
  function responseForm(code,p,answers) {
    const input = el('input');
    input.maxLength = 30;
    input.placeholder = '呼ばれたい名前';
    content.append(field('ニックネーム',input), el('strong','',p.multi ? '参加できる日時をすべて選択' : '参加できる日時を1つ選択'));
    const options = [];
    const none = el('input');
    none.type = 'checkbox';
    p.slots.forEach((s,i) => {
      const choice = el('input');
      choice.type = p.multi ? 'checkbox' : 'radio';
      choice.name = 'friend-choice';
      choice.disabled = expired(s);
      choice.onchange = () => { if (choice.checked) none.checked = false; };
      options.push(choice);
      const line = el('label','friend-choice');
      const count = answers.filter(a => a.picks.includes(i)).length;
      line.append(choice, el('span','',(i+1) + '. ' + label(s)));
      if (count) line.append(el('small','',count + '人'));
      content.append(line);
    });
    none.onchange = () => { if (none.checked) options.forEach(o => { o.checked = false; }); };
    const unavailable = el('label','friend-choice');
    unavailable.append(none,'今回はどれも難しい');
    const note = el('textarea');
    note.maxLength = 200;
    note.rows = 2;
    note.placeholder = '例：金曜は19時から参加できます';
    content.append(unavailable,field('備考（任意・200文字まで）',note),hint('ニックネーム・○×・備考は、リンクを知る全員に見えます。回答は1人1回で、送信後は変更できません。'));
    content.append(button('回答を送る', async () => {
      const picks = options.flatMap((o,i) => o.checked ? [i] : []);
      check(picks.length || none.checked, '参加できる日時か「今回はどれも難しい」を選んでください。');
      const token = generation;
      await submit(code,input.value,picks,note.value.trim());
      if (token === generation) await show(code,false,true);
    },'cta'));
  }
  function register(code,p,i) {
    const s = p.slots[i];
    if (!fbUser || fbUser.uid !== p.ownerUid || db.events.some(e => e.friendPoll === code)) return;
    db.events.push({id:newId('e'),friendPoll:code,title:p.title,date:s.key,time:tgMinToStr(s.startMin),
      timeEnd:tgMinToStr(s.startMin+s.durMin),calendarId:'c-default',createdAt:Date.now()});
    save(); renderAll();
  }
  function share(code,p) {
    const url = link(code);
    const urlField = el('input');
    urlField.readOnly = true; urlField.value = url; urlField.onclick = () => urlField.select();
    const preview = el('details','friend-preview');
    const box = el('textarea');
    box.readOnly = true; box.rows = 5; box.setAttribute('aria-label','案内文');
    preview.append(el('summary','','案内文を見る'),box);
    const copy = async field => {
      const current = generation;
      try {
        await bounded(navigator.clipboard.writeText(field.value),3000);
        if (current === generation) notice.textContent = 'コピーしました。';
      } catch {
        if (current !== generation) return;
        if (field === box) preview.open = true;
        field.focus(); field.select();
        field.setSelectionRange(0,field.value.length);
        notice.textContent = '自動コピーが使えません。選択した内容を長押ししてコピーしてください。';
      }
    };
    const row = el('div','friend-row');
    const intro = '「'+p.title+'」の日程を調整中です。参加できる日時を'+(p.multi ? 'すべて' : '1つ')+'選んでください。';
    box.value = [intro,...p.slots.map(label),'ニックネーム・回答・備考はみんなに表示されます。',url].join('\n');
    row.append(button('リンクをコピー',()=>copy(urlField)),button('案内文をコピー',()=>copy(box)));
    content.append(field('共有リンク',urlField),row,preview);
  }
  function manage(code,p,answers) {
    if (p.status !== 'poll') return;
    const select = el('select');
    select.append(new Option('確定せずに締め切る',''));
    p.slots.forEach((s,i) => {
      if (!expired(s)) select.append(new Option((i+1)+'. '+label(s)+' ・'+answers.filter(a=>a.picks.includes(i)).length+'人',String(i)));
    });
    const end = button('受付を締め切る', async () => {
      const i = select.value === '' ? null : Number(select.value);
      if (i !== null) check(!slotBusy(p.slots[i]), 'この日時は別の予定と重なっています。');
      if (!confirm(i === null ? '日時を確定せずに受付を終了しますか？' : label(p.slots[i])+'で締め切り、マイカレンダーに登録しますか？')) return;
      const token = generation;
      await close(code,i);
      if (i !== null) register(code,p,i);
      if (token === generation) await show(code,true);
    },'cta');
    select.onchange = () => { end.textContent = select.value === '' ? '受付を締め切る' : '確定して予定に追加'; };
    content.append(field('主催者の操作',select),hint('確定した日時はリンクに表示されます。参加者へのメール送信はありません。'),end);
  }
  async function show(code, owner=false, sent=false, issued=null) {
    const token = page('友達と調整');
    back.hidden = !(owner && returnToForm);
    content.append(hint('回答を読み込み中…'));
    const refresh = button('回答を更新', () => show(code,owner,sent));
    try {
      check(validCode(code) && (issued || await bounded(ensureFirebase())), 'このリンクは利用できません。');
      const {p,answers} = issued || await bounded(load(code));
      if (token !== generation) return;
      const closed = p.status === 'closed';
      const full = answers.length >= p.limit;
      const status = closed || p.slots.every(expired) ? '受付終了' : full ? '満員' : '受付中';
      heading.textContent = p.title;
      content.replaceChildren();
      if (sent) content.append(el('strong','','回答を送信しました。'));
      if (closed && Number.isInteger(p.selected) && p.slots[p.selected]) {
        content.append(el('strong','friend-time match','確定　'+label(p.slots[p.selected])));
      }
      const managing = owner && fbUser?.uid === p.ownerUid;
      if (managing) {
        if (issued) content.append(el('strong','',issued.saved ? '調整リンクを発行しました。' : '発行しました。履歴を保存できないため、閉じる前にリンクをコピーしてください。'));
        share(code,p);
      }
      const voting = !managing && !sent && status === '受付中';
      content.append(hint(status+'　'+answers.length+' / '+p.limit+'人回答　·　'+(p.multi ? '複数選択OK' : '1つだけ')));
      if (!voting || answers.length) content.append(results(p,answers,voting));
      if (!voting) content.append(refresh);
      if (managing) manage(code,p,answers);
      else if (voting) responseForm(code,p,answers);
      else if (!closed) content.append(hint('このリンクから、あとで集計と確定日時を確認できます。'));
    } catch (err) {
      if (token !== generation) return;
      content.replaceChildren(hint(explain(err)),refresh);
    }
  }
  function visit() {
    const code = new URLSearchParams(location.hash.slice(1)).get('friends');
    if (code) show(code);
  }
  window.addEventListener('hashchange',visit);
  visit();
  return {open};
})();
