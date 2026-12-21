'use strict';

const FOCUS_SCENES = (() => {
  const digits = '<div class="fa-time mono"></div><div class="fa-set mono"></div>';
  const caption = '<div class="fa-task"></div>';
  const meter = '<div class="scene-meter" aria-hidden="true"><i></i></div>';
  const dial = `<svg class="scene-arc" viewBox="0 0 300 300" aria-hidden="true" fill="none" stroke="currentColor">
    <circle cx="150" cy="150" r="137" opacity=".18"/>
    <circle cx="150" cy="150" r="137" pathLength="1" stroke-width="3" stroke-linecap="round" stroke-dasharray="1"/>
  </svg>`;
  const drops = [[6,9,12],[25,5,4],[74,13,20],[87,34,6],[16,22,6],[66,24,5],[4,40,3],
    [-7,53,18],[78,60,12],[93,51,4],[19,73,7],[82,76,4],[59,83,7],[3,83,23],[76,90,14]];
  const sky = drops.map(([x,y,w],i) => `<i class="orb" style="left:${x}%;top:${y}%;width:${w}%;animation-delay:-${i * 1.7}s"></i>`).join('');
  const fish = `<path d="M-14 3Q-23 -5 -32 -1L-29 6Q-30 10 -35 12Q-26 15 -14 5M3 -5Q-4 -17 -9 -12L-8 -5M4 6Q0 18 -9 16L-4 6" fill="#fff2da" opacity=".82"/>
    <path fill="#fff3e0" d="M-19 5C-8 2 -7 -10 9 -9C29 -7 28 10 10 10C0 10 -5 5 -19 7Z"/>
    <path fill="currentColor" d="M-12 2Q-6 -4 -4 -4Q3 -3 0 7L-9 6ZM5 -8Q14 -12 18 -4Q18 4 10 3Q4 0 5 -8ZM13 7Q10 11 5 9L6 5Z"/>
    <g fill="#16292c"><circle cx="19" cy="-4" r="1.4"/><circle cx="19" cy="5" r="1.4"/></g>`;
  const pond = `<svg viewBox="0 0 300 300" class="pond" aria-hidden="true">
    <g fill="none" stroke="#afdec9" opacity=".28">
      <circle cx="61" cy="68" r="28"/><circle cx="61" cy="68" r="39"/>
      <circle cx="244" cy="228" r="32"/><circle cx="244" cy="228" r="24"/>
    </g>
    <g class="shoal">
      <g transform="translate(146 33) rotate(-5)" color="#fa563a">${fish}</g>
      <g transform="translate(169 266) rotate(164) scale(.85)" color="#ffad36">${fish}</g>
    </g>
    <path d="M30 84a28 28 0 1 1 5 10l18 -17Z" fill="#508873"/>
    <path d="M65 40a19 19 0 1 1 9 -1l-2 14Z" fill="#8bac7b"/>
    <g transform="translate(47 61)" fill="#ffd6d7">
      ${[0,72,144,216,288].map(a => `<path transform="rotate(${a})" d="M0 0Q-10 -8 -2 -14L0 -12L2 -14Q10 -8 0 0"/>`).join('')}
      <circle r="3" fill="#ffc473"/>
    </g>
    <path fill="#f6c1bc" d="M87 21q12 -5 12 6q-8 5 -12 -6M257 223q15 -7 10 -13q-12 -1 -10 13M246 237q-3 9 -12 4q3 -7 12 -4M45 239q13 -6 9 6q-6 3 -9 -6"/>
  </svg>`;
  const flan = `<svg viewBox="0 0 300 180" class="flan" aria-hidden="true">
    <defs>
      <linearGradient id="custard" x2="0" y2="1"><stop stop-color="#ffb54e"/><stop offset="1" stop-color="#ffe597"/></linearGradient>
    </defs>
    <ellipse cx="150" cy="154" rx="99" ry="21" fill="#bd6b3b" opacity=".2"/>
    <ellipse cx="150" cy="144" rx="109" ry="25" fill="#fffdf1" stroke="#87401e" stroke-width="3"/>
    <ellipse cx="150" cy="144" rx="90" ry="18" fill="#e1ece6" stroke="#8ab9b1" stroke-width="2"/>
    <ellipse cx="150" cy="141" rx="81" ry="15" fill="#bc541f"/>
    <g class="wobble" stroke="#713615" stroke-linejoin="round" stroke-linecap="round" stroke-width="3">
      <path fill="url(#custard)" d="M82 134L98 61Q150 42 202 61L218 134C222 157 78 157 82 134Z"/>
      <path fill="#b94d1f" d="M96 70L98 60C99 43 201 43 202 60L205 76C191 71 193 94 184 90S185 76 166 78Q125 81 96 70Z"/>
      <ellipse cx="150" cy="60" rx="52" ry="12" fill="#da7229"/>
      <path d="M111 58Q119 54 132 55M103 85L99 104" stroke="#fff5c0" stroke-width="6"/>
      <path fill="#fffbed" d="M126 56Q119 47 136 43Q130 33 145 33L156 25Q176 35 167 42Q184 51 168 57Z"/>
      <path fill="#dc3545" d="M146 25C146 9 174 10 174 26S146 45 146 25Z"/>
      <path fill="none" d="M160 20Q164 6 178 5M145 110Q150 118 155 110"/>
      <path d="M126 102V108M174 102V108" stroke-width="6"/>
      <path d="M113 114h9M178 114h9" stroke="#f79769" stroke-width="7"/>
      <circle cx="155" cy="22" r="3" fill="white" stroke="none"/>
    </g>
  </svg>`;
  return {
    polaris: `<div class="scene-face">${dial}${digits}</div>${caption}`,
    petal: `<div class="scene-face blossom">${Array.from({length:9},(_,i)=>`<i style="--i:${i}"></i>`).join('')}${digits}</div>${meter}${caption}`,
    ember: `<div class="scene-face fire-clock">${dial}${digits}</div>${caption}`,
    bubbles: `<div class="sky" aria-hidden="true">${sky}</div><div class="scene-face orb">${dial}${digits}</div>${caption}`,
    koi: `<div class="scene-face">${pond}${dial}${digits}</div>${caption}`,
    signal: `<div class="receiver"><div class="receiver-head" aria-hidden="true"><i></i>STEREO<span>TS – 01</span></div>
      <div class="display">${digits}${meter}</div><div class="ticks" aria-hidden="true">0<span>25</span><span>50</span><span>75</span>100</div></div>${caption}`,
    pudding: `${flan}${digits}${meter}${caption}`,
  };
})();
