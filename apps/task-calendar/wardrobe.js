'use strict';

(() => {
  const page = $('#wardrobe'), quick = $('#design-quick'), editor = $('#design-editor');
  const toggle = $('#theme-toggle');
  const categories = {
    'デザインシステム': SystemPalettes.palettes.map(p=>p.id),
    '光の粒': ['sidereal','velvet','firefly','mimosa','iris'],
    'すりガラス': ['waterglass', 'polar', 'pearl', 'tidal', 'amber', 'silver'],
    '春夏秋冬': ['sakura', 'seasalt', 'momiji', 'yukinko'],
    '風林火山': ['fuurin', 'komorebi', 'hinoko', 'yamabiko'],
    '自然・風景': ['aquarium', 'woodland', 'skyglass', 'nightsea', 'botanical', 'sunsetglass'],
    '幻想・宇宙': ['cosmos', 'aurora', 'night', 'neon'],
    'ポップ': ['bounce', 'candy', 'atelier'],
    'アート・手帳': ['collage', 'letterpress', 'gallery', 'minimalart', 'editorial'],
    'シンプル': ['', 'deepink', 'apricot', 'harbor'],
  };
  const labels = { palette: '配色デザイン', theme: 'ライト・ダーク', toggleAnimal: '昼夜スイッチ', styleVariant: 'スタイル', cardMaterial: 'カードの質感', navStyle: '下部ナビ・アイコン', navIcons: 'アイコン', accent: 'アクセントカラー', font: 'フォント' };
  const iconNames = { standard: 'スタンダード', minimal: 'ミニマル', round: 'ラウンド', solid: 'ソリッド', geo: 'ジオメトリック' };
  const options = {
    navIcons: iconNames,
    palette: Object.fromEntries(PALETTES.map(p => [p.id, p.name])),
    theme: THEME_LABEL, toggleAnimal: toggleAnimals,
    cardMaterial: { auto: '配色に合わせる', formal: 'フォーマル', glass: 'すりガラス' },
    navStyle: { auto: '配色に合わせる', formal: 'フォーマル', glass: 'すりガラス', line: 'ライン' },
    styleVariant: { round: 'まる', square: 'カクカク', crisp: 'くっきり' },
    accent: Object.fromEntries(Object.entries(APP_ACCENTS).map(([id, a]) => [id, id === 'green' ? '配色に合わせる' : a.name])),
    font: { gothic: 'ゴシック', rounded: '丸ゴシック', mincho: '明朝', mono: '等幅' },
  };
  const limit = 5;
  let panel = '', category, editing = false, editIndex = -1, overwrite = false;

  // Only appearance fields may cross the backup / favorite boundary.
  function snapshot(source) {
    const defaults = { palette: '', theme: 'auto', toggleAnimal: selectedSwitch(source), styleVariant: 'round', cardMaterial: 'auto', navStyle: 'auto', navIcons: 'standard', accent: 'green', font: 'gothic' };
    const look = Object.fromEntries(Object.keys(labels).map(key => {
      const value = key === 'palette' ? currentPalette(source) : source[key];
      return [key, typeof value === 'string' && Object.hasOwn(options[key], value) ? value : defaults[key]];
    }));
    return {...look,systemUI:source.systemUI===true};
  }
  function favorites() {
    const list = db.settings.designFavorites;
    return Array.isArray(list) ? list.filter(f => f && typeof f.name === 'string' && typeof f.emoji === 'string' && f.look && typeof f.look === 'object').slice(0, limit) : [];
  }
  function button(text, action) {
    const b = el('button', '', text);
    b.type = 'button';
    b.addEventListener('click', action);
    return b;
  }
  function applyFavorite(f, index) {
    delete db.settings.paletteRotation;
    db.settings.designFavoriteIndex = index;
    Object.assign(db.settings, snapshot(f.look));
    applyPalette(); applyTheme(); applyFont(); applyStyle();
    save(); renderAll();
    if (quick.open) quick.close();
    if (page.open) refresh();
    else flashToast(f.emoji + ' ' + f.name);
  }
  function renderFavorites(container, manage) {
    const list = favorites(), now = snapshot(db.settings);
    container.replaceChildren();
    const matches = f => {
      const look = snapshot(f.look);
      return Object.keys(look).every(k => look[k] === now[k]);
    };
    const current = list[db.settings.designFavoriteIndex];
    const activeIndex = current && matches(current) ? db.settings.designFavoriteIndex : list.findIndex(matches);
    list.forEach((f, i) => {
      const b = button('', () => manage ? edit(i) : applyFavorite(f, i));
      const active = i === activeIndex;
      b.setAttribute('aria-pressed', String(active));
      b.append(el('span', 'fav-icon', f.emoji), el('span', 'fav-name', f.name));
      if (manage || active) b.append(el('small', '', manage ? (overwrite ? '上書き' : '編集') : '使用中'));
      container.append(b);
    });
    if (container === quick.querySelector('#quick-list') && !list.length) {
      container.append(el('p', 'hint', '着せ替え画面で今の組み合わせを保存できます。'));
    } else if (!manage && list.length < limit && container.id === 'design-favorites') {
      const add = button('＋', () => edit(-1));
      add.setAttribute('aria-label', 'お気に入りを追加');
      add.className = 'fav-add';
      container.append(add);
      if (!list.length) container.append(el('p', 'hint', '好きな組み合わせを5件まで保存'));
    }
  }
  function edit(index) {
    editIndex = index;
    const f = favorites()[index];
    $('#edit-heading').textContent = f ? 'お気に入りを編集' : 'お気に入りを保存';
    $('#design-name').value = f?.name ?? '';
    $('#design-name').placeholder = '例：休日用';
    $('#design-emoji').value = f?.emoji ?? ['⭐','🩷','🌙','🌿','☕'][favorites().length];
    $('#design-delete').hidden = $('#design-replace').hidden = !f;
    $('#design-replace input').checked = !!f && overwrite;
    updateSummary();
    editor.showModal();
    $('#design-name').focus();
  }
  function updateSummary() {
    const f = favorites()[editIndex];
    const look = snapshot(f && !$('#design-replace input').checked ? f.look : db.settings);
    $('#design-summary').textContent = Object.keys(labels).map(k => options[k][look[k]]).join(' · ') + (look.systemUI ? ' · 専用UI' : '');
  }
  $('#design-replace input').onchange = updateSummary;
  function finish(list) {
    db.settings.designFavorites = list;
    save(); editor.close(); editing = overwrite = false; refresh();
  }
  $('#design-form').onsubmit = e => {
    e.preventDefault();
    const list = favorites();
    const name = $('#design-name').value.trim(), emoji = $('#design-emoji').value.trim();
    if (!name || !emoji) return (!name ? $('#design-name') : $('#design-emoji')).focus();
    const previous = list[editIndex];
    if (!previous && list.length >= limit) return;
    const look = previous && !$('#design-replace input').checked ? previous.look : db.settings;
    if (!previous || $('#design-replace input').checked) db.settings.designFavoriteIndex = previous ? editIndex : list.length;
    list[previous ? editIndex : list.length] = { name, emoji, look: snapshot(look) };
    finish(list);
  };
  $('#design-cancel').onclick = () => editor.close();
  $('#design-delete').onclick = () => {
    const list = favorites();
    if (!list[editIndex] || !confirm('「' + list[editIndex].name + '」をお気に入りから削除しますか？')) return;
    if (db.settings.designFavoriteIndex === editIndex) delete db.settings.designFavoriteIndex;
    else if (db.settings.designFavoriteIndex > editIndex) db.settings.designFavoriteIndex--;
    list.splice(editIndex, 1);
    finish(list);
  };
  $('#design-edit').onclick = () => { overwrite = false; editing = !editing; refresh(); };
  $('#design-save').onclick = () => {
    if (favorites().length < limit) edit(-1);
    else { overwrite = editing = true; refresh(); $('#design-favorites button')?.focus(); }
  };

  const systemGroup = 'デザインシステム';
  const systemSwitch = button('', () => {
    const previous = db.settings.systemUI;
    db.settings.systemUI = !previous;
    if (!save()) {
      db.settings.systemUI = previous;
      flashToast('設定を保存できませんでした');
      return;
    }
    applyStyle(); renderAll(); refresh();
  });
  systemSwitch.id = 'system-ui';
  systemSwitch.setAttribute('role','switch');
  const caption = el('span');
  const note = el('small');
  caption.append(el('strong','','デザインシステムのUIを使う'),note);
  systemSwitch.append(caption,el('span','system-knob'));
  function refreshSystemSwitch() {
    const selected = SystemPalettes.palettes.find(p=>p.id===currentPalette());
    const on = db.settings.systemUI===true;
    const inStyle = panel==='styleVariant';
    const show = inStyle ? !!selected : panel==='palette' && category===systemGroup;
    systemSwitch.hidden = !show;
    if (show) {
      const anchor = inStyle ? $('#style-seg') : $('#design-categories');
      if (anchor.nextElementSibling!==systemSwitch) anchor.after(systemSwitch);
      systemSwitch.setAttribute('aria-checked',String(on));
      note.textContent = !selected ? '下の11種類から配色を選ぶと適用されます' :
        on ? selected.name+' の形と操作感を適用中' : '日付・予定カード・ボタンの形と反応をテーマに合わせます';
    }
    for (const b of $('#style-seg').children) {
      const active=!(on && selected) && b.dataset.styleOpt===(db.settings.styleVariant||'round');
      b.classList.toggle('is-active',active);
      b.setAttribute('aria-pressed',String(active));
    }
  }
  function filterCards() {
    refreshSystemSwitch();
    for (const b of $('#design-categories').children) b.setAttribute('aria-pressed', String(b.textContent === category));
    $('#palette-grid').classList.toggle('compact', category === 'シンプル');
    for (const card of $('#palette-grid').children) {
      card.hidden = !categories[category].includes(card.dataset.material);
      card.setAttribute('aria-pressed', String(card.classList.contains('is-active')));
    }
  }
  for (const name of Object.keys(categories)) {
    $('#design-categories').append(button(name, () => { category = name; filterCards(); }));
  }
  for (const [key, label] of Object.entries(labels)) {
    if (key === 'navIcons') continue;
    const row = button('', () => showPanel(key));
    row.dataset.setting = key;
    row.append(el('span', '', label), el('span', 'design-value'), el('span', 'design-arrow', '›'));
    $('#design-menu').append(row);
  }
  for (const [id, name] of Object.entries(options.cardMaterial)) {
    const choice = button(name, () => {
      db.settings.cardMaterial = id;
      applyPalette(); save(); refresh();
    });
    choice.dataset.finish = id;
    $('#material-options').append(choice);
  }
  const paths = {
    minimal: {
      today: 'M3 10L12 3L21 10V21H3ZM9 17H15',
      calendar: 'M3 5H21V21H3ZM7 3V7M17 3V7M3 10H21M8 15H12',
      insights: 'M3 20H21M5 16L10 10L14 13L21 4M15 4H21V10',
      anniv: 'M3 9H21V21H3ZM12 9V21M3 13H21M12 9C0 7 7 -3 12 9C24 7 17 -3 12 9',
      people: 'M7 8a5 5 0 1 0 10 0a5 5 0 1 0-10 0M3 21Q4 15 12 15Q20 15 21 21',
      tasks: 'M4 4H20V20H4ZM8 12L11 15L17 9',
      routines: 'M20 10A8 8 0 1 0 19 16M20 4V10H14',
      ledger: 'M3 6H20V19H3ZM3 10H20M15 14H17',
      memories: 'M3 4H21V20H3ZM3 17L9 11L14 16L17 13L21 17M15 8H16'
    },
    round: {
      today: 'M4 10Q4 8 9 5Q12 2 15 5Q20 8 20 10V17Q20 21 16 21H8Q4 21 4 17ZM9 15Q12 18 15 15',
      calendar: 'M8 5H16Q21 5 21 10V16Q21 21 16 21H8Q3 21 3 16V10Q3 5 8 5ZM8 3V7M16 3V7M8 13H8.2M12 13H12.2M16 13H16.2M8 17H8.2M12 17H12.2',
      insights: 'M12 3A9 9 0 1 0 21 12H12ZM16 3Q20 4 21 8H16Z',
      anniv: 'M12 21C10 20 3 15 3 9C3 3 10 2 12 7C14 2 21 3 21 9C21 15 14 20 12 21Z',
      people: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M9 10a3 3 0 1 0 6 0a3 3 0 1 0-6 0M6 18Q12 12 18 18',
      tasks: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M8 12L11 15L16 9',
      routines: 'M5 8A8 8 0 0 1 20 10M20 5V10H15M19 16A8 8 0 0 1 4 14M4 19V14H9',
      ledger: 'M20 8V5H6a3 3 0 0 0 0 6h15v6q0 3-3 3H6q-3 0-3-3V8M16 15h1',
      memories: 'M7 7L9 4H15L17 7Q21 7 21 11V16Q21 20 17 20H7Q3 20 3 16V11Q3 7 7 7ZM8 13a4 4 0 1 0 8 0a4 4 0 1 0-8 0'
    },
    solid: {
      today: 'M2 11L12 2L22 11H20V21H14V14H10V21H4V11Z',
      calendar: 'M3 5H6V2H9V5H15V2H18V5H21V21H3ZM6 10V18H18V10ZM8 12H11V15H8Z',
      insights: 'M3 11H7V21H3ZM10 3H14V21H10ZM17 7H21V21H17Z',
      anniv: 'M2 8H8Q2 3 7 2Q10 1 12 6Q14 1 17 2Q22 3 16 8H22V12H13V8H11V12H2ZM4 14H11V22H4ZM13 14H20V22H13Z',
      people: 'M7 7a5 5 0 1 0 10 0a5 5 0 1 0-10 0M3 21Q3 14 12 14Q21 14 21 21Z',
      tasks: 'M3 3H21V21H3ZM6 12L11 17L19 9L17 7L11 13L8 10Z',
      routines: 'M2 11Q3 4 10 4H15V1L22 6L15 11V8H10Q6 8 6 11ZM22 13Q21 20 14 20H9V23L2 18L9 13V16H14Q18 16 18 13Z',
      ledger: 'M3 4H19V7H5V9H21V20H3ZM14 13V16H19V13Z',
      memories: 'M2 4H22V20H2ZM4 17H20L15 11L12 14L8 10ZM14 8a2 2 0 1 0 4 0a2 2 0 1 0-4 0'
    },
    geo: {
      today: 'M2 11L12 2L22 11M5 9V21H19V9M9 21V13H15V21',
      calendar: 'M3 5H21V21H3ZM3 10H21M9 10V21M15 10V21M3 15H21M7 2V5M17 2V5',
      insights: 'M3 20V14L8 9L13 14L21 5V20ZM3 9L8 4L13 9',
      anniv: 'M2 9L6 4H18L22 9L12 21ZM2 9H22M12 21L8 9L12 4L16 9Z',
      people: 'M8 5L12 3L16 5V10L12 12L8 10ZM3 21V17L8 14L12 17L16 14L21 17V21Z',
      tasks: 'M3 4H7V8H3ZM11 6H21M3 14L6 17L10 12M13 15H21M3 21H21',
      routines: 'M3 13V8L7 4H20M16 1L20 4L16 8M21 11V16L17 20H4M8 16L4 20L8 23',
      ledger: 'M3 7L17 3V8M3 8H21V20H3ZM21 12H16L14 14L16 16H21',
      memories: 'M3 3H21V21H3ZM3 18L10 11L20 21M14 8L16 6L18 8L16 10Z'
    }
  };
  const navButtons = [...document.querySelectorAll('#bottomnav button[data-nav]')];
  const originals = new Map(navButtons.map(b => [b.dataset.nav, b.querySelector('svg').cloneNode(true)]));
  function navIcon(id, style) {
    const icon = originals.get(id).cloneNode(true);
    const path = paths[style]?.[id];
    if (!path) return icon;
    const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    shape.setAttribute('d', path);
    icon.replaceChildren(shape);
    if (style === 'solid') {
      icon.setAttribute('stroke', 'none');
      icon.setAttribute('fill', 'currentColor');
      icon.setAttribute('fill-rule', 'evenodd');
    } else {
      icon.setAttribute('stroke-width', style === 'minimal' ? '1.5' : style === 'round' ? '2.3' : '1.8');
      if (style === 'geo') {
        icon.setAttribute('stroke-linejoin', 'miter');
        icon.setAttribute('stroke-linecap', 'butt');
      }
    }
    return icon;
  }
  function syncIcons() {
    const style = snapshot(db.settings).navIcons;
    for (const b of navButtons) b.querySelector('svg').replaceWith(navIcon(b.dataset.nav, style));
  }
  for (const [id, name] of Object.entries(iconNames)) {
    const b = button('', () => {
      db.settings.navIcons = id;
      syncIcons(); save(); refresh();
    });
    b.dataset.icons = id;
    b.append(el('strong', '', name));
    const strip = el('span');
    for (const key of originals.keys()) strip.append(navIcon(key, id));
    b.append(strip);
    $('#nav-icons').append(b);
  }
  syncIcons();
  document.addEventListener('naviconschange', syncIcons);
  for (const [id, label] of Object.entries(options.navStyle)) {
    const choice = button(label, () => {
      db.settings.navStyle = id;
      applyPalette(); save(); refresh();
    });
    choice.dataset.navChoice = id;
    const icon = el('span', 'nav-sample');
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = ICONS.calendar || ICONS.check;
    choice.prepend(icon);
    $('#nav-options').append(choice);
  }
  const interval = $('#rotation-interval'), group = $('#rotation-group');
  const groups = {
    '全デザイン': PALETTES.map(p => p.id),
    'イラスト8種': PALETTES.filter(p => p.image).map(p => p.id),
    ...categories,
  };
  interval.add(new Option('オフ', 'off'));
  for (const [value, label] of Object.entries(ROTATION_INTERVALS)) interval.add(new Option(label, value));
  for (const label of Object.keys(groups)) group.add(new Option(label, label));
  function setRotation() {
    const settings = db.settings;
    settings.palette = currentPalette();
    if (interval.value === 'off') delete settings.paletteRotation;
    else {
      settings.paletteRotation = {
        interval: interval.value, group: group.value, ids: groups[group.value], start: Date.now(),
      };
    }
    if (Object.hasOwn(categories, group.value)) category = group.value;
    save(); refreshRotation();
  }
  interval.onchange = group.onchange = setRotation;
  function refreshRotationFields() {
    const r = db.settings.paletteRotation;
    const { next } = paletteAt(db.settings);
    interval.value = next ? r.interval : 'off';
    group.value = next && Object.hasOwn(groups, r.group) ? r.group : '全デザイン';
    group.disabled = !next;
    $('#rotation-state').textContent = next ? ROTATION_INTERVALS[r.interval] : 'オフ';
    const when = next && new Date(next).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    $('#rotation-hint').textContent = next
      ? `次の切り替えは${when}。配色やお気に入りを自分で選ぶと停止します。`
      : '間隔を選ぶと配色が順番に変わります。24時間ごとは設定した時刻、毎日は午前0時に切り替わります。';
  }
  function refresh() {
    refreshRotationFields();
    const now = snapshot(db.settings);
    for (const b of $('#material-options').children) b.setAttribute('aria-pressed', String(now.cardMaterial === b.dataset.finish));
    for (const b of $('#nav-options').children) b.setAttribute('aria-pressed', String(now.navStyle === b.dataset.navChoice));
    for (const b of $('#nav-icons').children) b.setAttribute('aria-pressed', String(now.navIcons === b.dataset.icons));
    const sample = $('#sample-toggle').firstElementChild;
    if (!sample) $('#sample-toggle').append($('.animal-choice .eclipse-toggle').cloneNode(true));
    const preview = $('#sample-toggle').firstElementChild;
    preview.dataset.animal = now.toggleAnimal;
    preview.dataset.mode = toggle.dataset.mode;
    for (const row of $('#design-menu').children) {
      const key = row.dataset.setting;
      row.querySelector('.design-value').textContent = key==='styleVariant' && now.systemUI && categories[systemGroup].includes(now.palette)
        ? 'デザインシステム' : options[key][now[key]];
    }
    for (const b of page.querySelectorAll('.theme-seg button')) b.setAttribute('aria-pressed', String(b.classList.contains('is-active')));
    filterCards();
    renderFavorites($('#design-favorites'), editing);
    const count = favorites().length;
    $('#design-edit').hidden = !count;
    $('#design-edit').textContent = editing ? '編集を終了' : '編集';
    $('#design-save').textContent = count === limit ? '保存先を選んで上書き' : '＋ 今の組み合わせを保存';
  }
  function showPanel(key) {
    panel = key;
    overwrite = editing = false;
    category = Object.keys(categories).find(name => categories[name].includes(snapshot(db.settings).palette)) || 'すりガラス';
    $('#design-heading').textContent = labels[key] || 'デザイン・着せ替え';
    $('#design-home').hidden = !!key;
    for (const section of page.querySelectorAll('[data-panel]')) section.hidden = section.dataset.panel !== key;
    refresh();
    $('.design-scroll').scrollTop = 0;
    $('#design-back').focus();
  }
  function openPage() {
    page.showModal();
    showPanel('');
  }
  $('#design-open').onclick = openPage;
  $('#design-back').onclick = () => panel ? showPanel('') : page.close();
  $('#design-done').onclick = () => page.close();
  page.oncancel = e => { if (panel) { e.preventDefault(); showPanel(''); } };
  page.addEventListener('designrefresh', refresh);
  $('#toggle-animals').addEventListener('click', refresh);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (page.open) renderSettings();
  });
  $('#quick-close').onclick = () => quick.close();
  $('#quick-settings').onclick = () => { quick.close(); setScreen('settings'); openPage(); };
  function openQuick() {
    renderFavorites($('#quick-list'), false);
    quick.showModal();
  }
  let timer;
  function cancelHold() { clearTimeout(timer); }
  toggle.title = 'タップで昼夜切替・長押しでお気に入り';
  toggle.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary) return;
    cancelHold();
    delete toggle.dataset.held;
    timer = setTimeout(() => {
      toggle.dataset.held = 'true';
      openQuick();
    }, 550);
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel']) toggle.addEventListener(type, cancelHold);
  window.addEventListener('blur', cancelHold);
  toggle.addEventListener('contextmenu', e => e.preventDefault());
  toggle.addEventListener('keydown', e => {
    delete toggle.dataset.held;
    if (e.key === 'ArrowDown') { e.preventDefault(); openQuick(); }
  });
})();
