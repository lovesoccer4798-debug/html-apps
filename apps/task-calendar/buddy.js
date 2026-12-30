(function () {
  'use strict';
  const KEY = 'taskare-buddy-v1';
  const presets = [['moco', 'もこ', 'ミントの相棒'], ['stella', 'ステラ', '星の相棒'], ['poco', 'ぽこ', '灯りの相棒']];
  class ChatNotice extends Error {}
  const normalize = value => value.normalize('NFKC').toLowerCase().trim();
  function localReply(input, guide) {
    const q = normalize(input);
    const topics = [
      [/発行.*(進ま|できな|止ま|反応)/, '調整リンクの発行'],
      [/発行した|調整.*履歴|リンク.*戻/, '発行した友達'],
      [/備考|回答.*見/, '友達の回答'], [/友達|友だち|日程調整|調整リンク/, '友達と調整'],
      [/自由枠|120分|5時間/, '5時間'], [/複数月|コピー/, '同じ予定'],
      [/記念日|誕生日|フォルダ/, '誕生日を'], [/アイコン|プロフ.*写真/, 'プロフィールの頭文字'],
      [/デザイン|着せ替え|すりガラス/, '色やデザイン'], [/日記|音声/, '音声で日記'],
      [/タイマー/, 'タイマーの使い方'], [/バディ|buddy/, 'Buddyの会話'],
    ];
    const topic = topics.find(([pattern]) => pattern.test(q));
    const match = guide.find(([title]) => normalize(title).includes(normalize(topic?.[1] || q)));
    if (match && (topic || q.length > 1)) return match[1];
    if (/元気|応援/.test(q)) return '今日できたことを一つ、思い出してみよう。小さなことでも大丈夫だよ。';
    if (/おはよう|こんにちは|こんばんは|やっほ/.test(q)) return 'こんにちは！ 今日はどんな一日になりそう？';
    if (/疲れ|つかれ|しんど|頑張った|がんばった/.test(q)) return window.TaskareVoice.line[4];
    if (/ありがと/.test(q)) return 'どういたしまして。またいつでも声をかけてね。';
    if (/おやすみ/.test(q)) return window.TaskareVoice.line[5];
    return '端末内では挨拶と、TaskAREの使い方に短く答えられます。「友達と調整」「日記」「タイマー」など、気になる言葉を送ってみてね。';
  }
  const clampSize = n => Math.max(.8, Math.min(1.2, n));
  const defaults = { size: 1, enabled: false, avatar: 'moco', name: 'もこ', nickname: '', tone: 'gentle', motion: true, x: 0, y: 0.65, image: '' };
  const text = (tag, value, cls) => { const e = document.createElement(tag); if (value) e.textContent = value; if (cls) e.className = cls; return e; };
  const btn = (label, action, cls = 'cta ghost') => { const b = text('button', label, cls); b.type = 'button'; b.addEventListener('click', action); return b; };
  function load() {
    try {
      const p = JSON.parse(localStorage.getItem(KEY) || '{}');
      return { ...defaults, size: Number.isFinite(p.size) ? clampSize(p.size) : 1, enabled: p.enabled === true, avatar: presets.some(a => a[0] === p.avatar) || p.avatar === 'custom' ? p.avatar : 'moco',
        name: typeof p.name === 'string' ? p.name.slice(0, 24) : defaults.name, nickname: typeof p.nickname === 'string' ? p.nickname.slice(0, 24) : '',
        tone: ['gentle', 'cheerful', 'calm'].includes(p.tone) ? p.tone : 'gentle', motion: p.motion !== false,
        x: Number.isFinite(p.x) ? Math.max(0, Math.min(1, p.x)) : 0, y: Number.isFinite(p.y) ? Math.max(0, Math.min(1, p.y)) : 0.65,
        image: typeof p.image === 'string' && p.image.length < 400000 && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(p.image) ? p.image : '' };
    } catch { return { ...defaults }; }
  }
  function init(options) {
    if (['booking', 'meet', 'profwrite'].some(key => new URLSearchParams(location.search).has(key))) return;
    const container = document.getElementById('buddy-settings'); if (!container) return;
    const faq = (options.guide || []).flatMap(([category,items]) => items.map(item =>
      [item.q, item.a, item.more || '', category]));
    let prefs = load(), history = [], uid = options.getUser()?.uid || null, consent = false, controller = null, serial = 0;
    let dragging = null, moved = false, tab = 'faq';
    const launcher = btn('', () => { if (!moved) open(); }, 'buddy-launcher');
    launcher.setAttribute('aria-haspopup', 'dialog');
    const avatar = text('img'); avatar.alt = ''; avatar.draggable = false; launcher.append(avatar);
    const dialog = text('dialog', '', 'buddy-dialog'); dialog.setAttribute('aria-labelledby', 'buddy-title');
    const header = text('header', '', 'buddy-header'), portrait = text('img'); portrait.alt = '';
    const heading = text('h2'); heading.id = 'buddy-title';
    const close = btn('閉じる', () => dialog.close()); close.setAttribute('aria-label', '閉じる'); close.title = '閉じる';
    const closeIcon = document.querySelector('#settings-back svg'); if (closeIcon) close.replaceChildren(closeIcon.cloneNode(true));
    header.append(portrait, heading, close); dialog.append(header);
    const tabs = text('div', '', 'buddy-tabs');
    const faqTab = btn('検索・よくある質問', () => showTab('faq'));
    const chatTab = btn('会話', () => showTab('chat')); tabs.append(faqTab, chatTab); dialog.append(tabs);
    const faqPane = text('section', '', 'buddy-faq');
    const search = document.createElement('input'); search.type = 'search'; search.placeholder = '使い方を検索'; search.setAttribute('aria-label', 'TaskAREの使い方を検索');
    const answers = text('div', '', 'buddy-answers'); faqPane.append(search, answers); dialog.append(faqPane);
    const chatPane = text('section', '', 'buddy-chat'); chatPane.hidden = true;
    const disclosure = text('p', '通常は端末内で挨拶や使い方に答えます。AI会話では、入力文・直近のAI会話・名前・呼ばれ方・口調をCloudflareに送ります。日記や予定は読みません。', 'hint');
    const agreeLabel = text('label', '', 'buddy-check'), agree = document.createElement('input'); agree.type = 'checkbox';
    agreeLabel.append(agree, text('span', '内容を確認して、この会話の外部送信に同意する'));
    agree.addEventListener('change', () => {
      consent = agree.checked;
      if (!consent) cancel();
      modeNotice();
    });
    const log = text('div', '', 'buddy-log'); log.setAttribute('role', 'log'); log.setAttribute('aria-live', 'polite'); log.setAttribute('aria-label', 'Buddyとの会話');
    const notice = text('p', '', 'buddy-status'); notice.setAttribute('role', 'status');
    const form = document.createElement('form'), input = document.createElement('textarea'); input.rows = 3; input.maxLength = 1000; input.required = true; form.noValidate = true;
    input.placeholder = '今日はこんな気分…'; input.setAttribute('aria-label', 'Buddyへのメッセージ');
    const send = text('button', '送信', 'cta'); send.type = 'submit';
    const clear = btn('会話を消去', () => { cancel(); history = []; log.replaceChildren(); input.value = ''; notice.textContent = '会話を消去しました'; });
    form.append(input, notice, send, clear); chatPane.append(disclosure, agreeLabel, log, form); dialog.append(chatPane);
    document.body.append(launcher, dialog);
    function source() { return prefs.avatar === 'custom' && prefs.image ? prefs.image : `assets/buddy-${prefs.avatar === 'custom' ? 'moco' : prefs.avatar}.png`; }
    function store(next) {
      try { localStorage.setItem(KEY, JSON.stringify(next)); prefs = next; settingNote.textContent = ''; refresh(); return true; }
      catch { settingNote.textContent = '端末に保存できません。保存容量やブラウザの設定をご確認ください。'; return false; }
    }
    function bounds() {
      const v = window.visualViewport;
      return { left: (v?.offsetLeft || 0) + 8, top: (v?.offsetTop || 0) + 80,
        width: Math.max(0, (v?.width || innerWidth) - 16 - 72 * prefs.size), height: Math.max(0, (v?.height || innerHeight) - 200 - 80 * prefs.size) };
    }
    function position() {
      launcher.style.width = 72 * prefs.size + 'px';
      launcher.style.height = 80 * prefs.size + 'px';
      const b = bounds(); launcher.style.left = `${b.left + b.width * prefs.x}px`; launcher.style.top = `${b.top + b.height * prefs.y}px`; }
    function refresh() {
      avatar.src = portrait.src = source(); heading.textContent = prefs.name.trim() || 'Buddy';
      launcher.setAttribute('aria-label', `${prefs.name.trim() || 'Buddy'}を開く`); launcher.title = '2本指でサイズ変更・ドラッグで移動・タップで開く';
      launcher.dataset.motion = String(prefs.motion); launcher.hidden = !prefs.enabled;
      if (!prefs.enabled && dialog.open) dialog.close(); position();
    }
    function modeNotice() {
      if (controller) return;
      notice.textContent = !consent ? '端末内の応答 · 外部送信なし' :
        !options.getUser() ? 'AI会話には管理者本人のGoogleログインが必要です。' :
        !options.apiUrl() ? 'AI会話は未接続です。同意を外すと端末内で返信します。' :
        'AI会話 · 送信は5秒間隔、1日最大30回。閉じると履歴が消えます。';
    }
    function identity() {
      const next = options.getUser()?.uid || null;
      if (uid === next) return false;
      const signingIn = !uid && !!next;
      uid = next; cancel(); history = []; consent = false; agree.checked = false; log.replaceChildren();
      if (!signingIn) input.value = '';
      notice.textContent = 'ログイン状態が変わりました。送信先を確認してもう一度お試しください。';
      return true;
    }
    function cancel() { serial++; controller?.abort(); controller = null; send.disabled = false; input.readOnly = false; send.textContent = '送信'; }
    function showTab(value) {
      tab = value; faqPane.hidden = value !== 'faq'; chatPane.hidden = value !== 'chat';
      faqTab.setAttribute('aria-pressed', String(value === 'faq')); chatTab.setAttribute('aria-pressed', String(value === 'chat'));
      if (value === 'chat') modeNotice();
    }
    function open() { identity(); if (!dialog.open) { refresh(); dialog.showModal(); showTab(tab); } }
    dialog.addEventListener('close', () => { cancel(); history = []; log.replaceChildren(); input.value = ''; consent = false; agree.checked = false; launcher.focus(); });
    function renderFaq() {
      const q = search.value.normalize('NFKC').toLocaleLowerCase().trim(); answers.replaceChildren();
      const matches = faq.filter(row => q.split(/\s+/).every(term => normalize(row.join(' ')).includes(term)));
      for (const [title, answer, more] of matches) {
        const detail = document.createElement('details'); detail.append(text('summary', title), text('p', [answer,more].filter(Boolean).join(' ')), text('small', 'TaskAREの使い方')); answers.append(detail);
      }
      if (!matches.length) answers.append(text('p', '見つかりませんでした。別の言葉で検索してみてください。'));
    }
    search.addEventListener('input', e => { if (!e.isComposing) renderFaq(); }); search.addEventListener('compositionend', renderFaq);
    function message(role, content, source = 'AI回答') { const p = text('p', '', `buddy-message ${role}`); p.append(text('small', role === 'user' ? (prefs.nickname || 'あなた') : `${prefs.name || 'Buddy'}・${source}`), text('span', content)); log.append(p); log.scrollTop = log.scrollHeight; }
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (identity() || controller) return;
      const content = input.value.trim();
      if (!content) { notice.textContent = 'メッセージを入力してください。'; input.focus(); return; }
      if (!consent) {
        message('user',content); message('assistant',localReply(content,faq),'端末内');
        while (log.children.length > 8) log.firstChild.remove();
        input.value = ''; input.blur(); modeNotice();
        log.scrollIntoView({block:'nearest'});
        return;
      }
      const user = options.getUser(); if (!user) { notice.textContent = 'TaskAREにGoogleログインしてください。'; return; }
      let url;
      try { url = new URL(options.apiUrl()); if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash || url.username || url.password) throw new Error(); }
      catch { notice.textContent = 'AI会話は未接続です。検索・よくある質問をご利用ください。'; return; }
      const requestId = ++serial; controller = new AbortController(); const activeController = controller, signal = controller.signal;
      const timeout = setTimeout(() => activeController.abort(), 35000);
      send.disabled = true; input.readOnly = true; send.textContent = '送信中…';
      notice.textContent = 'ログインを確認中…';
      const stopped = new Promise((_, reject) => signal.addEventListener('abort',
        () => reject(new DOMException('Stopped','AbortError')), {once:true}));
      const messages = [...history, { role: 'user', content }].slice(-7);
      try {
        const token = await Promise.race([user.getIdToken(),stopped]);
        identity(); if (requestId !== serial || signal.aborted) return;
        notice.textContent = 'AIが考えています…';
        const response = await fetch(url.origin + '/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
          body: JSON.stringify({ messages, name: prefs.name, nickname: prefs.nickname, tone: prefs.tone, consent: true }), signal, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' });
        identity(); if (requestId !== serial) return;
        if (!response.ok) throw new ChatNotice(response.status === 429 ? '無料の利用上限または送信間隔の制限です。時間をおいてお試しください。' : response.status === 401 || response.status === 403 ? '本人のGoogleログインを確認してください。' : 'AIを利用できません。検索・よくある質問は引き続き使えます。');
        const data = await response.json(); identity(); if (requestId !== serial) return;
        if (typeof data.reply !== 'string' || !data.reply.trim()) throw new ChatNotice('回答を受け取れませんでした。');
        history = [...messages, { role: 'assistant', content: data.reply.slice(0, 2000) }].slice(-8);
        message('user', content); message('assistant', data.reply.slice(0, 2000));
        while (log.children.length > 8) log.firstChild.remove();
        input.value = ''; input.blur(); notice.textContent = 'AI回答です。大事なことは確認してください。';
        log.scrollIntoView({block:'nearest'});
      } catch (err) {
        if (requestId !== serial) return;
        const reason = signal.aborted ? '応答がありません。自動再送はしません。' :
          err instanceof ChatNotice ? err.message : '接続できませんでした。通信とログインを確認してください。';
        notice.textContent = reason + ' 同意を外すと端末内で返信します。';
      } finally {
        clearTimeout(timeout);
        if (requestId === serial) { controller = null; send.disabled = false; input.readOnly = false; send.textContent = '送信'; }
      }
    });
    const points = new Map();
    let pinch = null;
    function distance() {
      const [a,b] = points.values();
      return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
    }
    launcher.addEventListener('pointerdown', e => {
      if (e.button !== 0 || points.size >= 2) return;
      points.set(e.pointerId,e);
      launcher.setPointerCapture(e.pointerId);
      if (points.size === 2) {
        pinch = { size:prefs.size, distance:Math.max(1,distance()) };
        moved = true; dragging = null;
        return;
      }
      moved = false; dragging = { id: e.pointerId, x: e.clientX, y: e.clientY, left: launcher.offsetLeft, top: launcher.offsetTop };
    });
    launcher.addEventListener('pointermove', e => {
      if (!points.has(e.pointerId)) return;
      points.set(e.pointerId,e);
      if (pinch) {
        if (points.size === 2) {
          prefs.size = clampSize(pinch.size * distance() / pinch.distance);
          position();
        }
        return;
      }
      if (!dragging || dragging.id !== e.pointerId) return;
      const dx = e.clientX - dragging.x, dy = e.clientY - dragging.y; if (Math.hypot(dx, dy) > 8) moved = true;
      if (!moved) return; const b = bounds();
      prefs.x = b.width ? Math.max(0, Math.min(1, (dragging.left + dx - b.left) / b.width)) : 0;
      prefs.y = b.height ? Math.max(0, Math.min(1, (dragging.top + dy - b.top) / b.height)) : 0; position();
    });
    function release(e) {
      if (!points.delete(e.pointerId) || points.size) return;
      if (e.type !== 'pointerup') moved = true;
      if (moved) store({ ...prefs });
      dragging = pinch = null;
    }
    for (const type of ['pointerup','pointercancel','lostpointercapture']) launcher.addEventListener(type,release);
    launcher.addEventListener('keydown', e => {
      if (e.key.startsWith('Arrow')) { e.preventDefault(); const n = { ...prefs }; if (e.key === 'ArrowLeft') n.x -= 0.05; if (e.key === 'ArrowRight') n.x += 0.05; if (e.key === 'ArrowUp') n.y -= 0.05; if (e.key === 'ArrowDown') n.y += 0.05;
        n.x = Math.max(0, Math.min(1, n.x)); n.y = Math.max(0, Math.min(1, n.y)); store(n);
      } else moved = false;
    });
    document.addEventListener('focusin', e => { if (!dialog.contains(e.target) && e.target.matches('input,textarea,[contenteditable="true"]')) launcher.style.visibility = 'hidden'; });
    document.addEventListener('focusout', () => { launcher.style.visibility = ''; });
    window.addEventListener('resize', position); window.visualViewport?.addEventListener('resize', position);
    window.visualViewport?.addEventListener('scroll', position);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { cancel(); if (dialog.open) dialog.close(); } });
    function field(label, type, value, handler) {
      const l = text('label', label, 'buddy-field'), i = document.createElement('input'); i.type = type;
      if (type === 'checkbox') { i.checked = value; l.classList.add('buddy-check'); } else { i.value = value; i.maxLength = 24; }
      i.addEventListener(type === 'checkbox' ? 'change' : 'input', () => handler(type === 'checkbox' ? i.checked : i.value)); l.append(i); container.append(l); return i;
    }
    field('Buddyを表示', 'checkbox', prefs.enabled, v => store({ ...prefs, enabled: v }));
    const choices = text('fieldset', '', 'buddy-presets'); choices.append(text('legend', '相棒を選ぶ'));
    for (const [id, name, caption] of presets) {
      const label = text('label'), radio = document.createElement('input'); radio.type = 'radio'; radio.name = 'buddy-avatar'; radio.value = id; radio.checked = prefs.avatar === id;
      const img = text('img'); img.src = `assets/buddy-${id}.png`; img.alt = ''; label.append(radio, img, text('strong', name), text('small', caption));
      radio.addEventListener('change', () => store({ ...prefs, avatar: id })); choices.append(label);
    }
    container.append(choices);
    field('Buddyの名前', 'text', prefs.name, v => store({ ...prefs, name: v }));
    field('あなたの呼ばれ方', 'text', prefs.nickname, v => store({ ...prefs, nickname: v }));
    const toneLabel = text('label', '話し方', 'buddy-field'), tone = document.createElement('select');
    for (const [value, label] of [['gentle', 'やさしい'], ['cheerful', '元気'], ['calm', '落ち着いた']]) { const o = text('option', label); o.value = value; tone.append(o); }
    tone.value = prefs.tone; tone.addEventListener('change', () => store({ ...prefs, tone: tone.value })); toneLabel.append(tone); container.append(toneLabel);
    field('ゆっくり浮かぶ動き', 'checkbox', prefs.motion, v => store({ ...prefs, motion: v }));
    const uploadLabel = text('label', 'オリジナル画像（PNG / WebP・2MBまで）', 'buddy-field'), upload = document.createElement('input'); upload.type = 'file'; upload.accept = 'image/png,image/webp'; uploadLabel.append(upload); container.append(uploadLabel);
    const custom = btn('保存した画像を使う', () => { if (prefs.image && store({ ...prefs, avatar: 'custom' })) choices.querySelectorAll('input').forEach(r => { r.checked = false; }); });
    const removeImage = btn('オリジナル画像を削除', () => { if (store({ ...prefs, image: '', avatar: prefs.avatar === 'custom' ? 'moco' : prefs.avatar })) { custom.disabled = true; choices.querySelectorAll('input').forEach(r => { r.checked = r.value === prefs.avatar; }); } });
    custom.disabled = !prefs.image; container.append(custom, removeImage);
    const settingNote = text('p', '', 'hint'); settingNote.setAttribute('role', 'status'); container.append(settingNote);
    container.append(text('p', '設定と画像はこの端末のみ。会話は保存せず、閉じると消えます。', 'hint'));
    upload.addEventListener('change', async () => {
      const file = upload.files[0]; if (!file) return;
      try {
        if (!['image/png', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) throw new Error('PNG / WebPの2MB以下の画像を選んでください。');
        const bitmap = await createImageBitmap(file);
        try {
          if (!bitmap.width || !bitmap.height || bitmap.width > 4096 || bitmap.height > 4096) throw new Error('画像は縦横4096px以下にしてください。');
          const canvas = document.createElement('canvas'); const scale = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height));
          canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
          canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height); const image = canvas.toDataURL('image/png');
          if (image.length >= 400000) throw new Error('画像を小さくして選び直してください。');
          if (store({ ...prefs, image, avatar: 'custom' })) { custom.disabled = false; choices.querySelectorAll('input').forEach(r => { r.checked = false; }); }
        } finally { bitmap.close(); }
      } catch (err) { settingNote.textContent = err.message || '画像を読み込めませんでした。'; }
      upload.value = '';
    });
    container.append(btn('位置を戻す', () => store({ ...prefs, x: 0, y: 0.65 })), btn('Buddyを開く', open));
    renderFaq(); refresh(); showTab('faq');
    return { identity };
  }
  window.TaskareBuddy = { init };
})();
