'use strict';

const ProfilePaper = (() => {
  const styles=[
    ['plain','いつもの','PROFILE'],['soda','ラムネ通信','Dear Friends'],
    ['lime','クローバー音楽室','Happy Tune'],['berry','いちごミルク','Sweet Letter'],
    ['orbit','星図の青写真','STELLAR / 01'],['linen','亜麻の便せん','Correspondance'],
    ['pop','チェリーポップ','HELLO!']
  ];
  const get=id=>styles.find(s=>s[0]===id)||styles[0];
  const marks={
    soda:'<path d="M5 31Q5 11 24 11T43 31Q43 40 24 40T5 31Z" fill="white"/><path d="M14 27h2m14 0h2m-12 3q3 4 6 0" stroke-width="3"/><circle cx="38" cy="9" r="5" fill="none"/><circle cx="8" cy="12" r="3" fill="none"/>',
    lime:'<path d="M24 24C-4 20 12-3 24 13C36-3 52 20 24 24C52 28 36 51 24 35C12 51-4 28 24 24Z"/><path d="M24 24Q22 36 34 45" fill="none"/>',
    berry:'<path d="M9 21Q9 10 24 16Q39 10 39 21Q38 34 24 42Q10 34 9 21Z"/><path d="M24 16L13 9L22 10L25 4L28 11L36 10Z" fill="white"/><path d="M17 22v2m8-4v2m6 2v2m-10 3v2m6 1v2"/>',
    orbit:'<circle cx="24" cy="24" r="13" fill="none"/><ellipse cx="24" cy="24" rx="23" ry="6" transform="rotate(-29 24 24)" fill="none"/><path d="M36 3v9m-5-5h10M6 36v8m-4-4h8"/>',
    linen:'<path d="M9 44Q30 24 33 6M26 24Q13 23 16 11Q26 14 26 24M20 32Q31 18 41 25Q34 36 20 32M31 14Q26 5 37 3Q41 12 31 14"/>',
    pop:'<path d="M14 30Q28 20 27 6Q29 21 35 29" fill="none"/><circle cx="13" cy="32" r="9"/><circle cx="35" cy="33" r="9"/><path d="M27 8Q19 0 10 8Q16 18 27 8Z"/>'
  };
  function decorate(card,id) {
    const [key,,label]=get(id);
    card.querySelector(':scope > .paper-title')?.remove();
    if(key==='plain') {delete card.dataset.paper;return;}
    card.dataset.paper=key;
    const title=el('div','paper-title',label);
    const art=el('span','paper-art');
    art.innerHTML=`<svg viewBox="0 0 48 48" aria-hidden="true" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="var(--sticker)">${marks[key]}</svg>`;
    title.append(art);
    card.prepend(title);
  }
  function choose(name) {
    const {body,close}=openUtilityDialog(name?'渡す用紙を選ぶ':'プロフ帳の着せ替え');
    const grid=el('div','paper-grid');
    let selected=get(db.settings.profilePaper)[0];
    const preview=el('div','paper-sample');
    preview.append(el('strong','','呼び方は？'),el('p','','みんなからは、なんて呼ばれてる？'));
    function update(id) {
      selected=id;
      decorate(preview,id);
      for(const b of grid.children) b.setAttribute('aria-pressed',String(b.value===id));
    }
    for(const [id,label] of styles) {
      const b=el('button','paper-option',label);
      b.type='button'; b.value=id;
      decorate(b,id);
      b.onclick=()=>update(id);
      grid.append(b);
    }
    update(selected);
    const apply=el('button','cta',name?'この用紙でリンクを作る':'この用紙にする');
    apply.onclick=()=>{
      if(name) {close();issueProfileRequest(name,selected);return;}
      const previous=db.settings.profilePaper;
      db.settings.profilePaper=selected;
      if(!save()) {db.settings.profilePaper=previous;return;}
      close();renderPeopleBook();
    };
    body.append(preview,grid,apply);
  }
  function bulk(people,items) {
    const {body,close,dialog}=openUtilityDialog(people?'プロフを選択':'記念日を選択');
    const chosen=new Set();
    const list=el('div','paper-list');
    const all=el('button','cta ghost','すべて選択');
    const target=el('select','prof-input');
    target.setAttribute('aria-label','移動先');
    target.add(new Option('移動先を選択',''));
    const folders=people?peopleGroups().map(name=>({id:name,name})):db.annivFolders;
    for(const f of folders) target.add(new Option(f.name,String(target.length)));
    target.add(new Option('未分類','none'));
    const move=el('button','cta','移動');
    const remove=el('button','cta ghost','削除');
    const message=el('p','hint');
    const controls=el('div','paper-actions');
    controls.append(move,remove);
    function update() {
      all.textContent=chosen.size===items.length?'選択を解除':'すべて選択';
      move.textContent=chosen.size+'件を移動';
      remove.textContent=chosen.size+'件を削除';
      remove.disabled=!chosen.size;
      move.disabled=!chosen.size || !target.value;
    }
    for(const {id,label} of items) {
      const row=el('label','sync-toggle');
      const input=el('input'); input.type='checkbox';
      input.onchange=()=>{if(input.checked) chosen.add(id);else chosen.delete(id);update();};
      row.append(input,document.createTextNode(label));list.append(row);
    }
    target.onchange=update;
    all.onclick=()=>{
      const select=chosen.size!==items.length;
      for(const input of list.querySelectorAll('input')) {input.checked=select;input.onchange();}
    };
    const state=()=>JSON.stringify(people?[db.people,db.peopleProfiles,db.settings.peopleGroups]:[db.anniversaries,db.annivFolders]);
    const initial=state();
    const refresh=()=>people?renderPeopleBook():renderAnniv();
    async function apply(del) {
      const ids=[...chosen];
      const dest=folders[Number(target.value)-1]?.id||'';
      if(!ids.length || (!del && !target.value)) return;
      const text=del?(people?'プロフィールと取り込み済みの回答を削除します。過去の予定と発行済みリンクは残ります。':'記念日と通知設定を削除します。'):'移動先は「'+(dest?target.selectedOptions[0].text:'未分類')+'」です。'+(people?'現在のグループを置き換えます。':'');
      if(!confirm(ids.length+'件。'+text+'\n'+items.filter(it=>chosen.has(it.id)).slice(0,5).map(it=>it.label).join('、')+'\n実行しますか？')) return;
      for(const b of body.querySelectorAll('button,input,select')) b.disabled=true;
      try {
        if(initial!==state()) throw Error();
        await TaskareVault.protect(del?'一括削除前':'一括移動前');
        if(!dialog.open || initial!==state()) throw Error();
        if(people) {
          for(const name of ids) {
            if(del) {
              db.people=db.people.filter(n=>n!==name);
              delete db.peopleProfiles[name];
              if(db.events.some(e=>e.who?.includes(name))) db.peopleProfiles[name]={_removed:true};
            } else personMeta(name).groups=dest?[dest]:[];
          }
        } else if(del) db.anniversaries=db.anniversaries.filter(a=>!chosen.has(a.id));
        else for(const a of db.anniversaries) if(chosen.has(a.id)) a.folderId=dest;
        if(!save()) {
          if(people) [db.people,db.peopleProfiles,db.settings.peopleGroups]=JSON.parse(initial);
          else [db.anniversaries,db.annivFolders]=JSON.parse(initial);
          throw Error();
        }
        close();refresh();
        if(!people) scheduleReminderSync();
        flashToast('変更しました。変更前の控えは設定から確認できます');
      } catch { message.textContent='保存状態が変わったか、控えを作れませんでした。閉じて再確認してください。'; }
    }
    move.onclick=()=>apply(false);remove.onclick=()=>apply(true);
    update();body.append(all,list,target,controls,message);
  }
  return {choose,decorate,bulk};
})();
