'use strict';

// The vault commits the ledger and calendar together; the legacy key stays untouched.
const TaskareLedger = (() => {
  const tabs = {input:'入力', calendar:'カレンダー', report:'レポート', budget:'予算', menu:'メニュー'};
  const kinds = {out:'支出', in:'収入'};
  const colors = ['#de7950','#4399bb','#6e85ce','#a978c3','#328f7b','#bf8a30','#da6785','#768294'];
  const paths = {
    食事:'M4 3v6q0 3 3 3t3-3V3M7 3v18M19 21V3q-5 2-5 11h5',
    買い物:'M5 8h14l2 13H3zM9 10V6a3 3 0 0 1 6 0v4',
    電車:'M5 6q0-3 3-3h8q3 0 3 3v9q0 3-3 3H8q-3 0-3-3zM5 11h14M8 14h1m6 0h1M8 18l-3 3m11-3 3 3',
    映画:'M4 5h16v14H4zM8 5v14m8-14v14M4 10h4m8 0h4M4 14h4m8 0h4',
    家:'M2 11 12 3l10 8M5 9v12h5v-7h4v7h5V9',
    医療:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
    本:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    仕事:'M3 8h18v12H3zM8 8V4h8v4M3 12q9 4 18 0M12 13v3',
    財布:'M20 8V4H6a3 3 0 0 0 0 6h15v10H6q-3 0-3-3V7m18 6h-5v4h5',
    贈り物:'M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C1 8 6-3 12 8c6-11 11 0 0 0',
    コーヒー:'M4 8h13v6q0 4-4 4H8q-4 0-4-4zM17 9h2a3 3 0 0 1 0 6h-2M3 21h16M8 3v2m5-2v2',
    旅行:'M2 14l8-5V4a2 2 0 0 1 4 0v5l8 5v2l-8-2v4l2 3-4-1-4 1 2-3v-4l-8 2z',
    音楽:'M9 17V6l11-3v12M9 17a3 3 0 1 0-6 0 3 3 0 0 0 6 0m11-2a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
    ハート:'M12 21 4 13C-3 5 7 0 12 7c5-7 15-2 8 6z',
    その他:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'
  };
  function initial() {
    const categories = [
      ['食費','食事',0],['日用品','買い物',1],['交通費','電車',2],['娯楽','映画',3],
      ['住まい','家',4],['医療','医療',6],['学び','本',5],['その他','その他',7],
      ['給与','仕事',4,'in'],['副収入','財布',1,'in'],['臨時収入','贈り物',3,'in']
    ].map(([name,icon,color,type='out'],i)=>({id:'c'+i,name,icon,color,type}));
    return {categories,entries:[],budgets:{}};
  }
  let data, raw, day, draft, tab='calendar', type='out';
  const month = () => day.slice(0,7);
  const validDay = s => typeof s==='string' && /^[1-9]\d{3}-\d\d-\d\d$/.test(s) && toKey(fromKey(s))===s;
  const validMoney = n => Number.isSafeInteger(n) && n>0 && n<=999999999;
  const record = obj => !!obj && typeof obj==='object' && !Array.isArray(obj);
  const unique = list => Array.isArray(list) && list.every(x=>record(x) && /^[a-z]\w+$/.test(x.id) && typeof x.id==='string')
    && new Set(list.map(x=>x.id)).size===list.length;
  function valid({categories, entries, budgets}) {
    return unique(categories) && unique(entries) && record(budgets)
      && Object.keys(kinds).every(t=>categories.some(c=>c.type===t))
      && categories.every(c=>Object.hasOwn(kinds,c.type) && Object.hasOwn(paths,c.icon)
        && Number.isInteger(c.color) && colors[c.color] && typeof c.name==='string' && c.name.trim())
      && entries.every(x=>validDay(x.date) && validMoney(x.amount) && typeof x.memo==='string'
        && categories.some(c=>c.id===x.categoryId))
      && Object.entries(budgets).every(([m,b])=>validDay(m+'-01') && record(b)
        && Object.entries(b).every(([k,n])=>validMoney(n) && (k==='total' || categories.some(c=>c.type==='out' && c.id===k))));
  }
  function error(message) {
    const alert = $('#ledger-alert');
    alert.textContent=message;
    alert.hidden=false;
    alert.scrollIntoView({block:'nearest'});
    return false;
  }
  function save(changes) {
    const next={...data,...changes};
    try {
      if (JSON.stringify(TaskareVault.book())!==raw) return error('別の画面で家計簿が更新されました。入力内容を控えてから再読み込みしてください。');
      if (!valid(next)) return error('日付・金額・カテゴリを確認してください。');
      const value=JSON.stringify(next);
      if (!TaskareVault.writeLedger(next,raw)) return error('保存できません。別タブと空き容量を確認してください。');
      data=next;
      raw=value;
      return true;
    } catch {
      return error('保存できませんでした。この端末の空き容量とブラウザの保存設定を確認してください。');
    }
  }

  const yen = n => n.toLocaleString('ja-JP')+'円';
  const compact = new Intl.NumberFormat('ja-JP',{notation:'compact',maximumSignificantDigits:3});
  const sum = list => list.reduce((n,x)=>n+x.amount,0);
  const category = x => data.categories.find(c=>c.id===x.categoryId);
  function group(cls,...children) {
    const node=el('div',cls);
    node.append(...children);
    return node;
  }
  const panel = (...children) => group('lb-panel',...children);
  function button(label,cls,fn) {
    const b=el('button',cls,label);
    b.type='button';
    b.onclick=fn;
    return b;
  }
  function icon(c) {
    const node=el('span','lb-icon');
    node.style.setProperty('--hue',colors[c.color]);
    node.innerHTML=`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[c.icon]}"/></svg>`;
    return node;
  }
  function field(text,input) {
    const label=el('label','lb-field',text);
    label.append(input);
    return label;
  }
  function input(name,value='',kind='text') {
    const node=el('input');
    node.name=name;
    node.type=kind;
    node.value=value;
    return node;
  }
  function money(name,value) {
    const node=input(name,value||'');
    node.inputMode='numeric';
    node.placeholder='0';
    node.maxLength=11;
    return node;
  }
  function parseMoney(node) {
    const s=node.value.normalize('NFKC').trim();
    return /^(?:\d{1,9}|\d{1,3}(?:,\d{3}){1,2})$/.test(s) ? Number(s.replaceAll(',','')) : NaN;
  }
  function switcher(selected,fn) {
    const row=group('lb-switch');
    for (const [k,t] of Object.entries(kinds)) {
      const b=button(t,'lb-'+k,()=>fn(k));
      b.setAttribute('aria-pressed',k===selected);
      row.append(b);
    }
    return row;
  }
  const pinKey='taskare.ledger.header';
  let pinned=true, selected=null, opened=null, deleting=false, headerObserver;
  try { pinned=localStorage.getItem(pinKey)!=='off'; } catch {}
  function updateHeader(list) {
    const bar=$('#scr-ledger .appbar'), tools=$('#lb-tools');
    const measure=()=>$('#scr-ledger').style.setProperty('--lb-offset',pinned?bar.offsetHeight+'px':'0px');
    if (!headerObserver) {
      headerObserver=new ResizeObserver(measure);
      headerObserver.observe(bar);
    }
    bar.classList.toggle('lb-pinned',pinned);
    tools.replaceChildren();
    if (selected) {
      const all=selected.size===list.length;
      const toggle=button(all?'全解除':'全選択','lb-soft',()=>{
        selected=all?new Set():new Set(list.map(x=>x.id));
        draw();
      });
      const remove=button(selected.size+'件削除','lb-soft lb-remove',()=>removeEntries(list.filter(x=>selected.has(x.id))));
      remove.disabled=!selected.size;
      tools.append(toggle,remove,button('取消','lb-soft',()=>{selected=null;draw();}));
    } else {
      const pin=button('固定','lb-soft lb-pin',()=>{
        try { localStorage.setItem(pinKey,pinned?'off':'on'); }
        catch { return error('固定設定を保存できませんでした。'); }
        pinned=!pinned;
        updateHeader(list);
      });
      pin.setAttribute('role','switch');
      pin.setAttribute('aria-label','ヘッダーを固定');
      pin.setAttribute('aria-checked',String(pinned));
      tools.append(pin);
      if(tab==='calendar' && list.length) tools.append(button('選択','lb-soft',()=>{selected=new Set();draw();}));
    }
    measure();
  }

  async function removeEntries(items) {
    if (deleting || !items.length) return;
    const ids=new Set(items.map(x=>x.id));
    const lines=items.slice(0,6).map(x=>x.date+' '+category(x).name+' '+yen(x.amount));
    if(items.length>6) lines.push('ほか'+(items.length-6)+'件');
    if(!confirm(items.length+'件の明細を削除しますか？\n'+lines.join('\n')+'\n削除前にこの端末に控えを作ります。')) return;
    const before=data, source=raw, screen=$('#scr-ledger');
    deleting=true; screen.inert=true;
    try {
      await TaskareVault.protect('家計簿の削除前');
      if(screen.hidden || before!==data || source!==raw || items.some(x=>!before.entries.includes(x))) {
        flashToast('画面か記録が変わりました。選び直してください。'); return;
      }
      if(!save({entries:before.entries.filter(x=>!ids.has(x.id))})) return;
      const saved=raw;
      selected=null;
      if(tab==='input') go('calendar'); else draw();
      showUndoToast(items.length+'件の明細を削除しました',()=>{
        if(!data || saved!==raw || draft || deleting || screen.hidden) {
          setTimeout(()=>flashToast('画面か記録が変わりました。削除前の控えを確認してください。'),0);
          return;
        }
        if(save({entries:before.entries})) { selected=null; draw(); }
      });
    } catch { error('控えを作成できません。削除を中止しました。'); }
    finally { deleting=false; screen.inert=false; }
  }

  function swipeEntry(row,item) {
    const remove=button('削除','lb-swipe-delete',()=>removeEntries([item]));
    const wrap=group('lb-swipe',remove,row);
    let start=null, dragged=false;
    function reveal(distance) {
      row.style.transform='translateX('+distance+'px)';
      row.style.paddingRight=distance+'px';
      remove.style.width=distance+'px';
      remove.hidden=distance===0;
    }
    function close() { reveal(0); opened=null; }
    close();
    row.onpointerdown=e=>{
      if(!e.isPrimary || e.button!==0) return;
      if(opened && opened!==close) opened();
      dragged=false;
      start={x:e.clientX,y:e.clientY,id:e.pointerId,base:opened===close?76:0};
    };
    row.onpointermove=e=>{
      if(!start || e.pointerId!==start.id) return;
      const dx=e.clientX-start.x,dy=e.clientY-start.y;
      if(!dragged) {
        if(Math.abs(dy)>8 && Math.abs(dy)>Math.abs(dx)) {start=null;return;}
        if(Math.abs(dx)<10) return;
        row.setPointerCapture(e.pointerId);
        dragged=true;
      }
      reveal(Math.min(76,Math.max(0,start.base+dx)));
    };
    row.onpointerup=row.onpointercancel=row.onlostpointercapture=e=>{
      if(!start || e.pointerId!==start.id) return;
      if(dragged) {
        if(e.type==='pointerup' && start.base+e.clientX-start.x>38) {reveal(76);opened=close;}
        else close();
      }
      start=null;
    };
    row.addEventListener('click',e=>{
      if(dragged || opened===close) {
        e.stopImmediatePropagation();
        if(!dragged) close();
        dragged=false;
      }
    },true);
    return wrap;
  }

  function go(next,entry) {
    selected=null;
    tab=next;
    draft=next==='input' ? entry ? {...entry,type:category(entry).type} :
      {type:'out',date:day,categoryId:data.categories.find(c=>c.type==='out').id} : null;
    draw();
    window.scrollTo(0,0);
  }
  function monthBar() {
    const [y,m]=month().split('-').map(Number);
    function select(s) {
      if (!validDay(s+'-01')) return;
      selected=null;
      day=s===todayKey().slice(0,7)?todayKey():s+'-01';
      draw();
      window.scrollTo(0,0);
    }
    const arrow=step=>{
      const b=button(step<0?'‹':'›','lb-arrow',()=>select(toKey(new Date(y,m-1+step,1)).slice(0,7)));
      b.setAttribute('aria-label',step<0?'前の月':'次の月');
      return b;
    };
    const title=el('label','lb-month',`${y}年 ${m}月`);
    const picker=input('month',month(),'month');
    picker.setAttribute('aria-label','年月を選択');
    picker.onchange=()=>select(picker.value);
    picker.onclick=()=>{ if (picker.showPicker && navigator.userActivation?.isActive) picker.showPicker(); };
    title.append(picker);
    return group('lb-monthbar',arrow(-1),title,arrow(1));
  }
  function totals(list) {
    const income=sum(list.filter(x=>category(x).type==='in'));
    const expense=sum(list)-income;
    const stat=(name,n,cls)=>{
      const value=el('strong','',yen(n));
      value.style.setProperty('--digits',value.textContent.length+1);
      return group(cls,el('span','',name),value);
    };
    return group('lb-summary',stat('収入',income,'lb-in'),stat('支出',expense,'lb-out'),stat('収支',income-expense,''));
  }
  function calendar(body,list) {
    const first=fromKey(month()+'-01');
    const offset=first.getDay();
    const days=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
    const grid=group('lb-grid');
    for (const w of '日月火水木金土') grid.append(el('span','lb-weekday',w));
    const perDay=new Map();
    for (const x of list) {
      if (!perDay.has(x.date)) perDay.set(x.date,[]);
      perDay.get(x.date).push(x);
    }
    for (let i=0;i<Math.ceil((days+offset)/7)*7;i++) {
      const d=addDays(first,i-offset), key=toKey(d);
      if (key.slice(0,7)!==month()) { grid.append(el('span','lb-blank',d.getDate())); continue; }
      const cell=button(undefined,'lb-day',()=>{
        day=key;
        grid.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
        cell.setAttribute('aria-pressed','true');
        body.querySelector('.lb-date.is-selected')?.classList.remove('is-selected');
        const target=body.querySelector('#lb-'+key);
        target.classList.add('is-selected');
        target.focus({preventScroll:true});
        target.scrollIntoView({block:'start'});
      });
      cell.dataset.date=key;
      cell.setAttribute('aria-pressed',key===day);
      if (key===todayKey()) cell.setAttribute('aria-current','date');
      cell.append(el('span','lb-num',d.getDate()));
      let label=key;
      for (const k of ['in','out']) {
        const amount=sum((perDay.get(key)||[]).filter(x=>category(x).type===k));
        const text=amount>=1000000?compact.format(amount):amount?amount.toLocaleString('ja-JP'):'';
        const line=el('span','lb-amount lb-'+k,text);
        if (text.length>6) line.style.setProperty('--digits',text.length);
        cell.append(line);
        if (amount) label+=` ${kinds[k]}${yen(amount)}`;
      }
      cell.setAttribute('aria-label',label);
      grid.append(cell);
    }
    body.append(group('lb-panel lb-calendar',grid,totals(list)));
    const heading=group('lb-row',el('h2','',first.getMonth()+1+'月の明細'),el('span','lb-muted',list.length+'件'));
    body.append(heading);
    for(let i=0;i<days;i++) {
      const date=addDays(first,i);
      const key=toKey(date), details=perDay.get(key)||[];
      const title=`${date.getMonth()+1}月${date.getDate()}日（${'日月火水木金土'[date.getDay()]}）`;
      const head=group('lb-row',el('h2','',title));
      if(!selected) head.append(button('＋ 入力','lb-soft',()=>{day=key;go('input');}));
      const rows=panel(head);
      if (Object.keys(kinds).some(k=>sum(details.filter(x=>category(x).type===k))>=1000000)) {
        rows.append(el('p','lb-muted','カレンダーの「万」「億」は概算です。この日の合計は以下のとおりです。'),totals(details));
      }
      rows.id='lb-'+key;
      rows.tabIndex=-1;
      rows.setAttribute('aria-label',title);
      rows.classList.add('lb-date');
      if(day===key) rows.classList.add('is-selected');
      if(!details.length) rows.classList.add('lb-empty');
      for (const x of [...details].reverse()) {
        const c=category(x);
        const row=button(undefined,'lb-row lb-entry',()=>{day=key;go('input',x);});
        row.append(icon(c),group('lb-fill',el('strong','',c.name),el('div','lb-note',x.memo)),
          el('strong','lb-'+c.type,(c.type==='in'?'+':'−')+yen(x.amount)),el('span','lb-more','›'));
        if(selected) {
          const mark=el('span','lb-check');
          mark.setAttribute('aria-hidden','true');
          row.prepend(mark);
          row.setAttribute('aria-pressed',String(selected.has(x.id)));
          row.onclick=()=>{
            if(selected.has(x.id)) selected.delete(x.id); else selected.add(x.id);
            row.setAttribute('aria-pressed',String(selected.has(x.id)));
            updateHeader(list);
          };
          rows.append(row);
        } else rows.append(swipeEntry(row,x));
      }
      body.append(rows);
    }
    body.append(button('↑ カレンダーに戻る','lb-soft',()=>{
      grid.querySelector('[aria-pressed=true]').focus({preventScroll:true});
      window.scrollTo(0,0);
    }));
  }
  function report(body,list) {
    const rows=list.filter(x=>category(x).type===type);
    const total=sum(rows);
    const parts=data.categories.map(c=>({c,n:sum(rows.filter(x=>x.categoryId===c.id))}))
      .filter(x=>x.n).sort((a,b)=>b.n-a.n);
    const stats=panel(switcher(type,k=>{type=k;draw();}));
    body.append(panel(totals(list)),stats);
    if (!total) {
      stats.append(el('p','lb-muted','この月の'+kinds[type]+'はありません'));
      return;
    }
    const ring=group('lb-ring',group('lb-hole',el('span','',kinds[type]+'合計'),el('strong','',yen(total))));
    let end=0;
    const stops=parts.map(({c,n})=>{
      const start=end;
      end+=n*100/total;
      return `${colors[c.color]} ${start}% ${end}%`;
    });
    ring.style.background='conic-gradient('+stops.join(',')+')';
    stats.append(ring);
    for (const {c,n} of parts) {
      stats.append(group('lb-row',icon(c),el('strong','lb-fill',c.name),
        el('span','lb-note',(100*n/total).toFixed(1)+'%'),el('strong','',yen(n))));
    }
  }
  function budget(body,list) {
    const spent=list.filter(x=>category(x).type==='out');
    const limits=data.budgets[month()]||{};
    const form=el('form','lb-panel');
    form.autocomplete='off';
    const rows=[];
    function line(id,name,n) {
      const box=money(id,limits[id]);
      box.setAttribute('aria-label',name+'の予算（円）');
      const diff=el('span','');
      const bar=el('progress');
      bar.setAttribute('aria-label',name+'の消化率');
      const update=()=>{
        const limit=parseMoney(box);
        const ok=validMoney(limit);
        bar.max=ok?limit:1;
        bar.value=ok?Math.min(n,limit):0;
        bar.hidden=!ok;
        diff.className=ok && n>limit?'lb-out':'';
        diff.textContent=!ok?'未設定':n>limit?yen(n-limit)+' 超過':'残り '+yen(limit-n);
      };
      box.oninput=update;
      update();
      form.append(group('lb-limit',group('lb-row',el('strong','lb-fill',name),box,el('span','','円')),
        bar,group('lb-row lb-note',el('span','','支出 '+yen(n)),diff)));
      rows.push({id,box});
    }
    line('total','月の予算',sum(spent));
    form.append(el('h2','','カテゴリ別の予算'));
    for (const c of data.categories.filter(c=>c.type==='out')) line(c.id,c.name,sum(spent.filter(x=>x.categoryId===c.id)));
    const submit=el('button','lb-primary','予算を保存');
    form.onsubmit=e=>{
      e.preventDefault();
      const b={};
      for (const {id,box} of rows) {
        if (!box.value.trim()) continue;
        const n=parseMoney(box);
        if (!validMoney(n)) { box.focus(); return error('予算は1〜999,999,999円の整数で入力してください。解除する場合は空欄にします。'); }
        b[id]=n;
      }
      if (save({budgets:{...data.budgets,[month()]:b}})) { draw(); flashToast('この月の予算を保存しました'); }
    };
    body.append(form);
    form.append(el('p','lb-muted','空欄で保存すると、その予算を解除します。'),submit);
  }

  function categoryEditor(body,k,current) {
    const editing=current?{...current}:{id:newId('c'),name:'',icon:'食事',color:0,type:k};
    const name=input('categoryName',editing.name);
    name.maxLength=24;
    name.placeholder='例　カフェ';
    const form=el('form','lb-panel');
    const icons=group('lb-icons'), swatches=group('lb-colors');
    function refresh() {
      icons.replaceChildren();
      for (const key of Object.keys(paths)) {
        const b=button(undefined,'',()=>{editing.icon=key;refresh();});
        b.setAttribute('aria-label',key);
        b.setAttribute('aria-pressed',editing.icon===key);
        b.append(icon({...editing,icon:key}));
        icons.append(b);
      }
      swatches.replaceChildren();
      colors.forEach((color,i)=>{
        const b=button(editing.color===i?'✓':'','',()=>{editing.color=i;refresh();});
        b.setAttribute('aria-label',['オレンジ','水色','青','紫','緑','黄土色','ピンク','グレー'][i]);
        b.setAttribute('aria-pressed',editing.color===i);
        b.style.background=color;
        swatches.append(b);
      });
    }
    refresh();
    form.append(el('h2','',kinds[k]+'カテゴリを'+(current?'編集':'追加')),field('名前',name),
      el('h3','','アイコン'),icons,el('h3','','カラー'),swatches,
      el('button','lb-primary','カテゴリを保存'),button('キャンセル','lb-sub',draw));
    form.onsubmit=e=>{
      e.preventDefault();
      editing.name=name.value.trim();
      if (!editing.name) return error('カテゴリ名を入力してください。');
      if (data.categories.some(c=>c.type===k && c.id!==editing.id && c.name===editing.name)) return error('同じ名前のカテゴリがあります。');
      const categories=current?data.categories.map(c=>c.id===editing.id?editing:c):[...data.categories,editing];
      if (!save({categories})) return;
      if (draft) draft.categoryId=editing.id;
      draw();
    };
    body.replaceChildren($('#ledger-alert'),form);
    $('#ledger-alert').hidden=true;
    window.scrollTo(0,0);
    name.focus();
  }
  function categories(body,k,edit) {
    const grid=group('lb-categories');
    for (const c of data.categories.filter(c=>c.type===k)) {
      const b=button(undefined,'',()=>{
        if (edit) return categoryEditor(body,k,c);
        draft.categoryId=c.id;
        for (const node of grid.children) node.setAttribute('aria-pressed',node===b);
      });
      if (!edit) b.setAttribute('aria-pressed',draft.categoryId===c.id);
      b.append(icon(c),el('span','',c.name));
      grid.append(b);
    }
    grid.append(button('＋ 追加','lb-add',()=>categoryEditor(body,k)));
    return grid;
  }
  function memoSuggestions(memo) {
    const list=group('lb-suggestions');
    list.setAttribute('aria-label','よく使うメモ');
    const counts=new Map();
    for(const entry of data.entries) {
      const value=entry.memo.trim();
      if(!value) continue;
      const item=counts.get(value)||{value,count:0,date:''};
      item.count++;
      if(entry.date>item.date) item.date=entry.date;
      counts.set(value,item);
    }
    const frequent=[...counts.values()].filter(x=>x.count>=2)
      .sort((a,b)=>b.date.localeCompare(a.date)||b.count-a.count);
    function suggest(value) {
      list.replaceChildren();
      const query=kanaText(value);
      if(!/^[ぁ-ゖー]{2,}$/.test(query)) return;
      for(const item of frequent) {
        if(!matchesReading(item.value,query) || item.value===value) continue;
        const option=button(item.value,'lb-soft',()=>{
          memo.blur();
          draft.memo=memo.value=item.value;
          list.replaceChildren();
        });
        option.onpointerdown=e=>e.preventDefault();
        list.append(option);
        if(list.childElementCount===5) break;
      }
    }
    memo.addEventListener('input',()=>suggest(memo.value));
    memo.addEventListener('compositionupdate',e=>suggest(e.data||memo.value));
    memo.addEventListener('keydown',e=>{ if(e.key==='Escape') list.replaceChildren(); });
    return list;
  }
  function entryForm(body) {
    const form=el('form','lb-panel');
    form.autocomplete='off';
    const amount=money('amount',draft.amount);
    const date=input('date',draft.date,'date');
    const memo=input('memo',draft.memo);
    memo.maxLength=200;
    memo.placeholder=draft.type==='out'?'何に使った？（任意）':'収入の内容（任意）';
    for (const node of [date,amount,memo]) node.oninput=()=>{ draft[node.name]=node.value; };
    const selector=switcher(draft.type,k=>{
      if (k===draft.type) return;
      draft.type=k;
      draft.categoryId=data.categories.find(c=>c.type===k).id;
      draw();
    });
    form.append(selector,field('金額（円）',amount),field('日付',date),field('メモ',memo),memoSuggestions(memo),
      el('h3','','カテゴリ'),categories(body,draft.type,false),
      el('button','lb-primary',draft.id?'変更を保存':kinds[draft.type]+'を記録'));
    form.onsubmit=e=>{
      e.preventDefault();
      const n=parseMoney(amount);
      if (!validMoney(n)) return error('金額は1〜999,999,999円の整数で入力してください。');
      if (!validDay(date.value)) return error('日付を選んでください。');
      const x={id:draft.id||newId('e'),categoryId:draft.categoryId,date:date.value,amount:n,memo:memo.value.trim()};
      const entries=draft.id?data.entries.map(item=>item.id===x.id?x:item):[...data.entries,x];
      if (!save({entries})) return;
      day=x.date;
      go('calendar');
      flashToast('家計簿に保存しました');
    };
    if (draft.id) {
      form.append(button('キャンセル','lb-sub',()=>go('calendar')),button('この記録を削除','lb-sub lb-out',()=>{
        removeEntries(data.entries.filter(x=>x.id===draft.id));
      }));
    }
    body.append(form);
  }
  function menu(body) {
    body.append(panel(el('h2','','カテゴリの編集'),switcher(type,k=>{type=k;draw();}),categories(body,type,true)),
      panel(el('h2','','保存と表示'),el('p','lb-muted','本人用の同期とバックアップの対象です。共有カレンダーには公開されません。同じブラウザを使う人も閲覧できるため端末を保護してください。'),
        button('配色・下部ナビの設定へ','lb-soft',()=>setScreen('settings'))));
  }

  function draw() {
    const nav=$('#ledger-tabs'), body=$('#ledger-body');
    nav.replaceChildren();
    for (const [id,label] of Object.entries(tabs)) {
      const b=button(label,'',()=>{ if (id!==tab) go(id); });
      b.dataset.ledger=id;
      if (id===tab) b.setAttribute('aria-current','page');
      nav.append(b);
    }
    const alert=el('p','lb-panel lb-out');
    alert.id='ledger-alert';
    alert.hidden=true;
    alert.setAttribute('role','alert');
    body.replaceChildren(alert);
    opened=null;
    const period=$('#lb-period');
    period.replaceChildren();
    if(tab!=='input' && tab!=='menu') period.append(monthBar());
    const list=data.entries.filter(x=>x.date.slice(0,7)===month());
    updateHeader(list);
    if (tab==='input') entryForm(body);
    else if (tab==='menu') menu(body);
    else ({calendar,report,budget})[tab](body,list);
    body.append(el('p','lb-local','本人の記録として保存・共有カレンダーには表示されません'));
  }
  function render() {
    // Unrelated calendar updates must not replace a form while the user types.
    if (data) return;
    day=todayKey();
    try {
      if (!TaskareVault.ok()) throw Error('storage');
      raw=JSON.stringify(TaskareVault.book());
      const saved=raw==='null'?initial():JSON.parse(raw);
      if (!valid(saved)) throw Error('Invalid ledger');
      data=saved;
    } catch {
      $('#ledger-body').replaceChildren(el('p','lb-panel','家計簿を読み込めませんでした。保存内容は変更していません。ブラウザの保存設定を確認して再読み込みしてください。'));
      return;
    }
    draw();
  }
  return {render,valid,editing:()=>!$('#scr-ledger').hidden && !!$('#ledger-body form'),
    reset(){ selected=null; opened=null; $('#lb-tools').replaceChildren(); $('#lb-period').replaceChildren(); data=null; draft=null; tab='calendar'; $('#ledger-body').replaceChildren(); }};

})();
