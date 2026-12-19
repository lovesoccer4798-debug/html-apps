'use strict';

(() => {
  const page = $('#wardrobe'), quick = $('#design-quick'), editor = $('#design-editor');
  const toggle = $('#theme-toggle');
  const categories = {
    'すりガラス': ['waterglass', 'polar', 'pearl', 'tidal', 'amber', 'silver'],
    '自然・風景': ['aquarium', 'woodland', 'skyglass', 'nightsea', 'botanical', 'sunsetglass'],
    '幻想・宇宙': ['cosmos', 'aurora', 'night', 'neon'],
    'ポップ': ['bounce', 'candy', 'atelier'],
    'アート・手帳': ['collage', 'letterpress', 'gallery', 'minimalart', 'editorial'],
    'シンプル': ['', 'deepink', 'apricot', 'harbor'],
  };
  const labels = { palette: '配色デザイン', theme: 'ライト・ダーク', toggleAnimal: '昼夜スイッチ', styleVariant: 'スタイル', navStyle: '下部ナビ', accent: 'アクセントカラー', font: 'フォント' };
  const options = {
    palette: Object.fromEntries(PALETTES.map(p => [p.id, p.name])),
    theme: THEME_LABEL, toggleAnimal: toggleAnimals,
    navStyle: { auto: '配色に合わせる', formal: 'フォーマル', glass: 'すりガラス', line: 'ライン' },
    styleVariant: { round: 'まる', square: 'カクカク', crisp: 'くっきり' },
    accent: Object.fromEntries(Object.entries(APP_ACCENTS).map(([id, a]) => [id, id === 'green' ? '配色に合わせる' : a.name])),
    font: { gothic: 'ゴシック', rounded: '丸ゴシック', mincho: '明朝', mono: '等幅' },
  };
  const limit = 5;
  let panel = '', category, editing = false, editIndex = -1, overwrite = false;

  // Only appearance fields may cross the backup / favorite boundary.
  function snapshot(source) {
    const defaults = { palette: '', theme: 'auto', toggleAnimal: selectedSwitch(source), styleVariant: 'round', navStyle: 'auto', accent: 'green', font: 'gothic' };
    return Object.fromEntries(Object.keys(labels).map(key => {
      const value = source[key];
      return [key, typeof value === 'string' && Object.hasOwn(options[key], value) ? value : defaults[key]];
    }));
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
      return Object.keys(labels).every(k => look[k] === now[k]);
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
    $('#design-summary').textContent = Object.keys(labels).map(k => options[k][look[k]]).join(' · ');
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

  function filterCards() {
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
    const row = button('', () => showPanel(key));
    row.dataset.setting = key;
    row.append(el('span', '', label), el('span', 'design-value'), el('span', 'design-arrow', '›'));
    $('#design-menu').append(row);
  }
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
  function refresh() {
    const now = snapshot(db.settings);
    for (const b of $('#nav-options').children) b.setAttribute('aria-pressed', String(now.navStyle === b.dataset.navChoice));
    const sample = $('#sample-toggle').firstElementChild;
    if (!sample) $('#sample-toggle').append($('.animal-choice .eclipse-toggle').cloneNode(true));
    const preview = $('#sample-toggle').firstElementChild;
    preview.dataset.animal = now.toggleAnimal;
    preview.dataset.mode = toggle.dataset.mode;
    for (const row of $('#design-menu').children) {
      const key = row.dataset.setting;
      row.querySelector('.design-value').textContent = options[key][now[key]];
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
