'use strict';

const Starlight = (() => {
  const palettes = [
    ['sidereal','星の地平線','青白い星のアーチ','#e5efff','#244e94','#040913','#bcdfff','#2857a0','#ffdcb9'],
    ['velvet','ベリーベルベット','桃色の光と夜の稜線','#ffe8f2','#912556','#190c17','#ffb4d4','#922050','#ff74bd'],
    ['firefly','蛍の小径','深緑に揺れる蛍火','#dff6ea','#126048','#031d1b','#acf5ce','#087461','#edff8d'],
    ['mimosa','ミモザの午後','陽だまりを舞う金の粉','#fff2c8','#75460c','#221506','#ffdb73','#ad640b','#fff1aa'],
    ['iris','菫の星雲','紫の渦と淡い藤色の星','#f1e9ff','#603796','#120b27','#ddc1ff','#673baa','#e39eff'],
  ].map(([id,name,sub,bg,accent,night,moonlight,haze,gleam])=>({
    id,name,sub,bg,accent,night,moonlight,haze,gleam,stars:true,
    preview:`radial-gradient(ellipse at 75% 30%, ${haze}, ${night} 78%)`
  }));
  const daylight = {
    sidereal:['#71baff','#bdeeff','#5587ef','#1555ba','#fff7bb'],
    velvet:['#ff8eb0','#ffd5aa','#f163a2','#a20f54','#ffeb93'],
    firefly:['#51d6b3','#c0f498','#29aeaf','#00644e','#fbff74'],
    mimosa:['#ffba35','#fff29a','#ff9950','#9a4800','#fffbdf'],
    iris:['#a899ff','#f8caff','#9274f5','#552685','#96faff'],
  };
  const timers = {polaris:'sidereal',petal:'velvet',ember:'firefly'};
  const tau = Math.PI*2, sin=Math.sin, cos=Math.cos;
  const root=document.documentElement, focus=document.getElementById('focus');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const canvas=document.createElement('canvas');
  canvas.className='star-field';
  canvas.setAttribute('aria-hidden','true');
  const ctx=canvas.getContext('2d');
  let seed=631;
  function rand() {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  }
  const dust=Array.from({length:3600},()=>[rand(),rand(),rand(),rand()*tau,rand()]);
  function sprite(color,soft) {
    const stamp=document.createElement('canvas');
    stamp.width=stamp.height=64;
    const c=stamp.getContext('2d'), g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,color);
    g.addColorStop(.15,color+(soft?'b0':'ff'));
    g.addColorStop(.32,color+(soft?'74':'62'));
    g.addColorStop(1,color+'00');
    c.fillStyle=g;
    c.fillRect(0,0,64,64);
    return stamp;
  }
  const sprites=new Map();
  function draw(c,p,w,h,t,dark,timer,mini=false) {
    const key=p.id+dark;
    const [sky,sun,horizon,ink,spark]=daylight[p.id];
    const colors=dark?[p.moonlight,p.gleam,'#ffffff']:[ink,spark,'#ffffff'];
    if(!sprites.has(key)) sprites.set(key,colors.map((color,i)=>sprite(color,i===1)));
    const stamps=sprites.get(key);
    const scale=mini ? .28 : Math.min(1.4,Math.min(w,h)/365);
    const arc=p.id==='sidereal', rose=p.id==='velvet', swirl=p.id==='iris';
    const crest=timer ? .203 : (h>w ? .605 : .38);
    c.globalAlpha=1;
    if(dark) c.fillStyle=p.night;
    else {
      const skyWash=c.createLinearGradient(0,0,w*.65,h);
      skyWash.addColorStop(0,sky);
      skyWash.addColorStop(.42,sun);
      skyWash.addColorStop(1,horizon);
      c.fillStyle=skyWash;
    }
    c.fillRect(0,0,w,h);
    function veil(x,y,r,color,opacity) {
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,color);g.addColorStop(1,color+'00');
      c.globalAlpha=opacity;
      c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
    }
    const width=Math.max(w,h*.8);
    veil(w*(arc?.5:.79+.12*sin(t*.15)),h*(arc?crest:.19+.09*cos(t*.21)),width*.72,dark?p.haze:horizon,dark ? (arc ? .32 : .66) : .48);
    veil(w*(.18+.16*cos(.13*t)),h*.86,width*.57,colors[1],dark ? (arc ? .045 : .14) : .24);
    if(rose) {
      const point=(i,j)=>[w*(i+.31*sin(3*i+j*9))/7,h*(.79+j*.075+.049*sin(i*1.6+t*.19+j)+.04*cos(i*.76-j))];
      c.beginPath();
      for(let i=-1;i<=7;i++) for(let j=0;j<4;j++){
        c.moveTo(...point(i,j)); c.lineTo(...point(i+1,j));c.lineTo(...point(i,j+1));c.closePath();
      }
      c.strokeStyle=colors[1];c.globalAlpha=.34;c.lineWidth=.85*scale;c.stroke();
    }
    const density=mini ? 360 : Math.min(dust.length,Math.round(w*h/(arc ? 112 : 175))+650);
    const count=density*(arc || swirl ? 1 : rose ? .13 : .24);
    for(let i=0;i<count;i++) {
      const [u,v,z,a,b]=dust[i];
      let x=u+.024*sin(a+.23*t),y=v+.024*cos(a+.18*t);
      const pulse=.62+.38*cos(a+t*(.5+z));
      if(arc && i%5) {
        x=(u+t*.006*(1+z))%1;
        y=crest+Math.pow(x-.5,2)*.74*w/h+v*v*v*.30+.014*sin(a+t*.23)+.01*cos(13*x+t*.21);
      } else if(swirl && i%4) {
        const theta=a+t*(.05+.13*z),r=.13+z*.53;
        x=.51+r*cos(theta);
        y=.52+.66*r*sin(theta)+.16*cos(theta)+.08*sin(5*r+theta*2)+.055*(v-.5);
      } else if(!arc) {
        const gold=p.id==='mimosa';
        y=(v+1-(t*(.004+.016*z))%1)%1;
        x=gold ? (u+.025*t+.04*cos(5*y+t*.2))%1 : u+.06*sin(a+t*.27+y*4);
        if(p.id==='firefly') y+=.045*sin(a*3+t*.51);
      }
      x*=w;y*=h;
      const tint=i%9===0?1:i%3===0?2:0;
      const size=scale*(.55+b*b*1.7);
      c.globalAlpha=dark ? pulse*.95 : .28+pulse*.72;
      if(!dark && i%(arc || swirl ? 43 : 13)===0) {
        const r=scale*(2.5+4*pulse);
        c.fillStyle=i%2 ? spark : '#fff';
        c.beginPath();
        c.moveTo(x,y-r*1.5);
        c.quadraticCurveTo(x,y,x+r,y);
        c.quadraticCurveTo(x,y,x,y+r*1.5);
        c.quadraticCurveTo(x,y,x-r,y);
        c.quadraticCurveTo(x,y,x,y-r*1.5);
        c.fill();
        continue;
      }
      if(i%(arc || swirl ? 29 : 7)===0) {
        const radius=scale*(arc?4+z*8:5+z*z*(rose?27:18));
        const mist=rose && i%3===0;
        c.drawImage(stamps[mist?2:arc?tint:1],x-radius,y-radius,2*radius,2*radius);
        if(arc || p.id==='firefly') {
          c.fillStyle='#fff';
          c.fillRect(x-scale,y-scale,2*scale,2*scale);
        }
      } else {
        c.fillStyle=colors[tint];c.fillRect(x,y,size,size);
      }
    }
    if(arc) {
      const x=w*.5,y=h*(crest-.02),r=scale*(46+6*sin(t*.8));
      veil(x,y,r,colors[0],.75);
      c.save();c.translate(x,y);
      for(let i=0;i<4;i++){
        c.rotate(Math.PI/2);
        const g=c.createLinearGradient(0,0,r,0);
        g.addColorStop(0,'white');g.addColorStop(1,'#fff0');
        c.globalAlpha=.95;c.fillStyle=g;
        c.beginPath();c.moveTo(0,-2*scale);c.lineTo(r,0);c.lineTo(0,2*scale);c.fill();
      }
      c.restore();
    }
    c.globalAlpha=1;
  }
  let frame=0,last=0,time=0;
  function refresh() {
    cancelAnimationFrame(frame);
    const timer=!focus.hidden;
    const id=timer?timers[focus.dataset.timer]:root.dataset.palette;
    const p=palettes.find(item=>item.id===id);
    if(!p || !ctx) {canvas.remove(); return;}
    const host=timer?focus:document.body;
    if(canvas.parentNode!==host) host.prepend(canvas);
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const ratio=Math.min(devicePixelRatio,2,Math.sqrt(1800000/(w*h)));
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    const dark=timer || root.dataset.appearance==='dark';
    last=performance.now();
    draw(ctx,p,w,h,time,dark,timer);
    if(document.hidden || reduced.matches || (timer && focus.matches('.is-paused,.is-finished'))) return;
    function tick(now) {
      if(now-last>=40) {
        time+=Math.min(.1,(now-last)/1000);
        last=now;
        draw(ctx,p,w,h,time,dark,timer);
      }
      frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }
  const observer=new MutationObserver(refresh);
  observer.observe(root,{attributeFilter:['data-appearance','data-palette']});
  observer.observe(focus,{attributeFilter:['data-timer','class','hidden']});
  window.addEventListener('resize',refresh);
  document.addEventListener('visibilitychange',refresh);
  reduced.addEventListener('change',refresh);
  function sample(sw,p) {
    const thumb=document.createElement('canvas');
    thumb.width=220;thumb.height=100;
    const brush=thumb.getContext('2d');
    if(brush) draw(brush,p,220,100,0,root.dataset.appearance==='dark',false,true);
    sw.append(thumb);
  }
  return {palettes,sample};
})();
