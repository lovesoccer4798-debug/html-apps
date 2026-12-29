'use strict';

const SystemTimers = (() => {
  const faces = {
    liquid: ['光を透かす二重リング','orbit'],
    material: ['花びらをめぐる時間','flower'],
    'four-color': ['4色をつなぐ軌道','quarters'],
    spotify: ['緑のサウンドウェーブ','wave'],
    fluent: ['重なるブルーのガラス','tiles'],
    spectrum: ['色相のアーチ','hue'],
    geist: ['方眼と白い目盛り','ticks'],
    atlassian: ['青いステップ','steps'],
    carbon: ['青い帯のセグメント','bars'],
    'polaris-ui': ['ミントのカプセル','capsules'],
    primer: ['積み重なる緑のマス','matrix'],
  };
  const styles=[], art={}, top={};
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  function dial(type) {
    const ring=(r,width,color,extra='')=>`<circle cx="150" cy="150" r="${r}" fill="none" stroke="${color}" stroke-width="${width}" ${extra}/>`;
    const active='pathLength="100" class="sys-progress" transform="rotate(-90 150 150)"';
    if(type==='quarters') return repeat(4,i=>ring(133,16,['#4285f4','#ea4335','#fbbc04','#34a853'][i],
      `pathLength="100" stroke-dasharray="22 78" stroke-linecap="round" transform="rotate(${i*90-84.6} 150 150)"`))+ring(112,3,'currentColor',active);
    if(type==='flower') {
      const path=repeat(360,i=>{
        const a=i*Math.PI/180,r=130+6*Math.cos(12*a);
        return (i?'L':'M')+(150+r*Math.sin(a)).toFixed(1)+' '+(150-r*Math.cos(a)).toFixed(1);
      })+'Z';
      return `<path d="${path}" fill="none" stroke="var(--rail)" stroke-width="13"/><path d="${path}" fill="none" stroke="var(--tone)" stroke-width="13" pathLength="100" class="sys-progress"/>`;
    }
    if(['wave','steps','bars','capsules','matrix'].includes(type)) {
      const n={wave:49,steps:12,bars:32,capsules:9,matrix:18}[type],w=270/n;
      return repeat(n,i=>{
        const h={wave:10+56*Math.abs(Math.sin(i*.49)*Math.cos(i*.17)),steps:10+i*4,bars:27,capsules:24}[type];
        const x=15+i*w;
        if(type==='matrix') return repeat(4,j=>`<rect x="${x}" y="${198+j*15}" width="12" height="12" rx="2" opacity="${.42+((i*7+j*3)%5)*.14}"/>`);
        return `<rect x="${x}" y="${type==='steps'?251-h:222-h/2}" width="${w-2}" height="${h}" rx="${type==='capsules'?12:type==='bars'?0:2}"/>`;
      });
    }
    const decor={
      orbit:ring(145,1,'#ffffffaa')+ring(119,2,'#ffffff77'),
      tiles:repeat(3,i=>`<rect x="32" y="32" width="236" height="236" rx="58" transform="rotate(${i*8-8} 150 150)" fill="#519fff16" stroke="#ffffff60"/>`),
      hue:repeat(120,i=>`<path d="M150 6v12" stroke="hsl(${i*3} 90% 68%)" stroke-width="5" transform="rotate(${i*3} 150 150)"/>`),
      ticks:repeat(60,i=>`<path d="M150 5v${i%5?6:14}" stroke="currentColor" stroke-width="${i%5?1:2}" transform="rotate(${i*6} 150 150)"/>`),
    }[type];
    const r=type==='tiles'?104:type==='orbit'?132:119;
    return decor+ring(r,6,'var(--rail)')+ring(r,6,'var(--tone)',active);
  }
  for(const p of SystemPalettes.palettes) {
    if(!faces[p.id]) continue;
    const [sub,type]=faces[p.id],id='sys-'+p.id;
    const [base,,ink,accent,line]=['material','fluent','atlassian','polaris-ui'].includes(p.id)?p.day:p.dusk;
    const tone=type==='matrix'?'#39d353':accent;
    top[id]=base;
    styles.push({id,name:p.name,sub,tone,base});
    const meter=['wave','steps','bars','capsules','matrix'].includes(type);
    const shape=dial(type);
    art[id]=`<div class="sys-face${meter?' sys-meter':''}">
      <svg viewBox="0 0 300 300" aria-hidden="true">${meter?`<g fill="var(--rail)">${shape}</g><g class="sys-level" fill="var(--tone)">${shape}</g>`:shape}</svg>
      <div class="sys-readout"><div class="fa-task"></div><div class="fa-time mono"></div><div class="fa-set mono"></div></div></div>`;
    styles.at(-1).vars={'--ground':base,'--face-ink':ink,'--tone':tone,'--rail':line};
  }
  return {styles,art,top};
})();
