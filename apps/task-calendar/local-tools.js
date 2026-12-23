'use strict';
(() => {
  const byId = id => document.getElementById(id);
  const clock = byId('clock-option');
  try { clock.checked = localStorage.getItem('taskare.clock') === 'yes'; } catch { /* Optional preference. */ }
  clock.onchange = () => {
    byId('clock-guide').open = clock.checked;
    try { localStorage.setItem('taskare.clock', clock.checked ? 'yes' : 'no'); }
    catch { flashToast('この画面を閉じるまでの設定です'); }
  };
  byId('clock-start').onclick = () => {
    const r = db.running;
    const seconds = Math.ceil(remainingMs()/1000);
    if (!r || !clock.checked || r.paused || r.finished || r.mode === 'countup' || !Number.isSafeInteger(seconds) || seconds <= 0) return;
    location.href = 'shortcuts://run-shortcut?name=' + encodeURIComponent('TaskAREタイマー') + '&input=text&text=' + seconds;
  };

  function download(name,type,text) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}));
    link.download = name;
    document.body.append(link);
    link.click();
    setTimeout(()=>{ URL.revokeObjectURL(link.href); link.remove(); },60000);
  }
  const esc = s => String(s).replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g,'\\$&');
  function fold(line) {
    let out = '', bytes = 0;
    const encoder = new TextEncoder();
    for (const c of line) {
      const size = encoder.encode(c).length;
      if (bytes + size > 75) { out += '\r\n '; bytes = 1; }
      out += c;
      bytes += size;
    }
    return out;
  }
  function calendar(rows) {
    const stamp = new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+Z/,'Z');
    const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//TaskARE//Reminders//JA'];
    for (const {id,title,days,day} of rows) {
      const summary = esc((days ? days+'日前' : '今日')+' · '+title);
      const date = day.replace(/-/g,'');
      lines.push('BEGIN:VEVENT','UID:'+encodeURIComponent(id)+'-'+day+'-'+days+'@taskare.local',
        'DTSTAMP:'+stamp,'DTSTART:'+date+'T000000Z','DURATION:PT5M','TRANSP:TRANSPARENT',
        'SUMMARY:'+summary,'BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:PT0S','DESCRIPTION:'+summary,'END:VALARM','END:VEVENT');
    }
    return [...lines,'END:VCALENDAR',''].map(fold).join('\r\n');
  }
  byId('calendar-alerts').onclick = () => {
    const {body} = openUtilityDialog('記念日の通知を保存');
    const entries = reminderEntries();
    const rows = [];
    const start = todayKey();
    for (let i=0;i<365;i++) {
      const day = TaskareReminders.add(start,i);
      if (Date.parse(day+'T09:00:00+09:00') <= Date.now()) continue;
      for (const item of TaskareReminders.due(entries,day)) rows.push({...item,day});
    }
    body.append(el('p','hint','日本時間の朝9時に通知する予定を作ります。ファイルを対応カレンダーに取り込み、通知設定を確認してください。自動更新はありません。再取込で重複する場合があります。'));
    if (!rows.length) {
      body.append(el('p','','今後365日以内に通知はありません。記念日の編集でリマインドを選んでください。'));
      return;
    }
    const preview = el('div','file-preview');
    for (const r of rows) preview.append(el('p','',r.day+'　'+r.title+'（'+(r.days ? r.days+'日前' : '当日')+'）'));
    const button = el('button','cta',rows.length+'件を保存（.ics）');
    button.onclick = () => download('TaskARE-'+start+'.ics','text/calendar',calendar(rows));
    body.append(preview,button);
  };

  byId('journal-file').onclick = () => {
    const {body} = openUtilityDialog('日記を書き出す');
    function field(title,type,value) {
      const label = el('label','file-field',title);
      const input = el('input');
      input.type = type;
      if (type === 'date') input.value = value;
      else input.checked = value;
      label.append(input); body.append(label);
      return input;
    }
    const from = field('開始日','date',TaskareReminders.add(todayKey(),-6));
    const to = field('終了日','date',todayKey());
    const diary = field('あのね。ノート','checkbox',true);
    const memo = field('ひとことメモ','checkbox',false);
    const sleep = field('睡眠時刻','checkbox',false);
    const done = field('完了タスクの件数','checkbox',false);
    const count = el('p','hint');
    const preview = el('pre','file-preview');
    const button = el('button','cta','テキストを保存');
    body.append(count,preview,el('p','hint','個人情報を含む場合があります。AIなどに渡す前に内容をご確認ください。復元用バックアップには使えません。'),button);
    function refresh() {
      const blocks = [];
      const days = (Date.parse(to.value)-Date.parse(from.value))/86400000;
      const valid = Number.isInteger(days) && days >= 0 && days < 366 && TaskareReminders.parse(from.value) && TaskareReminders.parse(to.value);
      if (valid) for (let i=0;i<=days;i++) {
        const day = TaskareReminders.add(from.value,i);
        const lines = [];
        if (diary.checked && db.dayLogs[day]) lines.push('【日記】\n'+db.dayLogs[day]);
        if (memo.checked && db.notes[day]) lines.push('【ひとこと】\n'+db.notes[day]);
        if (sleep.checked) {
          const rec = db.sleep[day];
          if (rec?.wake) lines.push('起床 '+rec.wake);
          if (rec?.bed) lines.push('就寝 '+rec.bed);
        }
        if (done.checked) {
          const stats = tasksStatsFor(day);
          if (stats.total) lines.push('完了 '+stats.done+'件');
        }
        if (lines.length) blocks.push([day,...lines].join('\n'));
      }
      count.textContent = valid ? blocks.length+'日分の記録' : '開始日から366日以内で選んでください。';
      const text = blocks.join('\n\n');
      preview.textContent = text;
      button.disabled = !text;
      const name = 'TaskARE-'+from.value+'-'+to.value+'.txt';
      button.onclick = () => download(name,'text/plain',text);
    }
    body.onchange = refresh;
    refresh();
  };
})();
