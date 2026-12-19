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
