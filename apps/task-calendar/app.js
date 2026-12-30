'use strict';

/* ========== constants ========== */

const STORAGE_V2 = 'nest.task-calendar.v2';
const STORAGE_V1 = 'nest.task-calendar.v1';
const BASE_TITLE = document.title;
const WD_JA = ['日', '月', '火', '水', '木', '金', '土'];
const WD_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const MONTH_EN = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const REPEAT_LABEL = { daily: '毎日', weekday: '平日', weekend: '土日祝', weekly: '毎週', monthly: '毎月', yearly: '毎年' };
function repeatLabelOf(t) {
  if (t && t.repeat === 'weekdays') {
    const days = (t.weekdays || []).slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)); // 月始まり
    return days.length ? days.map((d) => WD_JA[d]).join('') : '毎日';
  }
  return (t && REPEAT_LABEL[t.repeat]) || '毎日';
}
const MAX_MONTH_DOTS = 2;      // handoff: ドットは最大2個+
const UNDO_TOAST_MS = 6000;
const SWIPE_OPEN_PX = 144;     // 編集72px+削除72px
const FOCUS_CIRC = 2 * Math.PI * 120; // index.htmlの r="120" と一致
const RUN_CIRC = 2 * Math.PI * 40;    // 実行中カードの r="40" と一致

/* 設定で選べるアクセント（枠・チェック・ボタンの色）。light/darkはテーマごとの主色 */
const ACCENTS = {
  green:  { name: 'グリーン', light: '#2f9e6e', dark: '#3fb07e', bright: '#4ed99a', ink: '#0e2a1e' },
  teal:   { name: 'ティール', light: '#2b9ea8', dark: '#45b3bd', bright: '#6ed2db', ink: '#082f33' },
  blue:   { name: 'ブルー',   light: '#3d7fd9', dark: '#5b93e0', bright: '#7fb3f0', ink: '#0d2440' },
  purple: { name: 'パープル', light: '#7c6bd9', dark: '#9184e0', bright: '#afa3f0', ink: '#201a45' },
  orange: { name: 'オレンジ', light: '#d9822b', dark: '#e09a4a', bright: '#f0b36e', ink: '#3a2408' },
  pink:   { name: 'ピンク',   light: '#d95b8a', dark: '#e07aa3', bright: '#f09ec0', ink: '#40122a' },
  red:    { name: 'レッド',   light: '#d6453f', dark: '#e0665f', bright: '#f08a86', ink: '#3f0d0b' },
  yellow: { name: 'イエロー', light: '#b8901a', dark: '#d0aa38', bright: '#e8c96a', ink: '#3a2c05' },
  indigo: { name: 'インディゴ', light: '#4a56c0', dark: '#6b76d8', bright: '#8f98e8', ink: '#12163f' },
  // itemOnly: 明るすぎてアプリ全体のアクセント（白文字のボタン）には向かないので、予定・タスクの色にだけ出す
  banana: { name: 'バナナ',   light: '#e8bb00', dark: '#f5cf3c', bright: '#ffe273', ink: '#3a2c00', itemOnly: true },
  sakura: { name: 'パステルピンク', light: '#f094bb', dark: '#f7b4d2', bright: '#ffd2e6', ink: '#4a1226', itemOnly: true },
};
const APP_ACCENTS = Object.fromEntries(Object.entries(ACCENTS).filter(([, a]) => !a.itemOnly));

const ICON_ATTRS = 'class="icon" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
/* Lucide icons, inlined per docs/design-guide.md (no CDN) */
// アプリのバージョン（sw.js の CACHE_NAME と揃える）。設定の最下部に表示して、更新が反映されたか一目で確認できるようにする。
const APP_VERSION = 'v144';

/* タイマー（フォーカス）画面のデザイン。操作・時間の数え方は共通で、残り時間の見せ方だけが変わる。
   配色テーマとは独立した設定（settings.timerStyle）。 */
const TIMER_STYLES = [
  ...SystemTimers.styles,
  { id: 'bubbles', name: 'シャボン日和', sub: '虹色に揺れるすりガラスの泡' },
  { id: 'koi', name: '花筏', sub: '花びらの浮かぶ池を泳ぐ錦鯉' },
  { id: 'signal', name: 'スタジオ 01', sub: '琥珀色のレベルメーター' },
  { id: 'pudding', name: '喫茶プリン', sub: 'さくらんぼと小さなごほうび' },
  { id: 'cosmos', name: '銀河航行', sub: 'Stellar Voyage' },
  { id: 'woodland', name: '森の深呼吸', sub: 'Forest Breathing' },
  { id: 'aquarium', name: 'アクアリウム', sub: 'Aquarium' },
  { id: '',          name: '標準（リング）',       sub: 'いまのデザイン' },
  { id: 'neon',      name: 'ネオンパルス',         sub: 'Neon Pulse — 発光するネオン管' },
  { id: 'sand',      name: '砂時計',               sub: 'Sandglass — 落ちていく砂の量' },
  { id: 'metro',     name: 'メトロラン',           sub: 'Metro Run — 終点へ進む路線図' },
  { id: 'liquid',    name: 'リキッドドロップ',     sub: 'Liquid Drop — カプセルの水位' },
  { id: 'turntable', name: 'ターンテーブル',       sub: 'Turntable — 回るレコード盤' },
  { id: 'bloom',     name: 'ブルーム',             sub: 'Bloom — 育つ植物（経過で成長）' },
  { id: 'night',     name: '夜空',                 sub: 'Night Sky — 星がめぐる静かな空' },
  { id: 'onsen',     name: '温泉',                 sub: 'Onsen — 湯けむりと満ちるお湯' },
  { id: 'polaris', name: '北極星', sub: '星の地平線と銀の軌道' },
  { id: 'petal', name: '花霞', sub: '揺れる桃色の光と透明な花' },
  { id: 'ember', name: '蛍の森', sub: '深緑の森に浮かぶ光の時計' },
  { id: 'forest',    name: '森',                   sub: 'Forest — 木漏れ日と深い緑' },
];
function timerStyleId() { return db.settings.timerStyle || ''; }

// 各デザインの中身（見た目だけ。時間の値は updateFocusArt が毎回書き込む）
const TIMER_ART = {
  ...SystemTimers.art,
  ...FOCUS_SCENES,
  cosmos: `<div class="fa fa-aquarium"><span class="fa-time mono">--:--</span><span class="fa-set mono"></span><div class="aq-track" aria-hidden="true"><span class="aq-fill"></span></div><div class="fa-task"></div></div>`,
  woodland: `<div class="fa fa-aquarium"><span class="fa-time mono">--:--</span><span class="fa-set mono"></span><div class="aq-track" aria-hidden="true"><span class="aq-fill"></span></div><div class="fa-task"></div></div>`,
  aquarium: `<div class="fa fa-aquarium"><span class="fa-time mono">--:--</span><span class="fa-set mono"></span><div class="aq-track" aria-hidden="true"><span class="aq-fill"></span></div><div class="fa-task"></div></div>`,
  neon: `<div class="fa fa-neon">
    <div class="fa-ring">
      <svg viewBox="0 0 296 296" aria-hidden="true">
        <circle class="n-track" cx="148" cy="148" r="122"/>
        <circle class="n-glow fa-prog" cx="148" cy="148" r="122"/>
        <circle class="n-mid fa-prog" cx="148" cy="148" r="122"/>
        <circle class="n-core fa-prog" cx="148" cy="148" r="122"/>
        <circle class="n-dash" cx="148" cy="148" r="97"/>
      </svg>
      <div class="fa-center"><span class="fa-time mono">--:--</span><span class="fa-set mono"></span></div>
    </div>
    <div class="fa-task"></div>
  </div>`,
  sand: `<div class="fa fa-sand">
    <svg viewBox="0 0 196 308" aria-hidden="true">
      <defs>
        <linearGradient id="sgGlass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="rgba(255,255,255,.95)"/><stop offset=".45" stop-color="rgba(255,255,255,.28)"/><stop offset="1" stop-color="rgba(255,255,255,.7)"/>
        </linearGradient>
        <clipPath id="sgTop"><path d="M32 30 H164 L110 148 H86 Z"/></clipPath>
        <clipPath id="sgBot"><path d="M86 160 H110 L164 278 H32 Z"/></clipPath>
      </defs>
      <rect x="18" y="16" width="160" height="14" rx="7" class="s-cap"/>
      <rect x="18" y="278" width="160" height="14" rx="7" class="s-cap"/>
      <path d="M32 30 H164 L110 148 H86 Z" fill="url(#sgGlass)" class="s-glass"/>
      <path d="M86 160 H110 L164 278 H32 Z" fill="url(#sgGlass)" class="s-glass"/>
      <g clip-path="url(#sgTop)"><rect class="s-top" x="30" y="60" width="136" height="92"/></g>
      <g clip-path="url(#sgBot)"><rect class="s-bot" x="30" y="278" width="136" height="0"/></g>
      <rect class="s-stream" x="96" y="150" width="4" height="86"/>
      <circle class="s-drop" cx="98" cy="196" r="2.6"/>
      <path d="M44 40 L44 132" class="s-shine" stroke-width="5"/>
      <path d="M50 176 L50 264" class="s-shine" stroke-width="4"/>
    </svg>
    <div class="fa-below"><span class="fa-time mono"></span><span class="fa-set mono"></span><span class="fa-task"></span></div>
  </div>`,
  metro: `<div class="fa fa-metro"><div class="m-rail" id="fa-metro-rail"></div>
    <div class="m-card"><div class="m-left"><span class="m-lbl">残り</span><span class="fa-time mono"></span></div>
    <div class="m-right"><span class="fa-task"></span><span class="fa-set mono"></span></div></div>
  </div>`,
  liquid: `<div class="fa fa-liquid">
    <div class="l-cap">
      <div class="l-water"><svg class="l-wave" viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0 12 Q25 2 50 12 T100 12 T150 12 T200 12 V20 H0 Z"/></svg>
        <span class="l-bub b1"></span><span class="l-bub b2"></span><span class="l-bub b3"></span></div>
      <div class="l-gloss"></div>
      <div class="fa-center"><span class="fa-time mono"></span><span class="fa-set mono"></span></div>
    </div>
    <div class="fa-task"></div>
  </div>`,
  turntable: `<div class="fa fa-tt">
    <div class="t-wrap">
      <div class="t-disc"></div>
      <svg class="t-ring" viewBox="0 0 290 290" aria-hidden="true">
        <circle class="t-track" cx="145" cy="145" r="134"/>
        <circle class="t-prog fa-prog" cx="145" cy="145" r="134"/>
      </svg>
      <div class="t-label"><span class="fa-time mono"></span><span class="fa-set mono"></span></div>
      <div class="t-spindle"></div>
      <div class="t-arm" id="fa-tt-arm"></div>
      <div class="t-pivot"></div>
    </div>
    <div class="fa-task"></div>
  </div>`,
  bloom: `<div class="fa fa-bloom">
    <div class="b-stage">
      <svg class="b-plant" viewBox="0 0 250 300" aria-hidden="true">
        <path class="b-stem" d="M125 285 C125 240 122 205 125 170 C127 140 124 118 126 96"/>
        <path class="b-leaf" data-i="1" d="M124 236 C100 232 84 216 80 196 C104 196 120 212 124 236 Z" fill="#7ACF92"/>
        <path class="b-leaf" data-i="2" d="M126 202 C150 198 166 182 170 162 C146 162 130 178 126 202 Z" fill="#68C382"/>
        <path class="b-leaf" data-i="3" d="M125 168 C102 164 88 150 84 132 C106 132 121 146 125 168 Z" fill="#8AD9A0"/>
        <path class="b-leaf" data-i="4" d="M126 134 C148 130 162 116 166 98 C144 98 130 112 126 134 Z" fill="#75CB8C"/>
        <g class="b-flower">
          <circle cx="126" cy="80" r="17" fill="#FFD1E0"/><circle cx="108" cy="92" r="15" fill="#FFC0D6"/>
          <circle cx="144" cy="92" r="15" fill="#FFC0D6"/><circle cx="115" cy="112" r="14" fill="#FFD1E0"/>
          <circle cx="138" cy="112" r="14" fill="#FFD1E0"/><circle cx="126" cy="98" r="13" fill="#FFE9A3"/>
        </g>
      </svg>
      <div class="b-pot"></div><div class="b-rim"></div>
    </div>
    <div class="fa-below"><span class="fa-time mono"></span>
      <span class="b-bar"><span class="b-bar-track"><span class="b-bar-fill"></span></span><span class="b-pct mono"></span></span>
      <span class="fa-task"></span><span class="b-hint"></span></div>
  </div>`,
  night: `<div class="fa fa-night">
    <div class="n-sky">
      <span class="ns-star s1"></span><span class="ns-star s2"></span><span class="ns-star s3"></span><span class="ns-star s4"></span>
      <div class="ns-orbit"><span class="ns-moon"></span></div>
      <svg viewBox="0 0 290 290" aria-hidden="true">
        <circle class="ns-track" cx="145" cy="145" r="124"/>
        <circle class="ns-prog fa-prog" cx="145" cy="145" r="124"/>
      </svg>
      <div class="fa-center"><span class="fa-time mono"></span><span class="fa-set mono"></span></div>
    </div>
    <div class="fa-task"></div>
  </div>`,
  onsen: `<div class="fa fa-onsen">
    <div class="o-bowl">
      <span class="o-steam st1"></span><span class="o-steam st2"></span><span class="o-steam st3"></span>
      <div class="o-water"><span class="o-wave w1"></span><span class="o-wave w2"></span></div>
      <div class="fa-center"><span class="fa-time mono"></span><span class="fa-set mono"></span></div>
    </div>
    <div class="fa-below"><span class="o-bar"><span class="o-bar-fill"></span></span><span class="fa-task"></span></div>
  </div>`,
  forest: `<div class="fa fa-forest">
    <div class="f-woods">
      <span class="fr-sun"></span>
      <span class="fr-ray r1"></span><span class="fr-ray r2"></span><span class="fr-ray r3"></span>
      <svg viewBox="0 0 300 240" aria-hidden="true">
        <path class="fr-tree t1" d="M36 208 L78 116 L120 208 Z"/><path class="fr-tree t2" d="M98 214 L150 72 L202 214 Z"/><path class="fr-tree t3" d="M184 208 L226 104 L268 208 Z"/>
        <rect class="fr-trunk" x="145" y="172" width="10" height="48" rx="4"/>
        <path class="fr-ground" d="M24 214 C82 196 222 196 276 214 L276 232 L24 232 Z"/>
      </svg>
      <div class="fa-center"><span class="fa-time mono"></span><span class="fa-set mono"></span></div>
    </div>
    <div class="fa-below"><span class="fr-bar"><span class="fr-bar-fill"></span></span><span class="fa-task"></span><span class="fr-hint"></span></div>
  </div>`,
};

/* アプリのアイコン（設定から選べる）。あとから増やすときはここに1行足すだけ。
   svg = タブのアイコン(favicon)とアプリ内ロゴに使う / touch = ホーム画面に追加するとき用 */
const APP_ICONS = [
  { id: 'default',   name: 'TaskARE（標準・ライト）',   svg: 'icons/icon.svg',           type: 'image/svg+xml', touch: 'icons/apple-touch-icon.png' },
  { id: 'dark',      name: 'TaskARE（標準・ダーク）',   svg: 'icons/icon-dark.svg',      type: 'image/svg+xml', touch: 'icons/default-dark-180.png' },
  { id: 'logo',      name: '手書きロゴ（ライト）',       svg: 'icons/logo-512.png',       type: 'image/png',     touch: 'icons/logo-180.png' },
  { id: 'logo-dark', name: '手書きロゴ（ダーク）',       svg: 'icons/logo-dark-512.png',  type: 'image/png',     touch: 'icons/logo-dark-180.png' },
];
function appIconDef() {
  return APP_ICONS.find((i) => i.id === (db.settings.appIcon || 'default')) || APP_ICONS[0];
}
// 選んだアイコンをタブ(favicon)とホーム画面用リンクに反映。※ホーム画面に追加済みのアイコンは
// iOSの仕様で自動更新されないため、変えたい場合は追加し直してもらう
function applyAppIcon() {
  const def = appIconDef();
  try { localStorage.setItem('tc-app-icon', def.svg); } catch (e) { /* 使えなくてもアイコン自体は出る */ }
  const sp = document.querySelector('#tc-sp-img');
  if (sp) sp.src = def.svg;
  const fav = document.querySelector('#app-favicon');
  if (fav && def.svg) { fav.type = def.type || 'image/svg+xml'; fav.href = `${def.svg}?${APP_VERSION}`; }
  const touch = document.querySelector('link[rel="apple-touch-icon"]');
  if (touch && def.touch) touch.href = `${def.touch}?${APP_VERSION}`;
}

const ICONS = {
  chevronLeft: `<svg ${ICON_ATTRS}><path d="m15 18-6-6 6-6"/></svg>`,
  check: `<svg ${ICON_ATTRS}><path d="M20 6 9 17l-5-5"/></svg>`,
  plus: `<svg ${ICON_ATTRS}><path d="M5 12h14"/><path d="M12 5v14"/></svg>`,
  play: `<svg ${ICON_ATTRS}><path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/></svg>`,
  pause: `<svg ${ICON_ATTRS}><rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/></svg>`,
  clock: `<svg ${ICON_ATTRS}><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>`,
  trash: `<svg ${ICON_ATTRS}><path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
  pencil: `<svg ${ICON_ATTRS}><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg>`,
  star: `<svg ${ICON_ATTRS}><path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.751a.53.53 0 0 1 .294.904l-3.738 3.644a2.12 2.12 0 0 0-.611 1.878l.882 5.145a.53.53 0 0 1-.77.559l-4.62-2.429a2.12 2.12 0 0 0-1.973 0l-4.62 2.43a.53.53 0 0 1-.77-.56l.882-5.145a2.12 2.12 0 0 0-.611-1.878L2.16 9.79a.53.53 0 0 1 .294-.904l5.166-.751a2.12 2.12 0 0 0 1.595-1.16z"/></svg>`,
  folder: `<svg ${ICON_ATTRS}><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>`,
  x: `<svg ${ICON_ATTRS}><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
  repeat: `<svg ${ICON_ATTRS}><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>`,
  pin: `<svg ${ICON_ATTRS}><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`,
  link: `<svg ${ICON_ATTRS}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`,
  calendar: `<svg ${ICON_ATTRS}><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg>`,
  sprout: `<svg ${ICON_ATTRS}><path d="M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3"/><path d="M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4"/><path d="M5 21h14"/></svg>`,
  maximize: `<svg ${ICON_ATTRS}><path d="M15 3h6v6"/><path d="m21 3-7 7"/><path d="m3 21 7-7"/><path d="M9 21H3v-6"/></svg>`,
  copy: `<svg ${ICON_ATTRS}><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`,
  search: `<svg ${ICON_ATTRS}><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
  sun: `<svg ${ICON_ATTRS}><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`,
  heart: `<svg ${ICON_ATTRS}><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`,
  cake: `<svg ${ICON_ATTRS}><path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8"/><path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1"/><path d="M2 21h20"/><path d="M7 8v3"/><path d="M12 8v3"/><path d="M17 8v3"/><path d="M7 4h.01"/><path d="M12 4h.01"/><path d="M17 4h.01"/></svg>`,
  party: `<svg ${ICON_ATTRS}><path d="M5.8 11.3 2 22l10.7-3.79"/><path d="M4 3h.01"/><path d="M22 8h.01"/><path d="M15 2h.01"/><path d="M22 20h.01"/><path d="m22 2-2.24.75a2.9 2.9 0 0 0-1.96 3.12c.1.86-.57 1.63-1.45 1.63h-.38c-.86 0-1.6.6-1.76 1.44L14 10"/><path d="m22 13-.82-.33c-.86-.34-1.82.2-1.98 1.11-.11.7-.72 1.22-1.43 1.22H17"/><path d="m11 2 .33.82c.34.86-.2 1.82-1.11 1.98-.7.11-1.22.72-1.22 1.43V7"/><path d="M11 13c1.93 1.93 2.83 4.17 2 5-.83.83-3.07-.07-5-2-1.93-1.93-2.83-4.17-2-5 .83-.83 3.07.07 5 2Z"/></svg>`,
  moon: `<svg ${ICON_ATTRS}><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`,
  sunMoon: `<svg ${ICON_ATTRS}><path d="M12 8a2.828 2.828 0 1 0 4 4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`,
  mapPin: `<svg ${ICON_ATTRS}><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>`,
  users: `<svg ${ICON_ATTRS}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  sparkles: `<svg ${ICON_ATTRS}><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/></svg>`,
  video: `<svg ${ICON_ATTRS}><path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/></svg>`,
  image: `<svg ${ICON_ATTRS}><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>`,
  camera: `<svg ${ICON_ATTRS}><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>`,
  message: `<svg ${ICON_ATTRS}><path d="M12 20a8 8 0 1 0-8-8 8 8 0 0 0 .6 3L3 21l5.4-1.5A8 8 0 0 0 12 20Z"/></svg>`,
  send: `<svg ${ICON_ATTRS}><path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/></svg>`,
};

/* ========== persistent data ========== */

// 新しく入った人が最初に見る「デフォルト（そぎ落とし）」構成で隠す項目。
// フル機能はそのまま全部残っていて、設定の「表示モード」でいつでも切替できる。
const PRESET_DEFAULT = { 'view:grid': true, 'view:year': true, 'nav:anniv': true, 'nav:routines': true, 'section:sleep': true };

function defaultDb() {
  return { tasks: [], events: [], originNotes: [], notes: {}, routines: [], goals: {}, sleep: {}, dayLogs: {}, calendars: [{ id: 'c-default', name: 'マイカレンダー', color: 'green', order: 0 }], boards: [], boardItems: [], sharedJoined: [], sharedCache: {}, people: [], peopleProfiles: {}, anniversaries: [], annivFolders: [], colorRules: [], packages: [], periodNotes: {}, settings: { theme: 'auto', accent: 'green', font: 'gothic', monthStyle: 'dots', fontSize: 'large', calendarFilter: 'all', sleepMode: 'evening', zoomLock: true, timerNotify: false, styleVariant: 'round', monthEdge: false, stickyHeader: true, monthHideRoutines: false, invertEvents: false, monthChipCenter: false, startView: 'day', timerStyle: '', mirrorShared: false, notePrivDefault: 'open', appIcon: 'default', memShowInCal: {}, userName: '', senderName: '', peopleGroups: [], notion: { url: '', secret: '', dbId: '', on: false } }, running: null };
}

let offerSetup = false;
function loadDb() {
  const data = TaskareVault.load();
  if (data) return { ...defaultDb(), ...data, settings:{...defaultDb().settings,...data.settings} };
  try {
    offerSetup = TaskareVault.ok() && !location.search && !location.hash && !localStorage.getItem('taskare-arranged');
  } catch { offerSetup = false; }
  const fresh = defaultDb();
  fresh.settings.hidden = { ...PRESET_DEFAULT };
  return fresh;
}

let db = loadDb(); // バックアップ復元でまるごと入れ替えることがあるため let
if (!Array.isArray(db.originNotes)) db.originNotes = [];
if (!Array.isArray(db.calendars) || db.calendars.length === 0) {
  db.calendars = [{ id: 'c-default', name: 'マイカレンダー', color: 'green', order: 0 }];
}

function persistLocal() {
  return TaskareVault.store(db);
}
function save() {
  if (db.settings.mirrorShared) syncSharedMirrors(); // 共有の予定を自分のカレンダーにも控える（設定ON時）
  db.updatedAt = Date.now();
  const stored = persistLocal();
  if (!stored) return false;
  scheduleCloudPush(); // ログイン中ならクラウドへも（デバウンス）
  if (TaskareVault.needsReview()) return true;
  scheduleSharedPush(); // 共有カレンダーの変更も（デバウンス・差分があるときだけ書く）
  scheduleNotionPush(); // Notion連携ONなら未反映の日を（デバウンス）
  scheduleMeetSync(); // 予約リンクの候補から、埋まった枠を外す（デバウンス）
  return stored;
}

/* ========== ui state (not persisted) ========== */

const ui = {
  screen: 'cal',            // 'cal' | 'insights' | 'settings'
  prevScreen: 'cal',
  view: 'day',              // 'day' | 'week' | 'grid' | 'month' | 'year'
  gridDays: 3,              // 時間割ビューの日数（1 | 3 | 7）
  cursor: new Date(),
  selectedKey: null,        // month view: selected date key
  selectedItemId: null,     // accent-framed item
  justToggledId: null,
  justAddedId: null,
  sheetType: 'task',
  sheetPhotos: [],          // 編集シートで選択中の写真（思い出カレンダー用）
  memCode: null,            // 「思い出」タブで表示中の思い出カレンダー
  personEdit: false,        // プロフィール帳を編集モードで開いているか（既定は読むモード）
  peopleQuery: '',          // プロフィール帳一覧の検索語（保存しない）
  peopleGroup: 'all',       // 'all' | 'favorite' | 'none' | group name
  peopleKana: '',           // '' | 'a'...'wa' | 'other'
  tidySel: new Set(),       // 「今日の整理」で選択中の項目id
  memStampOpen: null,       // スタンプ一覧を開いている思い出のid
  schedMode: false,         // スケジュール調整モード（時間割で空き枠を選ぶ）
  schedSlots: [],           // [{key, startMin, durMin}], up to five candidates
  schedMax: 300,
  schedDur: 60,             // 候補1枠の長さ（分）
  schedMeet: false,         // （旧）確定時にMeet発行するか
  schedMeetTool: 'none',    // 会議ツール: 'none' | 'meet'(Google Meet自動) | 'link'(Zoom等を貼る)
  schedMeetLink: '',        // 'link'選択時に貼る会議URL
  schedEditCode: null,      // 変更中の予約リンクのコード（発行済みの再編集）
  editing: null,            // {ref, kind, key} while edit sheet is open
  confirmTarget: null,      // recurring occurrence pending delete
  insightsPeriod: 'week',   // 振り返りの期間: 'week' | 'month' | 'year'
  insightsOffset: 0,        // 振り返りの期間オフセット（0=今・-1=1つ前…横スライドで過去へ）
  dayLogEditKey: null,      // あのね。ノートを編集中の日付キー（null=プレビュー表示）
  sheetSubs: [],            // 編集シートで編集中の詳細（サブ項目）[{id,title,done}]
  routineTab: 'routines',   // ルーティンタブ内: 'routines' | 'vision'
  vbFileTarget: null,       // 写真ピッカーの投入先
  vbSlotTarget: null,       // 差し替え/削除の対象アイテム
};

/* ========== date helpers (local timezone) ========== */

function toKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
function startOfWeekMon(d) { return addDays(d, -((d.getDay() + 6) % 7)); } // handoffは月曜はじまり
/* 日本の祝日（主要な固定・ハッピーマンデー・春分秋分の近似式＋振替休日） */
function jpHolidayBase(d) {
  const y = d.getFullYear(); const m = d.getMonth() + 1; const day = d.getDate(); const w = d.getDay();
  const nthMon = (n) => w === 1 && Math.ceil(day / 7) === n;
  const shunbun = Math.floor(20.8431 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
  const shubun = Math.floor(23.2488 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
  return (m === 1 && day === 1) || (m === 2 && (day === 11 || day === 23)) || (m === 4 && day === 29)
    || (m === 5 && day >= 3 && day <= 5) || (m === 8 && day === 11) || (m === 11 && (day === 3 || day === 23))
    || (m === 1 && nthMon(2)) || (m === 7 && nthMon(3)) || (m === 9 && nthMon(3)) || (m === 10 && nthMon(2))
    || (m === 3 && day === shunbun) || (m === 9 && day === shubun);
}
function isJpHoliday(d) {
  // 取得ずみ（holidays-jp）の範囲は本物のデータを正とする。臨時の祝日や法改正にも追従できる
  if (holidayCovered(d)) return Boolean(holidayName(d));
  if (jpHolidayBase(d)) return true;
  return d.getDay() === 1 && jpHolidayBase(addDays(d, -1)); // 振替休日
}
function dayColorClass(d) {
  if (d.getDay() === 0 || isJpHoliday(d)) return ' sun';
  if (d.getDay() === 6) return ' sat';
  return '';
}
function todayKey() { return toKey(new Date()); }

/* ========== occurrences（繰り返しの展開） ========== */

function occursOn(t, key) {
  let start = t.startDate; // 繰り返しの起点（既定は作成日）
  if (t.routineId) { // 一時停止中のルーティンのタスクは pausedFrom 以降出さない
    const r = db.routines.find((x) => x.id === t.routineId);
    if (r && r.pausedFrom && key >= r.pausedFrom) return false;
    if (r && r.periodStart) { if (key < r.periodStart) return false; start = r.periodStart; } // 「期間はじめ」を起点に（過去日付でも過去分を出す・既存ルーティンにも遡って適用）
    if (r && r.periodEnd && key > r.periodEnd) return false;
  }
  if (!t.repeat) return t.date === key;
  if (key < start || (t.exDates || []).includes(key)) return false;
  if (t.repeatEnd && key > t.repeatEnd) return false; // 「今日以降を止める」ときの終了カットオフ（過去は残す）
  const d = fromKey(key);
  const s = fromKey(start);
  if (t.repeat === 'daily') return true;
  if (t.repeat === 'weekday') return d.getDay() >= 1 && d.getDay() <= 5 && !isJpHoliday(d); // 平日（土日祝を除く・祝日は自動）
  if (t.repeat === 'weekend') return d.getDay() === 0 || d.getDay() === 6 || isJpHoliday(d); // 土日祝（祝日は自動反映）
  if (t.repeat === 'weekdays') return (t.weekdays || []).includes(d.getDay()); // 選んだ曜日だけ（出勤/休みなど）
  if (t.repeat === 'weekly') return d.getDay() === s.getDay();
  if (t.repeat === 'monthly') return d.getDate() === s.getDate(); // 31日など存在しない月は自然にスキップ
  if (t.repeat === 'yearly') return d.getDate() === s.getDate() && d.getMonth() === s.getMonth();
  return false;
}
function taskDoneOn(t, key) { return t.repeat ? Boolean((t.doneDates || {})[key]) : Boolean(t.done); }
function taskDoneAt(t, key) { return t.repeat ? (t.doneDates || {})[key] || null : t.doneAt; }
// 時刻は「日ごと（timeDates）＞マスタ（time）」。繰り返しは日別に独立、単発はそのまま
function placeOn(r, key) { return (r.repeat ? r.placeDates?.[key] : null) ?? r.place ?? ''; }
function timeOn(r, key) { return (r.repeat ? (r.timeDates || {})[key] : null) ?? r.time ?? ''; }
function timeEndOn(r, key) { return (r.repeat ? (r.timeEndDates || {})[key] : null) ?? r.timeEnd ?? null; }
function minutesOn(r, key) { return (r.repeat ? (r.minutesDates || {})[key] : null) ?? r.minutes ?? null; } // タイマー時間も日別に独立可
const MAX_CALENDARS = 8; // 仕様§7: 色の見分けとチップ視認性の上限

function allFilterIds() {
  const ids = db.calendars.map((c) => c.id);
  for (const code of db.sharedJoined) { if (!isMemCode(code) || memShownInCal(code)) ids.push(SH_PREFIX + code); }
  if (db.routines.length) ids.push('routine');
  if (gcalConnected()) ids.push('gcal');
  return ids;
}
function passFilter(it) {
  const f = db.settings.calendarFilter;
  if (!f || f === 'all') return true;
  if (it.kind === 'gcal') return f.includes('gcal');
  if (it.ref.routineId) return f.includes('routine'); // タスク・予定どちらのルーティンも「ルーティン」フィルタ
  return f.includes(it.ref.calendarId || 'c-default');
}
function toggleFilter(id) {
  const all = allFilterIds();
  let f = db.settings.calendarFilter;
  if (id === 'all') f = 'all';
  else if (f === 'all') f = all.filter((x) => x !== id);
  else if (f.includes(id)) f = f.filter((x) => x !== id);
  else f = [...f, id];
  if (Array.isArray(f) && (f.length === 0 || all.every((x) => f.includes(x)))) f = 'all'; // 全解除は「すべて」へ復帰（真っ白防止）
  ui.selectedItemId = null;
  db.settings.calendarFilter = f;
  save();
  renderAll();
}

/* 予定表モード等で使う色: 自分の色 > ルーティンの色 > なし */
function itemColor(it) {
  const pick = (id) => (ACCENTS[id] || ACCENTS.green)[effectiveDark() ? 'dark' : 'light'];
  if (it.kind === 'gcal') return pick('blue');
  if (it.ref.color) return pick(it.ref.color);
  if (it.ref.routineId) {
    const r = db.routines.find((x) => x.id === it.ref.routineId);
    if (r) return pick(r.color);
  }
  const calId = it.ref.calendarId;
  if (isSharedCal(calId)) {
    const c = db.sharedCache[calId.slice(SH_PREFIX.length)];
    return pick((c && c.color) || 'blue');
  }
  if (calId && calId !== 'c-default') {
    const cal = db.calendars.find((x) => x.id === calId);
    if (cal) return pick(cal.color);
  }
  return null;
}
// その予定・タスクを自分が入れたか（共有カレンダーで「相手の分だけ」等の判定に使う）
function itemIsMine(it) {
  const by = it.ref && it.ref.by;
  return !by || (fbUser && by === fbUser.uid);
}
// カレンダーごとのフチ設定を返す（'all'|'others'|'mine'|null）。旧「くっきりフチ」は全カレンダー'all'として互換
function edgeModeFor(calId) {
  const map = db.settings.edgeCals;
  if (map) return map[calId || 'c-default'] || null;
  return db.settings.monthEdge ? 'all' : null;
}
// 月ビューの「縁（枠線）」の色。人・意味ルール（colorRules）優先、なければカレンダーごとのフチ設定。
// ローカル設定なので共有相手の画面には出ない。
// フチの色。ダークモードでは黒フチだと予定の色に埋もれて見えないので、明るいフチにする
function edgeInk() { return effectiveDark() ? 'rgba(255,255,255,.88)' : 'rgba(0,0,0,.42)'; }
function itemEdgeColor(it) {
  const rules = db.colorRules || [];
  if (rules.length) {
    const hay = `${it.title || ''} ${((it.ref && it.ref.who) || []).join(' ')}`;
    const rule = rules.find((r) => r.label && hay.includes(r.label));
    if (rule) return (ACCENTS[rule.color] || ACCENTS.green)[effectiveDark() ? 'dark' : 'light'];
  }
  const byUid = it.ref && it.ref.by; // 人ごとのフチ（誰が入れた予定かで分ける・自分の画面だけ）
  if (byUid && (db.settings.edgePeople || {})[byUid]) return edgeInk();
  const mode = edgeModeFor(it.ref && it.ref.calendarId);
  if (mode) {
    const mine = itemIsMine(it);
    if (mode === 'all' || (mode === 'others' && !mine) || (mode === 'mine' && mine)) {
      return edgeInk();
    }
  }
  return null;
}
// 「月」カレンダーに表示するか（個別の予定・タスク、またはそのルーティンの設定で隠せる。一覧・他ビューには残る）
function showInMonth(it) {
  if (it.ref && it.ref.hideMonth) return false;
  if (it.ref && it.ref.routineId) {
    const r = db.routines.find((x) => x.id === it.ref.routineId);
    if (r && r.hideMonth) return false;
    if (db.settings.monthHideRoutines) return false; // 「月」でルーティンをまとめて隠す（クイック切替）
  }
  return true;
}
function memoFor(it) {
  const r = it.ref;
  if (r.repeat) return (r.memoDates || {})[it.key] ?? r.memo ?? null;
  return r.memo || null;
}
function diaryFor(it) {
  const r = it.ref;
  if (r.repeat) return (r.diaryDates || {})[it.key] ?? r.diary ?? null;
  return r.diary || null;
}
// 繰り返しの「この日だけ」タイトル上書き（カレンダー＝日/週/時間/月から編集すると作られる）。
// 上書きがあればそれを優先し、無ければベースのタイトル（ルーティンタブでの変更に自動追従）。
function titleForKey(r, key) {
  if (r && r.repeat) return (r.titleDates || {})[key] ?? r.title;
  return r ? r.title : '';
}
/* 詳細（サブ項目）の「その日の分」。繰り返しは日ごとに独立させる＝ある日でチェックしたり
   項目を足しても、他の日には影響しない。上書きが無い日は元の並び（未チェック）から始まる。 */
function subsFor(r, key) {
  if (!r) return [];
  if (r.repeat) {
    const d = (r.subsDates || {})[key];
    if (d) return d;
    return (r.subs || []).map((x) => ({ ...x, done: false })); // 元をひな形として使う（チェックは持ち越さない）
  }
  return r.subs || [];
}
// その日の詳細を書き込む（繰り返しはその日だけ・単発は本体）
function setSubsFor(r, key, subs) {
  if (r.repeat) {
    r.subsDates = r.subsDates || {};
    r.subsDates[key] = subs;
  } else if (subs && subs.length) r.subs = subs;
  else delete r.subs;
}

// リンク（動画URLなど）の「その日の実効値」。
//   1) linkDates[key]  … カレンダー（日/週/時間/月）から編集した「この日だけ」の上書き（最優先）
//   2) linkFrom[from]  … ルーティンタブでの変更。変更した日（from）以降にだけ効く＝それより前の日は変わらない
//   3) link            … 作成時のベース
function linkForKey(r, key) {
  if (!r) return null;
  if (r.repeat) {
    const days = r.linkDates || {};
    if (Object.prototype.hasOwnProperty.call(days, key)) return days[key] || null;
    let best = null;
    for (const from of Object.keys(r.linkFrom || {})) { if (from <= key && (best === null || from > best)) best = from; }
    if (best !== null) return r.linkFrom[best] || null;
  }
  return r.link || null;
}
// ルーティンタブでのリンク変更を「今日以降」に適用（過去の予定・タスクには反映しない）
function setRoutineLink(r, url) {
  const cur = linkForKey(r, todayKey());
  const next = url || null;
  if ((cur || null) === next) return; // 変更なし
  if (r.repeat) { r.linkFrom = r.linkFrom || {}; r.linkFrom[todayKey()] = next || ''; }
  else if (next) r.link = next; else delete r.link;
}

// 複数日にまたがる予定（旅行・帰省など。endDate指定・繰り返しなし）が key を含むか
function eventCoversDay(e, key) {
  if (e.repeat || !e.endDate || e.endDate <= e.date) return false;
  return key >= e.date && key <= e.endDate;
}
// 複数日予定の位置情報（開始/終了か・何日目/全何日）
function eventSpan(e, key) {
  const start = fromKey(e.date);
  const end = fromKey(e.endDate);
  const dayCount = Math.round((end - start) / 86400000) + 1;
  const dayIndex = Math.round((fromKey(key) - start) / 86400000) + 1;
  return { isStart: key === e.date, isEnd: key === e.endDate, dayIndex, dayCount };
}

function itemsFor(key) {
  const items = [];
  for (const t of db.tasks) {
    if (isHiddenMirror(t)) continue; // 共有に参加中の控えは隠す
    if (memHiddenHere(t)) continue; // 思い出カレンダーはふだんの画面に出さない（設定でONにできる）
    if (!occursOn(t, key)) continue;
    items.push({ kind: 'task', id: `${t.id}@${key}`, ref: t, key, title: titleForKey(t, key), time: timeOn(t, key), timeEnd: timeEndOn(t, key), minutes: minutesOn(t, key), repeat: t.repeat || null, done: taskDoneOn(t, key) });
  }
  for (const e of db.events) {
    if (isHiddenMirror(e)) continue; // 共有に参加中の控えは隠す
    if (memHiddenHere(e)) continue; // 思い出カレンダーはふだんの画面に出さない（設定でONにできる）
    const multi = eventCoversDay(e, key);
    if (!multi && !occursOn(e, key)) continue; // 予定も繰り返し対応（単発は date、繰り返しは repeat+startDate、複数日は date〜endDate）
    const span = multi ? eventSpan(e, key) : null;
    const showTime = !span || span.isStart; // 複数日は開始日だけ時刻を表示（TimeTree風）
    items.push({ kind: 'event', id: `${e.id}@${key}`, ref: e, key, title: titleForKey(e, key), time: showTime ? timeOn(e, key) : '', timeEnd: showTime ? timeEndOn(e, key) : null, minutes: null, repeat: e.repeat || null, done: false, span });
  }
  items.push(...gcalItemsFor(key)); // Googleカレンダーの予定（連携ON時のみ・読み取り専用）
  return items.sort((a, b) => {
    const as = a.span ? 0 : 1;
    const bs = b.span ? 0 : 1;
    if (as !== bs) return as - bs; // 複数日（旅行など）は終日予定のように上に
    return (a.time || '99:99').localeCompare(b.time || '99:99') || (a.ref.createdAt || 0) - (b.ref.createdAt || 0);
  });
}
function monthPinRank(it) {
  if (!it.ref || !it.ref.pin) return 2;
  return it.ref.routineId ? 0 : 1; // ルーティン固定を最優先、単発の優先表示はその下
}
function sortMonthItems(a, b) {
  const ar = monthPinRank(a);
  const br = monthPinRank(b);
  if (ar !== br) return ar - br;
  if (ar === 1) return (a.ref.pinOrder || a.ref.createdAt || 0) - (b.ref.pinOrder || b.ref.createdAt || 0);
  return 0; // itemsForの時刻順・作成順を保つ
}
function tasksStatsFor(key) {
  const tasks = itemsFor(key).filter((i) => i.kind === 'task');
  return { total: tasks.length, done: tasks.filter((i) => i.done).length };
}

/* ========== dom ========== */

const $ = (sel) => document.querySelector(sel);
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/* ========== theme & accent ========== */

function effectiveDark() {
  const t = db.settings.theme;
  return t === 'dark' || (t === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
}
function applyTheme() {
  const t = db.settings.theme;
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
  applyAccent();
  updateThemeToggle();
  applyThemeColor();
}
// ヘッダーは日食トグルでライト／ダークを往復。OS追従は設定画面から選べる。
const THEME_LABEL = { auto: '自動', light: 'ライト', dark: 'ダーク' };
function updateThemeToggle() {
  const btn = document.getElementById('theme-toggle');
  if (!btn) return;
  const t = db.settings.theme || 'auto';
  const mode = effectiveDark() ? 'dark' : 'light';
  document.documentElement.dataset.appearance = mode;
  for (const button of [btn, $('#ledger-theme')]) {
    button.dataset.mode = mode;
    button.setAttribute('aria-pressed', String(mode === 'dark'));
    button.setAttribute('aria-label', `テーマ切替（今: ${THEME_LABEL[t]}、押すと${mode === 'dark' ? 'ライト' : 'ダーク'}）`);
  }
  syncToggleAnimals();
}
function applyAccent() {
  const a = ACCENTS[db.settings.accent] || ACCENTS.green;
  const rs = document.documentElement.style;
  if (db.settings.accent === 'green') { // 既定色はtokens.cssのテーマ切替に任せる
    rs.removeProperty('--tc-accent');
    rs.removeProperty('--tc-accent-bright');
    rs.removeProperty('--tc-accent-ink');
    return;
  }
  rs.setProperty('--tc-accent', effectiveDark() ? a.dark : a.light);
  rs.setProperty('--tc-accent-bright', a.bright);
  rs.setProperty('--tc-accent-ink', a.ink);
}
/* 端末にその書体（日本語）が入っているかの目安。document.fonts.check が使えない環境では判定しない */
const FONT_PROBES = {
  rounded: ['Hiragino Maru Gothic ProN', 'HGMaruGothicMPRO', 'BIZ UDGothic'],
  mincho: ['Hiragino Mincho ProN', 'Yu Mincho', 'BIZ UDMincho', 'Noto Serif CJK JP', 'Noto Serif JP', 'MS PMincho'],
  mono: ['Osaka-Mono', 'Noto Sans Mono CJK JP', 'MS Gothic'],
};
function fontMissing(opt) {
  const probes = FONT_PROBES[opt];
  if (!probes || !document.fonts || !document.fonts.check) return false;
  try {
    return probes.every((f) => !document.fonts.check(`12px "${f}"`));
  } catch (err) {
    return false;
  }
}

function applySize() {
  const v = db.settings.fontSize;
  if (!v || v === 'large') delete document.documentElement.dataset.fontsize;
  else document.documentElement.dataset.fontsize = v;
}
function applyFont() {
  if (!db.settings.font || db.settings.font === 'gothic') delete document.documentElement.dataset.font;
  else document.documentElement.dataset.font = db.settings.font;
}
function applyStyle() { // スタイル変更（まる/カクカク/くっきり）
  const s = db.settings.styleVariant;
  const root = document.documentElement;
  root.dataset.style = root.dataset.system && db.settings.systemUI === true
    ? 'system' : ['square', 'crisp'].includes(s) ? s : 'round';
}
// 配色テーマ（着せ替え）。未指定＝デフォルト（今のデザイン）。トークンの値だけ差し替える
function illustratedPalette(id, name, sub, bg, accent, night, moonlight) {
  return { id, name, sub, bg, accent, night, moonlight, image: `url("./assets/scene-${id}.webp")` };
}
const PALETTES = [
  ...Starlight.palettes,
  ...SystemPalettes.palettes,
  illustratedPalette('sakura', '春・桜日和', '公園の桜と夜の灯り', '#f9edf2', '#a03d62', '#201c37', '#ffbcd2'),
  illustratedPalette('seasalt', '夏・波打ち際', 'スイカと遠い花火', '#e2f6fa', '#00667a', '#09203e', '#79e1ed'),
  illustratedPalette('momiji', '秋・もみじ橋', '紅葉と池の錦鯉', '#ffefda', '#9a4021', '#2b1b26', '#ffb87b'),
  illustratedPalette('yukinko', '冬・雪だるま', '赤いマフラーと小鳥', '#edf4ff', '#a92e43', '#152341', '#ffb2b8'),
  illustratedPalette('fuurin', '風・風鈴の音', '縁側の朝顔と月', '#e5f4f8', '#1c5e97', '#102844', '#8ee5df'),
  illustratedPalette('komorebi', '林・梟のすみか', '木漏れ日と蛍', '#eef5e4', '#306340', '#092725', '#b6e79c'),
  illustratedPalette('hinoko', '火・火の島', '小さなキツネと火山', '#ffece4', '#a03924', '#2f1a28', '#ffad7c'),
  illustratedPalette('yamabiko', '山・湖畔の富士', '朝焼けと天の川', '#e9effb', '#3c5289', '#131d3d', '#b7cbff'),
  { id: 'waterglass', name: '水彩ガラス', sub: 'アクセントに連動', glass: true, bg: 'linear-gradient(135deg, #eefaff, var(--tc-accent), #f1dcff)', surface: '#ffffff94', accent: 'var(--tc-accent)', line: '#ffffff99' },
  { id: 'polar', name: '極光', sub: 'Polar Veil', glass: true, bg: 'linear-gradient(120deg, #39ddff, #957aff, #ff79cc)', surface: '#ffffffad', accent: '#5140ad', line: '#b1b6da' },
  { id: 'pearl', name: '桃のしずく', sub: 'Peach Pearl', glass: true, bg: 'linear-gradient(120deg, #ffa47a, #ff83ac, #c6a2ff)', surface: '#ffffffad', accent: '#a32c59', line: '#e4b6c5' },
  { id: 'tidal', name: '潮騒', sub: 'Tidal Echo', glass: true, bg: 'linear-gradient(120deg, #4ebaff, #15eaca, #c4ffe0)', surface: '#ffffffad', accent: '#006666', line: '#99c8c9' },
  { id: 'amber', name: '琥珀の宵', sub: 'Amber Hour', glass: true, bg: 'linear-gradient(120deg, #ffbd46, #ff8353, #c17a96)', surface: '#ffffffad', accent: '#943f16', line: '#dabb94' },
  { id: 'silver', name: '白銀', sub: 'Silver Fold', glass: true, bg: 'linear-gradient(120deg, #7593ba, #f1ffff, #94a0c9)', surface: '#ffffffad', accent: '#324f75', line: '#aab9c7' },
  { id: 'aquarium', name: 'アクアリウム', sub: 'Underwater Light', bg: '#dff4f1', surface: '#ffffff', accent: '#126c74', line: '#a6ccc7' },
  { id: 'woodland', name: '木漏れ日の森', sub: 'Forest Sanctuary', bg: '#edf2e9', surface: '#ffffff', accent: '#35633d', line: '#b3c7ae' },
  { id: 'cosmos', name: '銀河のアトラス', sub: 'Stellar Atlas', bg: '#f2eff4', surface: '#ffffff', accent: '#824255', line: '#cbbcc9' },
  { id: 'collage', name: 'コラージュ手帳', sub: 'Paper & Memories', bg: '#e8f2ef', surface: '#fff', accent: '#b32f36', line: '#78988f' },
  { id: 'letterpress', name: '活版ポスター', sub: 'Daily Press', bg: '#efefec', surface: '#fff', accent: '#b82430', line: '#242424' },
  { id: 'gallery', name: 'ギャラリー', sub: 'Everyday Exhibition', bg: '#eeeef0', surface: '#fff', accent: '#17614d', line: '#bcb8bb' },
  { id: '', name: 'デフォルト', sub: '今のデザイン', bg: '#edf1f5', surface: '#ffffff', accent: '#2f9e6e', line: '#dde4eb' },
  { id: 'deepink', name: '深海インク', sub: 'Deep Ink', bg: '#eef1f0', surface: '#ffffff', accent: '#0e7c6b', line: '#dce4e2' },
  { id: 'apricot', name: 'サンセット', sub: 'Warm Apricot', bg: '#fbf3ea', surface: '#ffffff', accent: '#e4703a', line: '#efe1d2' },
  { id: 'neon', name: 'ネオン', sub: 'Neon Focus', bg: '#f2f4f8', surface: '#ffffff', accent: '#5b57f0', line: '#e2e6ef' },
  { id: 'night', name: 'ナイトターミナル', sub: 'Night Terminal', bg: '#0a0c10', surface: '#0d1016', accent: '#00e5ff', line: '#1e2530' },
  { id: 'bounce', name: 'バウンスポップ', sub: 'Bounce Pop', bg: '#fff7ec', surface: '#ffffff', accent: '#ff5c5c', line: '#171310' },
  { id: 'aurora', name: 'オーロラオービット', sub: 'Aurora Orbit', bg: '#101540', surface: '#252a52', accent: '#8e7cff', line: 'rgba(255,255,255,.25)' },
  { id: 'candy', name: 'クラウドキャンディ', sub: 'Cloud Candy', bg: '#fdf4ff', surface: '#ffffff', accent: '#c9a6ff', line: '#f3e4ff' },
  { id: 'skyglass', name: 'スカイグラス', sub: 'Sky Glass', bg: '#dff4ff', surface: '#ffffff', accent: '#2b8fb7', line: '#bfe2f0' },
  { id: 'nightsea', name: 'ナイトリフレクション', sub: 'Night Reflection', bg: '#13151c', surface: '#20242e', accent: '#d6c6f2', line: '#454d60' },
  { id: 'botanical', name: 'ボタニカル', sub: 'Botanical', bg: '#f4f0e4', surface: '#fffaf0', accent: '#51784a', line: '#ddd6c2' },
  { id: 'sunsetglass', name: 'サンセットグラス', sub: 'Sunset Glass', bg: '#ffe1da', surface: '#fff8f5', accent: '#c96f97', line: '#f3c4c4' },
  { id: 'minimalart', name: 'ミニマルアート', sub: 'Minimal Art', bg: '#f2eee6', surface: '#fffdf8', accent: '#252525', line: '#ddd5c8' },
  { id: 'editorial', name: 'エディトリアル', sub: 'Editorial', bg: '#f6f6f3', surface: '#ffffff', accent: '#ae2949', line: '#d5d5cf' },
  { id: 'harbor', name: 'ハーバー', sub: 'Harbor', bg: '#eaf2ef', surface: '#fcfefd', accent: '#176b56', line: '#bed4cc' },
  { id: 'atelier', name: 'アトリエ', sub: 'Atelier', bg: '#f1f1f1', surface: '#ffffff', accent: '#f2cf45', line: '#292929' },
];
const toggleAnimals = { bird: '小鳥', squirrel: 'リス', sheep: 'ひつじ', poodle: 'トイプードル', sky: '太陽と月', mono: '白黒すりガラス', match: 'テーマ連動' };
const ROTATION_INTERVALS = {
  '3': '3時間ごと', '6': '6時間ごと', '12': '12時間ごと', '24': '24時間ごと',
  day: '毎日 0時', threeDays: '3日ごと 0時',
};
function paletteAt(settings, now = Date.now()) {
  const base = settings.palette || '';
  const r = settings.paletteRotation;
  if (!r || !Object.hasOwn(ROTATION_INTERVALS, r.interval) || !Number.isFinite(r.start) || !Array.isArray(r.ids)) return { id: base };
  const ids = r.ids.filter(id => PALETTES.some(p => p.id === id));
  if (!ids.length) return { id: base };
  let steps, next;
  if (r.interval === 'day' || r.interval === 'threeDays') {
    const span = r.interval === 'day' ? 1 : 3;
    const start = new Date(r.start);
    const localDay = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    steps = Math.max(0, Math.floor((localDay(new Date(now)) - localDay(start)) / (span * 86400000)));
    next = new Date(start.getFullYear(), start.getMonth(), start.getDate() + (steps + 1) * span).getTime();
  } else {
    const period = Number(r.interval) * 3600000;
    steps = Math.max(0, Math.floor((now - r.start) / period));
    next = r.start + (steps + 1) * period;
  }
  return { id: ids[(Math.max(0, ids.indexOf(base)) + steps) % ids.length], next };
}
function currentPalette(settings = db.settings) {
  return paletteAt(settings).id;
}
function selectedSwitch(settings) {
  if (Object.hasOwn(toggleAnimals, settings.toggleAnimal)) return settings.toggleAnimal;
  return PALETTES.some(p => p.id === currentPalette(settings) && p.glass) ? 'bird' : 'mono';
}
function syncToggleAnimals() {
  const toggle = $('#theme-toggle');
  const selected = selectedSwitch(db.settings);
  toggle.dataset.animal = selected;
  $('#ledger-theme').dataset.animal = selected;
  for (const preview of document.querySelectorAll('#toggle-animals .eclipse-toggle')) {
    preview.dataset.mode = toggle.dataset.mode;
    preview.parentElement.setAttribute('aria-pressed', String(preview.dataset.animal === selected));
  }
}
for (const [id, name] of Object.entries(toggleAnimals)) {
  const choice = el('button', 'animal-choice');
  choice.type = 'button';
  const preview = el('span', 'eclipse-toggle');
  preview.dataset.animal = id;
  preview.setAttribute('aria-hidden', 'true');
  for (const child of $('#theme-toggle').children) preview.append(child.cloneNode(true));
  choice.append(preview, el('span', 'animal-name', name));
  choice.addEventListener('click', () => {
    db.settings.toggleAnimal = id;
    syncToggleAnimals();
    save();
  });
  $('#toggle-animals').append(choice);
}
let paletteTimer;
function refreshRotation() {
  applyPalette();
  if ($('#wardrobe')?.open) {
    renderPaletteGrid();
    $('#wardrobe').dispatchEvent(new Event('designrefresh'));
  }
}
function applyPalette() {
  clearTimeout(paletteTimer);
  const state = paletteAt(db.settings);
  const p = state.id;
  if (state.next) paletteTimer = setTimeout(refreshRotation, Math.min(2147483647, Math.max(50, state.next - Date.now())));
  const palette = PALETTES.find(item => item.id === (p || ''));
  document.documentElement.toggleAttribute('data-glass', !!palette?.glass);
  const material = db.settings.cardMaterial;
  document.documentElement.dataset.cardMaterial = ['formal', 'glass'].includes(material) ? material : p === 'waterglass' ? 'glass' : 'auto';
  const nav = db.settings.navStyle;
  document.documentElement.dataset.nav = ['glass','formal','line'].includes(nav) ? nav : palette?.glass ? 'glass' : 'formal';
  const root = document.documentElement;
  SystemPalettes.paint(root,palette);
  applyStyle();
  root.toggleAttribute('data-starlight', !!palette?.stars);
  root.toggleAttribute('data-illustration', !!palette?.image || !!palette?.stars);
  for (const [key, value] of Object.entries({
    'theme-material': palette?.stars ? palette.preview : palette?.image, 'palette-bg-light': palette?.bg,
    'palette-bg-dark': palette?.night, 'palette-accent-light': palette?.accent,
    'palette-accent-dark': palette?.moonlight,
  })) {
    if (palette?.image || palette?.stars) root.style.setProperty('--' + key, value);
    else root.style.removeProperty('--' + key);
  }
  root.toggleAttribute('data-photo', !!palette?.stars || !!palette?.image || ['collage', 'gallery', 'aquarium', 'woodland', 'cosmos'].includes(p));
  document.documentElement.style.setProperty('--design-tint', palette?.accent || ACCENTS.green.light);
  syncToggleAnimals();
  document.dispatchEvent(new Event('naviconschange'));
  if (!p || p === 'default') delete document.documentElement.dataset.palette;
  else document.documentElement.dataset.palette = p;
  applyAccent(); // 既定アクセント時はテーマ側の色を活かす（上書きを外す）
  applyThemeColor();
}

/* iPhoneのPWAでは、ステータスバーの帯がこの色で塗られる。画面の一番上の色と合わせる。
   背景にグラデーションを敷くテーマは --tc-bg と上端の色が違うので、そのぶんだけ別に持つ。 */
const PALETTE_TOP = {
  candy: { light: '#fdf4ff', dark: '#241d2e' },
  aurora: { light: '#e6eaff', dark: '#0b0f2b' },
  skyglass: { light: '#dff4ff', dark: '#08172c' },
  nightsea: { light: '#eef0f3', dark: '#13151c' },
  botanical: { light: '#f4f0e4', dark: '#172116' },
  sunsetglass: { light: '#ffe1da', dark: '#241628' },
  minimalart: { light: '#f2eee6', dark: '#181716' },
};
// タイマー各デザインの、画面いちばん上あたりの色
const TIMER_TOP = {
  ...SystemTimers.top,
  polaris: '#050a14', petal: '#200d1b', ember: '#041e1c',
  bubbles: '#c9e2ff', koi: '#102f39', signal: '#1c1d20', pudding: '#fff0d7',
  cosmos: '#17131f', woodland: '#152a20',
  neon: '#1b0f2b', sand: '#fbf6ee', metro: '#f3f6fc', liquid: '#f2fbff', turntable: '#25221e', bloom: '#f6fbf3',
  night: '#07122d', onsen: '#f7f2ea', forest: '#eef7ed', aquarium: '#082d32',
};
function screenTopColor() {
  const pal = currentPalette();
  const dark = effectiveDark();
  if (pal && PALETTE_TOP[pal]) return PALETTE_TOP[pal][dark ? 'dark' : 'light'];
  const v = getComputedStyle(document.documentElement).getPropertyValue('--tc-bg').trim();
  return v || (dark ? '#1e252d' : '#edf1f5');
}
function applyThemeColor(override) {
  const focus = document.getElementById('focus');
  const timerOpen = Boolean(focus && !focus.hidden); // 開いている最中にテーマを変えても戻らないように
  const style = db.running?.mode === 'countup' ? '' : timerStyleId();
  const pick = override || (timerOpen ? (TIMER_TOP[style] || screenTopColor()) : null);
  const color = pick || screenTopColor();
  const m = document.getElementById('tc-theme-color');
  if (m) m.setAttribute('content', color); // Android/Chrome向け
  // iPhoneのホーム画面アプリはこの meta を見ない。ステータスバーの帯は <html> の背景色（canvas）で
  // 塗られるので、ふだんはCSS（var(--tc-bg)）に任せ、タイマー画面のあいだだけ上書きする
  document.documentElement.style.backgroundColor = pick || '';
}
function applyZoomLock() { // 固定=ピンチ/入力フォーカス時の勝手なズームを止める
  const vp = document.getElementById('tc-viewport');
  if (!vp) return;
  const locked = db.settings.zoomLock !== false;
  vp.setAttribute('content', locked
    ? 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover'
    : 'width=device-width, initial-scale=1, viewport-fit=cover');
}
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { applyAccent(); updateThemeToggle(); applyThemeColor(); });

/* ========== undo toast ========== */

let toastTimer = null;
let undoAction = null;
function flashToast(text) { // 取り消し不要のお知らせ
  $('#toast-text').textContent = text;
  $('#toast-undo').hidden = true;
  $('#toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 4000);
}
function showUndoToast(text, onUndo) {
  $('#toast-undo').hidden = false;
  $('#toast-text').textContent = text;
  undoAction = onUndo;
  $('#toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, UNDO_TOAST_MS);
}
function hideToast() {
  $('#toast').hidden = true;
  undoAction = null;
  clearTimeout(toastTimer);
}
$('#toast-undo').addEventListener('click', () => {
  if (undoAction) undoAction();
  hideToast();
});

/* ========== swipe（左スライドで編集／削除） ========== */

let openSwipeEl = null;
function closeOpenSwipe() {
  if (!openSwipeEl) return;
  openSwipeEl.querySelector('.swipe-content').style.transform = '';
  openSwipeEl.style.removeProperty('--swipe-reveal');
  openSwipeEl = null;
}
function makeSwipe(item, { onEdit, onDelete }) {
  const wrap = el('div', 'swipe');
  const actions = el('div', 'swipe-actions');
  const editBtn = el('button', 'swipe-act edit');
  editBtn.type = 'button';
  editBtn.innerHTML = `${ICONS.pencil}<span>編集</span>`;
  editBtn.addEventListener('click', () => { closeOpenSwipe(); onEdit(); });
  const delBtn = el('button', 'swipe-act del');
  delBtn.type = 'button';
  delBtn.innerHTML = `${ICONS.trash}<span>削除</span>`;
  delBtn.addEventListener('click', () => { closeOpenSwipe(); onDelete(); });
  actions.append(editBtn, delBtn);

  const content = el('div', 'swipe-content');
  content.append(item);
  wrap.append(actions, content);

  let startX = 0;
  let startY = 0;
  let base = 0;
  let dragging = false;
  let horizontal = false;

  content.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    startX = e.clientX;
    startY = e.clientY;
    base = openSwipeEl === wrap ? -SWIPE_OPEN_PX : 0;
    dragging = true;
    horizontal = false;
    if (openSwipeEl && openSwipeEl !== wrap) closeOpenSwipe();
  });
  content.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (!horizontal) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return; // 縦スクロールを優先
      horizontal = true;
      content.setPointerCapture(e.pointerId);
      content.style.transition = 'none';
      actions.style.transition = 'none';
    }
    const x = Math.min(0, Math.max(-SWIPE_OPEN_PX - 24, base + dx));
    wrap.style.setProperty('--swipe-reveal', -x + 'px');
    content.style.transform = `translateX(${x}px)`;
  });
  const finish = (e) => {
    if (!dragging) return;
    dragging = false;
    if (!horizontal) return;
    content.style.transition = '';
    const dx = e.clientX - startX;
    const open = base + dx < -SWIPE_OPEN_PX / 2;
    actions.style.transition = '';
    wrap.style.setProperty('--swipe-reveal', open ? SWIPE_OPEN_PX + 'px' : '0px');
    content.style.transform = open ? `translateX(${-SWIPE_OPEN_PX}px)` : '';
    openSwipeEl = open ? wrap : (openSwipeEl === wrap ? null : openSwipeEl);
    content.dataset.suppressClick = '1'; // スワイプ直後の誤タップを防ぐ
    setTimeout(() => { delete content.dataset.suppressClick; }, 80);
  };
  content.addEventListener('pointerup', finish);
  content.addEventListener('pointercancel', finish);
  content.addEventListener('click', (e) => {
    if (content.dataset.suppressClick) { e.stopPropagation(); return; }
    if (openSwipeEl === wrap) { closeOpenSwipe(); e.stopPropagation(); }
  }, true);

  return wrap;
}

/* ========== item operations ========== */

// タイマーで実行したタスクを完了した時、実際に動かした時間に忠実に時刻を記録
// 終了＝完了した実時刻、開始＝タイマーを始めた実時刻（どちらも最寄りの5分に丸め）、
// タイマー時間＝その差（超過ぶんも自然に反映）。既に時刻が入っていても上書きする（繰り返しは日別に独立）
function autoFillTimerTime(t, key, r) {
  if (!r) return;
  const now = Date.now();
  const startedAt = r.startedAt || (r.endAt ? r.endAt - r.totalMs : now - (r.totalMs || 0));
  const round5 = (ms) => {
    const d = new Date(ms);
    const m = d.getHours() * 60 + Math.round(d.getMinutes() / 5) * 5;
    return Math.max(0, Math.min(1439, m));
  };
  const endMin = round5(now);
  let startMin = round5(startedAt);
  if (startMin >= endMin) startMin = Math.max(0, endMin - 5); // 最低5分は確保
  // カウントする時間は「実際にかかった時間」を5分単位で四捨五入（例: 22分→20分 / 23分→25分）。
  // 途中の「＋1分」や、時間を過ぎてから完了した分もそのまま含まれる。
  const dur = Math.max(5, Math.round(Math.max(0, (now - startedAt) / 60000) / 5) * 5);
  const perDay = Boolean(t.repeat);
  setPerDayField(t, 'time', 'timeDates', key, tgMinToStr(startMin), perDay);
  setPerDayField(t, 'timeEnd', 'timeEndDates', key, tgMinToStr(endMin), perDay);
  setPerDayField(t, 'minutes', 'minutesDates', key, dur, perDay); // タイマー時間も実績に
}

function toggleItem(it) {
  if (sharedBlocked(it.ref.calendarId)) return;
  const t = it.ref;
  if (t.repeat) {
    t.doneDates = t.doneDates || {};
    if (t.doneDates[it.key]) delete t.doneDates[it.key];
    else t.doneDates[it.key] = Date.now();
  } else {
    t.done = !t.done;
    t.doneAt = t.done ? Date.now() : null;
  }
  // タイマー実行中／実行済みのタスクを完了にしたら時刻を自動記録
  if (taskDoneOn(t, it.key) && db.running && db.running.taskId === t.id && db.running.dateKey === it.key) {
    autoFillTimerTime(t, it.key, db.running);
  }
  ui.justToggledId = taskDoneOn(t, it.key) ? it.id : null;
  save();
  renderAll();
  ui.justToggledId = null;
}

function deleteItem(it) {
  if (sharedBlocked(it.ref.calendarId)) return;
  if (it.ref.repeat) { // 繰り返し（タスク・予定とも）は「この回のみ／すべて」を選ぶ
    ui.confirmTarget = it;
    $('#confirm-name').textContent = `「${it.title}」（${REPEAT_LABEL[it.ref.repeat]}）`;
    $('#confirm-scrim').hidden = false;
    return;
  }
  const arr = it.kind === 'event' ? db.events : db.tasks;
  const index = arr.indexOf(it.ref);
  const gcalId = it.ref.gcalId || null; // 予定・タスクどちらもGoogleに出していれば消す
  arr.splice(index, 1);
  save(); renderAll();
  if (gcalId) gcalDeleteEvent(gcalId); // Google側からも削除（元に戻すと再作成される）
  showUndoToast(`「${it.title}」を削除しました`, () => {
    arr.splice(Math.min(index, arr.length), 0, it.ref);
    if (gcalId && it.ref.pushGoogle && gcalCanWrite()) { delete it.ref.gcalId; gcalSyncEvent(it.ref, it.ref.date, false); }
    save(); renderAll();
  });
}

$('#del-one').addEventListener('click', () => {
  const it = ui.confirmTarget;
  closeConfirm();
  if (!it) return;
  it.ref.exDates = it.ref.exDates || [];
  it.ref.exDates.push(it.key);
  save(); renderAll();
  showUndoToast('この回のみ削除しました', () => {
    it.ref.exDates = it.ref.exDates.filter((k) => k !== it.key);
    save(); renderAll();
  });
});
$('#del-all').addEventListener('click', () => {
  const it = ui.confirmTarget;
  closeConfirm();
  if (!it) return;
  const arr = it.kind === 'event' ? db.events : db.tasks;
  const index = arr.indexOf(it.ref);
  arr.splice(index, 1);
  save(); renderAll();
  showUndoToast(`「${it.title}」の繰り返しを削除しました`, () => {
    arr.splice(Math.min(index, arr.length), 0, it.ref);
    save(); renderAll();
  });
});
$('#del-cancel').addEventListener('click', closeConfirm);
function closeConfirm() {
  $('#confirm-scrim').hidden = true;
  ui.confirmTarget = null;
}
$('#confirm-scrim').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeConfirm(); });

/* ========== item card ========== */

function checkButton(it) {
  const btn = el('button', 'check');
  btn.type = 'button';
  btn.setAttribute('role', 'checkbox');
  btn.setAttribute('aria-checked', String(it.done));
  btn.setAttribute('aria-label', it.done ? `「${it.title}」を未完了に戻す` : `「${it.title}」を完了にする`);
  btn.innerHTML = ICONS.check;
  if (it.id === ui.justToggledId) btn.classList.add('pop');
  btn.addEventListener('click', (e) => { e.stopPropagation(); toggleItem(it); });
  return btn;
}

function buildItemCard(it, { compact = false, showTime = false } = {}) {
  const card = el('div', `item is-${it.kind}${it.done ? ' is-done' : ''}${ui.selectedItemId === it.id ? ' is-selected' : ''}${compact ? ' is-compact' : ''}`);
  if (it.id === ui.justAddedId) card.classList.add('rise');

  if (it.kind === 'task') {
    card.append(checkButton(it));
  } else {
    const mark = el('span', 'event-mark');
    mark.innerHTML = ICONS.calendar;
    card.append(mark);
  }

  const main = el('div', 'item-main');
  main.append(el('span', 'item-title', it.title));
  if (it.kind === 'event' && it.ref.endDate && it.ref.endDate > it.ref.date) { // 複数日予定は期間を表示
    const s = fromKey(it.ref.date);
    const e2 = fromKey(it.ref.endDate);
    const range = el('span', 'item-span');
    range.innerHTML = ICONS.calendar;
    range.append(` ${s.getMonth() + 1}/${s.getDate()}〜${e2.getMonth() + 1}/${e2.getDate()}`);
    main.append(range);
  }
  const memo = memoFor(it);
  if (memo && !compact) main.append(el('span', 'item-memo', memo));
  const place = placeOn(it.ref, it.key);
  if (!compact && (it.kind === 'event' || it.kind === 'task') && (place || (it.kind === 'event' && it.time && it.timeEnd))) {
    const meta = el('span', 'item-meta'); // 時間・どこで（誰とは右側の人タグで表示）
    if (it.time && it.timeEnd) {
      const tm = el('span', 'meta-bit mono');
      tm.innerHTML = ICONS.clock;
      tm.append(` ${it.time}〜${it.timeEnd}`);
      meta.append(tm);
    }
    if (place) {
      const pl = el('span', 'meta-bit');
      pl.innerHTML = ICONS.mapPin;
      pl.append(` ${place}`);
      meta.append(pl);
    }
    main.append(meta);
  }
  // 詳細（サブ項目）: 大タスクの中身をチェックリストで表示。タップで完了を切り替え
  const cardSubs = subsFor(it.ref, it.key);
  if (!compact && cardSubs.length) {
    const subsEl = el('div', 'item-subs');
    cardSubs.forEach((s, idx) => {
      const row = el('button', `item-sub${s.done ? ' is-done' : ''}`);
      row.type = 'button';
      const box = el('span', 'item-sub-box');
      if (s.done) box.innerHTML = ICONS.check;
      row.append(box, el('span', 'item-sub-title', s.title));
      row.addEventListener('click', (e) => { // チェックはその日の分だけ
        e.stopPropagation();
        const next = subsFor(it.ref, it.key).map((x, i) => (i === idx ? { ...x, done: !x.done } : { ...x }));
        setSubsFor(it.ref, it.key, next);
        save(); renderAll();
      });
      subsEl.append(row);
    });
    main.append(subsEl);
  }
  card.append(main);

  const ownColor = itemColor(it);
  if (ownColor) { // 自分の色 or ルーティン色のタグ
    const dot = el('span', 'routine-dot');
    dot.style.background = ownColor;
    card.append(dot);
  }
  if (it.kind === 'event' && !compact) card.append(el('span', 'chip', '予定')); // compactでは左のカレンダーアイコンで予定と分かるので省略（タイトルの幅を確保）
  if (it.kind === 'gcal') card.append(el('span', 'chip', 'Google'));
  if ((it.ref.who || []).length) { // 「誰と」の人タグ（月の日付下リスト等のcompactでも出す。長い場合は省略＝レイアウトを崩さない）
    const names = it.ref.who;
    const c = el('span', 'chip chip-who');
    c.innerHTML = ICONS.users;
    c.append(el('span', 'chip-who-name', names.length > 1 ? `${names[0]} 他${names.length - 1}` : names[0]));
    c.title = names.join('、');
    card.append(c);
  }
  if (showTime && it.time) {
    const c = el('span', 'chip mono');
    c.innerHTML = ICONS.clock;
    c.append(` ${it.time}${it.timeEnd ? `〜${it.timeEnd}` : ''}`);
    card.append(c);
  }
  if (it.repeat) {
    const c = el('span', 'chip');
    c.innerHTML = ICONS.repeat;
    c.append(` ${REPEAT_LABEL[it.repeat]}`);
    card.append(c);
  }
  if (it.minutes && !compact) {
    const c = el('span', 'chip mono');
    c.innerHTML = ICONS.clock;
    c.append(` ${it.minutes}分`);
    card.append(c);
  }
  if (it.kind === 'task' && !it.done) {
    const play = el('button', 'play-btn');
    play.type = 'button';
    play.setAttribute('aria-label', `「${it.title}」のタイマーを開始`);
    play.innerHTML = ICONS.play;
    play.addEventListener('click', (e) => { e.stopPropagation(); it.minutes ? startTimer(it) : chooseTaskTimer(it); });
    card.append(play);
  }

  // タップで詳細（読み取り）を開く。編集は詳細のペンボタンから
  card.addEventListener('click', () => openDetail(it));

  if (it.kind === 'gcal') return card; // Googleの予定は読み取り専用（スワイプ編集なし）

  return makeSwipe(card, {
    onEdit: () => openSheet('edit', { item: it }),
    onDelete: () => deleteItem(it),
  });
}

/* ========== screens & navigation ========== */

function setScreen(screen) {
  if (screen === 'settings' && ui.screen !== 'settings') ui.prevScreen = ui.screen;
  if (screen !== 'settings') $('.notion-connection')?.removeAttribute('open');
  ui.screen = screen;
  renderAll();
}

document.querySelectorAll('[data-goto="settings"]').forEach((b) => b.addEventListener('click', () => setScreen('settings')));
$('#settings-back').addEventListener('click', () => setScreen(ui.prevScreen));
$('#bottomnav').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-nav]');
  if (!btn) return;
  const nav = btn.dataset.nav;
  if (nav === 'today') { ui.view = 'day'; ui.cursor = new Date(); setScreen('cal'); }
  if (nav === 'calendar') { ui.view = 'month'; ui.selectedKey = ui.selectedKey || todayKey(); setScreen('cal'); }
  if (nav === 'insights') { ui.insightsOffset = 0; setScreen('insights'); }
  if (nav === 'anniv') setScreen('anniv');
  if (nav === 'people') setScreen('peoplebook');
  if (nav === 'tasks') setScreen('tasklist');
  if (nav === 'routines') setScreen('routines');
  if (nav === 'ledger') setScreen('ledger');
  if (nav === 'memories') setScreen('memories');
});

document.querySelectorAll('.seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => { ui.view = btn.dataset.view; renderAll(); });
});
$('#nav-prev').addEventListener('click', () => navigate(-1));
$('#nav-next').addEventListener('click', () => navigate(1));
$('#nav-today').addEventListener('click', () => {
  ui.cursor = new Date();
  ui.selectedKey = todayKey();
  renderAll();
});
// カレンダー本体の横スワイプで前後へ。はみ出さないよう本体だけを指に追従させ、離したら新しい内容をスッと差し替える
(() => {
  const body = $('#cal-body');
  let sx = 0;
  let sy = 0;
  let active = false;
  let horiz = null;    // 横ジェスチャーと確定したか（縦スクロールとの取り合い防止）

  const reset = () => { body.style.transition = 'transform .16s ease, opacity .16s ease'; body.style.transform = ''; body.style.opacity = ''; };
  const editing = () => document.activeElement?.matches('input, textarea, select, [contenteditable]:not([contenteditable="false"])') || !window.getSelection()?.isCollapsed;
  const cancel = () => { active = false; horiz = null; reset(); };
  document.addEventListener('selectionchange', () => { if (active && editing()) cancel(); });
  body.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1 || editing() || e.target.closest('.swipe, .tg-draft, .tg-handle, .daylog-card, input, textarea, select, button, a, label, [contenteditable]')) { cancel(); return; }
    active = true;
    horiz = null;
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
  }, { passive: true });
  body.addEventListener('touchmove', (e) => {
    if (!active) return;
    if (e.touches.length !== 1 || editing()) { cancel(); return; }
    const dx = e.touches[0].clientX - sx;
    const dy = e.touches[0].clientY - sy;
    if (horiz === null && (Math.abs(dx) > 14 || Math.abs(dy) > 14)) horiz = Math.abs(dx) > Math.abs(dy) * 1.4;
    if (horiz) {
      body.style.transition = 'none';
      body.style.transform = `translateX(${dx * 0.5}px)`; // 追従（減衰つき・はみ出さない）
      body.style.opacity = String(Math.max(0.5, 1 - Math.abs(dx) / 900));
    }
  }, { passive: true });
  body.addEventListener('touchend', (e) => {
    if (!active) return;
    if (editing() || e.touches.length) { cancel(); return; }
    active = false;
    if (!horiz) return;
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) < 55) { reset(); return; } // 戻す
    const dir = dx < 0 ? 1 : -1;
    navigate(dir); // 新しい日付で再描画
    body.style.transition = 'none'; // 反対側から短くスライドイン
    body.style.transform = `translateX(${dir * 34}px)`;
    body.style.opacity = '0.4';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      body.style.transition = 'transform .2s ease-out, opacity .2s ease-out';
      body.style.transform = '';
      body.style.opacity = '';
    }));
  }, { passive: true });
  body.addEventListener('touchcancel', () => { if (active) { active = false; reset(); } });
})();

// ビューに応じて cursor を dir ぶんずらした Date を返す（副作用なし）
function shiftedCursor(dir) {
  const c = ui.cursor;
  if (ui.view === 'day') return addDays(c, dir);
  if (ui.view === 'grid') return addDays(c, dir * ui.gridDays);
  if (ui.view === 'week') return addDays(c, dir * 7);
  if (ui.view === 'year') return new Date(c.getFullYear() + dir, 0, 1);
  return new Date(c.getFullYear(), c.getMonth() + dir, 1);
}

function navigate(dir) {
  ui.cursor = shiftedCursor(dir);
  if (ui.view === 'month') ui.selectedKey = toKey(ui.cursor);
  renderAll();
}

/* ========== rendering ========== */

function renderAll() {
  window.TaskareBuddy?.controller?.identity();
  applyVisibility();
  $('#scr-cal').hidden = ui.screen !== 'cal';
  $('#scr-insights').hidden = ui.screen !== 'insights';
  $('#scr-settings').hidden = ui.screen !== 'settings';
  $('#scr-routines').hidden = ui.screen !== 'routines';
  $('#scr-anniv').hidden = ui.screen !== 'anniv';
  $('#scr-tasklist').hidden = ui.screen !== 'tasklist';
  $('#scr-help').hidden = ui.screen !== 'help';
  $('#scr-person').hidden = ui.screen !== 'person';
  $('#scr-peoplebook').hidden = ui.screen !== 'peoplebook';
  $('#scr-origin').hidden = ui.screen !== 'origin';
  $('#scr-ledger').hidden = ui.screen !== 'ledger';
  $('#scr-memories').hidden = ui.screen !== 'memories';
  $('#fab').hidden = ui.screen === 'ledger' || ui.screen === 'settings' || ui.screen === 'routines' || ui.screen === 'anniv' || ui.screen === 'help' || ui.screen === 'person' || ui.screen === 'peoplebook' || ui.screen === 'memories' || ui.screen === 'origin';

  const streak = String(streakDays());
  $('#chip-streak').textContent = streak;
  $('#chip-streak2').textContent = streak;

  document.querySelectorAll('#bottomnav button').forEach((b) => {
    const nav = b.dataset.nav;
    const active = (nav === 'today' && ui.screen === 'cal' && ui.view === 'day')
      || (nav === 'calendar' && ui.screen === 'cal' && ui.view !== 'day')
      || (nav === 'insights' && ui.screen === 'insights')
      || (nav === 'anniv' && ui.screen === 'anniv')
      || (nav === 'people' && ui.screen === 'peoplebook')
      || (nav === 'tasks' && ui.screen === 'tasklist')
      || (nav === 'routines' && ui.screen === 'routines')
      || (nav === 'ledger' && ui.screen === 'ledger')
      || (nav === 'memories' && ui.screen === 'memories');
    b.classList.toggle('is-active', active);
  });

  if (ui.screen === 'anniv') renderAnniv();
  if (ui.screen === 'cal') renderCal();
  if (ui.screen === 'insights') renderInsights();
  if (ui.screen === 'settings') renderSettings();
  if (ui.screen === 'routines') renderRoutines();
  if (ui.screen === 'tasklist') renderTaskList();
  if (ui.screen === 'help') { renderHelpChips(); renderHelp(($('#help-search') && $('#help-search').value) || ''); }
  if (ui.screen === 'person') renderPerson();
  if (ui.screen === 'peoplebook') renderPeopleBook();
  if (ui.screen === 'origin') renderOrigin();
  if (ui.screen === 'ledger') TaskareLedger.render();
  if (ui.screen === 'memories') renderMemories();
}

function streakDays() {
  const doneKeys = new Set();
  for (const t of db.tasks) {
    if (t.repeat) Object.keys(t.doneDates || {}).forEach((k) => doneKeys.add(k));
    else if (t.done) doneKeys.add(t.date);
  }
  let d = new Date();
  if (!doneKeys.has(toKey(d))) d = addDays(d, -1);
  let n = 0;
  while (doneKeys.has(toKey(d))) { n += 1; d = addDays(d, -1); }
  return n;
}

function goalKey() {
  const c = ui.cursor;
  if (ui.view === 'day') return `d:${toKey(c)}`;
  if (ui.view === 'grid') return ui.gridDays === 1 ? `d:${toKey(c)}` : `w:${toKey(startOfWeekMon(c))}`;
  if (ui.view === 'week') return `w:${toKey(startOfWeekMon(c))}`;
  if (ui.view === 'month') return `m:${c.getFullYear()}-${String(c.getMonth() + 1).padStart(2, '0')}`;
  return `y:${c.getFullYear()}`;
}
const GOAL_PLACEHOLDER = { day: '今日の目標を書く…', week: '今週の目標を書く…', grid: '目標を書く…', month: '今月の目標を書く…', year: '今年の目標を書く…' };

$('#goal-line').addEventListener('click', () => {
  const line = $('#goal-line');
  if (line.dataset.editing) return;
  const k = goalKey();
  line.dataset.editing = '1';
  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = 60;
  input.className = 'goal-input';
  input.value = db.goals[k] || '';
  input.placeholder = GOAL_PLACEHOLDER[ui.view];
  line.textContent = '';
  line.classList.remove('is-empty');
  line.append(input);
  input.focus();
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
  input.addEventListener('blur', () => {
    const v = input.value.trim();
    if (v) db.goals[k] = v; else delete db.goals[k];
    save();
    delete line.dataset.editing;
    renderAll();
  });
});

for (const child of $('#theme-toggle').children) $('#ledger-theme').append(child.cloneNode(true));
for (const btn of [$('#theme-toggle'),$('#ledger-theme')]) btn.addEventListener('click', () => {
  if (btn.dataset.held) { delete btn.dataset.held; return; }
  const next = effectiveDark() ? 'light' : 'dark';
  btn.dataset.direction = next;
  btn.classList.remove('is-eclipsing');
  void btn.offsetWidth;
  btn.classList.add('is-eclipsing');
  db.settings.theme = next;
  applyTheme();
  save();
  syncThemeSeg();
  flashToast(`テーマ: ${THEME_LABEL[next]}`);
  window.setTimeout(() => btn.classList.remove('is-eclipsing'), 520);
});
// 設定画面のテーマ選択ボタンの選択状態を、ヘッダー切替と同期
function syncThemeSeg() {
  document.querySelectorAll('#theme-seg button').forEach((b) => {
    if (b.dataset.themeOpt) b.classList.toggle('is-active', b.dataset.themeOpt === (db.settings.theme || 'auto'));
  });
}

function renderCal() {
  document.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.view === ui.view));
  const c = ui.cursor;
  const eyebrow = $('#cal-eyebrow');
  const title = $('#cal-title-text');
  if (ui.view === 'day') eyebrow.dataset.short = toKey(c) === todayKey() ? 'Today' : WD_EN[c.getDay()]+' · '+(c.getMonth()+1)+'/'+c.getDate();
  else if (ui.view === 'month') eyebrow.dataset.short = MONTH_EN[c.getMonth()].slice(0,3)+' '+c.getFullYear();
  else delete eyebrow.dataset.short;
  if (ui.view === 'year') {
    eyebrow.textContent = `YEAR ${c.getFullYear()}`;
    title.textContent = `${c.getFullYear()}年`;
  } else if (ui.view === 'day') {
    const isToday = toKey(c) === todayKey();
    eyebrow.textContent = `${WD_EN[c.getDay()]} · ${MONTH_EN[c.getMonth()]} ${c.getDate()}${isToday ? ' · TODAY' : ''}`;
    title.textContent = `${c.getMonth() + 1}月${c.getDate()}日（${WD_JA[c.getDay()]}）`;
  } else if (ui.view === 'grid') {
    const s = gridStart();
    const e2 = addDays(s, ui.gridDays - 1);
    if (ui.gridDays === 1) {
      eyebrow.textContent = `${WD_EN[s.getDay()]} · ${MONTH_EN[s.getMonth()]} ${s.getDate()}`;
      title.textContent = `${s.getMonth() + 1}月${s.getDate()}日（${WD_JA[s.getDay()]}）`;
    } else {
      $('#cal-title').classList.add('small');
      eyebrow.textContent = `${MONTH_EN[s.getMonth()].slice(0, 3)} ${s.getDate()} — ${MONTH_EN[e2.getMonth()].slice(0, 3)} ${e2.getDate()}`;
      title.textContent = s.getMonth() === e2.getMonth()
        ? `${s.getMonth() + 1}月${s.getDate()}日〜${e2.getDate()}日`
        : `${s.getMonth() + 1}月${s.getDate()}日〜${e2.getMonth() + 1}月${e2.getDate()}日`;
    }
  } else if (ui.view === 'week') {
    const s = startOfWeekMon(c);
    $('#cal-title').classList.add('small'); // 「7月27日〜8月2日」が変な位置で折り返さないように
    const e2 = addDays(s, 6);
    eyebrow.textContent = s.getMonth() === e2.getMonth()
      ? `${MONTH_EN[s.getMonth()]} ${s.getDate()} — ${e2.getDate()}`
      : `${MONTH_EN[s.getMonth()].slice(0, 3)} ${s.getDate()} — ${MONTH_EN[e2.getMonth()].slice(0, 3)} ${e2.getDate()}`;
    title.textContent = s.getMonth() === e2.getMonth()
      ? `${s.getMonth() + 1}月${s.getDate()}日〜${e2.getDate()}日`
      : `${s.getMonth() + 1}月${s.getDate()}日〜${e2.getMonth() + 1}月${e2.getDate()}日`;
  } else {
    eyebrow.textContent = `${MONTH_EN[c.getMonth()]} ${c.getFullYear()}`;
    title.textContent = `${c.getFullYear()}年${c.getMonth() + 1}月`;
  }

  if (ui.view !== 'week' && !(ui.view === 'grid' && ui.gridDays > 1)) $('#cal-title').classList.remove('small');
  const tidyBtn = $('#tidy-open'); // 「整理」は今日の「日」ビューだけ（画面を縦に伸ばさない場所に置く）
  $('#month-select').hidden = ui.view !== 'month' || !!ui.schedMode;
  if (tidyBtn) tidyBtn.hidden = !(ui.view === 'day' && toKey(ui.cursor) === todayKey());

  const goalLine = $('#goal-line');
  if (!goalLine.dataset.editing) {
    const g = db.goals[goalKey()];
    goalLine.textContent = g || GOAL_PLACEHOLDER[ui.view];
    goalLine.classList.toggle('is-empty', !g);
  }
  const body = $('#cal-body');
  tgPrevScrollY = window.scrollY; // 再描画で一瞬ページが縮んでも見ていた位置へ戻せるように
  body.textContent = '';
  openSwipeEl = null;

  // マイカレンダーのフィルタチップ（TimeTree風）
  if (db.calendars.length > 1 || db.routines.length || db.sharedJoined.length || gcalConnected()) {
    const chips = el('div', 'cal-chips');
    const f = db.settings.calendarFilter;
    const mkChip = (id, name, on, color) => {
      const b = el('button', `cal-chip${on ? ' is-on' : ''}`);
      b.type = 'button';
      const d = el('span', 'ccdot');
      if (on && color) d.style.background = color;
      b.append(d, name);
      b.addEventListener('click', () => toggleFilter(id));
      return b;
    };
    chips.append(mkChip('all', 'すべて', f === 'all'));
    const dark = effectiveDark();
    for (const cal of db.calendars) {
      chips.append(mkChip(cal.id, cal.name, f === 'all' || f.includes(cal.id), (ACCENTS[cal.color] || ACCENTS.green)[dark ? 'dark' : 'light']));
    }
    for (const code of db.sharedJoined) {
      const c = db.sharedCache[code];
      chips.append(mkChip(SH_PREFIX + code, `${(c && c.title) || code}（共有）`, f === 'all' || f.includes(SH_PREFIX + code), (ACCENTS[(c && c.color) || 'blue'] || ACCENTS.blue)[dark ? 'dark' : 'light']));
    }
    if (db.routines.length) chips.append(mkChip('routine', 'ルーティン', f === 'all' || f.includes('routine')));
    if (gcalConnected()) chips.append(mkChip('gcal', 'Googleカレンダー', f === 'all' || f.includes('gcal'), (ACCENTS.blue || ACCENTS.green)[dark ? 'dark' : 'light']));
    body.append(chips);
  }
  if (ui.view !== 'grid' && ui.schedMode) { ui.schedMode = false; ui.schedSlots = []; ui.schedEditCode = null; } // 時間割を離れたら調整モード終了
  if (ui.view === 'day') renderDay(body);
  if (ui.view === 'grid') renderGrid(body);
  if (ui.view === 'week') renderWeek(body);
  if (ui.view === 'month') renderMonth(body);
  if (ui.view === 'year') renderYear(body);
  ui.lastView = ui.view; // 時間割の自動スクロール判定用（ビューに入った時だけスクロール）
  updateCalStickH(); // フィルタチップを固定ヘッダーの真下に貼り付けるための高さ計測
}

// 上部固定のON/OFF（設定で切替。OFFなら通常スクロール）
/* 'on' = 日付・タブ・フィルタまで全部固定 / 'min' = いちばん上のバーだけ固定 / 'off' = 固定しない
   （旧バージョンの true / false からもそのまま読める） */
function stickyMode() {
  const v = db.settings.stickyHeader;
  if (v === false || v === 'off') return 'off';
  if (v === 'min') return 'min';
  return 'on';
}
function applyStickyHeader() {
  document.documentElement.dataset.sticky = stickyMode();
  updateCalStickH();
}
// 固定ヘッダー（appbar全体）の高さを測って、下のフィルタチップの sticky 位置に使う
function updateCalStickH() {
  const cs = document.querySelector('#scr-cal .appbar');
  if (!cs) return;
  document.documentElement.style.setProperty('--cal-stick-h', `${cs.offsetHeight}px`);
  // 「上のバーだけ」固定のとき、下の中身がその行に隠れないよう高さを測っておく
  const top = cs.querySelector('.appbar-top');
  if (top) document.documentElement.style.setProperty('--cal-top-h', `${top.offsetHeight}px`);
}
window.addEventListener('resize', updateCalStickH);
function syncHeaderScroll() {
  document.documentElement.toggleAttribute('data-scrolled', window.scrollY > 1);
}
window.addEventListener('scroll', syncHeaderScroll, { passive: true });
syncHeaderScroll();

/* ----- 時間割（Googleカレンダー風・日×時間のグリッド。既存の日・週ビューとは別口の追加ビュー） ----- */

const TG_HOUR_H = 48; // 1時間の高さ(px)
// Pointer coordinates include CSS zoom. Convert to the grid's logical 24-hour scale.
function gridY(col, clientY) {
  const rect = col.getBoundingClientRect();
  return (clientY - rect.top) * (24 * TG_HOUR_H) / rect.height;
}

let tgPrevScrollY = 0; // 再描画前のスクロール位置（時間割で日付を送っても時間帯を保つ）

function gridStart() {
  if (ui.gridDays === 7) return startOfWeekMon(ui.cursor);
  return new Date(ui.cursor.getFullYear(), ui.cursor.getMonth(), ui.cursor.getDate());
}

/* 重なった予定を Googleカレンダー風に横へ並べる。
   1) 時間がつながっている「かたまり」に分ける
   2) かたまりの中で、重ならないもの同士は同じ列に入れる
   3) 右にあいている列があれば、その分だけ横に広げる
   列が多くなりすぎて1本が細くなる（＝読めない）ときは、階段状にずらして左端が見えるようにする。 */
const TG_MAX_COLS = { 1: 4, 3: 3, 7: 2 }; // 日数ごとに「これ以上細くしない」列数
function tgLayout(list, days) {
  const maxCols = TG_MAX_COLS[days] || 3;
  const sorted = [...list].sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);
  const out = [];
  let cluster = [];
  let clusterEnd = -1;
  const flush = () => {
    if (!cluster.length) return;
    const colEnd = []; // 各列の「最後の予定が終わる時刻」
    for (const x of cluster) {
      let c = 0;
      while (c < colEnd.length && colEnd[c] > x.startMin) c += 1;
      x.col = c;
      colEnd[c] = x.endMin;
    }
    const n = colEnd.length;
    if (n === 1) {
      out.push({ ...cluster[0], left: '2px', width: 'calc(100% - 4px)', z: 2 });
    } else if (n <= maxCols) {
      const w = 100 / n;
      for (const x of cluster) {
        let span = 1; // 右にあいている列ぶんだけ広げる
        for (let c = x.col + 1; c < n; c += 1) {
          if (cluster.some((y) => y !== x && y.col === c && y.startMin < x.endMin && x.startMin < y.endMin)) break;
          span += 1;
        }
        out.push({ ...x, left: `calc(${x.col * w}% + 2px)`, width: `calc(${span * w}% - 4px)`, z: 2 + x.col });
      }
    } else {
      cluster.forEach((x, i) => { // 細くしすぎず、どれも左端が見えるように少しずつずらす
        out.push({ ...x, left: `${2 + i * 10}px`, width: `calc(100% - ${4 + i * 10}px)`, z: 2 + i });
      });
    }
    cluster = [];
    clusterEnd = -1;
  };
  for (const x of sorted) {
    if (cluster.length && x.startMin >= clusterEnd) flush();
    cluster.push(x);
    clusterEnd = Math.max(clusterEnd, x.endMin);
  }
  flush();
  return out;
}

function renderGrid(body) {
  // 日数の切替（1日／3日／週）
  const seg = el('div', 'tg-seg');
  for (const [n, label] of [[1, '1日'], [3, '3日'], [7, '週']]) {
    const b = el('button', `tg-seg-btn${ui.gridDays === n ? ' is-active' : ''}`, label);
    b.type = 'button';
    b.addEventListener('click', () => { ui.gridDays = n; renderAll(); });
    seg.append(b);
  }
  body.append(seg);

  // スケジュール調整モードの操作バー
  if (ui.schedMode) {
    const bar = el('div', 'sched-bar');
    bar.append(el('p', 'sched-hint', `空いている時間をタップして選択（${ui.schedSlots.length}/5）。もう一度タップで解除。`));
    const row = el('div', 'sched-row');
    const durSeg = el('div', 'seg');
    [[30, '30分'], [60, '60分'], [90, '90分'], [120, '120分'], [0, '自由']].forEach(([v, label]) => {
      const b = el('button', `seg-btn${ui.schedDur === v ? ' is-active' : ''}`, label);
      b.type = 'button';
      b.addEventListener('click', () => { ui.schedDur = v; renderAll(); });
      durSeg.append(b);
    });
    row.append(durSeg);
    if (!ui.schedDur) {
      const limit = el('select', 'sched-limit');
      for (let minutes = 15; minutes <= 720; minutes += 15) {
        const h = Math.floor(minutes / 60), m = minutes % 60;
        limit.add(new Option((h ? h + '時間' : '') + (m ? m + '分' : ''), minutes));
      }
      limit.value = ui.schedMax;
      limit.onchange = () => { ui.schedMax = Number(limit.value); };
      bar.querySelector('.sched-hint').textContent = `空きをタップして候補を作成（${ui.schedSlots.length}/5）。左上と右下の丸で長さを調整、中央を上下に動かして移動。中央をタップで解除。`;
      const label = el('label','sched-limit-label','上限');
      label.append(limit, el('span','','次の予定か日末まで'));
      row.append(label);
      if (matchMedia('(any-pointer: fine)').matches) {
        bar.querySelector('.sched-hint').textContent = `下にドラッグして15分単位で選択（${ui.schedSlots.length}/5）。両端の丸で伸縮、中央をドラッグで移動、クリックで解除。`;
      }
    }
    const copyBtn = el('button', 'cta sched-copy', '定型文をコピー');
    copyBtn.type = 'button';
    copyBtn.disabled = !ui.schedSlots.length;
    copyBtn.addEventListener('click', schedCopy);
    const exitBtn = el('button', 'cta ghost sched-exit', '終了');
    exitBtn.type = 'button';
    exitBtn.addEventListener('click', () => { ui.schedMode = false; ui.schedSlots = []; renderAll(); });
    row.append(copyBtn, exitBtn);
    bar.append(row);
    // 会議ツールの選択: なし / Google Meet（自動・連携時）/ リンクを貼る（Zoom等なんでも）
    const row2 = el('div', 'sched-row');
    const mtSeg = el('div', 'seg sched-mt');
    const mkMt = (val, label) => {
      const b = el('button', `seg-btn${ui.schedMeetTool === val ? ' is-active' : ''}`, label);
      b.type = 'button';
      b.addEventListener('click', () => { ui.schedMeetTool = val; renderAll(); });
      return b;
    };
    row2.append(el('span', 'sched-mt-label', '会議'));
    mtSeg.append(mkMt('none', 'なし'));
    if (gcalCanWrite()) mtSeg.append(mkMt('meet', 'Meet自動'));
    mtSeg.append(mkMt('link', 'リンクを貼る'));
    row2.append(mtSeg);
    bar.append(row2);
    if (ui.schedMeetTool === 'link') { // Zoom・Teams・Discord など何でも
      const inp = document.createElement('input');
      inp.type = 'url';
      inp.className = 'sched-mt-input';
      inp.placeholder = '会議リンクを貼る（例: ZoomのURL・Teams・Discord…）';
      inp.value = ui.schedMeetLink || '';
      inp.addEventListener('input', () => { ui.schedMeetLink = inp.value.trim(); });
      bar.append(inp);
    }
    const row3 = el('div', 'sched-row');
    const linkBtn = el('button', 'cta ghost sched-exit', ui.schedEditCode ? '変更を保存' : 'リンクを発行');
    linkBtn.type = 'button';
    linkBtn.disabled = !ui.schedSlots.length;
    linkBtn.addEventListener('click', schedIssueLink);
    row3.append(linkBtn);
    if (!ui.schedEditCode && window.TaskareBooking?.configured()) {
      const autoLink = el('button', 'cta sched-exit', '自動案内リンク');
      autoLink.type = 'button'; autoLink.disabled = !ui.schedSlots.length;
      autoLink.addEventListener('click', async () => {
        if (ui.schedSlots.some(slotBusy)) { flashToast('重なる予定があります。候補を選び直してください'); return; }
        try { await window.TaskareBooking.createDialog({ user: fbUser, owner: db.settings.userName || '',
          template: db.settings.bookingTemplate, invitationTemplate: db.settings.bookingInvitationTemplate,
          slots: ui.schedSlots.map(s => ({ ...s })),
          created: (o) => { db.settings.bookingOffers = [...(db.settings.bookingOffers || []), { code: o.code, url: o.url }].slice(-50); persistLocal(); },
        }); } catch (e) { flashToast(e.message); }
      });
      row3.append(autoLink);
    }
    if (ui.schedEditCode) {
      const cancelEdit = el('button', 'cta ghost sched-exit', '変更をやめる');
      cancelEdit.type = 'button';
      cancelEdit.addEventListener('click', () => { ui.schedEditCode = null; ui.schedSlots = []; renderAll(); });
      row3.append(cancelEdit);
    }
    bar.append(row3);
    bar.append(el('p', 'sched-hint2', 'リンク発行: 相手がリンクから日時を選ぶと、あなたのカレンダーに自動で予定が入ります（要ログイン）。'));
    if (!ui.schedEditCode) {
      const friends = el('button', 'cta friend-start', '友達と調整　›');
      friends.type = 'button';
      friends.addEventListener('click', () => FriendPoll.open(ui.schedSlots));
      bar.append(friends);
    }
    const offerList = buildOfferList();
    if (offerList) bar.append(offerList);
    body.append(bar);
  }

  const start = gridStart();
  const days = Array.from({ length: ui.gridDays }, (_, i) => addDays(start, i));
  const wrap = el('div', 'tg-wrap');
  const tgNarrowCheck = [];

  // 見出し（曜日・日付。タップでその日のデイリーへ）
  const head = el('div', 'tg-head');
  head.append(el('span', 'tg-gutter'));
  for (const d of days) {
    const h = el('button', `tg-day${toKey(d) === todayKey() ? ' is-today' : ''}`);
    h.type = 'button';
    h.append(el('span', `tg-wd${dayColorClass(d)}`, WD_JA[d.getDay()]));
    h.append(el('span', `tg-num mono${dayColorClass(d)}`, String(d.getDate())));
    const wd = wxFor(toKey(d));
    if (wd) { const w = el('span', 'tg-wx', wd.look.e); w.title = `${wd.look.t} ${wd.hi}°/${wd.lo}°`; h.append(w); }
    const hn = holidayName(d);
    if (hn && ui.gridDays === 1) h.append(el('span', 'tg-hd', hn));
    h.addEventListener('click', () => { ui.view = 'day'; ui.cursor = d; renderAll(); });
    head.append(h);
  }
  wrap.append(head);

  // 時間なしの項目（終日の段）
  const allday = el('div', 'tg-allday');
  allday.append(el('span', 'tg-gutter tg-adlabel', '終日'));
  let anyAllday = false;
  for (const d of days) {
    const cell = el('div', 'tg-adcell');
    for (const it of itemsFor(toKey(d)).filter(passFilter).filter((x) => !x.time)) {
      anyAllday = true;
      const chip = el('button', `tg-chip${it.done ? ' is-done' : ''}`, it.title);
      chip.type = 'button';
      const col = itemColor(it);
      if (col) chip.style.background = col;
      chip.addEventListener('click', () => openDetail(it)); // まず詳細（編集前）を出す。編集はペンから（時刻ありの予定と同じ挙動に統一）
      cell.append(chip);
    }
    allday.append(cell);
  }
  if (anyAllday) wrap.append(allday);

  // 本体（縦=時間・横=日）
  const grid = el('div', 'tg-grid');
  const gutter = el('div', 'tg-gutter tg-hours');
  for (let h = 1; h < 24; h += 1) {
    const s = el('span', 'tg-hour mono', `${h}:00`);
    s.style.top = `${h * TG_HOUR_H}px`;
    gutter.append(s);
  }
  grid.append(gutter);
  for (const d of days) {
    const key = toKey(d);
    const col = el('div', `tg-col${key === todayKey() ? ' is-today' : ''}`);
    for (let h = 1; h < 24; h += 1) {
      const ln = el('div', 'tg-line');
      ln.style.top = `${h * TG_HOUR_H}px`;
      col.append(ln);
    }
    // 空きスロットのタップ → 時間枠（下書き）を出してつまみで調整 → 予定として追加
    if (ui.schedMode && !ui.schedDur) enableFreeSelection(col, key);
    // Scheduling taps add candidates; tapping an existing candidate removes it.
    col.addEventListener('click', (e) => {
      if (e.target.closest('.tg-item') || e.target.closest('.tg-draft') || e.target.closest('.tg-sched')) return;
      const y = gridY(col, e.clientY);
      if (ui.schedMode) { schedAddSlot(key, y); return; }
      tgAddDraft(col, key, y);
    });
    // スケジュール候補の表示
    for (const s of ui.schedSlots.filter((x) => x.key === key)) {
      col.append(schedBlock(col, s));
    }
    const timed = itemsFor(key).filter(passFilter).filter((x) => x.time).map((it) => {
      const startMin = tgStrToMin(it.time);
      // 長さ: 予定は終了時刻まで、タスクは所要時間、どちらもなければ1時間ぶん
      const durMin = it.timeEnd ? Math.max(15, tgStrToMin(it.timeEnd) - startMin) : (it.minutes || 60);
      return { it, startMin, durMin, endMin: startMin + durMin };
    });
    for (const lay of tgLayout(timed, ui.gridDays)) {
      const it = lay.it;
      const block = el('button', `tg-item${it.done ? ' is-done' : ''}`);
      block.type = 'button';
      block.style.top = `${(lay.startMin / 60) * TG_HOUR_H + 1}px`;
      block.style.height = `${Math.max(20, (lay.durMin / 60) * TG_HOUR_H - 2)}px`;
      block.style.left = lay.left;
      block.style.width = lay.width;
      block.style.right = 'auto';
      block.style.zIndex = String(lay.z);
      const c2 = itemColor(it);
      if (c2) block.style.background = c2;
      block.append(el('span', 'tg-ittl', it.title));
      if (lay.durMin >= 45 && ui.gridDays < 7) block.append(el('span', 'tg-itime mono', it.timeEnd ? `${it.time}〜${it.timeEnd}` : it.time));
      block.addEventListener('click', (e) => { e.stopPropagation(); openDetail(it); });
      col.append(block);
      tgNarrowCheck.push(block); // 幅が狭いときは1行に切って、文字が縦積みになるのを防ぐ
    }
    if (key === todayKey()) { // 現在時刻の線
      const now = new Date();
      const line = el('div', 'tg-now');
      line.style.top = `${(now.getHours() + now.getMinutes() / 60) * TG_HOUR_H}px`;
      col.append(line);
    }
    grid.append(col);
  }
  wrap.append(grid);
  body.append(wrap);
  // 実際に描かれた幅を見て、狭い枠は1行表示に切り替える（縦に1文字ずつ並ぶのを防ぐ）
  requestAnimationFrame(() => {
    for (const b2 of tgNarrowCheck) b2.classList.toggle('is-narrow', b2.offsetWidth < 56);
  });

  // 時間割に「入った時」は一番上（0時・今日）へ。日付を送った時は見ていた時間帯を保つ
  if (ui.lastView !== 'grid') {
    requestAnimationFrame(() => window.scrollTo(0, 0));
  } else {
    const keep = tgPrevScrollY;
    requestAnimationFrame(() => window.scrollTo(0, keep));
  }
}

/* ----- スケジュール調整（空き枠を選んで定型文で共有） ----- */

const SCHED_TPL_DEFAULT = `以下の日程でご都合いかがでしょうか？

{{候補}}

ご都合が難しければ、他の日程もお送りします！`;

function schedBusy(key, except) {
  const busy = itemsFor(key).filter(it => it.time).map(it => {
    const start = tgStrToMin(it.time);
    return { start, end: it.timeEnd ? tgStrToMin(it.timeEnd) : start + (it.minutes || 60) };
  });
  if (!ui.schedDur) {
    for (const s of ui.schedSlots) {
      if (s !== except && s.key === key) busy.push({ start: s.startMin, end: s.startMin + s.durMin });
    }
  }
  return busy;
}

function schedBlock(col, slot) {
  const block = el('button', 'tg-sched');
  block.type = 'button';
  const text = el('span', 'tg-sched-t mono');
  block.append(text);
  function paint({ startMin, durMin }) {
    block.style.top = `${startMin * TG_HOUR_H / 60 + 1}px`;
    block.style.height = `${durMin * TG_HOUR_H / 60 - 2}px`;
    block.classList.toggle('is-short', durMin < 30);
    text.textContent = `${tgMinToStr(startMin)}〜${tgMinToStr(startMin + durMin)}`;
    block.setAttribute('aria-label', `${text.textContent} の候補を解除`);
  }
  paint(slot);
  let suppressClick = false;
  block.onclick = e => {
    e.stopPropagation();
    if (e.target.closest('.tg-handle') || (suppressClick && e.detail)) return;
    ui.schedSlots = ui.schedSlots.filter(x => x !== slot);
    renderAll();
  };
  if (ui.schedDur) return block;
  block.classList.add('can-adjust');
  for (const [part, pos] of [['start','tg-h1'], ['end','tg-h2']]) {
    const grip = el('span', 'tg-handle ' + pos);
    grip.dataset.edge = part;
    grip.setAttribute('aria-hidden', 'true');
    block.append(grip);
  }
  block.onpointerdown = down => {
    if (!down.isPrimary || down.button !== 0) return;
    down.stopPropagation();
    const edge = down.target.dataset.edge;
    suppressClick = !!edge;
    const origin = gridY(col, down.clientY);
    const busy = schedBusy(slot.key, slot);
    const start = slot.startMin, end = start + slot.durMin;
    let min = 0, max = 1440;
    for (const range of busy) {
      if (range.end <= start) min = Math.max(min, range.end);
      if (range.start >= end) max = Math.min(max, range.start);
    }
    const controller = new AbortController();
    const on = (node, type, fn) => node.addEventListener(type, fn, { signal: controller.signal });
    const pointer = down.pointerId;
    const tip = el('div','sched-drag-time mono');
    let moved = false, frame, lastY, candidate;
    function finish(commit) {
      controller.abort();
      cancelAnimationFrame(frame);
      if (block.hasPointerCapture(pointer)) block.releasePointerCapture(pointer);
      tip.remove();
      block.classList.remove('is-adjusting','is-invalid');
      if (commit && candidate) Object.assign(slot, candidate);
      paint(slot);
    }
    function update() {
      if (!block.isConnected) return finish(false);
      const delta = Math.round((gridY(col, lastY) - origin) / (TG_HOUR_H / 4)) * 15;
      // Clamp on the original 15-minute lattice, including non-round event boundaries.
      const shift = (lo, hi) => Math.max(Math.ceil(lo / 15) * 15, Math.min(Math.floor(hi / 15) * 15, delta));
      let a = start, b = end;
      const limit = Math.max(slot.durMin, ui.schedMax);
      if (edge === 'start') a += shift(Math.max(min, end - limit) - start, slot.durMin - 15);
      else if (edge === 'end') b += shift(15 - slot.durMin, Math.min(max, start + limit) - end);
      else {
        a += shift(-start, 1440 - end);
        b = a + slot.durMin;
      }
      const conflict = busy.some(t => a < t.end && t.start < b);
      candidate = conflict ? null : { startMin: a, durMin: b - a };
      block.classList.toggle('is-invalid', conflict);
      paint({ startMin: a, durMin: b - a });
      tip.textContent = text.textContent + (conflict ? '　重複のため元に戻ります' : '　' + (b - a) + '分');
    }
    function scroll() {
      if (!block.isConnected) return finish(false);
      const top = Math.max(48, $('#scr-cal .appbar').getBoundingClientRect().bottom);
      const dy = lastY < top + 12 ? -6 : lastY > innerHeight - 45 ? 6 : 0;
      const y = scrollY;
      if (dy) scrollBy(0,dy);
      if (y === scrollY) return;
      update();
      frame = requestAnimationFrame(scroll);
    }
    block.setPointerCapture(pointer);
    on(block, 'pointermove', e => {
      if (e.pointerId !== pointer) return;
      if (!moved) {
        if (Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 5) return;
        moved = suppressClick = true;
        block.classList.add('is-adjusting');
        document.body.append(tip);
      }
      lastY = e.clientY;
      update();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(scroll);
    });
    on(block, 'pointerup', e => {
      if (e.pointerId !== pointer) return;
      if (moved) { lastY = e.clientY; update(); }
      finish(moved);
    });
    const cancel = () => { suppressClick = true; finish(false); };
    on(block, 'pointercancel', cancel);
    on(block, 'lostpointercapture', cancel);
    on(window, 'blur', cancel);
    on(window, 'keydown', e => { if (e.key === 'Escape') cancel(); });
  };
  return block;
}

function schedCandidate(key, startMin, endMin) {
  if (ui.schedSlots.length >= 5) return { error: '候補は5つまでです（タップで解除できます）' };
  if (ui.schedDur && endMin > 1440) return { error: '日付をまたぐ候補は選べません' };
  endMin = Math.min(1440, endMin, startMin + (ui.schedDur || ui.schedMax));
  const busy = schedBusy(key);
  for (const {start, end} of busy) {
    if (startMin >= end || start >= endMin) continue;
    if (ui.schedDur || start <= startMin) return { error: 'その時間には予定または候補があります' };
    endMin = start;
  }
  if (endMin - startMin < 15) return { error: '15分以上空いている時間を選んでください' };
  return { key, startMin, durMin: endMin - startMin };
}
function schedAddSlot(key, y) {
  const start = Math.max(0, Math.round((y / TG_HOUR_H) * 2) * 30);
  const slot = schedCandidate(key, start, start + (ui.schedDur || ui.schedMax));
  if (slot.error) return flashToast(slot.error);
  ui.schedSlots.push(slot);
  renderAll();
}
function enableFreeSelection(col, key) {
  col.classList.add('is-free');
  let suppressClick = false;
  col.addEventListener('click', e => {
    if (suppressClick && e.detail) e.stopImmediatePropagation();
    suppressClick = false;
  }, true);
  col.addEventListener('pointerdown', down => {
    suppressClick = false;
    if (down.button !== 0 || down.pointerType !== 'mouse' || down.target !== col) return;
    const snap = y => Math.round(gridY(col, y) / (TG_HOUR_H / 4)) * 15;
    const start = Math.max(0, Math.min(1425, snap(down.clientY)));
    const preview = el('div', 'tg-sched is-preview');
    const label = el('span', 'tg-sched-t mono');
    preview.append(label);
    if (start < 45) preview.classList.add('near-top');
    preview.style.top = `${start * TG_HOUR_H / 60}px`;
    let lastY = down.clientY, frame, slot;
    const controller = new AbortController();
    const on = (target, type, listener) => target.addEventListener(type, listener, { signal: controller.signal });
    const cancel = () => {
      controller.abort();
      cancelAnimationFrame(frame);
      preview.remove();
      if (col.hasPointerCapture(down.pointerId)) col.releasePointerCapture(down.pointerId);
    };
    function update() {
      if (!col.isConnected) return cancel();
      const end = Math.max(start + 15, snap(lastY));
      slot = schedCandidate(key, start, end);
      preview.style.height = `${(slot.durMin || 15) * TG_HOUR_H / 60}px`;
      label.textContent = slot.error || `${tgMinToStr(start)}〜${tgMinToStr(start + slot.durMin)}`;
      preview.classList.toggle('is-invalid', !!slot.error);
    }
    function autoScroll() {
      if (!col.isConnected) return cancel();
      const delta = lastY > innerHeight - 36 ? 8 : lastY < 36 ? -8 : 0;
      if (!delta) return;
      const top = scrollY;
      scrollBy(0, delta);
      if (scrollY === top) return;
      update();
      frame = requestAnimationFrame(autoScroll);
    }
    col.setPointerCapture(down.pointerId);
    on(col, 'pointermove', e => {
      if (e.pointerId !== down.pointerId) return;
      if (!suppressClick && Math.abs(e.clientY - down.clientY) < 5) return;
      suppressClick = true;
      if (e.clientY < down.clientY && !slot) return;
      lastY = e.clientY;
      if (!preview.isConnected) col.append(preview);
      update();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(autoScroll);
    });
    on(col, 'pointerup', e => {
      if (e.pointerId !== down.pointerId) return;
      if (slot) { lastY = e.clientY; update(); }
      cancel();
      if (!slot) return;
      if (slot.error) return flashToast(slot.error);
      ui.schedSlots.push(slot);
      renderAll();
    });
    on(col, 'pointercancel', cancel);
    on(col, 'lostpointercapture', cancel);
    on(window, 'blur', cancel);
    on(window, 'keydown', e => { if (e.key === 'Escape') { suppressClick = true; cancel(); } });
  });
}

function schedText(srcSlots) {
  const slots = [...(srcSlots || ui.schedSlots)].sort((a, b) => a.key.localeCompare(b.key) || a.startMin - b.startMin);
  const lines = slots.map((s) => {
    const d = fromKey(s.key);
    return `・${d.getMonth() + 1}/${d.getDate()}（${WD_JA[d.getDay()]}）${tgMinToStr(s.startMin)}〜${tgMinToStr(s.startMin + s.durMin)}`;
  });
  const tpl = db.settings.schedTemplate || SCHED_TPL_DEFAULT;
  return tpl.includes('{{候補}}') ? tpl.replace('{{候補}}', lines.join('\n')) : `${tpl}\n\n${lines.join('\n')}`;
}

async function schedCopy() {
  const text = schedText();
  try {
    await navigator.clipboard.writeText(text);
  } catch (err) { // クリップボードAPIが使えない環境向けフォールバック
    const ta = document.createElement('textarea');
    ta.value = text; document.body.append(ta); ta.select();
    document.execCommand('copy'); ta.remove();
  }
  flashToast('コピーしました。LINEやメールに貼って送ってね');
}

/* ----- スケジュール調整 第2弾: リンク予約（Firestore・無料枠） -----
   自分: リンク発行 → 相手: リンクから日時を選ぶ → 自分のカレンダーに自動で予定＋（設定時）Meet発行。
   自分が先に予定を入れた枠は候補から自動で消える（save後に同期）。 */

function newPublicCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
}
function meetDocRef(code) { return window.firebase.firestore().collection('meet').doc(code); }
function slotBusy(s) {
  return itemsFor(s.key).some((it) => {
    if (!it.time) return false;
    const a = tgStrToMin(it.time);
    const b2 = it.timeEnd ? tgStrToMin(it.timeEnd) : a + (it.minutes || 60);
    return s.startMin < b2 && a < s.startMin + s.durMin;
  });
}

function meetUrl(code) { return `${location.origin}${location.pathname}?meet=${code}`; }
// 貼られた会議URLから会議ツール名を推測（ラベル用）
function meetLinkName(url) {
  const u = (url || '').toLowerCase();
  if (u.includes('zoom.')) return 'Zoom';
  if (u.includes('teams.microsoft') || u.includes('teams.live')) return 'Teams';
  if (u.includes('meet.google')) return 'Google Meet';
  if (u.includes('discord')) return 'Discord';
  if (u.includes('webex')) return 'Webex';
  if (u.includes('whereby')) return 'Whereby';
  return '会議';
}

async function schedIssueLink() {
  if (!ui.schedSlots.length) return;
  if (!fbReady || !fbUser) { flashToast('リンク発行にはログインが必要です（設定→アカウントと同期）'); return; }
  const editing = ui.schedEditCode ? (db.settings.meetOffers || []).find((o) => o.code === ui.schedEditCode) : null;
  const code = editing ? editing.code : newPublicCode();
  const slots = ui.schedSlots.map((s) => ({ ...s }));
  const tool = ui.schedMeetTool || 'none';
  const meet = tool === 'meet' && gcalCanWrite();       // Google Meet自動発行
  const pastedLink = tool === 'link' ? (ui.schedMeetLink || '').trim() : ''; // Zoom等を貼る
  const offerDoc = {
    v: 1,
    ownerUid: fbUser.uid,
    owner: (db.settings.userName || '').trim() || null,
    slots,
    meet,
    meetTool: tool,
    status: 'open',
    picked: null,
    meetLink: pastedLink || null, // 貼ったリンクは最初から持たせる（Meet自動は確定時に入る）
    updatedAt: Date.now(),
  };
  try {
    await meetDocRef(code).set(offerDoc); // 変更時も丸ごと上書き（open に戻す）
    db.settings.meetOffers = db.settings.meetOffers || [];
    const local = { done: false, slots, owner: offerDoc.owner, meet, meetTool: tool, status: 'open', picked: null, meetLink: pastedLink || null, createdAt: (editing && editing.createdAt) || Date.now(), url: meetUrl(code) };
    if (editing) {
      removeMeetEvent(code); // 前に自動で入った予定があれば取り消して募集に戻す
      Object.assign(editing, local);
    } else {
      db.settings.meetOffers.push({ code, ...local });
    }
    ui.schedEditCode = null;
    persistLocal();
    meetWatch(code);
    const text = `${schedText()}\n\n下のリンクから、都合の良い日時を選んでもらえます:\n${meetUrl(code)}`;
    try { await navigator.clipboard.writeText(text); } catch (e) { /* 手動コピーでも可 */ }
    ui.schedSlots = [];
    renderAll();
    flashToast(editing ? '変更を保存して、定型文ごとコピーしました（相手に送り直してね）' : 'リンクを発行して、定型文ごとコピーしました');
  } catch (err) {
    flashToast('リンク発行に失敗しました（Firestoreルールの設定を確認してね）');
  }
}

// 予約リンクに紐づいて自動で入った予定を取り消す（Google側からも削除）
function removeMeetEvent(code) {
  const idx = (db.events || []).findIndex((e) => e.meetCode === code);
  if (idx < 0) return;
  const ev = db.events[idx];
  if (ev.gcalId) gcalDeleteEvent(ev.gcalId);
  db.events.splice(idx, 1);
}

// 発行済みリンクの一覧を作る（募集中・確定・Meetリンクのコピー・変更・取り消し）
function schedStatusLabel(o) {
  if (o.status === 'confirmed' || (o.status === 'picked' && o.done)) return '確定';
  if (o.status === 'picked') return '確定処理中';
  return '募集中';
}
function schedSlotLine(s) {
  const d = fromKey(s.key);
  return `${d.getMonth() + 1}/${d.getDate()}（${WD_JA[d.getDay()]}）${tgMinToStr(s.startMin)}〜${tgMinToStr(s.startMin + s.durMin)}`;
}
async function copyText(text, msg) {
  try { await navigator.clipboard.writeText(text); } catch (e) {
    const ta = document.createElement('textarea'); ta.value = text; document.body.append(ta); ta.select();
    try { document.execCommand('copy'); } catch (e2) { /* noop */ } ta.remove();
  }
  if (msg) flashToast(msg);
}
async function schedCancelOffer(code) {
  removeMeetEvent(code);
  try { await meetDocRef(code).delete(); } catch (e) { /* ローカルからは消す */ }
  db.settings.meetOffers = (db.settings.meetOffers || []).filter((o) => o.code !== code);
  delete meetWatched[code];
  if (ui.schedEditCode === code) { ui.schedEditCode = null; ui.schedSlots = []; }
  persistLocal();
  renderAll();
  flashToast('予約リンクを取り消しました');
}
function schedEditOffer(o) {
  ui.schedEditCode = o.code;
  ui.schedSlots = (o.slots || []).map((s) => ({ ...s }));
  if (o.slots?.length) {
    const duration = o.slots[0].durMin;
    ui.schedDur = [30,60,90,120].includes(duration) ? duration : 0;
    if (!ui.schedDur) ui.schedMax = Math.ceil(duration / 15) * 15;
  }
  ui.schedMeetTool = o.meetTool || (o.meet ? 'meet' : (o.meetLink ? 'link' : 'none'));
  ui.schedMeetLink = ui.schedMeetTool === 'link' ? (o.meetLink || '') : '';
  flashToast('候補を読み込みました。変更して「変更を保存」を押してね');
  renderAll();
}
function buildOfferList() {
  const offers = (db.settings.meetOffers || []).slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  if (!offers.length) return null;
  const box = el('div', 'sched-offers');
  box.append(el('p', 'sched-offers-h', '発行済みのリンク'));
  for (const o of offers) {
    const card = el('div', `sched-offer${ui.schedEditCode === o.code ? ' is-editing' : ''}`);
    const head = el('div', 'sched-offer-head');
    const lab = schedStatusLabel(o);
    head.append(el('span', `sched-badge sched-badge-${lab === '確定' ? 'done' : (lab === '募集中' ? 'open' : 'wait')}`, lab));
    const picked = o.picked;
    head.append(el('span', 'sched-offer-when', picked ? schedSlotLine(picked) : `候補${(o.slots || []).length}件`));
    card.append(head);
    if (!picked && (o.slots || []).length) card.append(el('p', 'sched-offer-slots', (o.slots).map(schedSlotLine).join(' / ')));
    const acts = el('div', 'sched-offer-acts');
    const mkBtn = (label, cls, fn) => { const b = el('button', `sched-mini${cls ? ` ${cls}` : ''}`, label); b.type = 'button'; b.addEventListener('click', fn); return b; };
    acts.append(mkBtn('リンクをコピー', '', () => copyText(o.url || meetUrl(o.code), 'リンクをコピーしました')));
    acts.append(mkBtn('定型文をコピー', '', () => copyText(`${schedText(o.slots || [])}\n\n下のリンクから、都合の良い日時を選んでもらえます:\n${o.url || meetUrl(o.code)}`, '定型文をコピーしました。送り直してね')));
    if (o.meetLink) acts.append(mkBtn('会議リンクをコピー', 'sched-mini-meet', () => copyText(o.meetLink, `${meetLinkName(o.meetLink)}のリンクをコピーしました`)));
    acts.append(mkBtn(ui.schedEditCode === o.code ? '変更中' : '変更', '', () => schedEditOffer(o)));
    acts.append(mkBtn('取り消し', 'sched-mini-del', () => { if (confirm('この予約リンクを取り消しますか？（相手は選べなくなり、入っていた予定も消えます）')) schedCancelOffer(o.code); }));
    card.append(acts);
    box.append(card);
  }
  return box;
}

// 相手が選んだら: 自分のカレンダーに予定を入れ、必要ならMeetを発行してリンクを共有
const meetWatched = {};
function importBookingOffers(offers) {
  if (!fbUser) return;
  const imported = new Set(db.settings.importedBookings || []);
  let changed = false;
  for (const o of offers || []) {
    if (!o.eventId || !o.answer?.picked) continue;
    let ev = db.events.find(e => e.bookingCode === o.code || e.gcalId === o.eventId);
    if (!ev && !imported.has(o.code)) {
      const s = o.answer.picked;
      ev = { id: 'booking-' + o.code, bookingCode: o.code, gcalId: o.eventId, title: o.title,
        date: s.key, time: tgMinToStr(s.startMin), timeEnd: tgMinToStr(s.startMin + s.durMin),
        place: o.answer.mode === 'inperson' ? o.venue : '',
        memo: `先方からの備考:\n${o.answer.remarks || 'なし'}`, calendarId: null, createdAt: o.createdAt,
        by: fbUser.uid, pushGoogle: false };
      db.events.push(ev); imported.add(o.code); changed = true;
    }
    if (ev && o.meetLink && !ev.hangoutLink) { ev.hangoutLink = o.meetLink; changed = true; }
  }
  if (changed) { db.settings.importedBookings = [...imported].slice(-500); save(); renderAll(); }
}
let bookingSyncBusy = false;
async function syncBookingOffers() {
  if (!TaskareVault.ok() || TaskareVault.needsReview() || bookingSyncBusy || !window.TaskareBooking?.configured() || !fbUser || document.hidden) return;
  const user = fbUser; bookingSyncBusy = true;
  try {
    const result = await window.TaskareBooking.request('/owner/offers', { user });
    if (fbUser?.uid !== user.uid || TaskareVault.needsReview()) return;
    importBookingOffers(result.offers);
    for (const o of result.offers || []) {
      if (o.status !== 'open') continue;
      const indices = o.slots.map((s, i) => slotBusy(s) && !(o.blockedSlots || []).includes(i) ? i : -1).filter(i => i >= 0);
      if (indices.length) await window.TaskareBooking.request(`/owner/offers/${o.code}/block`, { user, data: { indices } });
    }
  } catch { /* Manual status refresh exposes failures without interrupting normal use. */ }
  finally { bookingSyncBusy = false; }
}
setTimeout(syncBookingOffers, 10000);
setInterval(syncBookingOffers, 60000);
function meetWatch(code) {
  if (!fbReady || meetWatched[code]) return;
  meetWatched[code] = true;
  meetDocRef(code).onSnapshot(async (snap) => {
    const d = snap.data();
    const offer = (db.settings.meetOffers || []).find((o) => o.code === code);
    // ローカルの控えを最新化（一覧に反映）
    if (offer && d) {
      Object.assign(offer, { slots: d.slots || offer.slots, status: d.status, picked: d.picked || null, meetLink: d.meetLink || null });
      persistLocal();
      if (ui.schedMode) renderAll();
    }
    if (!d || d.status !== 'picked' || !d.picked) return;
    if (!offer || offer.done) return;
    offer.done = true;
    const s = d.picked;
    const ev = { id: newId('e'), title: '打ち合わせ', date: s.key, time: tgMinToStr(s.startMin), timeEnd: tgMinToStr(s.startMin + s.durMin), calendarId: null, pushGoogle: d.meet, meetCode: code, createdAt: Date.now() };
    if (d.meetLink && !d.meet) ev.meetUrl = d.meetLink; // 貼ったZoom等のリンクを予定に添える
    db.events.push(ev);
    save(); renderAll();
    const dd = fromKey(s.key);
    flashToast(`相手が日時を選びました: ${dd.getMonth() + 1}/${dd.getDate()} ${tgMinToStr(s.startMin)}（予定に入れました）`);
    try {
      if (d.meet && gcalCanWrite()) {
        await gcalSyncEvent(ev, s.key, true); // Meet付きでGoogleにも登録（ev.hangoutLinkが入る）
        persistLocal();
        await meetDocRef(code).update({ status: 'confirmed', meetLink: ev.hangoutLink || null, updatedAt: Date.now() });
      } else {
        await meetDocRef(code).update({ status: 'confirmed', updatedAt: Date.now() });
      }
    } catch (e) { /* 確定自体は済んでいる */ }
  });
}

// 自分側で予定が入った枠を候補から外す（save後にデバウンス同期）
let meetSyncTimer = null;
function scheduleMeetSync() {
  if (!fbReady || !fbUser || !(db.settings.meetOffers || []).some((o) => !o.done)) return;
  clearTimeout(meetSyncTimer);
  meetSyncTimer = setTimeout(async () => {
    if (TaskareVault.needsReview() || !TaskareVault.ok()) return;
    for (const o of (db.settings.meetOffers || [])) {
      if (o.done) continue;
      try {
        const snap = await meetDocRef(o.code).get();
        const d = snap.data();
        if (!d || d.status !== 'open') continue;
        const free = d.slots.filter((s) => !slotBusy(s));
        if (free.length !== d.slots.length) await meetDocRef(o.code).update({ slots: free, updatedAt: Date.now() });
      } catch (e) { /* 次回saveで再試行 */ }
    }
  }, 3000);
}
// ログイン完了後、未確定の発行ぶんを見張る
setInterval(() => { if (fbReady && fbUser && !TaskareVault.needsReview()) (db.settings.meetOffers || []).filter((o) => !o.done).forEach((o) => meetWatch(o.code)); }, 5000);

// ─ 相手側: ?meet=コード で開いたら予約画面を出す ─
(() => {
  const code = new URLSearchParams(location.search).get('meet');
  if (!code) return;
  const scrim = el('div', 'meet-scrim');
  const card = el('div', 'meet-card');
  card.append(el('p', 'meet-title', '日時をえらぶ'));
  const bodyEl = el('div', 'meet-body');
  bodyEl.append(el('p', 'hint', '読み込み中…'));
  card.append(bodyEl);
  scrim.append(card);
  document.body.append(scrim);
  const fmt = (s) => { const d = fromKey(s.key); return `${d.getMonth() + 1}/${d.getDate()}（${WD_JA[d.getDay()]}）${tgMinToStr(s.startMin)}〜${tgMinToStr(s.startMin + s.durMin)}`; };
  const start = async () => {
    // 相手はログインしていないので、こちらから明示的にFirebaseを起動する（fbReady待ちだと永久に読み込み中になる）
    let ok = false;
    try { ok = await ensureFirebase(); } catch (e) { ok = false; }
    if (!ok) { bodyEl.textContent = ''; bodyEl.append(el('p', 'hint', '読み込めませんでした（通信環境を確認してください）。')); return; }
    meetDocRef(code).onSnapshot((snap) => {
      const d = snap.data();
      bodyEl.textContent = '';
      if (!d) { bodyEl.append(el('p', 'hint', 'この予約リンクは見つかりませんでした（取り消された可能性があります）。')); return; }
      if (d.status === 'open') {
        bodyEl.append(el('p', 'meet-sub', `${d.owner ? `${d.owner}さん` : '相手'}の空いている日時です。都合の良いものを選んでください。`));
        if (!d.slots.length) { bodyEl.append(el('p', 'hint', '選べる日時がなくなりました。相手に連絡して、新しい候補をもらってください。')); return; }
        for (const s of d.slots) {
          const btn = el('button', 'cta meet-slot', fmt(s));
          btn.type = 'button';
          btn.addEventListener('click', async () => {
            try { await meetDocRef(code).update({ status: 'picked', picked: s, pickedAt: Date.now() }); } catch (e) { bodyEl.append(el('p', 'hint', '送信できませんでした。もう一度お試しください。')); }
          });
          bodyEl.append(btn);
        }
      } else {
        const s = d.picked;
        bodyEl.append(el('p', 'meet-sub', 'この日時で確定しました。'));
        if (s) bodyEl.append(el('p', 'meet-done mono', fmt(s)));
        if (d.meetLink) {
          const a = document.createElement('a');
          a.href = d.meetLink; a.target = '_blank'; a.rel = 'noopener'; a.className = 'cta meet-slot'; a.textContent = `会議リンクを開く（${meetLinkName(d.meetLink)}）`;
          bodyEl.append(a);
          const cp = el('button', 'cta ghost meet-slot', '会議リンクをコピー');
          cp.type = 'button';
          cp.addEventListener('click', () => copyText(d.meetLink, `${meetLinkName(d.meetLink)}のリンクをコピーしました`));
          bodyEl.append(cp);
        } else if (d.meet && d.status === 'picked') {
          bodyEl.append(el('p', 'hint', '会議リンクを準備中です。少し待ってからもう一度開いてください。'));
        }
      }
    }, () => { bodyEl.textContent = ''; bodyEl.append(el('p', 'hint', '読み込めませんでした（通信環境を確認してください）。')); });
  };
  setTimeout(start, 0); // スクリプト全体の読み込み後に開始（fbReady定義前の参照を避ける）
})();

/* ----- サイドバー（メニュー） ----- */

const ORIGIN_KINDS = {
  value: { label: '大切にしたいこと', icon: 'heart', reason: 'なぜ大切にしたい？' },
  stop: { label: 'やめたい行動', icon: 'pause', reason: 'なぜやめたい？' },
};
function originNotes() {
  if (!Array.isArray(db.originNotes)) db.originNotes = [];
  return db.originNotes;
}
function originUrl(raw) {
  if (!String(raw || '').trim()) return '';
  try {
    const url = new URL(String(raw).trim());
    return ['https:', 'http:'].includes(url.protocol) ? url.href : null;
  } catch (_) { return null; }
}
function originIconButton(icon, label, action) {
  const button = el('button', 'iconbtn');
  button.type = 'button';
  button.innerHTML = ICONS[icon];
  button.title = label;
  button.setAttribute('aria-label', label);
  button.addEventListener('click', action);
  return button;
}
function openOrigin() {
  ui.originPrevious = ui.screen === 'origin' ? (ui.originPrevious || 'cal') : ui.screen;
  setScreen('origin');
}
function renderOrigin() {
  const kind = ui.originKind === 'stop' ? 'stop' : 'value';
  const tabs = $('#origin-tabs');
  tabs.textContent = '';
  Object.entries(ORIGIN_KINDS).forEach(([key, info], index) => {
    const tab = el('button', `seg-btn${kind === key ? ' is-active' : ''}`);
    tab.type = 'button';
    tab.id = `origin-tab-${key}`;
    tab.dataset.kind = key;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', String(kind === key));
    tab.setAttribute('aria-controls', 'origin-list');
    tab.tabIndex = kind === key ? 0 : -1;
    tab.innerHTML = ICONS[info.icon];
    tab.append(el('span', '', info.label));
    const count = originNotes().filter((n) => (n.kind === 'stop' ? 'stop' : 'value') === key).length;
    tab.append(el('span', 'origin-count mono', String(count)));
    tab.addEventListener('click', () => { ui.originKind = key; renderOrigin(); });
    tab.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      ui.originKind = event.key === 'Home' ? 'value' : event.key === 'End' ? 'stop' : index ? 'value' : 'stop';
      renderOrigin(); $('#origin-tab-' + ui.originKind).focus();
    });
    tabs.append(tab);
  });
  const list = $('#origin-list');
  list.textContent = '';
  list.dataset.kind = kind;
  list.setAttribute('aria-labelledby', `origin-tab-${kind}`);
  const notes = originNotes().filter((n) => (n.kind === 'stop' ? 'stop' : 'value') === kind)
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || (b.createdAt || 0) - (a.createdAt || 0));
  if (!notes.length) {
    const empty = el('div', 'origin-empty');
    empty.innerHTML = ICONS[ORIGIN_KINDS[kind].icon];
    empty.append(el('h2', '', kind === 'value' ? '大切にしたいこと' : '手放したいこと'));
    const add = el('button', 'cta', '最初のノートを書く');
    add.type = 'button'; add.addEventListener('click', () => editOrigin());
    empty.append(add); list.append(empty);
    return;
  }
  notes.forEach((note) => {
    const article = el('article', 'origin-entry');
    article.dataset.id = note.id;
    const head = el('div', 'origin-entry-head');
    const badge = el('span', 'origin-badge');
    badge.innerHTML = ICONS[ORIGIN_KINDS[kind].icon];
    badge.append(document.createTextNode(note.kind === kind ? ORIGIN_KINDS[kind].label : '種類を確認してください'));
    const actions = el('div', 'origin-actions');
    const pin = originIconButton('pin', note.pinned ? '固定を外す' : '上に固定', () => {
      note.pinned = !note.pinned; note.updatedAt = Date.now(); save(); renderOrigin();
    });
    pin.setAttribute('aria-pressed', String(!!note.pinned));
    actions.append(pin, originIconButton('pencil', 'ノートを編集', () => editOrigin(note)));
    head.append(badge, actions);
    article.append(head, el('h2', 'origin-words', note.title));
    if (note.reason) {
      const reason = el('div', 'origin-reason');
      reason.append(el('h3', '', ORIGIN_KINDS[kind].reason), el('p', '', note.reason));
      article.append(reason);
    }
    if ((note.sources || []).length) {
      const sources = el('div', 'origin-sources');
      sources.append(el('h3', '', '参考にしたもの'));
      note.sources.forEach((source) => {
        const url = originUrl(source.url);
        const item = el(url ? 'a' : 'span', 'origin-source');
        if (url) { item.href = url; item.target = '_blank'; item.rel = 'noopener noreferrer'; }
        item.innerHTML = ICONS.link;
        item.append(el('span', '', source.title || (url ? new URL(url).hostname : '参考資料')));
        sources.append(item);
      });
      article.append(sources);
    }
    if (note.reflection) {
      const reflection = el('div', 'origin-reflection');
      reflection.append(el('h3', '', '今の自分からひとこと'), el('p', '', note.reflection));
      article.append(reflection);
    }
    const foot = el('div', 'origin-entry-foot');
    foot.append(el('span', 'origin-date', `${new Date(note.updatedAt || note.createdAt).toLocaleDateString('ja-JP')} 更新`));
    foot.append(originIconButton('trash', 'ノートを削除', () => {
      if (!window.confirm('このノートを削除しますか？')) return;
      db.originNotes = originNotes().filter((n) => n.id !== note.id);
      save(); renderOrigin();
      showUndoToast('ノートを削除しました', () => {
        if (!originNotes().some((n) => n.id === note.id)) db.originNotes.push(note);
        save(); if (ui.screen === 'origin') renderOrigin();
      });
    }));
    article.append(foot); list.append(article);
  });
}
function editOrigin(note = null) {
  let dirty = false;
  const { body, close, dialog } = openUtilityDialog(note ? 'ノートを編集' : '原点ノートを書く', {
    canClose: () => !dirty || window.confirm('保存していない変更を破棄しますか？'),
  });
  dialog.classList.add('origin-editor');
  const form = el('form', 'origin-form');
  form.addEventListener('input', () => { dirty = true; });
  const kindLabel = el('label', 'f-label', '種類');
  const kind = document.createElement('select');
  Object.entries(ORIGIN_KINDS).forEach(([key, value]) => {
    const option = el('option', '', value.label); option.value = key; kind.append(option);
  });
  kind.value = note ? (note.kind === 'stop' ? 'stop' : 'value') : ui.originKind || 'value';
  kindLabel.append(kind); form.append(kindLabel);
  const field = (label, value, maxLength, multiline = false) => {
    const wrapper = el('label', 'f-label', label);
    const input = document.createElement(multiline ? 'textarea' : 'input');
    if (!multiline) input.type = 'text'; else input.rows = 4;
    input.value = value || ''; input.maxLength = maxLength;
    wrapper.append(input); form.append(wrapper);
    return input;
  };
  const title = field('言葉・行動', note?.title, 120);
  title.required = true;
  const reason = field('理由', note?.reason, 4000, true);
  reason.placeholder = ORIGIN_KINDS[kind.value].reason;
  kind.addEventListener('change', () => { dirty = true; reason.placeholder = ORIGIN_KINDS[kind.value].reason; });
  const sources = el('fieldset', 'origin-source-fields');
  sources.append(el('legend', 'f-label', '参考にしたもの'));
  const rows = el('div', 'origin-source-rows');
  const addSource = el('button', 'cta ghost', '参考資料を追加');
  addSource.type = 'button';
  const addRow = (source = {}) => {
    const row = el('div', 'origin-source-row');
    const nameLabel = el('label', 'f-label', '書名・ページ名');
    const name = document.createElement('input');
    name.type = 'text'; name.maxLength = 160; name.value = source.title || '';
    nameLabel.append(name);
    const urlLabel = el('label', 'f-label', 'URL（任意）');
    const url = document.createElement('input');
    url.type = 'url'; url.maxLength = 2000; url.placeholder = 'https://'; url.value = source.url || '';
    url.addEventListener('input', () => url.setCustomValidity(''));
    urlLabel.append(url);
    const remove = originIconButton('x', '参考資料を外す', () => { row.remove(); dirty = true; addSource.disabled = false; });
    row.append(nameLabel, urlLabel, remove); rows.append(row);
    addSource.disabled = rows.children.length >= 5;
  };
  (note?.sources || []).slice(0, 5).forEach(addRow);
  addSource.addEventListener('click', () => { if (rows.children.length < 5) { addRow(); dirty = true; } });
  sources.append(rows, addSource); form.append(sources);
  const reflection = field('今の自分からひとこと（任意）', note?.reflection, 2000, true);
  const pinLabel = el('label', 'sync-toggle');
  const pin = document.createElement('input');
  pin.type = 'checkbox'; pin.checked = !!note?.pinned;
  pinLabel.append(pin, document.createTextNode('上に固定')); form.append(pinLabel);
  const submit = el('button', 'cta', '保存'); submit.type = 'submit'; form.append(submit);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!title.value.trim()) { title.setCustomValidity('言葉・行動を入力してください'); title.reportValidity(); return; }
    const savedSources = [];
    for (const row of rows.children) {
      const [name, url] = row.querySelectorAll('input');
      const normalized = originUrl(url.value);
      if (normalized === null) { url.setCustomValidity('http:// または https:// のURLを入力してください'); url.reportValidity(); return; }
      if (name.value.trim() || normalized) savedSources.push({ title: name.value.trim(), url: normalized });
    }
    const now = Date.now();
    const saved = { id: note?.id || newId('origin'), kind: kind.value, title: title.value.trim(), reason: reason.value.trim(), sources: savedSources,
      reflection: reflection.value.trim(), pinned: pin.checked, createdAt: note?.createdAt || now, updatedAt: now };
    const index = originNotes().findIndex((n) => n.id === saved.id);
    if (index < 0) db.originNotes.push(saved); else db.originNotes[index] = saved;
    if (!save()) {
      if (index < 0) db.originNotes.pop(); else db.originNotes[index] = note;
      submit.textContent = '未保存です。入力をコピーしてください';
      dirty = true;
      return;
    }
    ui.originKind = saved.kind; flashToast('端末に保存しました'); dirty = false; close(true); renderOrigin();
  });
  title.addEventListener('input', () => title.setCustomValidity(''));
  body.append(form);
  title.focus();
}
$('#origin-add').innerHTML = ICONS.plus;
$('#origin-add').addEventListener('click', () => editOrigin());
$('#origin-back').innerHTML = ICONS.chevronLeft;
$('#origin-back').addEventListener('click', () => setScreen(ui.originPrevious || 'cal'));
$('#side-arrange').onclick = () => { closeSidebar(); openArrange(); };
$('#settings-arrange').onclick = openArrange;
$('#side-origin .origin-menu-icon').innerHTML = ICONS.heart;
$('#side-origin').addEventListener('click', () => { closeSidebar(); openOrigin(); });

function openSidebar() { $('#side-scrim').hidden = false; requestAnimationFrame(() => $('#side-scrim').classList.add('is-open')); }
function closeSidebar() {
  $('#side-scrim').classList.remove('is-open');
  setTimeout(() => { $('#side-scrim').hidden = true; }, 180);
}
$('#menu-open').addEventListener('click', openSidebar);
$('#side-scrim').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeSidebar(); });
$('#side-ledger').addEventListener('click', () => { closeSidebar(); setScreen('ledger'); });
$('#side-sched').addEventListener('click', () => {
  closeSidebar();
  ui.screen = 'cal'; ui.view = 'grid';
  if (ui.gridDays === 1) ui.gridDays = 3; // 空きが見渡せるように
  ui.schedMode = true; ui.schedSlots = [];
  renderAll();
});
function openHelp() {
  if (ui.screen !== 'help') ui.prevScreen = ui.screen;
  const s = $('#help-search');
  if (s) s.value = '';
  $('#help-search-clear').hidden = true;
  ui.screen = 'help';
  renderAll(); // renderHelp / チップの描画は renderAll 経由
}
const HELP_CHIPS = ['友達と調整', 'Buddy', '日記', '着せ替え', 'プロフィール', '記念日', 'コピー', 'バックアップ', 'Notion'];
function renderHelpChips() {
  const wrap = $('#help-chips');
  if (!wrap) return;
  wrap.textContent = '';
  const cur = ($('#help-search').value || '').trim();
  if (cur) { wrap.hidden = true; return; } // 検索中はチップを隠す
  wrap.hidden = false;
  wrap.append(el('span', 'help-chips-label', 'よく見られる:'));
  for (const w of HELP_CHIPS) {
    const b = el('button', 'help-chip', w);
    b.type = 'button';
    b.addEventListener('click', () => {
      $('#help-search').value = w;
      $('#help-search-clear').hidden = false;
      renderHelp(w);
      renderHelpChips();
    });
    wrap.append(b);
  }
}
$('#side-help').addEventListener('click', () => { closeSidebar(); openHelp(); });
$('#help-back').addEventListener('click', () => setScreen(ui.prevScreen || 'cal'));
$('#person-back').addEventListener('click', () => setScreen(ui.prevScreen === 'person' ? 'insights' : (ui.prevScreen || 'insights')));
$('#peoplebook-back').addEventListener('click', () => setScreen(ui.prevScreen || 'insights'));
$('#help-search').addEventListener('input', (e) => {
  $('#help-search-clear').hidden = !e.target.value;
  renderHelpChips();
  renderHelp(e.target.value);
});
$('#help-search-clear').addEventListener('click', () => {
  $('#help-search').value = '';
  $('#help-search-clear').hidden = true;
  renderHelpChips();
  renderHelp('');
  $('#help-search').focus();
});

/* ヘルプ（使い方・FAQ）: カテゴリ別Q&A。各項目は「短い答え」＋必要なら「もっと詳しく」。
   検索は質問・答え・詳細・カテゴリを対象にキーワードで絞り込む。 */
const HELP_FAQ = [
  ['はじめかた', [
    { q: 'このアプリは何ができる？', a: '右下の「＋」から予定やタスクを追加して、今日の流れを確認できます。友達との日程調整、習慣の記録、日記、記念日、プロフィール帳、家計簿も使えます。', more: '日・週・時間・月・年を切り替えられます。「振り返り」では、できたことや睡眠のほか、場所や繰り返し会った予定から過去の記録を探せます。' },
    { q: 'アカウント登録は必要？', a: '端末だけで予定や日記を使うなら不要です。クラウド同期や友達調整の発行には「設定 → 連携・同期 → アカウントと同期」でログインしてください。', more: '調整リンクの受け手はログイン不要です。BuddyのAI会話には管理者本人のログインと送信への同意が必要です。' },
    { q: 'お金はかかる？', a: '端末内の記録、使い方の検索、Buddyの端末内の応答に追加料金はかかりません。外部サービスにはそれぞれ利用条件や無料枠があります。', more: 'Buddyは無料枠の上限に達するとAI回答を停止します。有料サービスへの自動切り替えはありません。' },
  ]],
  ['記録とデータ（保存・消える？）', [
    { q: '書いた内容は保存される？', a: '予定・タスク・記念日の入力画面は「保存」で確定します。日記の入力やプロフィールの変更は端末に自動保存されます。', more: 'ブラウザのデータを消す前には、バックアップとクラウド同期の状態を確認してください。' },
    { q: 'データが消えることはある？', a: 'ブラウザのサイトデータを消すと、端末の記録や控えが消えることがあります。大切な記録はファイルにも書き出しましょう。', more: '設定 → 連携・同期 → アカウントと同期で「同期済み」と最終同期の日時を確認できます。未同期の変更は別の端末には届きません。' },
    { q: 'バックアップの取り方は？', a: '設定 → アカウント・データ → バックアップ →「バックアップを書き出す」でファイルを保存できます。', more: 'プロフィールの写真、ビジョンボードの端末内画像、Buddyの設定や画像はこのファイルに含まれません。元の画像も保管してください。' },
    { q: '機種変更・別の端末に移すには？', a: '元の端末で「同期済み」を確認し、新しい端末のTaskAREで同じGoogleアカウントにログインします。設定 → 連携・同期 → アカウントと同期で「記録と家計簿を同期する」をオンにして、初回の比較を確定します。', more: '比較画面が出なければ「端末とクラウドを比較・同期」を押します。PCのログイン時刻が新しいだけで過去の記録が消えることはありません。端末だけに保存した写真や友達調整の発行履歴は移りません。Googleカレンダー連携は別の設定です。' },
    { q: '「端末とクラウドを比較・同期」はいつ使う？', a: '新しい端末で初めて使うときや、別の端末での変更が届かないときに使います。「結合後」の件数と削除の表示を確かめ、問題がなければ同期します。', more: '初回は片方だけにある記録を残します。次回からは前回の同期後に編集・削除した内容も反映されます。件数に違和感があればキャンセルし、両端末でバックアップを書き出しましょう。' },
    { q: '同期で内容が違うときはどうする？', a: 'プロフの別々の欄は自動でまとめます。同じ欄に別の内容を入れた場合は、それぞれ残したい内容を選びます。', more: '「この端末」は今見ている端末、「クラウド」は他の端末からも同期された記録です。わからない場合はキャンセルできます。入力中に届いた変更は入力後に再確認します。' },
    { q: '「クラウドの控えを確認」で何が戻せる？', a: '誤って記録を消したときなどに、保存日を指定して当時の件数を確認できます。日付は予定の日ではなく、クラウドに変更を書き込んだ日です。', more: '控えはその日最初の書き込み直前の状態です。初回作成日は最初に保存した状態で、書き込みのない日は控えがありません。復元前に今の記録をファイルに保存しましょう。復元すると端末の同期が止まります。内容を確かめてから再開してください。' },
    { q: 'ホーム画面に置ける？（アプリみたいに）', a: 'できます。ブラウザの「ホーム画面に追加」で、アプリのように全画面で開けます。', more: 'iPhoneはSafariの共有ボタン →「ホーム画面に追加」。Androidはメニュー →「ホーム画面に追加」。' },
  ]],
  ['基本の使い方', [
    { q: 'タスクと予定の違いは？', a: 'タスクはチェックで「完了」にできるやること。予定は時間指定や終日で登録できる出来事です。', more: 'タスクには所要時間を入れてタイマーで実行できます。予定は終了日を入れると、旅行など複数日にまたぐ帯で表示できます。' },
    { q: '使いたい機能だけを表示するには？', a: '左上メニューの「表示を整理する」か、設定 → 見た目・表示 → 起動時に開く画面から、希望する毎日と起動画面を選びます。', more: '適用前に表示の変更を確認できます。隠した機能の記録は残り、設定 → 表示する項目で戻せます。' },
    { q: '「誰と」で漢字の名前を探すには？', a: 'プロフの編集でふりがなを登録し、「誰と」にひらがなを2文字以上入力します。本名の姓と名を空白で区切ると候補に姓が出ます。', more: '同じ呼び方の人は別々の登録名にして、呼び方を同じにします。姓は「候補に添える姓」でも指定できます。' },
    { q: '5つのビュー（日・週・時間・月・年）の使い分けは？', a: '「日」は今日に集中、「週」は1週間の消化、「時間」は時間割で空きを見る、「月」は全体、「年」はざっくり。上のタブで切り替えます。', more: '使わないビューは設定 →「見た目・表示」→「表示する項目」で隠せます（データは消えません）。' },
    { q: 'iPhoneをロック中にも通知を受けるには？', a: 'タイマー終了の通知でショートカットの手順を開きます。設定後に集中画面から残り秒数を時計へ渡し、開始を確認します。', more: '記念日は「大切な日の通知」でカレンダー用に保存し、対応アプリに取り込みます。変更は自動反映されません。' },
    { q: 'タイマーの使い方は？', a: 'タスクの▶から集中タイマーを開けます。所要時間がなくても、時間を選ぶかカウントアップで計れます。完了すると、実際にかかった時間で開始・終了時刻を自動で記録します。', more: '同時に動かせるタイマーは1つ。アプリを閉じても続き、開き直すと残り時間が復元されます。' },
    { q: 'サブ項目（詳細）って何？', a: '大きなタスクの中に小さな項目をぶら下げられます。例：「読書」の中に本の名前。作成・編集画面で追加でき、チェックで1つずつ完了できます。', more: 'サブ項目はNotion連携にも反映されます（メモ欄に「【タスク名｜詳細】」の形で）。' },
    { q: 'ルーティン（習慣）は？', a: '毎日・平日・曜日ごとなど、繰り返すことをまとめて管理できます。達成を続けると連続記録が伸びます。', more: '「タスク型」（歯みがき等の習慣）と「予定型」（出勤・休み等）があります。やめるときは「今日以降だけやめる（過去は残す）」も選べます。' },
  ]],
  ['家計簿', [
    { q: '家計簿はどこから開く？', a: '下部ナビか、今日・カレンダーの左上メニューから「家計簿」を開きます。', more: '設定 → 見た目・表示 → 表示する項目で、下部ナビの家計簿を表示・非表示にできます。' },
    { q: '支出や収入を記録するには？', a: '「入力」で支出か収入を選び、金額・日付・カテゴリと必要ならメモを入れて記録します。専用カレンダーで日付を選び、明細を押すと編集・削除できます。', more: 'カテゴリは「＋ 追加」で名前・アイコン・色を選びます。後から家計簿の「メニュー」で編集できます。' },
    { q: '過去の収支や予算の残りを見たい', a: '「レポート」で月を切り替え、支出・収入それぞれの内訳を確認します。「予算」は月全体と支出カテゴリ別に金額を入力し、下の「予算を保存」を押します。', more: '空欄で保存すると、その項目の予算を解除します。' },
    { q: '家計簿はどこに保存される？', a: '端末に保存し、本人のアカウントで同期を確認すると別端末でも開けます。', more: '共有カレンダーには表示されません。書き出すファイルにも含まれるため安全に保管してください。' },
  ]],
  ['日程調整（スケジュール調整）', [
    { q: '調整リンクの発行が進まないときは？', a: 'ログイン、予定名、これからの空き日時を確認します。「発行中」の間は重ねて押す必要はありません。画面を閉じても、発行が完了したら同じ端末の「友達と調整」から開けます。', more: '「戻る」で入力画面へ、「×」で時間割へ戻ります。すでに発行したリンクは「この端末で発行したリンク」から開けます。' },
    { q: '友達と調整するには？', a: 'メニュー → スケジュール調整で候補を1〜5つ選び、「友達と調整」をタップ。予定名、回答人数（1〜30人）、複数選択か1つだけかを決めて「調整リンクを発行」を押します。', more: '「案内文をコピー」で日時とリンクをまとめて送れます。コピーできないときは「案内文を見る」を開き、本文を長押ししてください。' },
    { q: '友達の回答や備考は誰が見られる？', a: 'リンクを知る全員がニックネーム、○×、備考を見られます。ログイン不要で、全て不可でも回答できます。備考は任意で200文字までです。', more: '同じ日時を何人でも選べます。回答は1人1回で、送信後は変更できません。同じニックネームは使えません。' },
    { q: '発行した友達調整のリンクに戻りたい', a: '発行した端末で「スケジュール調整 → 友達と調整」を開き、履歴の予定名を選びます。候補の選び直しは不要です。「回答を更新」で最新の集計を確認できます。', more: '主催者が日時を選び「確定して予定に追加」を押すと自分のマイカレンダーに登録されます。参加者への自動メールはありません。' },
    { q: '5時間の空きや120分を選ぶには？', a: '30・60・90・120分のほか、「自由」では上限を15分〜12時間で指定できます。初期値は5時間です。', more: 'タップすると上限か次の予定・候補・日末まで広がります。左上の丸で開始、右下の丸で終了、中央を上下に動かして15分単位で調整。中央をタップすると解除します。PCは空き時間を下にドラッグしても選べます。' },
    { q: '1対1の予約と自動案内の違いは？', a: '「リンクを発行」は相手が1つ選んだら確定する予約です。「自動案内リンク」は主催者のGoogle追加連携後、確定した予定の登録とメール案内を行います。', more: '候補だけ伝えたい場合は「定型文をコピー」。友達と複数人で投票する場合は「友達と調整」を使います。' },
  ]],
  ['予定・タスクと振り返り', [
    { q: '同じ名前の予定をまとめて削除したい', a: '月の「選択」で開始日と終了日を指定し、予定名を検索。タイトルを選び、消す日だけチェックするか「全選択」を押します。日付と件数を確認して削除し、直後は「元に戻す」で取り消せます。', more: '繰り返しは選んだ回だけが対象です。複数日予定は開始日で探し、予定全体を削除します。非表示・共有・Google連携・招待・予約は対象外です。' },
    { q: '同じ予定やタスクを複数月にコピーしたい', a: '対象の詳細 →「複数月にコピー」で、カレンダーの日付を選ぶか、期間と曜日を指定します。「一緒にコピーする項目」で、時刻・場所・メモ・月の優先表示などを選び、件数を確認して反映します。「名前だけ」で全項目を外せます。', more: '曜日指定は今日以降が対象です。タスクは未完了で追加されます。' },
    { q: '入力中に過去の名前を候補に出すには？', a: '予定やタスクのタイトルに、以前使った名前の読みをひらがなで3文字以上入力します。候補を押すと、タイトルのほか空いている時刻・場所・誰とを補えます。日付は変わりません。' },
    { q: '月の時間指定だけ色文字にしたい', a: '月の「予定表」「TimeTree風」で使えます。設定 → 見た目・表示 → 月の予定のフチ・色分けで「時間指定は色文字と薄い背景」を選びます。', more: '終日は白文字と塗りつぶしです。「予定の色を反転」とは切り替えて使います。' },
    { q: '終了したルーティンはどこ？', a: '終了日の翌日からルーティンの「終了済み」に移ります。過去の記録は残ります。続ける場合は終了日を変更できます。' },
    { q: '場所や予定から振り返るには？', a: '「振り返り」の下にある「場所から振り返る」「予定から振り返る」を開きます。場所は予定とタスクが対象で、予定名は同じタイトルが2回以上あると表示されます。' },
  ]],
  ['日記・記念日', [
    { q: '音声で日記を書きたい', a: '日ビュー下部の「あのね。ノート」を開き、入力欄でキーボードの音声入力を使えます。ノート名は設定で変更できます。', more: '長文も入力できます。端末と同期の容量には上限があります。Buddyは日記を自動で読みません。Notion連携済みなら「この日をNotionに送る」でその日の記録を送れます。' },
    { q: '誕生日を記念日フォルダにまとめたい', a: '「記念日 → ＋ フォルダ」で「誕生日」を作成。記念日の追加・編集でフォルダを選び保存します。フォルダを解除しても中の記念日は未分類に残ります。', more: '個別に通知日を選べます。通知の設定と端末の許可も確認してください。タブがない場合は「設定 → 見た目・表示 → 表示する項目」で表示します。' },
  ]],
  ['プロフィール帳', [
    { q: 'プロフィール帳で本名の登録やピン留めをするには？', a: '「プロフ」で人を開き「編集」から本名と呼び方を別々に記録できます。本名でも検索できます。', more: '星はお気に入りの絞り込みに使います。「すべて」の先頭に固定するときは右端のピンを押します。もう一度押すと解除できます。' },
    { q: 'プロフィールの頭文字を写真や動物にしたい', a: '「プロフ」で人を開き「編集」から写真か6種類のキャラクターを選びます。「頭文字に戻す」で解除できます。', more: '写真はこの端末にだけ保存されます。別の端末では頭文字が表示されます。' },
    { q: 'プロフィール帳を友達に書いてもらえる？', a: 'プロフィールから本人記入用リンクを発行して渡せます。誕生日・血液型・MBTI・恋愛MBTI・好きな人の質問は任意です。自分用メモと回答は別々に表示されます。' },
  ]],
  ['原点ノート・ビジョンボード', [
    { q: '写真や言葉を集めて目標を見返したい', a: '「ルーティン」からビジョンボードを開いて「＋ 新しいボード」を選びます。写真は端末内に保存されるので、元の写真も手元に残してください。' },
    { q: '原点ノートって何？', a: 'メニューから開き、大切にしたいこと・やめたい行動とその理由、参考リンクなどをまとめておけます。' },
  ]],
  ['Buddy（バディ）', [
    { q: 'Buddyの会話は無料で使える？', a: '設定の「Buddy」で表示をオンにし、相棒をタップして「会話」を開きます。外部送信をオフにしたまま、端末内で挨拶や使い方への短い返事を受け取れます。', more: '自由なAI会話は管理者本人のログインと送信への同意が必要です。送信間隔は5秒以上、1日最大30回。無料枠や通信の状況で早く止まる場合もあります。' },
    { q: 'Buddyの送信内容や会話は残る？', a: 'AIに送るのは入力した文章と直近のAI会話、名前・呼ばれ方・口調です。日記・予定・写真や端末内のやり取りを自動で送りません。', more: '会話は画面を閉じると消えます。AIが使えない場合は同意を外して端末内の応答に切り替えられます。' },
  ]],
  ['共有・同期（家族や友達と）', [
    { q: '写真と一緒に思い出だけを共有したい', a: '設定 → 連携・同期 → 思い出シェアカレンダーから作成し、参加してほしい人を招待します。作成・参加すると「思い出」を開けます。', more: '参加者はログインし、設定 → 連携・同期 → 共有カレンダーの「招待コードで参加」へ。先にオーナーに参加IDを登録してもらいます。参加直後は閲覧専用です。写真は1件4枚、カレンダー全体で100枚まで。メモを「共有しない」にしても写真は共有されます。' },
    { q: '家族や友達と一緒に使える？', a: '使えます。アプリのURLを教えれば、相手も自分のデータで独立して使えます。', more: '予定を「一緒に見る」には共有カレンダー機能を使います（設定 →「連携・同期」→「共有カレンダー」で作成し、参加IDを登録して招待コードを渡す）。' },
    { q: 'リンクを共有したら個人情報は漏れない？', a: '共有先にご注意ください。友達調整ではリンクを知る全員が予定名、候補日時、ニックネーム、○×、備考、確定日時を確認できます。', more: 'プロフィール帳の本人記入リンクも、リンクを知る人が回答を読めます。共有カレンダーは参加者に予定の内容が見えます。' },
    { q: '無料のまま何人まで使える？', a: '友達調整は1リンクあたり1〜30人です。サービス全体の無料枠は、人数だけでなく読み書きの回数や保存量で変わります。', more: '' },
    { q: 'クラウド同期は安全？', a: 'ログインはGoogleの仕組みを使い、パスワードはアプリ側で保持しません。自分のデータは自分だけが読み書きできるよう、サーバー側のルールで守られています。', more: 'Notionのトークンなどの秘密情報は、ブラウザではなくサーバー（Cloudflare Worker）にだけ保存され、外に出ません。' },
  ]],
  ['連携（Google・Notion）', [
    { q: 'Googleカレンダーと連携できる？', a: 'できます。設定 →「連携・同期」→「Googleカレンダー連携」から。予定の読み込み・書き込み、Google Meetの自動発行に対応します。', more: '「その場連携」はすぐ使えますが約1時間で切れます。「常時連携」にすると自動更新で切れにくくなります（無料のCloudflare Worker設定が必要）。' },
    { q: 'コピーした予定もまとめてGoogleに送りたい', a: '設定 → Googleカレンダー連携 →「未登録の予定を確認・Google側を整理」で開始日と期間を選び、照合します。同じ日・同じ名前の予定を除いた候補から選んで送れます。', more: '「Google側だけ削除」は、自分が作成・主催した招待なしの通常の単発予定が対象。TaskAREには残ります。Google側の削除はここから取り消せません。' },
    { q: 'Googleに送られるのはどれ？くりかえしも送られる？', a: '個別連携をオンにした単発の予定・タスクと、設定の照合画面で選んだ単発の予定です。毎日・毎週などのくりかえしは対象外で、オンにしても送られません。', more: 'タスクもGoogle側では「予定」として入ります。設定 → Googleカレンダー連携の「新しい予定・タスクを、はじめからGoogleにも登録する」をオンにすると、追加画面のスイッチが最初からオンになります（1件ずつオフにもできます）。' },
    { q: '日をまたぐ予定はGoogleでも1本になる？', a: 'なります。終了日を入れた終日の予定は、Googleでも開始日〜終了日の1本の帯で入ります。時刻つきで終了が開始より前のとき（22:00〜01:00 など）は、翌日の終了として入ります。', more: '時刻を決めた予定・タスクは、Googleにもまったく同じ時刻で入ります。開始時刻だけのときは開始〜1時間後になります（タイマーの「所要時間」は使いません）。' },
    { q: 'Googleに送られないものは？', a: '日記・詳細（サブ項目）・リンク・色・カレンダーの分類・完了状態は送られません。タイトル・場所・メモ・誰と、は送られます（メモと誰とはGoogleの「説明」に入ります）。', more: 'Google側で予定を消したり変えたりしても、アプリには戻ってきません（アプリ→Googleの一方通行です）。逆にGoogleの予定はカレンダーに表示されますが、アプリからは編集・削除できません。' },
    { q: 'Notionの設定なしで日記を使いたい', a: '設定 → Notion連携 → 日記をテキストで書き出す。期間を選ぶと、原文を確認して保存できます。', more: '最初は日記だけです。ひとこと・睡眠・完了件数も選べます。バックアップ全体を外部に渡す必要はありません。' },
    { q: 'Notionに記録を残せる？', a: '残せます。設定 →「連携・同期」→「Notion連携」から、日記・メモ・できたこと・睡眠を1日1ページで自動保存できます。', more: 'Notion連携には各自のNotionデータベースと、中継用の無料Cloudflare Workerの用意が必要です。手順はアプリ内の案内とリポジトリの notion-worker.js に書いてあります。' },
    { q: 'Notion連携は友達も同じ設定が必要？', a: 'はい。Notion連携は一人ひとりが自分のNotionと自分のWorkerを用意する必要があります。', more: 'あなたのWorkerを他の人が使うと、あなたのNotionに書き込まれてしまうため、各自が自分の分をセットアップします。' },
  ]],
  ['今日の整理', [
    { q: '「整理」ボタンって何？', a: '今日の「日」ビューの上に出る小さなボタンです。今日の予定・タスク・ルーティンを一覧で見て、やらないものをまとめて外したり、できたものにチェックを入れたりできます。', more: '朝は「今日やることを決める」、夜は「できたことを記録する」向きに、時間帯でボタンの並びと文言が変わります。' },
    { q: '整理で外すと、ルーティンごと消える？', a: '消えません。外れるのはその日の分だけです。ルーティンの設定も、ほかの日も変わりません。', more: '単発の予定・タスクは削除されますが、「元に戻す」ですぐ戻せます（まとめて戻ります）。' },
  ]],
  ['見た目・こまったとき', [
    { q: 'Buddyの見た目や名前を変えたい', a: '設定で「Buddy」を開き、相棒・名前・呼ばれ方・話し方を変えられます。自分のPNG・WebP画像（2MBまで）も使えます。', more: '画面に浮かぶ相棒はドラッグして移動できます。位置と画像はこのブラウザに保存されます。' },
    { q: '背景を自動で変えたい', a: '設定 → 見た目・表示 → デザイン・着せ替え → 配色デザイン → 背景の自動切り替えで、間隔を選んでから対象を選びます。', more: '3・6・12・24時間は設定時刻から、毎日・3日ごとは午前0時に切り替えます。閉じていた間の分は次に開いたときに反映します。手動で配色やお気に入りを選ぶと停止します。' },
    { q: '予定がなくてもプロフを作れる？', a: 'プロフ →「＋ プロフを作る」で呼び名を登録できます。写真やキャラクターをタップすると、指を広げたり＋と−を押したりして拡大できます。', more: '写真は保存した端末だけで見られます。画像を動かすには拡大後にドラッグします。' },
    { q: '配色に合わせてカレンダーやボタンの形も変えたい', a: 'デザイン・着せ替え → 配色デザイン → デザインシステムで配色を選び、「デザインシステムのUIを使う」をオンにします。', more: '対象の11種類だけで有効です。「スタイル」でも切り替えられ、オフにすると元の形に戻ります。' },
    { q: '動く星空や光の粒を背景に使いたい', a: '設定 → 見た目・表示 → デザイン・着せ替え → 配色デザイン → 光の粒から選べます。', more: '明るい配色と暗い配色で光の見え方が変わります。iPhoneの「視差効果を減らす」がオンなら静止画で表示します。' },
    { q: 'タイマーのデザインを変えたい', a: '設定 → 見た目・表示 → タイマーのデザインを開きます。分類名を開くと全20種類から選べます。「光の粒」には北極星、花霞、蛍の森があります。', more: '配色と別に選べます。カウントアップは標準のリング表示です。' },
    { q: '色やデザインを変えたい', a: '設定 → 見た目・表示 → デザイン・着せ替えで配色・フォント・形・アクセント・昼夜スイッチを変更できます。組み合わせはお気に入りに保存できます。', more: '春夏秋冬・風林火山は昼と夜で絵が変わります。全36配色で「カードの質感」をすりガラスにできます。「下部ナビ・アイコン」でバナーとアイコンを別々に選べます。右上の昼夜スイッチを長押しするとお気に入りを呼び出せます。' },
    { q: '設定が多くて目的の項目が見つからない', a: '設定はカテゴリ別に折りたたまれています。見出しをタップで開閉。目的のカテゴリだけ開いて使ってください。', more: '' },
    { q: '同期やNotionがうまくいかない', a: 'まず通信環境を確認し、設定から一度ログインし直す・再連携すると直ることが多いです。', more: 'Notion/Googleの常時連携はWorkerの設定（貼り替え・環境変数）が最新か確認してください。予約リンクが相手側で開かないときは、Firebaseのセキュリティルールが公開済みかを確認します。' },
  ]],
];
function helpMatches(item, cat, q) {
  const hay = `${cat} ${item.q} ${item.a} ${item.more || ''}`.toLowerCase();
  return q.split(/\s+/).filter(Boolean).every((w) => hay.includes(w.toLowerCase()));
}
function renderHelp(query) {
  const list = $('#help-list');
  if (!list) return;
  list.textContent = '';
  const q = (query || '').normalize('NFKC').trim();
  let shown = 0;
  for (const [cat, items] of HELP_FAQ) {
    const hits = q ? items.filter((it) => helpMatches(it, cat, q)) : items;
    if (!hits.length) continue;
    list.append(el('p', 'help-cat', cat));
    for (const it of hits) {
      shown += 1;
      const card = el('div', 'help-q');
      const head = el('button', 'help-q-head');
      head.type = 'button';
      head.append(el('span', 'help-q-t', it.q));
      head.append(el('span', 'acc-chev'));
      const body = el('div', 'help-q-body');
      body.append(el('p', 'help-a', it.a));
      if (it.more) {
        const moreBtn = el('button', 'help-more', 'もっと詳しく');
        moreBtn.type = 'button';
        const moreP = el('p', 'help-a help-more-text', it.more);
        moreP.hidden = true;
        moreBtn.addEventListener('click', () => { moreP.hidden = !moreP.hidden; moreBtn.textContent = moreP.hidden ? 'もっと詳しく' : '閉じる'; });
        body.append(moreBtn, moreP);
      }
      head.addEventListener('click', () => card.classList.toggle('is-open'));
      if (q) card.classList.add('is-open'); // 検索中は開いて見せる
      card.append(head, body);
      list.append(card);
    }
  }
  if (!shown) list.append(el('p', 'help-empty', '見つかりませんでした。別のことばで探してみてください（例：保存・共有・タイマー）。'));
}
$('#side-backup').addEventListener('click', () => { closeSidebar(); if (downloadBackup()!==false) flashToast('バックアップの保存先を確認してください'); });
$('#side-settings').addEventListener('click', () => { closeSidebar(); setScreen('settings'); });

// 定型文の設定
$('#sched-template').addEventListener('input', (e) => { db.settings.schedTemplate = e.target.value; persistLocal(); });
$('#sched-template-reset').addEventListener('click', () => {
  delete db.settings.schedTemplate;
  $('#sched-template').value = SCHED_TPL_DEFAULT;
  persistLocal();
  flashToast('定型文を初期状態に戻しました');
});

/* ----- 時間割: タップで時間枠（下書き）→ つまみで開始・終了を調整 → 「予定」として追加 ----- */

function tgStrToMin(s) { const [h, m] = s.split(':').map(Number); return h * 60 + m; }
function tgMinToStr(min) { return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`; }

function tgAddDraft(col, key, y) {
  document.querySelectorAll('.tg-draft').forEach((n) => n.remove()); // 下書きは1つだけ
  let start = Math.max(0, Math.min(23 * 60, Math.floor(y / (TG_HOUR_H / 2)) * 30)); // 30分刻みで開始
  let end = Math.min(24 * 60, start + 60);
  const d = el('div', 'tg-draft');
  const lbl = el('span', 'tg-dlbl mono');
  const h1 = el('span', 'tg-handle tg-h1');
  const h2 = el('span', 'tg-handle tg-h2');
  const bar = el('div', 'tg-dbar');
  const okB = el('button', 'tg-dok', '予定を追加');
  okB.type = 'button';
  const noB = el('button', 'tg-dcancel');
  noB.type = 'button';
  noB.setAttribute('aria-label', 'キャンセル');
  noB.textContent = '×';
  bar.append(okB, noB);
  d.append(lbl, h1, h2, bar);
  const sync = () => {
    d.style.top = `${(start / 60) * TG_HOUR_H}px`;
    d.style.height = `${((end - start) / 60) * TG_HOUR_H}px`;
    lbl.textContent = `${tgMinToStr(start)}〜${tgMinToStr(end)}`;
  };
  sync();
  const drag = (handle, apply) => { // つまみを上下にドラッグ（15分刻み）
    handle.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      handle.setPointerCapture(e.pointerId);
      const move = (ev) => {
        apply(Math.round(gridY(col, ev.clientY) / (TG_HOUR_H / 4)) * 15);
        sync();
      };
      const up = () => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', up);
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', up);
    });
  };
  drag(h1, (m) => { start = Math.max(0, Math.min(end - 15, m)); });
  drag(h2, (m) => { end = Math.min(24 * 60, Math.max(start + 15, m)); });
  // 枠そのものを掴む → 長さはそのまま上下に移動（15分刻み）
  d.addEventListener('pointerdown', (e) => {
    if (e.target !== d && e.target !== lbl) return;
    e.preventDefault();
    e.stopPropagation();
    d.setPointerCapture(e.pointerId);
    const dur = end - start;
    const grab = gridY(col, e.clientY) - (start / 60) * TG_HOUR_H; // 枠内のどこを掴んだか
    const move = (ev) => {
      let ns = Math.round((gridY(col, ev.clientY) - grab) / (TG_HOUR_H / 4)) * 15;
      ns = Math.max(0, Math.min(24 * 60 - dur, ns));
      start = ns;
      end = ns + dur;
      sync();
    };
    const up = () => {
      d.removeEventListener('pointermove', move);
      d.removeEventListener('pointerup', up);
    };
    d.addEventListener('pointermove', move);
    d.addEventListener('pointerup', up);
  });
  okB.addEventListener('click', (e) => {
    e.stopPropagation();
    d.remove();
    openSheet('add', { dateKey: key, time: tgMinToStr(start), timeEnd: tgMinToStr(end), type: 'event' });
  });
  noB.addEventListener('click', (e) => { e.stopPropagation(); d.remove(); });
  col.append(d);
}

/* ----- day（タイムライン） ----- */

/* 「日」ビューの先頭に出す、その日の祝日名と天気。どちらも無ければ何も出さない */
function buildDayInfo(d) {
  const hn = holidayName(d);
  const wt = wxText(toKey(d));
  if (!hn && !wt) return null;
  const bar = el('div', 'dayinfo');
  if (hn) bar.append(el('span', 'dayinfo-hd', hn));
  if (wt) {
    const w = el('span', 'dayinfo-wx', wt);
    if (db.weather && db.weather.name) w.title = `${db.weather.name}の天気`;
    bar.append(w);
  }
  return bar;
}

function appendDayRecords(body, key) {
  if (!sectionHidden('daylog')) body.append(buildDayLogCard(key));
  if (!notionReady()) return;
  const send = el('button', 'notion-day-send', 'この日をNotionに送る');
  send.type = 'button';
  send.addEventListener('click', async () => {
    send.disabled = true;
    send.textContent = '送信中…';
    try {
      await notionPush(key, { silent: false, archive: true });
    } finally {
      send.disabled = false;
      send.textContent = 'この日をNotionに送る';
    }
  });
  body.append(send);
  if ((db.dayLogs[key]||'').length>2000) body.append(el('p','hint','長文はこのボタンでNotionのページ本文にも残せます。内容が変わると別の版を追記します。中継の更新が必要です。'));
}

function renderDay(body) {
  const key = toKey(ui.cursor);
  if (offerSetup && key === todayKey() && !db.settings.syncUser && !db.events.length && !db.tasks.length) {
    const intro = el('div', 'card arrange-note');
    const begin = el('button', 'arrange-btn', '質問に答えて表示を整理する');
    const skip = el('button', 'who-chip', '今はこのまま');
    begin.onclick = openArrange;
    skip.onclick = () => { dismissArrange(); intro.remove(); };
    intro.append(el('strong', '', 'どんな毎日を送りたいですか？'), begin, skip);
    body.append(intro);
  }
  if (key === todayKey()) {
    const due = TaskareReminders.due(db.anniversaries, key);
    if (due.length) body.append(el('p', 'reminder-today', due.map((a) => `${a.title}：${a.days ? `あと${a.days}日` : '今日'}`).join(' / ')));
  }
  const info = buildDayInfo(ui.cursor);
  if (info) body.append(info);
  if (db.running) body.append(buildRunCard());

  // この日の記念日をお祝い表示（あれば）
  const cur = ui.cursor;
  for (const a of db.anniversaries) {
    if (!annivOccursOn(a, cur)) continue;
    const [ay] = a.date.split('-').map(Number);
    const years = !a.holiday && annivRepeat(a) === 'yearly' ? cur.getFullYear() - ay : null;
    const banner = el('div', 'anniv-banner');
    banner.innerHTML = ICONS[annivIconName(a)];
    banner.append(el('span', '', `「${a.title}」${years ? `（${years}周年）` : ''}`));
    body.append(banner);
  }

  if (!sectionHidden('sleep')) body.append(buildSleepCard(key));

  const items = itemsFor(key).filter(it => passFilter(it) || it.id === ui.selectedItemId);
  const stats = tasksStatsFor(key);
  if (stats.total > 0 && stats.done === stats.total) {
    const cel = el('div', 'celebrate');
    cel.innerHTML = `${ICONS.sprout}<p><strong>この日のタスク、ぜんぶ完了！</strong>ひとつずつ積み上がっています。</p>`;
    body.append(cel);
  }

  if (items.length === 0) {
    body.append(el('p', 'empty', 'まだ何もありません。右下の「＋」からタスクや予定を追加してみましょう。'));
    appendDayRecords(body, key);
    return;
  }
  const tl = el('div', 'tl');
  let prevEnd = null; // 直前の予定の終了（or開始）時刻。時間の「あいだ」を表示するため
  for (const it of items) {
    // 時間が流れている感じ: 前の予定との空き時間を薄く表示
    if (it.time) {
      const startMin = toMin(it.time);
      if (prevEnd != null && startMin - prevEnd >= 30) {
        const gap = el('div', 'tl-gaprow');
        gap.append(el('span', ''));
        gap.append(el('span', 'tl-rail tl-rail-gap'));
        gap.append(el('span', 'tl-gap', `${fmtDur(startMin - prevEnd)}のあいだ`));
        tl.append(gap);
      }
      prevEnd = Math.max(prevEnd ?? 0, it.timeEnd ? toMin(it.timeEnd) : startMin);
    }
    const row = el('div', `tl-row${it.done ? ' is-done' : ''}${it.kind === 'event' ? ' is-event' : ''}${it.kind === 'gcal' ? ' is-gcal' : ''}${it.span ? ' is-span' : ''}`);
    const timeCell = el('span', 'tl-time mono');
    if (it.span) {
      timeCell.append(el('span', 'tl-span-day', `${it.span.dayIndex}日目`));
      timeCell.append(el('span', 'tl-span-of', `/${it.span.dayCount}日`));
    } else if (it.time) {
      timeCell.append(el('span', 'tl-start', it.time));
      if (it.timeEnd) timeCell.append(el('span', 'tl-end', it.timeEnd)); // 終了時刻を下に添える
    }
    row.append(timeCell);
    row.append(el('span', 'tl-rail'));
    const slot = el('div', 'tl-item');
    slot.append(buildItemCard(it));
    row.append(slot);
    tl.append(row);
  }
  body.append(tl);
  appendDayRecords(body, key);
}

// まとめ日記の名前（設定で変更可・空欄なら既定）
function dayLogName() { return (db.settings.dayLogName || '').trim() || 'あのね。ノート'; }

// 「あのね。ノート」: その日まるごとの感想を書くまとめ日記（日ビュー最下部）
// プレビュー（全文表示）→「編集」で入力、という流れにして、長文でも切れずに読み返せるようにする
function buildDayLogCard(key) {
  const card = el('div', 'daylog-card');
  card.append(el('p', 'daylog-title', dayLogName()));
  const text = db.dayLogs[key] || '';
  if (ui.dayLogEditKey === key) {
    const ta = document.createElement('textarea');
    ta.className = 'daylog-input';
    ta.rows = 6;
    const warning = el('p', 'hint');
    warning.setAttribute('role','alert');
    ta.placeholder = '今日はどんな一日だった？　まるっと書き残しておこう。';
    ta.value = text;
    const original = text; // キャンセル時はここへ戻す
    // 入力中も自動保存（別の日へ移動しても消えないように）
    ta.addEventListener('input', () => {
      const v = ta.value.trim();
      if (v) db.dayLogs[key] = ta.value; else delete db.dayLogs[key];
      warning.textContent = save() ? '' : '未保存です。画面を閉じる前に全文をコピーしてください。';
    });
    card.append(ta,warning);
    const acts = el('div', 'daylog-acts');
    const linkB = el('button', 'iconbtn', '');
    linkB.type = 'button'; linkB.innerHTML = ICONS.link;
    linkB.setAttribute('aria-label', 'リンクを挿入'); linkB.title = 'リンクを挿入';
    linkB.addEventListener('click', () => insertDayLogLink(ta));
    acts.append(linkB);
    const saveB = el('button', 'cta', '保存');
    saveB.type = 'button';
    saveB.addEventListener('click', () => { if (warning.textContent) return; ui.dayLogEditKey = null; renderAll(); });
    const cancelB = el('button', 'cta ghost', 'キャンセル');
    cancelB.type = 'button';
    cancelB.addEventListener('click', () => {
      if (original) db.dayLogs[key] = original; else delete db.dayLogs[key];
      ui.dayLogEditKey = null;
      save(); renderAll();
    });
    acts.append(saveB, cancelB);
    card.append(acts);
    setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 0);
  } else if (text) {
    const preview = el('div', 'daylog-preview');
    appendNoteLinks(preview, text);
    card.append(preview);
    const editB = el('button', 'cta ghost daylog-edit', '編集');
    editB.type = 'button';
    editB.addEventListener('click', () => { ui.dayLogEditKey = key; renderAll(); });
    card.append(editB);
  } else {
    const empty = el('button', 'daylog-empty', '今日のことを書く');
    empty.type = 'button';
    empty.addEventListener('click', () => { ui.dayLogEditKey = key; renderAll(); });
    card.append(empty);
  }
  return card;
}

/* ----- week ----- */

function renderWeek(body) {
  const start = startOfWeekMon(ui.cursor);
  for (let i = 0; i < 7; i += 1) {
    const day = addDays(start, i);
    const key = toKey(day);
    const row = el('div', 'wk-row');

    const dateBlock = el('button', `wk-date${key === todayKey() ? ' is-today' : ''}`);
    dateBlock.type = 'button';
    dateBlock.setAttribute('aria-label', `${day.getMonth() + 1}月${day.getDate()}日をデイリー表示で開く`);
    dateBlock.append(el('span', `dnum${dayColorClass(day)}`, String(day.getDate())));
    dateBlock.append(el('span', `wd${day.getDay() === 0 ? ' sun' : day.getDay() === 6 ? ' sat' : ''}`, WD_EN[day.getDay()]));
    dateBlock.addEventListener('click', () => { ui.cursor = day; ui.view = 'day'; renderAll(); });
    row.append(dateBlock);

    const main = el('div', 'wk-main');
    const items = itemsFor(key).filter(passFilter);
    if (items.length === 0) {
      const empty = el('button', 'wk-empty', '予定なし — タップして追加');
      empty.type = 'button';
      empty.addEventListener('click', () => openSheet('add', { dateKey: key }));
      main.append(empty);
    } else {
      for (const it of items) main.append(buildItemCard(it, { compact: true, showTime: true }));
      const stats = tasksStatsFor(key);
      if (stats.total > 0) {
        const bar = el('div', 'wk-bar');
        const fill = el('div', 'wk-bar-fill');
        fill.style.width = `${(stats.done / stats.total) * 100}%`;
        bar.append(fill);
        main.append(bar);
      }
    }
    row.append(main);
    body.append(row);
  }
}

/* ----- month ----- */

/* ========== パッケージ（1日のタイムスケジュールを束ねて別の日にコピー） ========== */

// その日の予定・タスク（繰り返し展開後）を、日付に依存しない“ひな型”として取り込む
function pkgItemsFromDay(key) {
  return itemsFor(key).map((it) => ({
    title: it.title,
    kind: it.kind === 'event' || it.kind === 'gcal' ? 'event' : 'task',
    time: it.time || '',
    timeEnd: it.timeEnd || '',
    minutes: it.minutes || null,
    color: (it.ref && it.ref.color) || null,
    place: placeOn(it.ref, key),
    who: (it.ref && it.ref.who) ? [...it.ref.who] : [],
  }));
}

// パッケージの各項目を、指定した日付の予定・タスクとして追加
function applyPackage(pkg, key) {
  let n = 0;
  for (const p of pkg.items) {
    if (p.kind === 'event') {
      db.events.push({ id: newId('e'), title: p.title, date: key, time: p.time || '', timeEnd: p.timeEnd || null, who: p.who || [], place: p.place || '', color: p.color || null, calendarId: 'c-default', createdAt: Date.now() });
    } else {
      db.tasks.push({ id: newId('t'), title: p.title, place: p.place || '', date: key, time: p.time || '', timeEnd: p.timeEnd || null, minutes: p.minutes || null, color: p.color || null, calendarId: 'c-default', done: false, createdAt: Date.now() });
    }
    n += 1;
  }
  save();
  return n;
}

function renderPackages(body) {
  body.append(el('p', 'r-note', 'お気に入りの1日のタイムスケジュールを「パッケージ」として保存して、別の日にまるごとコピーできます。中身はあとから自由に編集できます。'));

  const make = el('div', 'pkg-make');
  const tIn = document.createElement('input');
  tIn.type = 'text'; tIn.maxLength = 40; tIn.placeholder = '例：理想の朝';
  make.append(el('label', 'f-label', 'パッケージ名'), tIn);

  // ① 空で新規作成（あとから項目を足す）
  const newBtn = el('button', 'cta', '＋ 空で新規作成');
  newBtn.type = 'button';
  newBtn.addEventListener('click', () => {
    const title = tIn.value.trim() || '新しいパッケージ';
    db.packages.unshift({ id: newId('pkg'), title, items: [], createdAt: Date.now() });
    tIn.value = '';
    save(); renderAll();
    flashToast(`「${title}」を作成しました`);
  });
  make.append(newBtn);

  // ② 既存の1日から取り込んで作る
  const dIn = document.createElement('input');
  dIn.type = 'date'; dIn.className = 'mono'; dIn.value = todayKey();
  const mkBtn = el('button', 'cta ghost', 'この日から取り込んで作る');
  mkBtn.type = 'button';
  mkBtn.addEventListener('click', () => {
    const title = tIn.value.trim();
    const key = dIn.value;
    if (!title) { flashToast('パッケージ名を入れてね'); return; }
    if (!key) { flashToast('日付を選んでね'); return; }
    const items = pkgItemsFromDay(key);
    if (!items.length) { flashToast('その日には予定・タスクがありません'); return; }
    db.packages.unshift({ id: newId('pkg'), title, items, createdAt: Date.now() });
    tIn.value = '';
    save(); renderAll();
    flashToast(`「${title}」を作成しました（${items.length}件）`);
  });
  const sub = el('div', 'pkg-make-sub');
  sub.append(el('span', 'pkg-sub-label', 'または、既存の1日から取り込む'), dIn, mkBtn);
  make.append(sub);
  body.append(make);

  if (!db.packages.length) {
    body.append(el('p', 'empty', 'まだパッケージがありません。上で作ってみましょう。'));
    return;
  }

  for (const pkg of db.packages) {
    const card = el('div', 'pkg-card');
    const name = document.createElement('input');
    name.type = 'text'; name.className = 'pkg-title'; name.value = pkg.title; name.maxLength = 40;
    name.addEventListener('blur', () => { pkg.title = name.value.trim() || pkg.title; save(); });
    card.append(name);

    const list = el('div', 'pkg-items');
    pkg.items.forEach((p, i) => {
      const row = el('div', 'pkg-item-edit');
      const top = el('div', 'pkg-ie-top');
      // 種類（タスク／予定）トグル
      const kind = el('button', 'pkg-kind');
      kind.type = 'button';
      kind.textContent = p.kind === 'event' ? '予定' : 'タスク';
      kind.addEventListener('click', () => { p.kind = p.kind === 'event' ? 'task' : 'event'; save(); kind.textContent = p.kind === 'event' ? '予定' : 'タスク'; });
      const timeIn = document.createElement('input');
      timeIn.type = 'time'; timeIn.step = 300; timeIn.value = p.time || '';
      timeIn.addEventListener('change', () => { p.time = timeIn.value || ''; save(); });
      const timeEndIn = document.createElement('input');
      timeEndIn.type = 'time'; timeEndIn.step = 300; timeEndIn.value = p.timeEnd || '';
      timeEndIn.addEventListener('change', () => { p.timeEnd = timeEndIn.value || ''; save(); });
      const del = el('button', 'iconbtn pkg-item-del');
      del.type = 'button'; del.setAttribute('aria-label', '削除'); del.innerHTML = ICONS.trash;
      del.addEventListener('click', () => { pkg.items.splice(i, 1); save(); renderAll(); });
      top.append(kind, timeIn, el('span', 'pkg-ie-tilde', '〜'), timeEndIn, del);
      const titleIn = document.createElement('input');
      titleIn.type = 'text'; titleIn.className = 'pkg-ie-title'; titleIn.maxLength = 120; titleIn.value = p.title || ''; titleIn.placeholder = 'やること・予定名';
      titleIn.addEventListener('input', () => { p.title = titleIn.value; save(); });
      row.append(top, titleIn);
      list.append(row);
    });
    card.append(list);

    const addItem = el('button', 'pkg-add-item', '＋ 項目を追加');
    addItem.type = 'button';
    addItem.addEventListener('click', () => { pkg.items.push({ title: '', kind: 'task', time: '', timeEnd: '' }); save(); renderAll(); });
    card.append(addItem);

    const actions = el('div', 'pkg-actions');
    const applyIn = document.createElement('input');
    applyIn.type = 'date'; applyIn.className = 'mono'; applyIn.value = todayKey();
    const applyBtn = el('button', 'cta', 'この日に入れる');
    applyBtn.type = 'button';
    applyBtn.addEventListener('click', () => {
      const key = applyIn.value;
      if (!key) { flashToast('日付を選んでね'); return; }
      const usable = pkg.items.filter((p) => (p.title || '').trim());
      if (!usable.length) { flashToast('中身が空です。項目を追加してね'); return; }
      const n = applyPackage({ ...pkg, items: usable }, key);
      const d = fromKey(key);
      flashToast(`${d.getMonth() + 1}月${d.getDate()}日に${n}件入れました`);
      ui.cursor = d; ui.view = 'day'; ui.screen = 'cal'; renderAll();
    });
    const delPkg = el('button', 'cta ghost', '削除');
    delPkg.type = 'button';
    delPkg.addEventListener('click', () => {
      const idx = db.packages.indexOf(pkg);
      const removed = pkg;
      db.packages.splice(idx, 1);
      save(); renderAll();
      showUndoToast(`「${removed.title}」を削除しました`, () => { db.packages.splice(Math.min(idx, db.packages.length), 0, removed); save(); renderAll(); });
    });
    actions.append(applyIn, applyBtn, delPkg);
    card.append(actions);
    body.append(card);
  }
}

/* ========== タスク一覧（日/週/時間/月/年 とは別の、タスクだけの一覧） ========== */

function renderTaskList() {
  const body = $('#tasklist-body');
  if (!body) return;
  body.textContent = '';
  const filter = ui.taskFilter || 'todo';

  const seg = el('div', 'seg');
  [['todo', '未完了'], ['all', 'すべて']].forEach(([v, label]) => {
    const b = el('button', `seg-btn${filter === v ? ' is-active' : ''}`, label);
    b.type = 'button';
    b.addEventListener('click', () => { ui.taskFilter = v; renderAll(); });
    seg.append(b);
  });
  body.append(seg);

  const keyOf = (t) => (t.repeat ? t.startDate : t.date) || '';
  const list = db.tasks.slice().sort((a, b) => keyOf(a).localeCompare(keyOf(b)) || (a.time || '').localeCompare(b.time || ''));
  const rows = list.filter((t) => (filter === 'all' ? true : (t.repeat ? true : !t.done)));

  if (!rows.length) {
    body.append(el('p', 'empty', filter === 'todo' ? '未完了のタスクはありません。お疲れさま！' : 'タスクはまだありません。右下の「＋」から追加できます。'));
    return;
  }

  const wrap = el('div', 'tasklist');
  for (const t of rows) {
    const done = t.repeat ? false : !!t.done;
    const row = el('div', `tkrow${done ? ' is-done' : ''}`);
    if (!t.repeat) {
      const cb = el('button', `tkcheck${done ? ' is-done' : ''}`);
      cb.type = 'button'; cb.setAttribute('aria-label', '完了を切り替え');
      if (done) cb.innerHTML = ICONS.check;
      cb.addEventListener('click', (e) => {
        e.stopPropagation();
        t.done = !t.done;
        if (t.done) t.doneAt = Date.now();
        save(); renderAll();
      });
      row.append(cb);
    } else {
      row.append(el('span', 'tkcheck is-repeat'));
    }
    const main = el('div', 'tkmain');
    main.append(el('span', 'tk-title', t.title));
    const meta = el('span', 'tk-meta');
    if (t.repeat) {
      meta.append(el('span', 'tk-chip', REPEAT_LABEL[t.repeat] || '繰り返し'));
    } else {
      const d = fromKey(t.date);
      meta.append(el('span', `tk-date mono${dayColorClass(d)}`, `${d.getMonth() + 1}/${d.getDate()}（${WD_JA[d.getDay()]}）`));
    }
    if (t.time) meta.append(el('span', 'tk-time mono', t.timeEnd ? `${t.time}〜${t.timeEnd}` : t.time));
    main.append(meta);
    row.append(main);
    row.addEventListener('click', () => {
      const key = t.repeat ? todayKey() : t.date;
      ui.cursor = fromKey(key); ui.view = 'day'; setScreen('cal');
    });
    wrap.append(row);
  }
  body.append(wrap);
}

function renderMonth(body) {
  const c = ui.cursor;
  const styleMode = db.settings.monthStyle || 'dots';
  const schedule = styleMode === 'schedule' || styleMode === 'timetree'; // TimeTree風も色ラベル描画を流用（見た目だけCSSで変える）

  // ドット（既定）／予定表／TimeTree風 の切替 — 既存のドット表示はそのまま
  const styleRow = el('div', 'mo-style-seg');
  const styleSeg = el('div', 'seg');
  [['dots', 'ドット'], ['schedule', '予定表'], ['timetree', 'TimeTree風']].forEach(([v, label]) => {
    const b = el('button', `seg-btn${(db.settings.monthStyle || 'dots') === v ? ' is-active' : ''}`, label);
    b.type = 'button';
    b.addEventListener('click', () => { db.settings.monthStyle = v; save(); renderAll(); });
    styleSeg.append(b);
  });
  styleRow.append(styleSeg);
  // ルーティンを「月」だけサッと表示/非表示（設定に潜らず1タップ）
  if (db.routines.length) {
    const rc = el('button', `mo-rt-chip${db.settings.monthHideRoutines ? '' : ' is-on'}`);
    rc.type = 'button';
    const dot = el('span', 'ccdot');
    if (!db.settings.monthHideRoutines) dot.style.background = (ACCENTS.green)[effectiveDark() ? 'dark' : 'light'];
    rc.append(dot, 'ルーティン');
    rc.addEventListener('click', () => { db.settings.monthHideRoutines = !db.settings.monthHideRoutines; save(); renderAll(); });
    styleRow.append(rc);
  }
  body.append(styleRow);

  const head = el('div', styleMode === 'timetree' ? 'mo-head timetree' : 'mo-head');
  ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].forEach((w) => head.append(el('span', '', w)));
  body.append(head);

  const gridBase = styleMode === 'timetree' ? 'mo-grid schedule timetree' : (schedule ? 'mo-grid schedule' : 'mo-grid');
  const grid = el('div', gridBase + (db.settings.monthChipCenter ? ' mo-center' : '')); // 予定・タスクの文字を中央ぞろえ（設定）
  const first = new Date(c.getFullYear(), c.getMonth(), 1);
  const gridStart = startOfWeekMon(first);
  for (let i = 0; i < 42; i += 1) {
    const day = addDays(gridStart, i);
    const key = toKey(day);
    const items = itemsFor(key).filter(passFilter).filter(showInMonth); // 「月」に表示ONのものだけ
    items.sort(sortMonthItems); // 固定表示: ルーティン固定 → 単発の優先表示 → 通常（通常内は時刻順）
    const isOther = day.getMonth() !== c.getMonth();
    const cell = el('button', [
      'mo-cell',
      isOther ? 'is-other' : '',
      key === todayKey() ? 'is-today' : '',
      key === ui.selectedKey ? 'is-selected' : '',
    ].filter(Boolean).join(' '));
    cell.type = 'button';
    cell.setAttribute('aria-label', `${day.getMonth() + 1}月${day.getDate()}日を選択`);
    const dnum = el('span', `dnum${dayColorClass(day)}`, String(day.getDate()));
    const annivDay = annivOnDay(day);
    if (annivDay) { const st = el('span', 'mo-star'); st.innerHTML = ICONS[annivIconName(annivDay)]; dnum.append(st); } // 記念日の日は小さくアイコン
    cell.append(dnum);
    if (schedule) { // TimeTree風: 日付の下に色つきラベル（最大4件）
      for (const it of items.slice(0, 4)) {
        const dow = day.getDay();
        const isMon = dow === 1;
        const isSun = dow === 0;
        // 複数日予定は、開始日と各週の月曜だけ名前を出し、中日は帯だけにして横に繋がって見えるように
        const isMidOrEnd = it.span && !it.span.isStart && !isMon;
        const label = isMidOrEnd ? '' : it.title;
        const timed = it.span ? timeOn(it.ref,it.ref.date) : it.time;
        const solid = timed && it.ref.solidTimed;
        const invert = !solid && db.settings.invertEvents && it.kind === 'event'; // 予定は色を反転（フチ＋薄塗り）でタスクと見分ける
        const chip = el('span', `mo-chip${it.done ? ' is-done' : ''}${it.kind === 'event' && !it.ref.color ? ' is-event-chip' : ''}${it.span ? ' mo-chip-span' : ''}${invert ? ' mo-chip-invert' : ''}`, label);
        const cc = itemColor(it);
        if (cc) {
          if (invert) { chip.style.background = 'transparent'; chip.style.color = cc; chip.style.borderColor = cc; }
          else chip.style.background = cc;
        }
        if (solid) {
          chip.style.color = '#fff';
          chip.style.background = cc || (it.kind === 'event' ? 'var(--tc-ink3)' : 'var(--tc-accent)');
        } else if (timed && tintTimedItems()) {
          const color = cc || (it.kind === 'event' ? 'var(--tc-ink3)' : 'var(--tc-accent)');
          chip.style.color = color;
          chip.style.background = `color-mix(in srgb, ${color} 15%, var(--tc-surface))`;
        }
        const ec = itemEdgeColor(it);
        if (ec) chip.style.boxShadow = `inset 0 0 0 1.5px ${ec}`;
        // 連日バーの橋渡し量: TimeTree風はセル内パディング(1px)分、予定表はセル間ギャップ(2px)分。
        // これは複数日（何日〜何日）の予定だけを隙間なく繋げるためのもの。単日の予定・タスクは隣と小さな隙間が空く（TimeTree準拠）
        const isTT = styleMode === 'timetree';
        const bridge = isTT ? 1 : 2; // ← TimeTree風のセル横パディング(style.css)と一致させること
        if (it.span) { // 複数日は隙間なく一本の帯に。週をまたぐ折返しは角ばらせてセル端までflush（本当の開始/終了日だけ角丸）
          const roundL = it.span.isStart; // 週頭(月)の折返しは丸めない＝連続して見せる
          const roundR = it.span.isEnd;   // 週末(日)の折返しも丸めない
          const extL = !it.span.isStart ? (isTT || !isMon ? bridge : 0) : 0; // 開始日以外は左へ伸ばす（月曜の折返しもセル端までflush）
          const extR = !it.span.isEnd ? (isTT || !isSun ? bridge : 0) : 0;   // 終了日以外は右へ伸ばす（日曜の折返しもflush）
          chip.style.width = `calc(100% + ${extL + extR}px)`;
          chip.style.marginLeft = `-${extL}px`;
          chip.style.borderTopLeftRadius = roundL ? '' : '0';
          chip.style.borderBottomLeftRadius = roundL ? '' : '0';
          chip.style.borderTopRightRadius = roundR ? '' : '0';
          chip.style.borderBottomRightRadius = roundR ? '' : '0';
        }
        if (isTT && (it.kind === 'event' || it.kind === 'task')) {
          chip.addEventListener('click', e => { e.stopPropagation(); openDetail(it); });
        }
        cell.append(chip);
      }
      if (items.length > 4) cell.append(el('span', 'mo-chip-more', `+${items.length - 4}`));
    } else {
      const dots = el('span', 'mo-dots');
      for (const it of items.slice(0, MAX_MONTH_DOTS)) {
        const dot = el('span', `mdot ${it.kind === 'event' ? 'event' : it.done ? 'done' : 'undone'}`);
        const ec = itemEdgeColor(it);
        if (ec) dot.style.boxShadow = `0 0 0 1.5px ${ec}`;
        dots.append(dot);
      }
      if (items.length > MAX_MONTH_DOTS) dots.append(el('span', 'mdot-more', '+'));
      cell.append(dots);
    }
    cell.addEventListener('click', () => { ui.selectedKey = key; renderAll(); });
    grid.append(cell);
  }
  body.append(grid);

  // 選択日のプレビュー
  const key = ui.selectedKey || todayKey();
  const day = fromKey(key);
  const items = itemsFor(key).filter(passFilter);
  const stats = tasksStatsFor(key);
  const headRow = el('div', 'preview-head');
  headRow.append(el('span', 'preview-title', `${day.getMonth() + 1}月${day.getDate()}日（${WD_JA[day.getDay()]}）`));
  headRow.append(el('span', 'preview-count mono', stats.total ? `${stats.done}/${stats.total} done` : ''));
  body.append(headRow);
  const stack = el('div', 'stack');
  if (items.length === 0) {
    stack.append(el('p', 'empty', 'この日はまだ何もありません。'));
  } else {
    for (const it of items) stack.append(buildItemCard(it, { compact: true, showTime: true }));
  }
  body.append(stack);
}

/* ----- year（ヒートマップ） ----- */

function doneCountMapForYear(y) {
  const prefix = `${y}-`;
  const map = {};
  for (const t of db.tasks) {
    if (t.repeat) {
      for (const k of Object.keys(t.doneDates || {})) if (k.startsWith(prefix)) map[k] = (map[k] || 0) + 1;
    } else if (t.done && t.date && t.date.startsWith(prefix)) {
      map[t.date] = (map[t.date] || 0) + 1;
    }
  }
  return map;
}

function renderYear(body) {
  const y = ui.cursor.getFullYear();
  const map = doneCountMapForYear(y);
  const totalDone = Object.values(map).reduce((s, n) => s + n, 0);
  const activeDays = Object.keys(map).length;
  const tKey = todayKey();

  const stats = el('div', 'yr-stats');
  const s1 = el('span'); s1.append('完了 '); s1.append(el('b', '', String(totalDone))); s1.append(' 回');
  const s2 = el('span'); s2.append('実行した日 '); s2.append(el('b', '', String(activeDays))); s2.append(' 日');
  stats.append(s1, s2);
  body.append(stats);

  const card = el('div', 'card');
  for (let m = 0; m < 12; m += 1) {
    const row = el('div', 'yr-month-row');
    row.append(el('span', 'yr-label', `${m + 1}月`));
    const cells = el('div', 'yr-cells');
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    for (let d = 1; d <= daysInMonth; d += 1) {
      const key = toKey(new Date(y, m, d));
      const n = map[key] || 0;
      const lv = n >= 3 ? 'lv3' : n === 2 ? 'lv2' : n === 1 ? 'lv1' : '';
      const cell = el('button', `yr-cell ${lv}${key === tKey ? ' is-today' : ''}`.trim());
      cell.type = 'button';
      cell.setAttribute('aria-label', `${m + 1}月${d}日（完了${n}件）を開く`);
      cell.addEventListener('click', () => {
        ui.cursor = new Date(y, m, d);
        ui.view = 'day';
        renderAll();
      });
      cells.append(cell);
    }
    row.append(cells);
    card.append(row);
  }
  const legend = el('div', 'yr-legend');
  legend.append('少');
  ['', 'lv1', 'lv2', 'lv3'].forEach((lv) => legend.append(el('span', `yr-cell ${lv}`.trim())));
  legend.append('多');
  card.append(legend);
  body.append(card);
}

/* ----- 年月ピッカー ----- */

let pickerYear = new Date().getFullYear();

function openPicker() {
  pickerYear = ui.cursor.getFullYear();
  renderPicker();
  $('#picker-scrim').hidden = false;
}
function closePicker() { $('#picker-scrim').hidden = true; }
function renderPicker() {
  $('#py-val').textContent = String(pickerYear);
  const grid = $('#pm-grid');
  grid.textContent = '';
  const now = new Date();
  for (let m = 0; m < 12; m += 1) {
    const btn = el('button', 'pm-btn');
    btn.type = 'button';
    btn.textContent = `${m + 1}月`;
    if (pickerYear === ui.cursor.getFullYear() && m === ui.cursor.getMonth()) btn.classList.add('is-active');
    if (pickerYear === now.getFullYear() && m === now.getMonth()) btn.classList.add('is-current');
    btn.addEventListener('click', () => {
      // 日は維持しつつ、月末を超える場合は丸める（例: 31日→2月28日）
      const day = Math.min(ui.cursor.getDate(), new Date(pickerYear, m + 1, 0).getDate());
      ui.cursor = new Date(pickerYear, m, day);
      ui.selectedKey = toKey(new Date(pickerYear, m, 1));
      closePicker();
      renderAll();
    });
    grid.append(btn);
  }
}
$('#cal-title').addEventListener('click', openPicker);
$('#py-prev').addEventListener('click', () => { pickerYear -= 1; renderPicker(); });
$('#py-next').addEventListener('click', () => { pickerYear += 1; renderPicker(); });
$('#picker-today').addEventListener('click', () => {
  ui.cursor = new Date();
  ui.selectedKey = todayKey();
  closePicker();
  renderAll();
});
$('#picker-scrim').addEventListener('click', (e) => { if (e.target === e.currentTarget) closePicker(); });

// 時刻・所要時間の入力を5分刻みに丸める（端末のピッカーがstep属性を無視しても確実に5分単位に）
// キャプチャ段階で値を丸めるので、各入力のchangeハンドラは丸め後の値を受け取る
document.addEventListener('change', (e) => {
  const t = e.target;
  if (!t || t.tagName !== 'INPUT') return;
  if (t.type === 'time' && t.value) {
    const [h, m] = t.value.split(':').map(Number);
    let mm = Math.round(m / 5) * 5;
    let hh = h;
    if (mm === 60) { mm = 0; hh = (h + 1) % 24; }
    const nv = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    if (nv !== t.value) t.value = nv;
  } else if (t.type === 'number' && t.step === '5' && t.value !== '') {
    let v = Math.round(Number(t.value) / 5) * 5;
    if (t.min !== '' && v < Number(t.min)) v = Number(t.min);
    if (t.max !== '' && v > Number(t.max)) v = Number(t.max);
    if (String(v) !== t.value) t.value = String(v);
  }
}, true);

/* ----- 睡眠記録（朝活サポート: この日の起床とその前夜の就寝） ----- */

function toMin(t) { return Number(t.slice(0, 2)) * 60 + Number(t.slice(3)); }
function sleepDurMin(rec) { return (toMin(rec.wake) - toMin(rec.bed) + 1440) % 1440; }
function sleepTotalMin(rec) { return ((rec.bed && rec.wake) ? sleepDurMin(rec) : 0) + (rec.nap || 0); } // 夜＋お昼寝の合計
function fmtDur(min) { return `${Math.floor(min / 60)}時間${String(Math.round(min % 60)).padStart(2, '0')}分`; }
function fmtClock(min) { const m2 = ((Math.round(min) % 1440) + 1440) % 1440; return `${String(Math.floor(m2 / 60)).padStart(2, '0')}:${String(m2 % 60).padStart(2, '0')}`; }

function buildSleepCard(key) {
  const rec = db.sleep[key] || {};
  const card = el('div', 'sleep-card');
  card.innerHTML = ICONS.clock;
  const bed = document.createElement('input');
  bed.type = 'time'; bed.step = 300; bed.value = rec.bed || '';
  const wake = document.createElement('input');
  wake.type = 'time'; wake.step = 300; wake.value = rec.wake || '';
  const nap = document.createElement('input'); // お昼寝は「何分」で入力（時刻ではない）
  nap.type = 'number'; nap.min = 0; nap.max = 1440; nap.step = 5; nap.className = 'sleep-nap-input mono'; nap.placeholder = '分'; nap.value = rec.nap || '';
  const dur = el('span', 'sleep-dur');
  const napMin = () => { const v = parseInt(nap.value, 10); return Number.isInteger(v) && v > 0 ? Math.min(1440, Math.round(v / 5) * 5) : 0; };
  const renderDur = () => {
    dur.textContent = '';
    const night = (bed.value && wake.value) ? sleepDurMin({ bed: bed.value, wake: wake.value }) : 0;
    const nm = napMin();
    const total = night + nm;
    if (!total) return;
    dur.append(el('span', 'sleep-total-v', fmtDur(total)));
    if (night && nm) dur.append(el('span', 'sleep-breakdown', `夜${fmtDur(night)}＋昼寝${fmtDur(nm)}`));
    else if (nm && !night) dur.append(el('span', 'sleep-breakdown', '昼寝のみ'));
  };
  const sync = () => {
    const nm = napMin();
    const r = { bed: bed.value || null, wake: wake.value || null, nap: nm || null };
    if (r.bed || r.wake || r.nap) db.sleep[key] = r; else delete db.sleep[key];
    renderDur();
    save();
  };
  bed.addEventListener('change', sync);
  wake.addEventListener('change', sync);
  nap.addEventListener('change', sync);
  renderDur();
  // 各時刻の上に「その時刻がいつの日か」を小さく表示（日付の矛盾を感じにくく）
  const field = (dayText, labelText, input) => {
    const f = el('div', 'sleep-field');
    f.append(el('span', 'sleep-day', dayText), el('span', 'sleep-flabel', labelText), input);
    return f;
  };
  const napField = () => {
    const f = el('div', 'sleep-field sleep-field-nap');
    const row = el('span', 'sleep-nap-row');
    row.append(nap, el('span', 'sleep-nap-unit', '分'));
    f.append(el('span', 'sleep-day', '今日'), el('span', 'sleep-flabel', 'お昼寝'), row);
    return f;
  };
  // 記録方法の設定で並び順を変える（夜に就寝→翌朝起床 / 朝に起床→夜に就寝）
  if (db.settings.sleepMode === 'morning') {
    card.append(field('今日', '起床', wake), field('今日', '就寝', bed), napField(), dur);
  } else {
    card.append(field('昨日', '就寝', bed), field('今日', '起床', wake), napField(), dur);
  }
  return card;
}

/* ----- insights（振り返り） ----- */

function periodStart(period, offset = 0) {
  const now = new Date();
  if (period === 'week') return addDays(startOfWeekMon(now), offset * 7);
  if (period === 'month') return new Date(now.getFullYear(), now.getMonth() + offset, 1);
  return new Date(now.getFullYear() + offset, 0, 1);
}
function periodDays(period, offset = 0) {
  const start = periodStart(period, offset);
  let count;
  if (period === 'week') count = 7;
  else if (period === 'month') count = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  else count = Math.round((new Date(start.getFullYear() + 1, 0, 1) - start) / 86400000);
  const keys = [];
  for (let i = 0; i < count; i += 1) keys.push(toKey(addDays(start, i)));
  return keys;
}
// 期間の見出しラベル（0=今週/今月/今年、それ以外は具体的な期間）
function periodRangeLabel(period, offset = 0) {
  const start = periodStart(period, offset);
  if (period === 'week') {
    if (offset === 0) return '今週';
    const e2 = addDays(start, 6);
    return `${start.getMonth() + 1}/${start.getDate()}〜${e2.getMonth() + 1}/${e2.getDate()}`;
  }
  if (period === 'month') return offset === 0 ? '今月' : `${start.getFullYear()}年${start.getMonth() + 1}月`;
  return offset === 0 ? '今年' : `${start.getFullYear()}年`;
}

function historyRecords(mode = 'place') {
  const byPlace = mode === 'place';
  const records = [];
  const today = todayKey();
  function add(ref, kind, key) {
    const place = String(placeOn(ref, key) || '').trim();
    if ((byPlace && !place) || !key || key > today || !occursOn(ref, key)) return;
    records.push({ ref, kind, key, place, title: titleForKey(ref, key) });
  }
  for (const [kind, refs] of [['event', db.events], ['task', db.tasks]]) {
    if (mode === 'title' && kind !== 'event') continue;
    for (const ref of refs) {
      if ((byPlace && !ref.place && !ref.placeDates) || isHiddenMirror(ref) || memHiddenHere(ref)) continue;
      if (!ref.repeat) { add(ref, kind, ref.date); continue; }
      if (byPlace && !ref.place) {
        for (const key of Object.keys(ref.placeDates)) add(ref, kind, key);
        continue;
      }
      const routine = ref.routineId && db.routines.find(r => r.id === ref.routineId);
      const start = routine?.periodStart || ref.startDate;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) continue;
      const end = [today, ref.repeatEnd, routine?.periodEnd, routine?.pausedFrom].filter(Boolean).sort()[0];
      const last = fromKey(end);
      for (let day = fromKey(start); day <= last; day = addDays(day, 1)) add(ref, kind, toKey(day));
    }
  }
  return records.sort((a, b) => b.key.localeCompare(a.key));
}

function buildHistory(byTitle = false) {
  const field = byTitle ? 'title' : 'place';
  const box = el('details', byTitle ? 'title-history card' : 'place-history card');
  box.append(el('summary', '', byTitle ? '予定から振り返る' : '場所から振り返る'));
  box.addEventListener('toggle', () => {
    if (!box.open || box.querySelector('input')) return;
    const records = historyRecords(field);
    const search = el('input', 'place-query');
    search.type = 'search';
    search.placeholder = byTitle ? '予定名で探す' : '場所・店名で探す';
    search.setAttribute('aria-label', search.placeholder);
    const results = el('div', 'place-results');
    const normalize = text => String(text || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
    const counts = rows => new Set(rows.map(r => r.key)).size + '日・' + rows.length + '件';
    function action(label, run, cls) {
      const b = el('button', cls, label);
      b.type = 'button';
      b.addEventListener('click', run);
      return b;
    }
    function appendPage(rows, build, start = 0) {
      const next = start + 8;
      for (const row of rows.slice(start, next)) results.append(build(row));
      if (rows.length > next) {
        const more = action('さらに表示', () => { more.remove(); appendPage(rows, build, next); }, 'place-more');
        results.append(more);
      }
    }
    function jump(entry) {
      ui.cursor = fromKey(entry.key);
      ui.view = 'day';
      ui.selectedItemId = entry.ref.id + '@' + entry.key;
      setScreen('cal');
      requestAnimationFrame(() => $('#scr-cal .tl .item.is-selected')?.scrollIntoView({block:'center'}));
    }
    function showEntries(label, entries) {
      results.replaceChildren(action(byTitle ? '‹ 予定一覧' : '‹ 場所一覧', showGroups, 'place-back'));
      results.append(el('strong', 'place-total', label + '　' + counts(entries)));
      appendPage(entries, entry => {
        const { ref, kind, key, title, place } = entry;
        const b = action('', () => jump(entry), 'place-entry');
        const state = kind === 'event' ? '予定' : taskDoneOn(ref, key) ? '完了タスク' : '未完了タスク';
        const who = (ref.who || []).join('、');
        b.append(el('small', '', key.replaceAll('-', '/') + '　' + state), el('strong', '', title));
        const caption = [normalize(place) !== normalize(label) ? place : '', who].filter(Boolean);
        if (caption.length) b.append(el('span', '', caption.join(' · ')));
        return b;
      });
      search.blur();
      box.scrollIntoView({block:'start'});
    }
    function showGroups() {
      results.replaceChildren();
      const query = normalize(search.value);
      const groups = new Map();
      const matches = records.filter(row => normalize(row.title).includes(query) || (!byTitle && normalize(row.place).includes(query)));
      for (const row of matches) {
        const id = normalize(row[field]);
        if (!id) continue;
        if (!groups.has(id)) groups.set(id, []);
        groups.get(id).push(row);
      }
      if (byTitle) for (const [id, rows] of groups) if (rows.length < 2) groups.delete(id);
      if (!groups.size) results.append(el('p', 'hint', byTitle ? '同じ名前で2回以上の予定はありません。' : records.length ? '該当する場所はありません。' : '予定やタスクに場所を入れると、ここで振り返れます。'));
      const rows = [...groups.values()].sort((a,b) => b.length - a.length);
      if (!byTitle && query && rows.length > 1) results.append(action('まとめて見る　' + counts(matches), () => showEntries(search.value.trim(), matches), 'place-more'));
      appendPage(rows, entries => {
        const name = entries[0][field];
        const b = action('', () => showEntries(name, entries), 'place-group');
        b.append(el('strong', '', name), el('small', '', counts(entries) + '　›'));
        return b;
      });
    }
    box.append(el('p', 'hint', byTitle ? '今日までに同じ名前で2回以上ある予定' : '今日までの全期間 · 場所を登録した予定とタスク'), search, results);
    search.addEventListener('input', showGroups);
    showGroups();
    box.scrollIntoView({ block: 'nearest' });
  });
  return box;
}

function renderInsights() {
  const body = $('#insights-body');
  body.textContent = '';
  const tKey = todayKey();
  const period = ui.insightsPeriod;

  // 期間セグメント（週／月／年）。種類を変えたらオフセットは今に戻す
  const seg = el('div', 'seg period-seg');
  [['week', '週'], ['month', '月'], ['year', '年']].forEach(([v, label]) => {
    const b = el('button', `seg-btn${period === v ? ' is-active' : ''}`, label);
    b.type = 'button';
    b.addEventListener('click', () => { ui.insightsPeriod = v; ui.insightsOffset = 0; renderAll(); });
    seg.append(b);
  });
  body.append(seg);

  const offset = ui.insightsOffset;
  // 期間ナビ（‹ 前へ ・ ラベル ・ 次へ ›）。今より先へは進めない
  const nav = el('div', 'period-nav');
  const prev = el('button', 'period-arrow', '‹');
  prev.type = 'button';
  prev.setAttribute('aria-label', '前の期間');
  prev.addEventListener('click', () => { ui.insightsOffset -= 1; renderAll(); });
  const next = el('button', 'period-arrow', '›');
  next.type = 'button';
  next.setAttribute('aria-label', '次の期間');
  next.disabled = offset >= 0;
  next.addEventListener('click', () => { if (ui.insightsOffset < 0) { ui.insightsOffset += 1; renderAll(); } });
  nav.append(prev, el('span', 'period-navlabel', periodRangeLabel(period, offset)), next);
  body.append(nav);

  const keys = periodDays(period, offset);
  const perDay = keys.map((key) => ({ key, ...tasksStatsFor(key) }));
  const total = perDay.reduce((s, d) => s + d.total, 0);
  const done = perDay.reduce((s, d) => s + d.done, 0);
  const rate = total ? Math.round((done / total) * 100) : null;
  const periodLabel = periodRangeLabel(period, offset);
  const isNow = offset === 0;
  const elapsedKeys = keys.filter(k => k <= tKey);
  const kept = perDay.filter(d => d.key <= tKey && d.done);
  const together = Object.entries(peopleCountsInPeriod(elapsedKeys)).sort((a,b) => b[1] - a[1]);
  if (kept.length || together.length) {
    const note = el('div', 'card arrange-note recap');
    const [,heading,praise,plans] = TaskareVoice.line;
    note.append(el('strong', '', heading));
    if (kept.length) note.append(el('p', '', kept.length + '日間で、' + kept.reduce((sum,d) => sum + d.done, 0) + '件のタスクを完了。' + praise));
    if (together.length) {
      note.append(el('p', '', together.slice(0,3).map(([name,n]) => name + 'さんと' + n + '回').join('、') + plans),
        el('small', 'hint', '今日までの単発予定の「誰と」から集計'));
    }
    body.append(note);
  }

  const stats = el('div', 'stats-row');
  const c1 = el('div', 'stat-card deep');
  c1.innerHTML = `<div class="stat-num">${rate === null ? '--' : `${rate}<small>%</small>`}</div><div class="stat-label">${periodLabel}の完了率（${done}/${total}）</div>`;
  const c2 = el('div', 'stat-card');
  if (isNow) {
    c2.innerHTML = `<div class="stat-num">${streakDays()}<small>日</small></div><div class="stat-label">連続達成</div>`;
  } else {
    const activeDays = perDay.filter((d) => d.done > 0).length;
    c2.innerHTML = `<div class="stat-num">${activeDays}<small>日</small></div><div class="stat-label">達成した日</div>`;
  }
  const c3 = el('div', 'stat-card');
  c3.innerHTML = `<div class="stat-num">${done}<small>件</small></div><div class="stat-label">${periodLabel}の完了数</div>`;
  stats.append(c1, c2, c3);
  body.append(stats);

  // 期間のふりかえりメモ（週・月・年ごとに書き溜めて、あとから見返せる）
  renderPeriodNote(body, period, periodLabel, offset);
  renderRecordHighlights(body, keys);

  // 完了の棒グラフ（週=曜日別／月=週別／年=月別）
  let cols;
  if (period === 'week') {
    cols = perDay.map((d, i) => ({ label: ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'][i], done: d.done, now: d.key === tKey }));
  } else if (period === 'month') {
    cols = [];
    perDay.forEach((d, i) => {
      const w = Math.floor(i / 7);
      cols[w] = cols[w] || { label: `W${w + 1}`, done: 0, now: false };
      cols[w].done += d.done;
      if (d.key === tKey) cols[w].now = true;
    });
  } else {
    cols = Array.from({ length: 12 }, (_, m) => ({ label: String(m + 1), done: 0, now: isNow && m === new Date().getMonth() }));
    perDay.forEach((d) => { cols[Number(d.key.slice(5, 7)) - 1].done += d.done; });
  }
  const chart = el('div', 'card chart-card');
  chart.append(el('p', 'section-label', `${periodLabel}の完了`));
  const bars = el('div', 'bars');
  const maxDone = Math.max(1, ...cols.map((c) => c.done));
  for (const c of cols) {
    const col = el('div', `bar-col${c.now ? ' is-today' : ''}`);
    const bar = el('div', `bar${c.done > 0 ? ' hot' : ''}`);
    bar.style.height = `${Math.max(4, (c.done / maxDone) * 100)}%`;
    bar.title = `${c.done}件完了`;
    col.append(bar, el('span', 'bar-label', c.label));
    bars.append(col);
  }
  chart.append(bars);
  body.append(chart);

  // できたこと（期間内・新しい順に最大15件）
  const doneItems = [];
  for (let i = keys.length - 1; i >= 0 && doneItems.length < 15; i -= 1) {
    if (keys[i] > tKey) continue; // 未来の日はスキップ
    const dayDone = itemsFor(keys[i]).filter((it) => it.kind === 'task' && it.done);
    for (const it of dayDone.reverse()) {
      if (doneItems.length < 15) doneItems.push(it);
    }
  }
  const doneCard = el('div', 'card chart-card');
  doneCard.append(el('p', 'section-label', `できたこと ✓ ${done}`));
  if (doneItems.length === 0) {
    doneCard.append(el('p', 'hint', '完了したタスクがここに並びます。まずはひとつ。'));
  } else {
    for (const it of doneItems) {
      const row = el('div', 'done-row');
      row.innerHTML = ICONS.check;
      const main = el('div', 'dr-main');
      main.append(el('span', 'dr-title', it.title));
      const m = memoFor(it);
      if (m) main.append(el('span', 'dr-memo', m));
      row.append(main);
      const at = taskDoneAt(it.ref, it.key);
      const d = fromKey(it.key);
      row.append(el('span', 'dr-time', it.key === tKey && at
        ? new Date(at).toTimeString().slice(0, 5)
        : `${d.getMonth() + 1}/${d.getDate()}`));
      doneCard.append(row);
    }
  }
  body.append(doneCard);

  // よく会った人（期間内・2回以上・回数つき）→ タップでその人のページへ
  renderPeopleSection(body, elapsedKeys, periodLabel);

  // 「1年前の今日」— 過去のひとことをそっと思い出す（ビジョンボード仕様・今の期間のときだけ）
  const mem = isNow && [[365, '1年前'], [182, '半年前'], [30, '1ヶ月前']]
    .map(([days, label]) => ({ key: toKey(addDays(new Date(), -days)), label }))
    .find((m2) => db.notes[m2.key]);
  if (mem) {
    const mc = el('div', 'card chart-card memory-card');
    mc.append(el('p', 'section-label', `${mem.label}の今日のひとこと`));
    mc.append(el('p', 'mem-date', mem.key));
    mc.append(el('p', 'mem-text', db.notes[mem.key]));
    body.append(mc);
  }

  // 睡眠（平均就寝・起床・睡眠時間）
  const sleepRecs = keys.filter((k) => k <= tKey).map((k) => db.sleep[k]).filter((r) => r && r.bed && r.wake);
  if (sleepRecs.length) {
    const bedAvg = sleepRecs.reduce((a, r) => a + (toMin(r.bed) < 720 ? toMin(r.bed) + 1440 : toMin(r.bed)), 0) / sleepRecs.length;
    const wakeAvg = sleepRecs.reduce((a, r) => a + toMin(r.wake), 0) / sleepRecs.length;
    const durAvg = sleepRecs.reduce((a, r) => a + sleepTotalMin(r), 0) / sleepRecs.length;
    const sCard = el('div', 'card chart-card');
    sCard.append(el('p', 'section-label', `睡眠（${sleepRecs.length}日分）`));
    const row = el('div', 'stats-row');
    const mk = (num, label) => { const d2 = el('div', 'stat-card'); d2.innerHTML = `<div class="stat-num" style="font-size:18px">${num}</div><div class="stat-label">${label}</div>`; return d2; };
    row.append(mk(fmtClock(bedAvg), '平均就寝'), mk(fmtClock(wakeAvg), '平均起床'), mk(fmtDur(durAvg), '平均睡眠'));
    sCard.append(row);
    // すべての記録の一覧（自分が実際に寝た・起きた時刻をそのまま振り返る）
    const list = el('div', 'sleep-list');
    list.append(el('p', 'section-label', '記録の一覧'));
    for (const k of keys.filter((k2) => k2 <= tKey && db.sleep[k2] && db.sleep[k2].bed && db.sleep[k2].wake).reverse()) {
      const rec = db.sleep[k];
      const d = fromKey(k);
      const li = el('div', 'sleep-row');
      li.append(el('span', `sl-date mono${dayColorClass(d)}`, `${d.getMonth() + 1}/${d.getDate()}（${WD_JA[d.getDay()]}）`));
      li.append(el('span', 'sl-times mono', `就寝 ${rec.bed} ・ 起床 ${rec.wake}${rec.nap ? ` ・ 昼寝 ${fmtDur(rec.nap)}` : ''}`));
      li.append(el('span', 'sl-dur mono', fmtDur(sleepTotalMin(rec))));
      list.append(li);
    }
    sCard.append(list);
    body.append(sCard);
  }

  // ルーティン別の達成（今週の状況なので、今の期間のときだけ）
  if (isNow && db.routines.length > 0) {
    const rCard = el('div', 'card chart-card');
    rCard.append(el('p', 'section-label', 'ルーティン'));
    for (const r of db.routines) {
      const w = routineWeek(r, startOfWeekMon(new Date()));
      const row = el('div', 'r-hist-row');
      const label = el('span', 'r-item-title', r.title);
      row.append(label);
      row.append(el('span', 'r-count mono', `今週 ${w.done}/${r.targetPerWeek || 3}日`));
      if (w.pass) row.append(el('span', 'pass-chip', '合格'));
      const streakEl = el('span', 'r-streak');
      streakEl.append('連続 ');
      streakEl.append(el('b', '', String(routineStreakWeeks(r))));
      streakEl.append('週');
      row.append(streakEl);
      rCard.append(row);
    }
    body.append(rCard);
  }
  body.append(buildHistory(), buildHistory(true));
}

/* ========== 人ごとの振り返り（プロフィール帳・思い出） ==========
   予定の「誰と」を集計。期間内に2回以上会った人を回数つきで表示し、
   タップでその人の履歴＋プロフィール帳（自由記入）を開く。 */
const PROFILE_TYPES = [
  { key: 'bloodType', label: '血液型', ph: '例：A型', icon: 'heart' },
  { key: 'mbti', label: 'MBTI', ph: '例：ENFP', icon: 'sparkles' },
  { key: 'loveMbti', label: '恋愛MBTI', ph: 'タイプ名やアルファベットで自由に', icon: 'heart' },
];
const PROFILE_FIELDS = [
  { key: 'nick', label: '呼び方（ニックネーム）', ph: '例：むらやん' },
  { key: 'realName', label: '本名（任意）', ph: '例：村上 陽太（姓と名の間に空白）' },
  { key: 'furigana', label: 'ふりがな（誰との検索用）', ph: '例：むらかみ ようた' },
  { key: 'surname', label: '候補に添える姓（任意）', ph: '本名を空白で区切ると自動表示' },
  { key: 'relation', label: '関係性', ph: '例：大学の友だち・同僚・家族' },
  { key: 'birthday', label: '誕生日', ph: '例：2001/12/18（年を入れると年齢を自動計算）' },
  ...PROFILE_TYPES,
  { key: 'secretCrush', label: '好きな人はいる？', ph: '書きたいときだけでOK', icon: 'heart' },
  { key: 'age', label: '年齢', ph: '例：28' },
  { key: 'personality', label: '性格', ph: '例：明るい・聞き上手', multi: true, icon: 'sparkles' },
  { key: 'likes', label: '好きなところ', ph: '一緒にいて落ち着く、話が面白い…', multi: true, icon: 'heart' },
  { key: 'met', label: '出会ったきっかけ', ph: 'いつ・どこで・どうやって出会った？', multi: true, icon: 'users' },
  { key: 'next', label: '次に会ったらしたいこと', ph: '例：あの店に行く・旅行の話をする', multi: true, icon: 'party' },
  { key: 'memory', label: '思い出・エピソード', ph: '一緒に過ごした思い出を自由に書けます', multi: true, icon: 'image' },
];
const PROFILE_SOCIAL_FIELDS = [
  { key: 'instagram', label: 'Instagram', ph: 'URL または @username', base: 'https://www.instagram.com/' },
  { key: 'x', label: 'X', ph: 'URL または @username', base: 'https://x.com/' },
  { key: 'note', label: 'note', ph: 'URL または note ID', base: 'https://note.com/' },
  { key: 'tiktok', label: 'TikTok', ph: 'URL または @username', base: 'https://www.tiktok.com/@' },
  { key: 'website', label: 'その他リンク', ph: 'URL', base: '' },
];
const PROFILE_GUESTBOOK_FIELDS = [
  { key: 'fromName', label: '名前・呼ばれ方', ph: '例：むらやん' },
  { key: 'nickname', label: 'みんなから何て呼ばれてた？', ph: '例：むらやん、先生、ボス' },
  { key: 'birthday', label: '誕生日はいつ？', ph: '例：12月18日（月日だけでOK）' },
  ...PROFILE_TYPES,
  { key: 'currentMood', label: '最近ハマっていること', ph: '最近の自分っぽいものを教えて' },
  { key: 'favorite', label: '好きなもの・推し', ph: '食べ物、場所、曲、人、なんでも' },
  { key: 'personality', label: '自分をひとことで言うと？', ph: '例：考えすぎる陽キャ' },
  { key: 'secretCrush', label: '好きな人はいる？', ph: '秘密でもOK。懐かしプロフィール帳ノリでどうぞ' },
  { key: 'bigFail', label: '過去一の失敗', ph: '今だから笑える話も歓迎' },
  { key: 'happyMemory', label: '最近うれしかったこと', ph: '小さいことでもOK' },
  { key: 'future', label: 'いつかやってみたいこと', ph: '旅行、挑戦、夢、野望など' },
  { key: 'message', label: '最後にひとこと', ph: '自由にどうぞ' },
];
// 見出しに使う「その人の顔」ぶん（ヘッダーに小さく並べる）と、読み物ぶん（ブロックで見せる）
const PROFILE_HEAD_KEYS = ['nick', 'realName', 'relation', 'age', 'birthday'];
function profileStoryFields() { return PROFILE_FIELDS.filter((f) => !PROFILE_HEAD_KEYS.includes(f.key)); }
function profileLinks(prof) {
  prof._links = prof._links && typeof prof._links === 'object' ? prof._links : {};
  return prof._links;
}
function normalizeProfileUrl(kind, raw) {
  let v = String(raw || '').trim();
  if (!v) return '';
  const field = PROFILE_SOCIAL_FIELDS.find((f) => f.key === kind);
  if (!/^https?:\/\//i.test(v)) {
    v = v.replace(/^@+/, '');
    if (field && field.base) v = `${field.base}${encodeURIComponent(v)}`;
    else v = `https://${v}`;
  }
  try {
    const u = new URL(v);
    return /^https?:$/.test(u.protocol) ? u.href : '';
  } catch (e) {
    return '';
  }
}
function profileGuestbook(prof) {
  prof._guestbook = Array.isArray(prof._guestbook) ? prof._guestbook : [];
  return prof._guestbook;
}
/* 誕生日に「年」まで入っていれば {y,m,d} を返す（「12/18」だけなら null） */
function parseBirthdayYMD(str) {
  const nums = String(str || '').match(/\d+/g);
  if (!nums || nums.length < 3) return null;
  const [y, m, d] = nums.slice(0, 3).map((n) => parseInt(n, 10));
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { y, m, d };
}
/* 誕生日から今日時点の年齢。年が分からなければ null（＝手入力の年齢を使う） */
function ageFromBirthday(str) {
  const b = parseBirthdayYMD(str);
  if (!b) return null;
  const now = new Date();
  let age = now.getFullYear() - b.y;
  if ((now.getMonth() + 1) * 100 + now.getDate() < b.m * 100 + b.d) age -= 1; // 誕生日前ならまだ1つ下
  return age >= 0 && age < 150 ? age : null;
}
function profileAgeText(prof) {
  const auto = ageFromBirthday(prof.birthday);
  if (auto !== null) return `${auto}歳`;
  const raw = (prof.age || '').trim();
  if (!raw) return '';
  return /[歳才]/.test(raw) ? raw : `${raw}歳`;
}
/* チップに出す誕生日。年つきで入れてくれた場合は「12/18」だけ見せる（年齢は別チップに出るので） */
function profileBirthdayText(prof) {
  const b = parseBirthdayYMD(prof.birthday);
  return b ? `${b.m}/${b.d}` : (prof.birthday || '').trim();
}
function profileFilled(name) {
  const p = (db.peopleProfiles || {})[name] || {};
  return PROFILE_FIELDS.filter((f) => (p[f.key] || '').trim());
}
function peopleCountsInPeriod(keys) {
  const set = new Set(keys);
  const counts = Object.create(null);
  for (const e of db.events) {
    const day = e.repeat ? null : e.date;
    if (!day || !set.has(day)) continue;
    for (const n of new Set(e.who || [])) counts[n] = (counts[n] || 0) + 1;
  }
  return counts;
}
function personEventList(name) { // その人と一緒の予定（全期間・新しい順）
  const out = [];
  for (const e of db.events) {
    if (e.repeat || !e.date) continue;
    if ((e.who || []).includes(name)) out.push({ date: e.date, title: e.title });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}
function allPeopleNames() {
  const names = new Set();
  (db.people || []).forEach((n) => { if ((n || '').trim()) names.add(n.trim()); });
  Object.keys(db.peopleProfiles || {}).forEach((n) => { if ((n || '').trim()) names.add(n.trim()); });
  for (const e of db.events || []) for (const n of (e.who || [])) if ((n || '').trim()) names.add(n.trim());
  return [...names].sort((a, b) => a.localeCompare(b, 'ja'));
}
function personMeta(name) {
  const prof = personProfile(name);
  prof._meta = prof._meta && typeof prof._meta === 'object' ? prof._meta : {};
  prof._meta.groups = Array.isArray(prof._meta.groups) ? prof._meta.groups.filter(Boolean) : [];
  return prof._meta;
}
function peopleGroups() {
  db.settings.peopleGroups = Array.isArray(db.settings.peopleGroups) ? db.settings.peopleGroups.filter(Boolean) : [];
  const set = new Set(db.settings.peopleGroups.map((g) => String(g || '').trim()).filter(Boolean));
  Object.keys(db.peopleProfiles || {}).forEach((name) => {
    const meta = ((db.peopleProfiles || {})[name] || {})._meta || {};
    (Array.isArray(meta.groups) ? meta.groups : []).forEach((g) => { if ((g || '').trim()) set.add(g.trim()); });
  });
  db.settings.peopleGroups = [...set].sort((a, b) => a.localeCompare(b, 'ja'));
  return db.settings.peopleGroups;
}
function addPeopleGroup(raw) {
  const name = String(raw || '').trim().slice(0, 32);
  if (!name) return false;
  const groups = peopleGroups();
  if (!groups.includes(name)) groups.push(name);
  db.settings.peopleGroups = [...new Set(groups)].sort((a, b) => a.localeCompare(b, 'ja'));
  save();
  return true;
}
function togglePeopleFavorite(name) {
  const meta = personMeta(name);
  meta.favorite = !meta.favorite;
  save();
  renderPeopleBook();
}
function togglePeopleGroup(name, group) {
  const meta = personMeta(name);
  const set = new Set(meta.groups || []);
  if (set.has(group)) set.delete(group); else set.add(group);
  meta.groups = [...set].sort((a, b) => a.localeCompare(b, 'ja'));
  save();
  renderPeopleBook();
}
function openGroupMembers(group) {
  const { body, close } = openUtilityDialog(`${group}に人を追加`);
  const selected = new Set();
  const search = document.createElement('input');
  search.type = 'search';
  search.placeholder = '名前で検索';
  search.setAttribute('aria-label', '追加する人を検索');
  const list = el('div', 'group-member-list');
  const candidates = allPeopleNames().filter((name) => !personMeta(name).groups.includes(group));
  candidates.forEach((name) => {
    const label = el('label', 'sync-toggle');
    label.dataset.search = `${name} ${personProfile(name).nick || ''} ${personProfile(name).realName || ''}`.toLowerCase();
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.addEventListener('change', () => {
      if (input.checked) selected.add(name); else selected.delete(name);
      submit.textContent = selected.size ? `${selected.size}人を追加` : '追加';
      submit.disabled = !selected.size;
    });
    label.append(input, document.createTextNode(name));
    list.append(label);
  });
  search.addEventListener('input', () => {
    [...list.children].forEach((row) => { row.hidden = !row.dataset.search.includes(search.value.trim().toLowerCase()); });
  });
  const submit = el('button', 'cta', '追加');
  submit.type = 'button';
  submit.disabled = true;
  submit.addEventListener('click', () => {
    selected.forEach((name) => {
      const meta = personMeta(name);
      meta.groups = [...new Set([...meta.groups, group])];
    });
    save(); close(); renderPeopleBook();
  });
  body.append(search, list);
  if (!candidates.length) body.append(el('p', 'hint', '全員がこのグループに所属しています。'));
  body.append(submit);
}

function openUtilityDialog(title, { canClose = () => true } = {}) {
  const previousFocus = document.activeElement;
  const dialog = document.createElement('dialog');
  dialog.className = 'utility-dialog';
  dialog.setAttribute('aria-label', title);
  const close = (force = false) => { if (force || canClose()) dialog.close(); };
  dialog.addEventListener('cancel', (event) => { if (!canClose()) event.preventDefault(); });
  dialog.addEventListener('close', () => { dialog.remove(); previousFocus?.focus(); });
  const head = el('div', 'utility-dialog-head');
  const dismiss = el('button', 'iconbtn');
  dismiss.type = 'button';
  dismiss.innerHTML = ICONS.x;
  dismiss.setAttribute('aria-label', '閉じる');
  dismiss.addEventListener('click', () => close());
  head.append(el('h2', '', title), dismiss);
  const body = el('div', 'utility-dialog-body');
  dialog.append(head, body);
  document.body.append(dialog);
  dialog.showModal();
  return { body, close, dialog };
}
const PEOPLE_KANA_BUCKETS = [
  ['a', 'あ'], ['ka', 'か'], ['sa', 'さ'], ['ta', 'た'], ['na', 'な'],
  ['ha', 'は'], ['ma', 'ま'], ['ya', 'や'], ['ra', 'ら'], ['wa', 'わ'], ['other', '他'],
];
function kanaBucket(name) {
  let ch = String(name || '').trim().charAt(0);
  if (!ch) return 'other';
  const code = ch.charCodeAt(0);
  if (code >= 0x30a1 && code <= 0x30f6) ch = String.fromCharCode(code - 0x60); // カタカナ→ひらがな
  if ('あいうえおぁぃぅぇぉ'.includes(ch)) return 'a';
  if ('かきくけこがぎぐげご'.includes(ch)) return 'ka';
  if ('さしすせそざじずぜぞ'.includes(ch)) return 'sa';
  if ('たちつてとだぢづでどっ'.includes(ch)) return 'ta';
  if ('なにぬねの'.includes(ch)) return 'na';
  if ('はひふへほばびぶべぼぱぴぷぺぽ'.includes(ch)) return 'ha';
  if ('まみむめも'.includes(ch)) return 'ma';
  if ('やゆよゃゅょ'.includes(ch)) return 'ya';
  if ('らりるれろ'.includes(ch)) return 'ra';
  if ('わをん'.includes(ch)) return 'wa';
  return 'other';
}
function peopleSearchText(name, prof, groups) {
  const links = prof._links || {};
  const guest = (Array.isArray(prof._guestbook) ? prof._guestbook : []).flatMap((r) => Object.values(r.answers || {}));
  return [name, prof.realName, prof.furigana, prof.surname, prof.nick, prof.relation, prof.birthday, prof.age, prof.personality, prof.likes, prof.met, prof.next, prof.memory, ...Object.values(links), ...guest, ...(groups || [])]
    .join(' ')
    .toLowerCase();
}
function renderPeopleBook() {
  const body = $('#peoplebook-body');
  if (!body) return;
  body.textContent = '';
  const names = allPeopleNames().filter(n => !db.peopleProfiles?.[n]?._removed);
  const groups = peopleGroups();

  const tools = el('div', 'card peoplebook-tools');
  const heading = el('div', 'peoplebook-heading');
  const count = el('p', 'section-label', '登録人数');
  count.append(el('span','peoplebook-total',names.length+'人'));
  const actions = el('div','peoplebook-actions');
  const style = el('button');
  const bulk = el('button');
  style.type = bulk.type = 'button';
  style.innerHTML = ICONS.sparkles;
  style.append('着せ替え');
  style.onclick = () => ProfilePaper.choose();
  bulk.id = 'peoplebook-select';
  bulk.innerHTML = ICONS.check;
  bulk.append('選択');
  actions.append(style,bulk);
  heading.append(count,actions);
  const create=el('button','cta profile-create-open','＋ プロフを作る');
  create.type='button';
  create.onclick=createBookProfile;
  tools.append(heading,create);
  const addWrap = el('div', 'peoplebook-addgroup');
  const groupInput = document.createElement('input');
  groupInput.type = 'text';
  groupInput.placeholder = 'グループ名を追加';
  groupInput.maxLength = 32;
  groupInput.className = 'peoplebook-group-input';
  const addBtn = el('button', 'peoplebook-add-btn');
  addBtn.type = 'button';
  addBtn.innerHTML = ICONS.plus;
  addBtn.append(el('span', '', '追加'));
  addBtn.addEventListener('click', () => {
    if (addPeopleGroup(groupInput.value)) {
      ui.peopleGroup = groupInput.value.trim().slice(0, 32);
      renderPeopleBook();
    } else {
      flashToast('グループ名を入力してください');
    }
  });
  groupInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') addBtn.click(); });
  addWrap.append(groupInput, addBtn);
  const filters = el('div','peoplebook-filters');
  tools.append(filters);

  const search = el('label', 'peoplebook-search');
  search.innerHTML = ICONS.search;
  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.id = 'peoplebook-search';
  searchInput.placeholder = '名前・本名・呼び方・メモから検索';
  searchInput.value = ui.peopleQuery || '';
  searchInput.addEventListener('input', () => {
    ui.peopleQuery = searchInput.value;
    const clear = search.querySelector('.peoplebook-clear');
    if (clear) clear.hidden = !ui.peopleQuery;
    renderPeopleBookResults(names, groups);
  });
  search.append(searchInput);
  const clear = el('button', 'peoplebook-clear');
  clear.type = 'button';
  clear.hidden = !ui.peopleQuery;
  clear.innerHTML = ICONS.x;
  clear.addEventListener('click', () => {
    ui.peopleQuery = '';
    searchInput.value = '';
    clear.hidden = true;
    renderPeopleBookResults(names, groups);
    searchInput.focus();
  });
  search.append(clear);
  filters.append(search,addWrap);

  const groupChips = el('div', 'peoplebook-filter-row');
  const chip = (key, label, icon) => {
    const btn = el('button', `peoplebook-filter${ui.peopleGroup === key ? ' is-active' : ''}`);
    btn.type = 'button';
    if (icon) btn.innerHTML = icon;
    btn.append(el('span', '', label));
    btn.addEventListener('click', () => { ui.peopleGroup = key; renderPeopleBook(); });
    return btn;
  };
  groupChips.append(chip('all', 'すべて'));
  groupChips.append(chip('favorite', 'お気に入り', ICONS.star));
  groupChips.append(chip('none', '未分類', ICONS.folder));
  groups.forEach((g) => groupChips.append(chip(g, g, ICONS.folder)));
  tools.append(groupChips);
  if (groups.includes(ui.peopleGroup)) {
    const addPerson = el('button', 'cta ghost', '人を追加');
    addPerson.type = 'button';
    addPerson.addEventListener('click', () => openGroupMembers(ui.peopleGroup));
    tools.append(addPerson);
  }

  const kanaRow = el('div', 'peoplebook-kana-row');
  const allKana = el('button', `peoplebook-kana${!ui.peopleKana ? ' is-active' : ''}`, '全部');
  allKana.type = 'button';
  allKana.addEventListener('click', () => { ui.peopleKana = ''; renderPeopleBook(); });
  kanaRow.append(allKana);
  PEOPLE_KANA_BUCKETS.forEach(([key, label]) => {
    const btn = el('button', `peoplebook-kana${ui.peopleKana === key ? ' is-active' : ''}`, label);
    btn.type = 'button';
    btn.addEventListener('click', () => { ui.peopleKana = key; renderPeopleBook(); });
    kanaRow.append(btn);
  });
  tools.append(kanaRow);
  body.append(tools);

  const results = el('div', 'peoplebook-results');
  results.id = 'peoplebook-results';
  body.append(results);
  renderPeopleBookResults(names, groups);
}
function renderPeopleBookResults(names = allPeopleNames(), groups = peopleGroups()) {
  const body = $('#peoplebook-body');
  if (!body) return;
  const bulk = $('#peoplebook-select');
  bulk.disabled = true;
  bulk.onclick = null;
  const results = $('#peoplebook-results') || body;
  results.textContent = '';
  const card = el('div', 'card peoplebook-card');
  if (!names.length) {
    ProfilePaper.decorate(card,db.settings.profilePaper);
    card.append(el('p', 'hint', '「＋ プロフを作る」から登録できます。予定の「誰と」に追加した人もここに並びます。'));
    results.append(card);
    return;
  }
  const query = (ui.peopleQuery || '').trim().toLowerCase();
  const entries = names.map((name) => {
    const prof = (db.peopleProfiles || {})[name] || {};
    const meta = prof._meta || {};
    const itemGroups = Array.isArray(meta.groups) ? meta.groups : [];
    const filled = profileFilled(name).length;
    const evCount = personEventList(name).length;
    return { name, prof, meta, groups: itemGroups, filled, evCount, kana: kanaBucket(prof.furigana || name), search: peopleSearchText(name, prof, itemGroups) };
  }).filter((it) => {
    if (query && !it.search.includes(query)) return false;
    if (ui.peopleGroup === 'favorite' && !it.meta.favorite) return false;
    if (ui.peopleGroup === 'none' && it.groups.length) return false;
    if (ui.peopleGroup && !['all', 'favorite', 'none'].includes(ui.peopleGroup) && !it.groups.includes(ui.peopleGroup)) return false;
    if (ui.peopleKana && it.kana !== ui.peopleKana) return false;
    return true;
  }).sort((a, b) => {
    if (ui.peopleGroup === 'all' && !!b.meta.pinned !== !!a.meta.pinned) {
      return Number(!!b.meta.pinned) - Number(!!a.meta.pinned);
    }
    return a.name.localeCompare(b.name, 'ja');
  });

  if (!entries.length) {
    card.append(el('p', 'hint', '条件に合う人が見つかりませんでした。検索語やグループを変えてみてください。'));
    results.append(card);
    return;
  }

  bulk.disabled = false;
  bulk.onclick = () => ProfilePaper.bulk(true, entries.map(it=>({id:it.name,label:it.name})));
  ProfilePaper.decorate(card,db.settings.profilePaper);
  const rowFor = (it) => {
    const { name, prof, meta: pmeta, filled, evCount } = it;
    const row = el('div', `person-row peoplebook-row${pmeta.favorite ? ' is-favorite' : ''}`);
    const star = el('button', `peoplebook-star${pmeta.favorite ? ' is-on' : ''}`);
    star.type = 'button';
    star.setAttribute('aria-label', pmeta.favorite ? `${name}のお気に入りを外す` : `${name}をお気に入りにする`);
    star.setAttribute('aria-pressed', String(!!pmeta.favorite));
    star.innerHTML = ICONS.star;
    star.addEventListener('click', () => togglePeopleFavorite(name));
    row.append(star, profileAvatar(name,'person-av',undefined,true));

    const open = el('button', 'peoplebook-open');
    open.type = 'button';
    const main = el('span', 'peoplebook-main');
    main.append(el('span', 'person-name', (prof.nick || '').trim() || name));
    if ((prof.nick || '').trim()) main.append(el('span', 'peoplebook-real', name));
    if ((prof.relation || '').trim()) main.append(el('span', 'peoplebook-real', prof.relation.trim()));
    open.append(main);
    const meta = el('span', 'peoplebook-meta');
    meta.append(el('span', 'person-count mono', filled ? `${filled}項目` : '未記入'));
    if (evCount) meta.append(el('span', 'peoplebook-count mono', `${evCount}件`));
    open.append(meta, el('span', 'person-chev'));
    open.addEventListener('click', () => openPerson(name));
    const pin = el('button', 'peoplebook-pin');
    pin.type = 'button';
    pin.setAttribute('aria-label', pmeta.pinned ? `${name}のピン留めを外す` : `${name}をすべての先頭にピン留め`);
    pin.setAttribute('aria-pressed', String(!!pmeta.pinned));
    pin.innerHTML = ICONS.pin;
    pin.onclick = () => {
      personMeta(name).pinned = !pmeta.pinned;
      save();
      renderPeopleBook();
    };
    row.append(open, pin);

    if (it.groups.length) {
      const picker = el('div', 'peoplebook-groups');
      it.groups.forEach((g) => {
        const btn = el('span', 'peoplebook-group-chip is-on');
        btn.innerHTML = ICONS.folder;
        btn.append(el('span', '', g));
        picker.append(btn);
      });
      row.append(picker);
    }
    return row;
  };

  for (const it of entries) card.append(rowFor(it));
  results.append(card);
}
function renderPeopleSection(container, keys, periodLabel) {
  const counts = peopleCountsInPeriod(keys);
  const list = Object.entries(counts).filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]);
  if (!list.length) return;
  const card = el('div', 'card chart-card');
  card.append(el('p', 'section-label', `${periodLabel}に一緒の予定があった人（単発予定）`));
  for (const [name, c] of list) {
    const row = el('button', 'person-row');
    row.type = 'button';
    const av = profileAvatar(name);
    row.append(av);
    row.append(el('span', 'person-name', name));
    row.append(el('span', 'person-count mono', `${c}回`));
    row.append(el('span', 'person-chev'));
    row.addEventListener('click', () => openPerson(name));
    card.append(row);
  }
  container.append(card);
}
function openPerson(name) {
  ui.personName = name;
  ui.prevScreen = ui.screen;
  ui.screen = 'person';
  // 何か書いてあるときは「読む」から。まだ空っぽなら入力欄をそのまま開く
  ui.personEdit = !personProfile(name)._avatar && profileFilled(name).length === 0;
  renderAll();
}
function personProfile(name) {
  db.peopleProfiles = db.peopleProfiles || {};
  db.peopleProfiles[name] = db.peopleProfiles[name] || {};
  return db.peopleProfiles[name];
}
function refreshPersonAnniversaries() {
  const card = $('#person-anniversaries');
  if (!card || ui.screen !== 'person') return;
  const linked = db.anniversaries.filter(a=>a.people?.includes(ui.personName));
  card.hidden = !linked.length;
  card.replaceChildren(el('p','section-label','記念日'));
  for (const a of linked) {
    const button = el('button','ms-row',a.title);
    button.append(el('small','',a.date+' ›'));
    button.onclick=()=>openAnnivSheet(a);
    card.append(button);
  }
}

function renderPerson() {
  const name = ui.personName;
  if (!name) { setScreen('insights'); return; }
  $('#person-title').textContent = name;
  const body = $('#person-body');
  body.textContent = '';
  const prof = personProfile(name);

  // プロフィール帳（読むのが目的なので先に置く）
  const sheet=ui.personEdit ? buildProfileEdit(name, prof) : buildProfileView(name, prof);
  ProfilePaper.decorate(sheet,db.settings.profilePaper);
  body.append(sheet);
  const dates = el('div','card');
  dates.id = 'person-anniversaries';
  body.append(dates);
  refreshPersonAnniversaries();

  // 一緒の予定（思い出）
  const evs = personEventList(name);
  const histCard = el('div', 'card');
  histCard.append(el('p', 'section-label', `一緒の予定（${evs.length}件）`));
  if (!evs.length) {
    histCard.append(el('p', 'hint', 'まだ一緒の予定がありません。予定の「誰と」にこの名前を入れると、ここに思い出が並びます。'));
  } else {
    for (const e of evs.slice(0, 60)) {
      const d = fromKey(e.date);
      const r = el('button', 'person-ev');
      r.type = 'button';
      r.append(el('span', `person-ev-date mono${dayColorClass(d)}`, `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`));
      r.append(el('span', 'person-ev-title', e.title));
      r.addEventListener('click', () => { ui.cursor = fromKey(e.date); ui.view = 'day'; setScreen('cal'); });
      histCard.append(r);
    }
  }
  body.append(histCard);
}

/* 読むためのプロフィール帳。書いてある項目だけを出す（空欄は見せない） */
function buildProfileView(name, prof) {
  const card = el('div', 'card prof-card');
  const val = (k) => (prof[k] || '').trim();

  // 編集は右上に小さく。読む画面なので、書くことを促しすぎない
  const edit = el('button', 'prof-edit-mini');
  edit.type = 'button';
  edit.innerHTML = ICONS.pencil;
  edit.append(el('span', '', '編集'));
  edit.addEventListener('click', () => { ui.personEdit = true; renderPerson(); $('#person-body').scrollIntoView({ block: 'start' }); });
  card.append(edit);

  const hero = el('div', 'prof-hero');
  const av = profileAvatar(name,'prof-av',undefined,true);
  hero.append(av);
  const heroText = el('div', 'prof-hero-txt');
  heroText.append(el('p', 'prof-nick', val('nick') || name));
  if (val('realName')) heroText.append(el('p', 'prof-realname', val('realName')));
  else if (val('nick')) heroText.append(el('p', 'prof-realname', name));
  const chips = el('div', 'prof-chips');
  if (val('relation')) chips.append(el('span', 'prof-chip', val('relation')));
  const ageTxt = profileAgeText(prof);
  if (ageTxt) chips.append(el('span', 'prof-chip', ageTxt));
  const bdTxt = profileBirthdayText(prof);
  if (bdTxt) {
    const bd = el('span', 'prof-chip');
    bd.innerHTML = ICONS.cake;
    bd.append(el('span', '', bdTxt));
    chips.append(bd);
  }
  if (chips.childElementCount) heroText.append(chips);
  hero.append(heroText);
  card.append(hero);

  const links = PROFILE_SOCIAL_FIELDS.map((f) => ({ ...f, url: normalizeProfileUrl(f.key, prof._links?.[f.key]) })).filter((x) => x.url);
  if (links.length) {
    const linkRow = el('div', 'prof-links');
    links.forEach((x) => {
      const a = document.createElement('a');
      a.className = 'prof-link';
      a.href = x.url;
      a.target = '_blank';
      a.rel = 'noopener';
      a.innerHTML = ICONS.link;
      a.append(el('span', '', x.label));
      linkRow.append(a);
    });
    card.append(linkRow);
  }

  const blocks = el('div', 'prof-blocks');
  for (const f of profileStoryFields()) {
    const v = val(f.key);
    if (!v) continue;
    const blk = el('div', 'prof-block');
    const head = el('p', 'prof-b-head');
    if (f.icon && ICONS[f.icon]) { const ic = el('span', 'prof-b-ic'); ic.innerHTML = ICONS[f.icon]; head.append(ic); }
    head.append(el('span', '', f.label));
    blk.append(head, el('p', 'prof-b-text', v));
    blocks.append(blk);
  }
  if (blocks.childElementCount) card.append(blocks);
  else card.append(el('p', 'hint', '呼び方などだけ書いてある状態です。右上の「編集」から続きを書けます。'));

  let rest = PROFILE_FIELDS.length - profileFilled(name).length;
  // 年齢は誕生日から自動で出ているなら「書いていない項目」に数えない
  if (ageFromBirthday(prof.birthday) !== null && !val('age')) rest -= 1;
  if (rest > 0) card.append(el('p', 'prof-rest', `まだ書いていない項目が${rest}つあります`));
  const invite = el('button', 'cta ghost prof-ask-btn', '本人に書いてもらうリンクを作る');
  invite.type = 'button';
  invite.addEventListener('click', () => ProfilePaper.choose(name));
  card.append(invite);
  const guest = buildProfileGuestbookView(name, prof);
  if (guest) card.append(guest);
  return card;
}

function buildProfileGuestbookView(name, prof) {
  const rows = (Array.isArray(prof._guestbook) ? prof._guestbook : []).slice().sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
  if (!rows.length) return null;
  const wrap = el('div', 'prof-guestbook');
  wrap.append(el('p', 'prof-guestbook-title', '本人に書いてもらったプロフィール帳'));
  rows.forEach((r) => {
    const ans = r.answers || {};
    const card = el('div', 'prof-guest-card');
    const who = ans.fromName || name;
    card.append(el('p', 'prof-guest-from', who));
    if (r.submittedAt) card.append(el('p', 'prof-guest-date mono', new Date(r.submittedAt).toLocaleDateString('ja-JP')));
    PROFILE_GUESTBOOK_FIELDS.filter((f) => f.key !== 'fromName').forEach((f) => {
      const v = String(ans[f.key] || '').trim();
      if (!v) return;
      const blk = el('div', 'prof-guest-answer');
      blk.append(el('span', 'prof-guest-q', f.label));
      blk.append(el('p', 'prof-guest-a', v));
      card.append(blk);
    });
    wrap.append(card);
  });
  return wrap;
}

/* 書くためのプロフィール帳（入力しながら自動保存） */
function buildProfileEdit(name, prof) {
  const card = el('div', 'card');
  card.append(el('p', 'section-label', 'プロフィール帳'));
  card.append(profileAvatarPicker(name,prof));
  const membership = el('fieldset', 'profile-membership');
  membership.append(el('legend', 'f-label', 'グループ'));
  peopleGroups().forEach((group) => {
    const label = el('label', 'sync-toggle');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = personMeta(name).groups.includes(group);
    input.addEventListener('change', () => {
      const meta = personMeta(name);
      meta.groups = input.checked ? [...new Set([...meta.groups, group])] : meta.groups.filter((g) => g !== group);
      save();
    });
    label.append(input, document.createTextNode(group));
    membership.append(label);
  });
  if (membership.children.length > 1) card.append(membership);
  card.append(el('p', 'hint', 'この人のことを、思い出せるように書き残しておけます（自分だけのメモ）。'));
  const inputs = {};
  let manualAge = prof.age || ''; // 誕生日から自動計算に切り替わっても、手入力の値は覚えておく
  const ageNote = el('p', 'hint prof-age-note', '年齢は誕生日から自動で計算しています（誕生日の「年」を消すと手入力に戻ります）。');
  ageNote.hidden = true;
  const syncAge = () => {
    const auto = ageFromBirthday(inputs.birthday ? inputs.birthday.value : '');
    const ageIn = inputs.age;
    if (!ageIn) return;
    if (auto !== null) {
      ageIn.readOnly = true;
      ageIn.classList.add('is-auto');
      ageIn.value = String(auto);
      ageNote.hidden = false;
    } else {
      ageIn.readOnly = false;
      ageIn.classList.remove('is-auto');
      if (ageNote.hidden === false) ageIn.value = manualAge; // 自動から手入力に戻ったので元の値へ
      ageNote.hidden = true;
    }
  };
  for (const f of PROFILE_FIELDS) {
    const wrap = el('div', 'prof-field');
    wrap.append(el('label', 'f-label', f.label));
    const input = f.multi ? document.createElement('textarea') : document.createElement('input');
    if (!f.multi) input.type = 'text';
    if (f.multi) input.rows = 2;
    input.className = 'prof-input';
    input.setAttribute('aria-label', f.label);
    input.placeholder = f.ph || '';
    input.value = prof[f.key] || '';
    input.maxLength = f.multi ? 2000 : 60;
    input.addEventListener('input', () => {
      if (input.readOnly) return; // 自動計算中の年齢は保存しない（古い値が残らないように）
      const v = input.value;
      if (f.key === 'age') manualAge = v;
      if (v.trim()) personProfile(name)[f.key] = v; else delete personProfile(name)[f.key];
      if (f.key === 'birthday') syncAge();
      if (!persistLocal()) return;
      clearTimeout(input._t);
      input._t = setTimeout(save, 400);
    });
    inputs[f.key] = input;
    wrap.append(input);
    if (f.key === 'age') wrap.append(ageNote);
    card.append(wrap);
  }
  const linkHead = el('p', 'section-label prof-link-head', 'SNS・リンク');
  card.append(linkHead);
  card.append(el('p', 'hint', 'Instagram、X、note、TikTokなど、その人のページを開けるリンクを残せます。'));
  const links = prof._links || {};
  for (const f of PROFILE_SOCIAL_FIELDS) {
    const wrap = el('div', 'prof-field');
    wrap.append(el('label', 'f-label', f.label));
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'prof-input';
    input.placeholder = f.ph || '';
    input.value = links[f.key] || '';
    input.maxLength = 300;
    input.addEventListener('input', () => {
      const p = personProfile(name);
      const box = profileLinks(p);
      const v = input.value.trim();
      if (v) box[f.key] = v; else delete box[f.key];
      if (!persistLocal()) return;
      clearTimeout(input._t);
      input._t = setTimeout(save, 400);
    });
    input.addEventListener('blur', () => {
      const normalized = normalizeProfileUrl(f.key, input.value);
      if (normalized) {
        input.value = normalized;
        profileLinks(personProfile(name))[f.key] = normalized;
        save();
      }
    });
    wrap.append(input);
    card.append(wrap);
  }
  syncAge();
  const done = el('button', 'cta prof-done-btn', '書けた！プロフィール帳を見る');
  done.type = 'button';
  done.addEventListener('click', () => {
    save();
    if (!personProfile(name)._avatar && !profileFilled(name).length) { flashToast('まだ何も書かれていません'); return; }
    ui.personEdit = false;
    renderPerson();
    $('#person-body').scrollIntoView({ block: 'start' });
  });
  card.append(done);
  return card;
}

function profileRequestDocRef(code) { return window.firebase.firestore().collection('profileRequests').doc(code); }
function profileRequestUrl(code,paper) { return `${location.origin}${location.pathname}?profwrite=${code}${paper && paper!=='plain'?'&paper='+encodeURIComponent(paper):''}`; }
function profileRequestLocalList() {
  const list = [];
  Object.keys(db.peopleProfiles || {}).forEach((personName) => {
    const prof = personProfile(personName);
    if (!Array.isArray(prof._requests)) return;
    prof._requests.forEach((r) => {
      r.personName = r.personName || personName;
      list.push(r);
    });
  });
  return list;
}
async function issueProfileRequest(name,paper) {
  if (!fbReady || !fbUser) { flashToast('リンク発行にはログインが必要です（設定→アカウントと同期）'); return; }
  const code = newPublicCode();
  const owner = (db.settings.userName || db.settings.senderName || '').trim() || '友だち';
  const doc = {
    v: 1,
    ownerUid: fbUser.uid,
    owner,
    personName: name,
    status: 'open',
    questions: PROFILE_GUESTBOOK_FIELDS.map((f) => ({ key: f.key, label: f.label, ph: f.ph || '' })),
    responses: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  try {
    await profileRequestDocRef(code).set(doc);
    const url = profileRequestUrl(code,paper);
    const prof = personProfile(name);
    prof._requests = Array.isArray(prof._requests) ? prof._requests : [];
    prof._requests.unshift({ code, personName: name, url, createdAt: Date.now(), importedIds: [] });
    save();
    profileRequestWatch(code);
    await copyText(`${name}さんへ\n懐かしプロフィール帳を書いてもらえるとうれしいです！\n${url}`, 'リンクをコピーしました。LINEなどで送ってね');
    renderPerson();
  } catch (err) {
    console.warn('profile request issue failed', err?.code);
    flashToast('リンク発行に失敗しました（Firestoreルールの設定を確認してね）');
  }
}
function importProfileResponses(req, data) {
  if (!req || !data || data.ownerUid !== (fbUser && fbUser.uid)) return 0;
  const imported = new Set(req.importedIds || []);
  const fresh = (data.responses || []).filter((r) => r && r.id && !imported.has(r.id));
  if (!fresh.length) return 0;
  const prof = personProfile(req.personName || data.personName || '未設定');
  const book = profileGuestbook(prof);
  fresh.forEach((r) => {
    book.push({ id: r.id, answers: r.answers || {}, submittedAt: r.submittedAt || Date.now(), requestCode: req.code });
    imported.add(r.id);
  });
  req.importedIds = [...imported];
  save();
  if (ui.screen === 'person' && ui.personName === (req.personName || data.personName)) renderPerson();
  return fresh.length;
}
const profileRequestWatched = {};
function profileRequestWatch(code) {
  if (!fbReady || !fbUser || profileRequestWatched[code]) return;
  const req = profileRequestLocalList().find((x) => x.code === code);
  if (!req) return;
  profileRequestWatched[code] = true;
  profileRequestDocRef(code).onSnapshot((snap) => {
    const d = snap.data();
    const current=profileRequestLocalList().find(r=>r.code===code);
    const n = importProfileResponses(current, d);
    if (n) flashToast(`${req.personName}さんのプロフィール帳回答が届きました`);
  }, (err) => console.warn('profile request listen failed', err?.code));
}
setInterval(() => {
  if (fbReady && fbUser && !TaskareVault.needsReview()) profileRequestLocalList().forEach((r) => profileRequestWatch(r.code));
}, 5000);

// ─ 相手側: ?profwrite=コード で開いたら、本人が書くプロフィール帳フォームを出す ─
(() => {
  const code = new URLSearchParams(location.search).get('profwrite');
  if (!code) return;
  const scrim = el('div', 'meet-scrim prof-public-scrim');
  const card = el('div', 'meet-card prof-public-card');
  ProfilePaper.decorate(card,new URLSearchParams(location.search).get('paper'));
  card.append(el('p', 'meet-title', 'プロフィール帳を書く'));
  const bodyEl = el('div', 'meet-body');
  bodyEl.append(el('p', 'hint', '読み込み中…'));
  card.append(bodyEl);
  scrim.append(card);
  document.body.append(scrim);
  let submitted = false;
  const start = async () => {
    let ok = false;
    try { ok = await ensureFirebase(); } catch (e) { ok = false; }
    if (!ok) { bodyEl.textContent = ''; bodyEl.append(el('p', 'hint', '読み込めませんでした（通信環境を確認してください）。')); return; }
    profileRequestDocRef(code).onSnapshot((snap) => {
      const d = snap.data();
      bodyEl.textContent = '';
      if (submitted) {
        bodyEl.append(el('p', 'meet-sub', '送信しました。ありがとう！'));
        bodyEl.append(el('p', 'hint', 'このページは閉じて大丈夫です。'));
        return;
      }
      if (!d) { bodyEl.append(el('p', 'hint', 'このリンクは見つかりませんでした。')); return; }
      if (d.status !== 'open') { bodyEl.append(el('p', 'hint', 'このプロフィール帳リンクは締め切られています。')); return; }
      bodyEl.append(el('p', 'meet-sub', `${d.owner || '友だち'}さんに届く、懐かしプロフィール帳です。答えたいところだけでOK。リンクを知っている人が回答を読めるため、共有してよい内容だけ書いてください。`));
      const form = el('div', 'prof-public-form');
      const inputs = Object.create(null);
      (d.questions || PROFILE_GUESTBOOK_FIELDS).forEach((q) => {
        const wrap = el('div', 'prof-field');
        wrap.append(el('label', 'f-label', q.label));
        const input = q.key === 'fromName' ? document.createElement('input') : document.createElement('textarea');
        if (q.key === 'fromName') input.type = 'text'; else input.rows = 2;
        input.className = 'prof-input';
        input.placeholder = q.ph || '';
        input.maxLength = q.key === 'fromName' ? 60 : 600;
        inputs[q.key] = input;
        wrap.append(input);
        form.append(wrap);
      });
      const submit = el('button', 'cta meet-slot', '送信する');
      submit.type = 'button';
      submit.addEventListener('click', async () => {
        const answers = {};
        Object.keys(inputs).forEach((k) => {
          const v = inputs[k].value.trim();
          if (v) answers[k] = v;
        });
        if (!Object.keys(answers).length) { flashToast('どこか1つ書いてから送ってね'); return; }
        const resp = { id: newId('pr'), answers, submittedAt: Date.now() };
        submit.disabled = true;
        try {
          await profileRequestDocRef(code).update({
            responses: window.firebase.firestore.FieldValue.arrayUnion(resp),
            updatedAt: Date.now(),
          });
          submitted = true;
          bodyEl.textContent = '';
          bodyEl.append(el('p', 'meet-sub', '送信しました。ありがとう！'));
          bodyEl.append(el('p', 'hint', 'このページは閉じて大丈夫です。'));
        } catch (err) {
          console.warn('profile response submit failed', err?.code);
          submit.disabled = false;
          flashToast('送信できませんでした。少し待ってもう一度お試しください');
        }
      });
      form.append(submit);
      bodyEl.append(form);
    }, () => { bodyEl.textContent = ''; bodyEl.append(el('p', 'hint', '読み込めませんでした（通信環境を確認してください）。')); });
  };
  setTimeout(start, 0);
})();

/* ----- settings ----- */

const ACCENT_KEYS = Object.keys(ACCENTS);
function renderCalManage() {
  const wrap = $('#cal-manage');
  wrap.textContent = '';
  const dark = effectiveDark();
  for (const cal of db.calendars) {
    const row = el('div', 'calm-row');
    const sw = el('button', 'calm-swatch');
    sw.type = 'button';
    sw.style.background = (ACCENTS[cal.color] || ACCENTS.green)[dark ? 'dark' : 'light'];
    sw.setAttribute('aria-label', '色を切り替え');
    sw.addEventListener('click', () => {
      cal.color = ACCENT_KEYS[(ACCENT_KEYS.indexOf(cal.color) + 1) % ACCENT_KEYS.length];
      save(); renderAll();
    });
    const name = document.createElement('input');
    name.type = 'text'; name.maxLength = 20; name.value = cal.name;
    name.addEventListener('blur', () => {
      cal.name = name.value.trim() || cal.name;
      save(); renderAll();
    });
    row.append(sw, name);
    if (cal.id !== 'c-default') {
      const del = el('button', 'iconbtn');
      del.type = 'button'; del.setAttribute('aria-label', '削除'); del.innerHTML = ICONS.trash;
      del.addEventListener('click', () => {
        const idx = db.calendars.indexOf(cal);
        const moved = [...db.tasks, ...db.events].filter((x) => x.calendarId === cal.id);
        db.calendars.splice(idx, 1);
        moved.forEach((x) => { delete x.calendarId; }); // 項目はマイカレンダーへ
        if (Array.isArray(db.settings.calendarFilter)) db.settings.calendarFilter = 'all';
        save(); renderAll();
        showUndoToast(`「${cal.name}」を削除しました（項目はマイカレンダーへ）`, () => {
          db.calendars.splice(Math.min(idx, db.calendars.length), 0, cal);
          moved.forEach((x) => { x.calendarId = cal.id; });
          save(); renderAll();
        });
      });
      row.append(del);
    }
    wrap.append(row);
  }
  const addBtn = $('#cal-add');
  addBtn.disabled = db.calendars.length >= MAX_CALENDARS;
  addBtn.textContent = addBtn.disabled ? '上限（8個）に達しました' : '＋ カレンダーを追加';
}
$('#cal-add').addEventListener('click', () => {
  if (db.calendars.length >= MAX_CALENDARS) return;
  db.calendars.push({ id: newId('c'), name: `カレンダー${db.calendars.length + 1}`, color: ACCENT_KEYS[db.calendars.length % ACCENT_KEYS.length], order: db.calendars.length });
  save(); renderAll();
});

const MAX_PEOPLE = 30;

function renderPeopleCard() {
  const wrap = $('#people-body');
  if (!wrap) return;
  wrap.textContent = '';
  for (const name of db.people) {
    const row = el('div', 'pp-row');
    row.append(el('span', 'pp-name', name));
    const del = el('button', 'iconbtn');
    del.type = 'button';
    del.setAttribute('aria-label', '削除');
    del.innerHTML = ICONS.trash;
    del.addEventListener('click', () => {
      const idx = db.people.indexOf(name);
      db.people.splice(idx, 1);
      save(); renderPeopleCard();
      showUndoToast(`「${name}」をリストから外しました（過去の予定の記録は残ります）`, () => {
        db.people.splice(Math.min(idx, db.people.length), 0, name);
        save(); renderPeopleCard();
      });
    });
    row.append(del);
    wrap.append(row);
  }
  const form = el('div', 'sh-form');
  const input = document.createElement('input');
  input.type = 'text'; input.maxLength = 20; input.placeholder = '名前・ニックネーム';
  const add = el('button', 'cta ghost', '追加');
  add.type = 'button';
  add.addEventListener('click', () => {
    const v = input.value.trim();
    if (!v) return;
    if (db.people.includes(v)) { flashToast('登録済みです'); return; }
    if (db.people.length >= MAX_PEOPLE) { flashToast(`上限（${MAX_PEOPLE}人）に達しました`); return; }
    db.people.push(v);
    if(db.peopleProfiles?.[v]?._removed) delete db.peopleProfiles[v]._removed;
    input.value = '';
    save(); renderPeopleCard();
  });
  form.append(input, add);
  wrap.append(form);
}

/* 設定を「カテゴリ見出し＋折りたたみ項目」に一度だけ組み替える。
   全項目はそのまま（IDやハンドラは維持）。既定は全部たたんだ状態＝短い一覧＋秘匿情報は一段奥に。 */
let settingsAccordionDone = false;
const SETTINGS_CATS = [
  ['見た目・表示', ['デザイン・着せ替え', 'タイマーのデザイン', '文字サイズ', '画面', '振り返りの話し方', '起動時に開く画面', '表示する項目', '月の予定のフチ・色分け（自分の画面だけ）']],
  ['カレンダー', ['マイカレンダー', 'よく会う人', '天気', 'スケジュール調整の定型文']],
  ['記録・通知', ['睡眠の記録', '日々の記録', 'タイマー終了の通知', '大切な日の通知']],
  ['連携・同期', ['アカウントと同期', '共有カレンダー', '思い出シェアカレンダー', 'Googleカレンダー連携', 'Notion連携']],
  ['アカウント・データ', ['あなたの名前', 'バックアップ', 'データ']],
];
function setupSettingsAccordion() {
  if (settingsAccordionDone) return;
  const body = document.querySelector('#scr-settings .body');
  if (!body) return;
  // いまの並びを「見出し→続く要素群」で束ねる
  const sections = {};
  let cur = null;
  [...body.childNodes].forEach((node) => {
    if (node.nodeType === 1 && node.classList.contains('section-label')) {
      cur = node.textContent.trim();
      sections[cur] = [];
    } else if (cur) {
      sections[cur].push(node);
    }
  });
  body.textContent = '';
  const shortcut = el('button', 'notion-shortcut');
  shortcut.type = 'button';
  shortcut.hidden = true;
  shortcut.addEventListener('click', async () => {
    shortcut.disabled = true;
    try { await notionPushBacklog({ silent: false }); }
    finally { refreshNotionShortcut(); }
  });
  body.append(shortcut);
  const placed = new Set();
  const addSection = (label) => {
    const nodes = sections[label];
    if (!nodes) return;
    placed.add(label);
    if (label === 'デザイン・着せ替え') {
      body.append(...nodes);
      return;
    }
    const acc = el('div', 'acc');
    const head = el('button', 'acc-head');
    head.type = 'button';
    head.append(el('span', 'acc-title', label));
    head.append(el('span', 'acc-chev'));
    const inner = el('div', 'acc-body');
    nodes.forEach((n) => inner.append(n)); // 既存のカードをそのまま移動（ハンドラ維持）
    head.addEventListener('click', () => acc.classList.toggle('is-open'));
    acc.append(head, inner);
    body.append(acc);
  };
  for (const [cat, labels] of SETTINGS_CATS) {
    body.append(el('p', 'settings-cat', cat));
    labels.forEach(addSection);
  }
  const leftovers = Object.keys(sections).filter((l) => !placed.has(l));
  if (leftovers.length) {
    body.append(el('p', 'settings-cat', 'その他'));
    leftovers.forEach(addSection);
  }
  settingsAccordionDone = true;
}
function renderSettings() {
  setupSettingsAccordion();
  renderCalManage();
  renderVisibilityCard();
  renderPeopleCard();
  renderSyncCard();
  renderSharedCard();
  renderMemCalCard();
  renderWeatherCard();
  renderGcalCard();
  renderColorRuleCard();
  renderNotionCard();
  renderReminderSettings();
  document.querySelectorAll('#theme-seg button').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.themeOpt === db.settings.theme);
  });
  document.querySelectorAll('#size-seg button').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.sizeOpt === (db.settings.fontSize || 'large'));
  });
  document.querySelectorAll('#zoom-seg button').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.zoom === (db.settings.zoomLock === false ? 'free' : 'lock'));
  });
  document.querySelectorAll('#style-seg button').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.styleOpt === (db.settings.styleVariant || 'round'));
  });
  const un = $('#user-name');
  if (un) un.value = db.settings.userName || '';
  const sn = $('#sender-name');
  if (sn) sn.value = db.settings.senderName || '';
  const dln = $('#daylog-name');
  if (dln) dln.value = db.settings.dayLogName || '';
  const tn = $('#timer-notify');
  if (tn) tn.checked = !!db.settings.timerNotify;
  renderEdgeCals();
  const ie = $('#invert-events-toggle');
  if (ie) ie.checked = !!db.settings.invertEvents;
  $('#tint-timed-toggle').checked = tintTimedItems();
  const cca = $('#chip-center-toggle');
  if (cca) cca.checked = !!db.settings.monthChipCenter;
  const ms = $('#mirror-shared');
  if (ms) ms.checked = !!db.settings.mirrorShared;
  document.querySelectorAll('#notepriv-seg button').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.npd === (db.settings.notePrivDefault || 'open'));
  });
  renderTimerStyleList();
  renderAppIconList();
  const st = $('#sched-template');
  if (st) st.value = db.settings.schedTemplate || SCHED_TPL_DEFAULT;
  if (window.TaskareBooking) window.TaskareBooking.settings($('#booking-settings'), {
    template: db.settings.bookingTemplate, getUser: () => fbUser,
    invitationTemplate: db.settings.bookingInvitationTemplate,
    saveInvitationTemplate: value => { db.settings.bookingInvitationTemplate = value; persistLocal(); },
    saveTemplate: value => { db.settings.bookingTemplate = value; persistLocal(); },
    importOffers: importBookingOffers,
  });
  document.querySelectorAll('#sticky-seg button').forEach((b2) => b2.classList.toggle('is-active', b2.dataset.sticky === stickyMode()));
  document.querySelectorAll('#sleep-seg button').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.sleep === (db.settings.sleepMode || 'evening'));
  });
  document.querySelectorAll('#startview-seg button').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.startview === (db.settings.startView || 'day'));
  });
  document.querySelectorAll('#font-seg button').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.fontOpt === (db.settings.font || 'gothic'));
    const missing = fontMissing(b.dataset.fontOpt);
    let mark = b.querySelector('.miss-mark');
    if (missing && !mark) {
      mark = el('span', 'miss-mark', '＊');
      b.append(mark);
    } else if (!missing && mark) {
      mark.remove();
    }
  });
  const grid = $('#accent-grid');
  grid.textContent = '';
  for (const [id, a] of Object.entries(APP_ACCENTS)) {
    const sw = el('button', `accent-swatch${db.settings.accent === id ? ' is-active' : ''}`);
    sw.type = 'button';
    sw.style.background = effectiveDark() ? a.dark : a.light;
    const name = id === 'green' ? '配色に合わせる' : a.name;
    if (id === 'green') sw.style.background = 'conic-gradient(#6ec5ae,#89abea,#e19fc4,#edc77b,#6ec5ae)';
    sw.setAttribute('aria-label', name);
    sw.setAttribute('aria-pressed', String(db.settings.accent === id));
    sw.title = name;
    if (db.settings.accent === id) sw.innerHTML = ICONS.check;
    sw.addEventListener('click', () => {
      db.settings.accent = id;
      save(); applyAccent(); renderAll();
    });
    grid.append(sw);
  }
  renderPaletteGrid();
  if ($('#wardrobe').open) $('#wardrobe').dispatchEvent(new Event('designrefresh'));
  const repeats = db.tasks.filter((t) => t.repeat).length;
  let doneCount = 0;
  for (const t of db.tasks) doneCount += t.repeat ? Object.keys(t.doneDates || {}).length : (t.done ? 1 : 0);
  $('#data-summary').textContent = `タスク ${db.tasks.length}件（うち繰り返し ${repeats}）・予定 ${db.events.length}件・これまでの完了 ${doneCount}回`;
}
function renderPaletteGrid() {
  const grid = $('#palette-grid');
  if (!grid) return;
  grid.textContent = '';
  const cur = currentPalette();
  for (const p of PALETTES) {
    const card = el('button', `palette-card${cur === p.id ? ' is-active' : ''}`);
    card.dataset.material = p.id;
    card.type = 'button';
    const sw = el('span', 'palette-sw');
    if (p.system) {
      SystemPalettes.preview(sw,p);
    } else if (p.stars) {
      sw.style.background = p.preview;
      Starlight.sample(sw,p);
    } else if (p.image) {
      sw.classList.add('scene-pair');
      sw.style.backgroundImage = p.image;
    } else {
      sw.style.background = p.bg;
      sw.style.borderColor = p.line;
      const surf = el('span', 'palette-sw-card');
      surf.style.background = p.surface;
      const dot = el('span', 'palette-sw-dot');
      dot.style.background = p.accent;
      surf.append(dot);
      sw.append(surf);
    }
    card.append(sw);
    const nm = el('span', 'palette-name', p.name);
    card.append(nm);
    card.append(el('span', 'palette-sub', p.sub));
    if (cur === p.id) card.append(el('span', 'palette-check', '✓'));
    card.addEventListener('click', () => {
      delete db.settings.paletteRotation;
      db.settings.palette = p.id || undefined;
      save(); applyPalette(); renderAll();
    });
    grid.append(card);
  }
}
document.querySelectorAll('#theme-seg button').forEach((b) => {
  b.addEventListener('click', () => {
    db.settings.theme = b.dataset.themeOpt;
    save(); applyTheme(); renderAll();
  });
});
document.querySelectorAll('#font-seg button').forEach((b) => {
  b.addEventListener('click', () => {
    db.settings.font = b.dataset.fontOpt;
    save(); applyFont(); renderAll();
  });
});
document.querySelectorAll('#size-seg button').forEach((b) => {
  b.addEventListener('click', () => {
    db.settings.fontSize = b.dataset.sizeOpt;
    save(); applySize(); renderAll();
  });
});
document.querySelectorAll('#sleep-seg button').forEach((b) => {
  b.addEventListener('click', () => {
    db.settings.sleepMode = b.dataset.sleep;
    save(); renderAll();
  });
});
document.querySelectorAll('#zoom-seg button').forEach((b) => {
  b.addEventListener('click', () => {
    db.settings.zoomLock = b.dataset.zoom === 'lock';
    save(); applyZoomLock(); renderAll();
  });
});
document.querySelectorAll('#style-seg button').forEach((b) => {
  b.addEventListener('click', () => {
    db.settings.styleVariant = b.dataset.styleOpt;
    db.settings.systemUI = false;
    save(); applyStyle(); renderAll();
  });
});
document.querySelectorAll('#startview-seg button').forEach((b) => {
  b.addEventListener('click', () => { // 起動時に開くビューを選ぶ（保存のみ。次回起動から反映）
    db.settings.startView = b.dataset.startview;
    save();
    document.querySelectorAll('#startview-seg button').forEach((x) => x.classList.toggle('is-active', x === b));
  });
});
$('#user-name').addEventListener('change', (e) => { db.settings.userName = e.target.value.trim(); save(); });
$('#sender-name').addEventListener('change', (e) => { db.settings.senderName = e.target.value.trim(); save(); });
$('#daylog-name').addEventListener('change', (e) => { db.settings.dayLogName = e.target.value.trim(); save(); });
$('#timer-notify').addEventListener('change', async (e) => {
  if (e.target.checked && 'Notification' in window && Notification.permission === 'default') {
    try { await Notification.requestPermission(); } catch (err) { /* 拒否でもトグルは有効（音・バイブは動く） */ }
  }
  db.settings.timerNotify = e.target.checked;
  if (e.target.checked && 'Notification' in window && Notification.permission === 'denied') {
    flashToast('通知はブロックされています。端末の設定から許可すると通知バナーが出ます');
  }
  save();
});

// カレンダーごとの「くっきりフチ」設定。旧 monthEdge から edgeCals へ移行しつつ描画
function edgeCalsMap() {
  if (!db.settings.edgeCals) { // 旧設定からの移行（初回のみ）
    const map = {};
    if (db.settings.monthEdge) {
      map['c-default'] = 'all';
      db.calendars.forEach((c) => { map[c.id] = 'all'; });
      db.sharedJoined.forEach((code) => { map[SH_PREFIX + code] = 'all'; });
    }
    db.settings.edgeCals = map;
    delete db.settings.monthEdge;
  }
  return db.settings.edgeCals;
}
function renderEdgeCals() {
  const wrap = $('#edge-cals');
  if (!wrap) return;
  wrap.textContent = '';
  const map = edgeCalsMap();
  const setMode = (id, mode) => { if (mode) map[id] = mode; else delete map[id]; save(); renderAll(); };
  // 自分のカレンダー: なし / つける の2択トグル
  const ownRow = (id, name) => {
    const row = el('div', 'edge-row');
    row.append(el('span', 'edge-name', name));
    const btn = el('button', `edge-mini${map[id] === 'all' ? ' is-on' : ''}`, map[id] === 'all' ? 'フチあり' : 'フチなし');
    btn.type = 'button';
    btn.addEventListener('click', () => setMode(id, map[id] === 'all' ? null : 'all'));
    row.append(btn);
    wrap.append(row);
  };
  // 共有カレンダー: なし / 全部 / 相手の分だけ / 自分の分だけ の4択
  const shRow = (id, name) => {
    const row = el('div', 'edge-row');
    row.append(el('span', 'edge-name', name));
    const seg = el('div', 'edge-seg');
    [['', 'なし'], ['all', '全部'], ['others', '相手'], ['mine', '自分']].forEach(([v, label]) => {
      const b = el('button', `edge-seg-btn${(map[id] || '') === v ? ' is-active' : ''}`, label);
      b.type = 'button';
      b.addEventListener('click', () => setMode(id, v || null));
      seg.append(b);
    });
    row.append(seg);
    wrap.append(row);
  };
  // 人ごとのフチ（3人以上の共有で「誰が入れた予定か」を分けたいとき。設定は自分の画面だけ）
  const peopleRows = (code, c) => {
    const people = new Map(); // uid -> ラベル
    if (c && c.ownerUid) people.set(c.ownerUid, c.ownerUid === (fbUser && fbUser.uid) ? '自分' : 'オーナー');
    for (const [uid, m] of Object.entries((c && c.members) || {})) {
      people.set(uid, uid === (fbUser && fbUser.uid) ? '自分' : (m && m.email) || 'メンバー');
    }
    if (people.size < 2) return; // 1人だけならカレンダー単位の設定で十分
    const map2 = db.settings.edgePeople = db.settings.edgePeople || {};
    for (const [uid, label] of people) {
      const row = el('div', 'edge-row edge-row-sub');
      row.append(el('span', 'edge-name', `└ ${label}`));
      const btn = el('button', `edge-mini${map2[uid] ? ' is-on' : ''}`, map2[uid] ? 'フチあり' : 'フチなし');
      btn.type = 'button';
      btn.addEventListener('click', () => { if (map2[uid]) delete map2[uid]; else map2[uid] = true; save(); renderAll(); });
      row.append(btn);
      wrap.append(row);
    }
  };
  ownRow('c-default', (db.calendars.find((c) => c.id === 'c-default') || {}).name || 'マイカレンダー');
  db.calendars.filter((c) => c.id !== 'c-default').forEach((c) => ownRow(c.id, c.name));
  for (const code of db.sharedJoined) {
    const c = db.sharedCache[code];
    shRow(SH_PREFIX + code, `${(c && c.title) || code}（共有）`);
    peopleRows(code, c);
  }
}

document.querySelectorAll('#sticky-seg button').forEach((b2) => {
  b2.addEventListener('click', () => {
    db.settings.stickyHeader = b2.dataset.sticky;
    applyStickyHeader();
    save();
    renderSettings();
  });
});

function tintTimedItems() {
  return !db.settings.invertEvents && db.settings.tintTimed !== false;
}
$('#tint-timed-toggle').addEventListener('change', (e) => {
  db.settings.tintTimed = e.target.checked;
  if (e.target.checked) db.settings.invertEvents = false;
  save();
  renderAll();
});

$('#invert-events-toggle').addEventListener('change', (e) => {
  if (e.target.checked) db.settings.tintTimed = false;
  db.settings.invertEvents = e.target.checked;
  save();
  renderAll();
});

$('#chip-center-toggle')?.addEventListener('change', (e) => {
  db.settings.monthChipCenter = e.target.checked; // 「月」カレンダーの予定・タスクの文字を中央ぞろえ
  save();
  renderAll();
});

$('#mirror-shared')?.addEventListener('change', (e) => {
  db.settings.mirrorShared = e.target.checked; // 共有の予定を自分のカレンダーにも控える
  if (!e.target.checked) { // オフにしたら、隠していた控えは掃除する（見えている＝共有が無い分は残す）
    const drop = (x) => x.mirrorOf && db.sharedJoined.includes(x.mirrorCode);
    db.tasks = db.tasks.filter((t) => !drop(t));
    db.events = db.events.filter((ev) => !drop(ev));
  }
  save();
  renderAll();
});

document.querySelectorAll('#notepriv-seg button').forEach((b) => {
  b.addEventListener('click', () => {
    db.settings.notePrivDefault = b.dataset.npd;
    save();
    document.querySelectorAll('#notepriv-seg button').forEach((x) => x.classList.toggle('is-active', x === b));
    renderAll();
  });
});

// タイマーのデザイン選択
function renderTimerStyleList() {
  const wrap = $('#timerstyle-list');
  if (!wrap) return;
  wrap.textContent = '';
  const cur = timerStyleId();
  const groups = {
    'デザインシステム': SystemTimers.styles.map(t=>t.id),
    '光の粒': ['polaris','petal','ember'],
    '小さな風景': ['bubbles','koi','pudding'],
    '自然と宇宙': ['cosmos','woodland','aquarium','night','forest','onsen'],
    '時計とリズム': ['','signal','neon','sand','metro','turntable'],
    'ゆっくり育つ': ['liquid','bloom'],
  };
  for (const [name,ids] of Object.entries(groups)) {
    const group = el('details','timer-group');
    group.open = ids.includes(cur) || (!cur && name === '光の粒');
    const head = el('summary','',name);
    const chosen = TIMER_STYLES.find(t => t.id === cur && ids.includes(t.id));
    head.append(el('span','',chosen ? chosen.name : ids.length + ' 種'));
    group.append(head);
    wrap.append(group);
    for (const id of ids) {
      const t = TIMER_STYLES.find(style => style.id === id);
      const row = el('button', `icon-row${t.id === cur ? ' is-active' : ''}`);
      row.type = 'button';
      row.dataset.timerStyle = id;
      if(t.vars) {
        const swatch=el('span','sys-swatch');
        for(const [key,value] of Object.entries(t.vars)) swatch.style.setProperty(key,value);
        row.append(swatch);
      }
      row.setAttribute('aria-pressed',String(id === cur));
      const txt = el('span', 'icon-row-name');
      txt.append(el('span', 'ts-name', t.name), el('span', 'ts-sub', t.sub));
      row.append(txt);
      if (t.id === cur) { const chk = el('span', 'icon-row-check'); chk.innerHTML = ICONS.check; row.append(chk); }
      row.addEventListener('click', () => {
        db.settings.timerStyle = t.id || undefined;
        if (!$('#focus').hidden) applyThemeColor(TIMER_TOP[t.id || '']);
        const art = $('#focus-art');
        if (art) { art.dataset.built = ''; art.innerHTML = ''; }
        const rail = document.getElementById('fa-metro-rail');
        if (rail) delete rail.dataset.built;
        save();
        if (!$('#focus').hidden) { buildFocusArt(); updateTimerUI(); }
        renderTimerStyleList();
      });
      group.append(row);
    }
  }
}

// アプリのアイコン選択（今は標準のみ。APP_ICONS に足せば増える）
function renderAppIconList() {
  const wrap = $('#appicon-list');
  if (!wrap) return;
  wrap.textContent = '';
  const cur = db.settings.appIcon || 'default';
  for (const ic of APP_ICONS) {
    const row = el('button', `icon-row${ic.id === cur ? ' is-active' : ''}`);
    row.type = 'button';
    const img = document.createElement('img');
    img.src = ic.svg; img.alt = ''; img.className = 'icon-row-img';
    row.append(img, el('span', 'icon-row-name', ic.name));
    if (ic.id === cur) { const chk = el('span', 'icon-row-check'); chk.innerHTML = ICONS.check; row.append(chk); }
    row.addEventListener('click', () => { db.settings.appIcon = ic.id; save(); applyAppIcon(); renderAppIconList(); });
    wrap.append(row);
  }
  if (APP_ICONS.length < 2) wrap.append(el('p', 'hint', '今は標準アイコンのみです。使いたい画像を追加すると、ここから選べるようになります。'));
}

/* ----- バックアップ（書き出し／復元。手動・容量は端末のファイル1個だけ） ----- */

function backupFilename() {
  const d = new Date();
  const p2 = (n) => String(n).padStart(2, '0');
  return `task-calendar-backup-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}.json`;
}
function downloadBackup() {
  if (!TaskareVault.ok() && !confirm('保存停止中です。画面上の内容が不完全な可能性があります。緊急用に別ファイルへ保存しますか？')) return false;
  const blob = new Blob([JSON.stringify(TaskareVault.backup())], { type:'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = backupFilename();
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
$('#backup-export').addEventListener('click', () => {
  if (downloadBackup()!==false) flashToast('バックアップの保存先を確認してください');
});
$('#backup-import').addEventListener('click', () => $('#backup-file').click());
$('#backup-file').addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    await TaskareVault.restore(data);
  } catch (err) {
    flashToast('読み込めませんでした（JSONファイルを選んでね）');
  }
});

/* ========== add / edit sheet ========== */

const sheetEls = {
  scrim: $('#sheet-scrim'),
  title: $('#sheet-title'),
  typeSeg: $('#type-seg'),
  fTitle: $('#f-title'),
  fDate: $('#f-date'),
  fTime: $('#f-time'),
  fMinutes: $('#f-minutes'),
  fRepeat: $('#f-repeat'),
  fMemo: $('#f-memo'),
  fDiary: $('#f-diary'),
  minutesCol: $('#minutes-col'),
  repeatHint: $('#repeat-hint'),
};

/* 会議の共有用テキスト（日時・リンク・ID・パスコードを埋める） */
function meetingShareText(it, url) {
  const d = fromKey(it.key);
  const timeStr = it.time ? `${it.time}${it.timeEnd ? ` - ${it.timeEnd}` : ''}` : '（時刻未設定）';
  const when = `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 (${WD_JA[d.getDay()]}) ${timeStr}（Asia/Tokyo）`;
  let id = '';
  let pass = '';
  const meet = url.match(/meet\.google\.com\/([a-z-]+)/i);
  if (meet) { id = meet[1]; pass = '不要（Meetはリンクから参加）'; }
  const zoomId = url.match(/\/j\/(\d+)/);
  if (zoomId) id = zoomId[1];
  const zoomPw = url.match(/[?&]pwd=([^&]+)/);
  if (zoomPw) pass = decodeURIComponent(zoomPw[1]);
  return ['日時：' + when, 'リンク：' + url, 'ID：' + (id || '—'), 'パスコード：' + (pass || '—')].join('\n');
}

/* タップで開く詳細ビュー（読み取り）。右上ペンで編集シートへ */
/* ===== リンクの見た目（YouTubeはサムネイル＋動画タイトル） =====
   youtube.com/oembed は APIキー不要・無料・CORS許可ありなので、中継サーバーを立てずに
   ブラウザから直接呼べる。取れなかったとき（オフライン・非公開動画・仕様変更）は
   今までどおりのボタンに戻すので、リンク自体はいつでも開ける。
   サムネイルは動画IDから組み立てるだけなので、oEmbedが失敗しても出る。 */
const YT_CACHE_MAX = 300;
const ytMem = new Map(); // 同じ画面で何度も取りにいかないための一時キャッシュ
function ytIdOf(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') return u.pathname.slice(1).split('/')[0] || null;
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      if (u.pathname === '/watch') return u.searchParams.get('v');
      const m = u.pathname.match(/^\/(embed|shorts|live|v)\/([\w-]+)/);
      if (m) return m[2];
    }
  } catch (err) { /* URLとして読めないものはYouTubeではない */ }
  return null;
}
function ytThumbUrl(id) { return `https://i.ytimg.com/vi/${id}/mqdefault.jpg`; }
async function ytInfo(url) {
  const id = ytIdOf(url);
  if (!id) return null;
  if (ytMem.has(id)) return ytMem.get(id);
  const store = db.ytCache || (db.ytCache = {});
  if (store[id]) { ytMem.set(id, store[id]); return store[id]; }
  if (!navigator.onLine) return null;
  try {
    const api = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`;
    const res = await fetch(api);
    if (!res.ok) throw new Error(String(res.status));
    const d = await res.json();
    const info = { title: String(d.title || '').slice(0, 200), author: String(d.author_name || '').slice(0, 80) };
    const keys = Object.keys(store);
    if (keys.length >= YT_CACHE_MAX) delete store[keys[0]]; // 古いものから捨てる
    store[id] = info;
    persistLocal();
    ytMem.set(id, info);
    return info;
  } catch (err) {
    ytMem.set(id, null); // 取れないURLを何度も叩かない
    return null;
  }
}
function buildLinkCard(url, variant) {
  const id = ytIdOf(url);
  if (!id) { // YouTube以外は今までどおりのボタン
    const a = el('a', variant === 'mem' ? 'mem-link' : 'cta join-btn');
    a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.innerHTML = ICONS.link;
    a.append(el('span', '', 'リンクを開く'));
    return a;
  }
  const a = el('a', 'link-card');
  a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
  const th = el('span', 'link-thumb');
  const img = document.createElement('img');
  img.alt = ''; img.loading = 'lazy';
  img.addEventListener('error', () => { img.remove(); th.classList.add('is-noimg'); });
  img.src = ytThumbUrl(id);
  const play = el('span', 'link-play');
  play.innerHTML = ICONS.play;
  th.append(img, play);
  const txt = el('span', 'link-txt');
  const ttl = el('span', 'link-title', 'YouTube を開く');
  const sub = el('span', 'link-sub', 'youtube.com');
  txt.append(ttl, sub);
  a.append(th, txt);
  ytInfo(url).then((info) => { // 取れたらタイトルとチャンネル名に差し替える
    if (!info) return;
    if (info.title) ttl.textContent = info.title;
    if (info.author) sub.textContent = info.author;
  });
  return a;
}

let detailItem = null;
function openDetail(it) {
  detailItem = it;
  $('#detail-title').textContent = it.title;
  const isGcal = it.kind === 'gcal';
  $('#detail-copy').hidden = !['event', 'task'].includes(it.kind);
  $('#detail-copy').onclick = () => openItemCopy(it);
  $('#detail-edit').hidden = isGcal; // Googleの予定は編集不可
  const body = $('#detail-body');
  body.textContent = '';
  const row = (label, value) => {
    if (!value) return;
    const r = el('div', 'dt-row');
    r.append(el('span', 'dt-key', label));
    r.append(el('span', 'dt-val', value));
    body.append(r);
  };
  const d = fromKey(it.key);
  row('日付', `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日（${WD_JA[d.getDay()]}）`);
  const timeStr = it.time ? `${it.time}${it.timeEnd ? `〜${it.timeEnd}` : ''}` : '';
  row('時刻', timeStr);
  if (it.repeat) row('くりかえし', REPEAT_LABEL[it.repeat]);
  if (it.kind === 'task' && it.ref.minutes) row('所要時間', `${it.ref.minutes}分`);
  row('種類', isGcal ? 'Googleカレンダー' : it.kind === 'event' ? '予定' : 'タスク');
  if (!isGcal) {
    if ((it.ref.who || []).length) row('誰と', it.ref.who.join('、'));
    row('場所', placeOn(it.ref, it.key));
    const cal = db.calendars.find((c) => c.id === it.ref.calendarId);
    if (cal && cal.id !== 'c-default') row('カレンダー', cal.name);
    const dtSubs = subsFor(it.ref, it.key);
    if (dtSubs.length) {
      const blk = el('div', 'dt-block');
      const doneN = dtSubs.filter((s) => s.done).length;
      blk.append(el('span', 'dt-key', `詳細（${doneN}/${dtSubs.length}）`));
      const list = el('div', 'item-subs');
      dtSubs.forEach((s, idx) => {
        const r2 = el('button', `item-sub${s.done ? ' is-done' : ''}`);
        r2.type = 'button';
        const box = el('span', 'item-sub-box');
        if (s.done) box.innerHTML = ICONS.check;
        r2.append(box, el('span', 'item-sub-title', s.title));
        r2.addEventListener('click', () => { // チェックはその日の分だけ
          const next = subsFor(it.ref, it.key).map((x, i) => (i === idx ? { ...x, done: !x.done } : { ...x }));
          setSubsFor(it.ref, it.key, next);
          save(); openDetail(it); renderAll();
        });
        list.append(r2);
      });
      blk.append(list);
      body.append(blk);
    }
    // 思い出カレンダーの写真（1枚1ドキュメントなので必要になったときだけ取ってくる）
    const memCode = memCodeOf(it.ref);
    const dtPhotos = memCode ? (it.ref.photos || []) : [];
    if (dtPhotos.length) {
      const blk = el('div', 'dt-block');
      blk.append(el('span', 'dt-key', `写真（${dtPhotos.length}枚）`));
      const grid = el('div', `mem-photos n${Math.min(4, dtPhotos.length)}`);
      dtPhotos.forEach((p) => {
        const cell = el('button', 'mem-ph');
        cell.type = 'button';
        const img = document.createElement('img');
        img.alt = '';
        memPhotoUrl(memCode, p).then((u) => { if (u) { img.src = u; cell.dataset.url = u; } else cell.classList.add('is-missing'); });
        cell.append(img);
        cell.addEventListener('click', () => { if (cell.dataset.url) openPhoto(cell.dataset.url, it.title); });
        grid.append(cell);
      });
      blk.append(grid);
      body.append(blk);
    }
    const memo = memoFor(it);
    if (memo) { const r = el('div', 'dt-block'); r.append(el('span', 'dt-key', 'メモ')); r.append(el('p', 'dt-text', memo)); body.append(r); }
    const diary = diaryFor(it);
    if (diary) { const r = el('div', 'dt-block'); r.append(el('span', 'dt-key', '日記')); r.append(el('p', 'dt-text', diary)); body.append(r); }
  } else if (it.ref.place) {
    row('場所', placeOn(it.ref, it.key));
  }
  // リンク（YouTube等）→ タップでその場から開く。繰り返しはその日の実効リンク
  const link = !isGcal ? linkForKey(it.ref, it.key) : null;
  if (link) body.append(buildLinkCard(link));
  // 会議リンク（アプリの予定 or GoogleのconferenceData）→「会議に参加」＋「共有用にコピー」
  const meetUrl = it.ref.meetUrl || it.ref.hangoutLink || null;
  if (meetUrl) {
    const join = el('a', 'cta join-btn');
    join.href = meetUrl;
    join.target = '_blank';
    join.rel = 'noopener';
    join.innerHTML = ICONS.video || '';
    join.append(el('span', '', '会議に参加'));
    body.append(join);
    const copyBtn = el('button', 'cta ghost join-btn');
    copyBtn.type = 'button';
    copyBtn.innerHTML = ICONS.copy || '';
    copyBtn.append(el('span', '', '共有用にコピー'));
    copyBtn.addEventListener('click', () => {
      const text = meetingShareText(it, meetUrl);
      navigator.clipboard?.writeText(text).then(() => flashToast('コピーしました')).catch(() => flashToast(text));
    });
    body.append(copyBtn);
  }
  if (it.kind === 'task') { // 完了トグルも詳細から
    const btn = el('button', `cta ${it.done ? 'ghost' : ''}`, it.done ? '完了を取り消す' : '完了にする');
    btn.type = 'button';
    btn.addEventListener('click', () => { toggleItem(it); $('#detail-scrim').hidden = true; });
    body.append(btn);
  }
  $('#detail-scrim').hidden = false;
}
$('#detail-close').addEventListener('click', () => { $('#detail-scrim').hidden = true; });
$('#detail-scrim').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.hidden = true; });
$('#detail-edit').addEventListener('click', () => {
  $('#detail-scrim').hidden = true;
  if (detailItem) openSheet('edit', { item: detailItem });
});

let sheetNotePriv = 'open'; // 編集シートで選択中の公開範囲
function setSheetNotePriv(v, { locked = false } = {}) {
  sheetNotePriv = v || 'open';
  document.querySelectorAll('#f-notepriv button').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.np === sheetNotePriv);
    b.disabled = locked; // 本人以外は変更させない
  });
}
// 共有カレンダーを選んでいるときだけ公開範囲の選択を出し、'locked'で本人以外ならメモ類を読み取り専用に
function syncSheetNotePriv() {
  const calSel = $('#f-cal');
  const calId = calSel ? (calSel.value || 'c-default') : 'c-default';
  const wrap = $('#f-notepriv-wrap');
  const isShared = isSharedCal(calId);
  if (wrap) wrap.hidden = !isShared;
  const ref = ui.editing && ui.editing.ref;
  const editable = !isShared || !ref || canEditNotes(ref);
  for (const sel of ['#f-memo', '#f-diary']) {
    const elx = $(sel);
    if (elx) { elx.readOnly = !editable; elx.style.opacity = editable ? '' : '.6'; }
  }
  const hint = $('#f-notepriv-hint');
  if (hint) {
    hint.textContent = editable
      ? '「共有しない」を選ぶと、メモ・日記・詳細は相手の端末に送られません（この予定自体は共有されます）。'
      : 'この予定のメモ・日記は、入れた本人だけが書き換えられる設定になっています。';
  }
  if (wrap && isShared && ref) setSheetNotePriv(notePrivOf(ref), { locked: !editable });
}
document.querySelectorAll('#f-notepriv button').forEach((b) => {
  b.addEventListener('click', () => setSheetNotePriv(b.dataset.np));
});
$('#f-cal')?.addEventListener('change', () => { syncSheetNotePriv(); renderSheetPhotos(); });

function openSheet(mode, { item = null, dateKey = null, time = null, timeEnd = null, type = null, calId = null } = {}) {
  ui.editing = mode === 'edit' ? item : null;
  ui.sheetType = item ? item.kind : (type || 'task');
  sheetEls.title.textContent = mode === 'edit' ? '編集' : '追加';
  sheetEls.typeSeg.hidden = mode === 'edit'; // 種類はあとから変えない
  syncSheetType();

  if (item) {
    const r = item.ref;
    sheetEls.fTitle.value = titleForKey(r, item.key); // 繰り返しは「この日」の実効タイトル（上書きがあればそれ）
    sheetEls.fDate.value = r.repeat ? r.startDate : r.date;
    sheetEls.fTime.value = timeOn(r, item.key) || ''; // 繰り返しは「この日」の時刻を表示
    sheetEls.fMinutes.value = r.minutes || '';
    sheetEls.fRepeat.value = r.repeat || '';
    sheetEls.fMemo.value = memoFor(item) || '';
    sheetEls.fDiary.value = diaryFor(item) || '';
    $('#f-link').value = linkForKey(r, item.key) || ''; // 繰り返しは「この日」の実効リンク
    setSheetNotePriv(notePrivOf(r));
    sheetEls.repeatHint.hidden = !r.repeat;
    $('#f-time-end').value = timeEndOn(r, item.key) || '';
    $('#f-date-end').value = r.endDate || '';
    $('#f-place').value = placeOn(r, item.key);
    $('#f-meeting').value = r.meetUrl || '';
    setOpt('#opt-push', Boolean(r.pushGoogle || r.gcalId));
    setOpt('#opt-meet', false);
    setOpt('#opt-month', !r.hideMonth);
    setOpt('#opt-solid', Boolean(r.solidTimed));
    setOpt('#opt-pin', Boolean(r.pin));
    $('#f-invite').value = (r.attendees || []).join('、');
    $('#f-invite-note').value = r.inviteNote || '';
    buildWhoChips(Array.isArray(r.who) ? r.who : []);
    ui.sheetSubs = subsFor(r, item.key).map((s) => ({ ...s })); // 繰り返しは「この日」の詳細
  } else {
    sheetEls.fTitle.value = '';
    sheetEls.fDate.value = dateKey || (ui.view === 'month' ? (ui.selectedKey || todayKey()) : toKey(ui.cursor));
    sheetEls.fTime.value = time || '';
    sheetEls.fMinutes.value = '';
    sheetEls.fRepeat.value = '';
    sheetEls.fMemo.value = '';
    sheetEls.fDiary.value = '';
    $('#f-link').value = '';
    setSheetNotePriv(db.settings.notePrivDefault || 'open');
    sheetEls.repeatHint.hidden = true;
    $('#f-time-end').value = timeEnd || '';
    $('#f-date-end').value = '';
    $('#f-place').value = '';
    $('#f-meeting').value = '';
    setOpt('#opt-push', Boolean(db.settings.gcalAutoPush) && gcalCanWrite()); // 設定ONなら最初からチェック済み
    setOpt('#opt-meet', false);
    setOpt('#opt-month', true);
    setOpt('#opt-solid', false);
    setOpt('#opt-pin', false);
    $('#f-invite').value = '';
    $('#f-invite-note').value = '';
    buildWhoChips([]);
    ui.sheetSubs = [];
  }
  $('#f-sub-input').value = '';
  renderSheetSubs();
  $('#f-gcal-sync').hidden = !gcalCanWrite(); // Google連携中のみ表示
  buildSheetColors(item ? (item.ref.color || '') : '');
  const calSel = $('#f-cal');
  calSel.textContent = '';
  for (const cal of db.calendars) {
    const o = document.createElement('option');
    o.value = cal.id;
    o.textContent = cal.name;
    calSel.append(o);
  }
  for (const code of db.sharedJoined) {
    const c = db.sharedCache[code];
    const o = document.createElement('option');
    o.value = SH_PREFIX + code;
    o.textContent = `${(c && c.title) || code}（${isMemCode(code) ? '思い出' : '共有'}）`;
    if (!fbUser || !c || c.role === 'viewer') o.disabled = true; // 閲覧専用・未ログインは選べない
    calSel.append(o);
  }
  calSel.value = item ? (item.ref.calendarId || 'c-default') : (calId || 'c-default');
  const single = db.calendars.length < 2 && !db.sharedJoined.length;
  calSel.hidden = single;
  $('#f-cal-label').hidden = single;
  syncSheetNotePriv();
  ui.sheetPhotos = item ? (item.ref.photos || []).map((p) => ({ ...p })) : [];
  renderSheetPhotos();
  sheetEls.scrim.hidden = false;
  resetTitleSuggestions();
  sheetEls.fTitle.focus();
}
/* 「誰と」チップ（設定の「よく会う人」から。選択中の名前を is-on で保持） */
function buildWhoChips(selected) {
  const wrap = $('#f-who-chips');
  wrap.textContent = '';
  const listed = new Set([...db.people, ...selected.filter(n => db.peopleProfiles?.[n] && !db.peopleProfiles[n]._removed)]);
  for (const name of listed) {
    const b = el('button', `who-chip${selected.includes(name) ? ' is-on' : ''}`, whoLabel(name));
    b.type = 'button';
    b.dataset.name = name;
    b.addEventListener('click', () => b.classList.toggle('is-on'));
    wrap.append(b);
  }
  wrap.hidden = !listed.size;
  // リストにない名前は自由入力欄へ
  $('#f-who').value = selected.filter((n) => !listed.has(n)).join('、');
  $('#f-who-suggest').textContent = '';
}

/* 詳細（サブ項目）: 大きなタスクの中身を階層で持つ。編集中は ui.sheetSubs で管理 */
function renderSheetSubs() {
  const wrap = $('#f-subs');
  wrap.textContent = '';
  const subs = ui.sheetSubs || (ui.sheetSubs = []);
  wrap.hidden = !subs.length;
  subs.forEach((s, i) => {
    const row = el('div', 'f-sub-row');
    const chk = el('button', `f-sub-chk${s.done ? ' is-done' : ''}`);
    chk.type = 'button';
    chk.setAttribute('aria-label', s.done ? '未完了に戻す' : '完了にする');
    if (s.done) chk.innerHTML = ICONS.check;
    chk.addEventListener('click', () => { s.done = !s.done; renderSheetSubs(); });
    const inp = document.createElement('input');
    inp.type = 'text'; inp.maxLength = 80; inp.value = s.title; inp.className = `f-sub-title${s.done ? ' is-done' : ''}`;
    inp.addEventListener('input', () => { s.title = inp.value; });
    const del = el('button', 'f-sub-del');
    del.type = 'button';
    del.setAttribute('aria-label', '削除');
    del.innerHTML = ICONS.trash || '×';
    del.addEventListener('click', () => { subs.splice(i, 1); renderSheetSubs(); });
    row.append(chk, inp, del);
    wrap.append(row);
  });
}
function addSheetSub() {
  const inp = $('#f-sub-input');
  const v = inp.value.trim();
  if (!v) return;
  (ui.sheetSubs = ui.sheetSubs || []).push({ id: newId('s'), title: v, done: false });
  inp.value = '';
  renderSheetSubs();
  inp.focus();
}
$('#f-sub-add').addEventListener('click', addSheetSub);
$('#f-sub-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addSheetSub(); } });

/* 自由入力の名前補完: よく会う人＋過去の予定に登場した名前から候補を出す */
function whoNameUniverse() {
  const names = new Set(allPeopleNames());
  for (const task of db.tasks) for (const n of task.who || []) if (n) names.add(n);
  return [...names].filter(n => !db.peopleProfiles?.[n]?._removed);
}
function whoLabel(name) {
  const p = db.peopleProfiles?.[name] || {};
  const parts = (p.realName || '').trim().split(/\s+/);
  const surname = (p.surname || '').trim() || (parts.length > 1 ? parts[0] : '');
  const nick = (p.nick || '').trim();
  return surname ? (nick || name) + '（' + surname + '）' : nick && nick !== name ? nick + '（' + name + '）' : name;
}
function whoMatches(name, fragment) {
  const p = db.peopleProfiles?.[name] || {};
  const q = fragment.normalize('NFKC').toLowerCase();
  const words = [name,p.nick,p.realName,p.surname].filter(Boolean);
  const split = s => s.trim().normalize('NFKC').toLowerCase().split(/\s+/);
  if (/^[ぁ-ゖ]$/.test(q)) {
    // A kana nickname can follow a surname or be wrapped in brackets.
    return words.some(w => split(w).some(x => x.startsWith(q))) ||
      [name,p.nick].filter(Boolean).some(w => w.normalize('NFKC').split(/[（(【「・／/]/u).some(part => part.trim().startsWith(q)));
  }
  const kana = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0)-96));
  if (q.length >= 2 && p.furigana) words.push(p.furigana);
  const prefix = kana(q.replace(/\s+/g,''));
  return !!prefix && words.some(w => {
    const parts = split(w);
    return [parts.join(''), ...parts].some(x => kana(x).startsWith(prefix));
  });
}
function suggestWho(composing) {
  const input = $('#f-who');
  const box = $('#f-who-suggest');
  box.textContent = '';
  const parts = input.value.split(/[、,]/);
  const frag = (composing || parts[parts.length - 1]).trim();
  if (!frag) return;
  const already = [
    ...parts.slice(0, -1).map((s) => s.trim()),
    ...[...document.querySelectorAll('#f-who-chips .who-chip.is-on')].map((b) => b.dataset.name),
  ];
  const cands = whoNameUniverse()
    .filter(n => !already.includes(n) && whoMatches(n, frag))
    .sort((a,b) => whoLabel(a).localeCompare(whoLabel(b),'ja'));
  box.scrollTop = 0;
  for (const n of cands) {
    const b = el('button', 'who-chip who-suggest', whoLabel(n));
    b.dataset.name = n;
    b.type = 'button';
    // Keep the IME from replacing the tapped suggestion on blur.
    b.addEventListener('pointerdown', e => e.preventDefault());
    b.addEventListener('click', () => {
      const wrap = $('#f-who-chips');
      let chip = [...wrap.children].find(node => node.dataset.name === n);
      if (!chip) {
        chip = el('button','who-chip',whoLabel(n));
        chip.type = 'button';
        chip.dataset.name = n;
        chip.onclick = () => chip.classList.toggle('is-on');
        wrap.append(chip);
        wrap.hidden = false;
      }
      chip.classList.add('is-on');
      parts.pop();
      input.value = parts.map((s) => s.trim()).filter(Boolean).join('、');
      box.textContent = '';
      input.focus();
    });
    box.append(b);
  }
}
$('#f-who').addEventListener('input', () => suggestWho());
$('#f-who').addEventListener('compositionupdate', e => suggestWho(e.data));
$('#f-who').addEventListener('compositionend', () => suggestWho());

function buildSheetColors(current) {
  const wrap = $('#f-colors');
  wrap.textContent = '';
  const options = [['', 'なし'], ...Object.entries(ACCENTS).map(([id, a]) => [id, a.name])];
  for (const [id, name] of options) {
    const sw = el('button', `accent-swatch${id === '' ? ' f-colors-none' : ''}${current === id ? ' is-active' : ''}`);
    sw.type = 'button';
    sw.dataset.color = id;
    if (id === '') sw.textContent = 'なし';
    else sw.style.background = effectiveDark() ? ACCENTS[id].dark : ACCENTS[id].light;
    sw.setAttribute('aria-label', name);
    if (current === id && id !== '') sw.innerHTML = ICONS.check;
    sw.addEventListener('click', () => {
      wrap.querySelectorAll('.accent-swatch').forEach((b) => { b.classList.remove('is-active'); if (b.dataset.color !== '') b.innerHTML = ''; });
      sw.classList.add('is-active');
      if (id !== '') sw.innerHTML = ICONS.check;
    });
    wrap.append(sw);
  }
}
function closeSheet() {
  sheetEls.scrim.hidden = true;
  ui.editing = null;
}
sheetEls.scrim.addEventListener('click', (e) => { if (e.target === e.currentTarget) closeSheet(); });
$('#sheet-close').addEventListener('click', closeSheet);
$('#r-close').addEventListener('click', () => { $('#routine-scrim').hidden = true; routineEditing = null; });
$('#share-close').addEventListener('click', () => { $('#share-scrim').hidden = true; });

sheetEls.typeSeg.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-type]');
  if (!btn) return;
  ui.sheetType = btn.dataset.type;
  syncSheetType();
});
function syncSheetType() {
  sheetEls.typeSeg.querySelectorAll('button').forEach((b) => b.classList.toggle('is-active', b.dataset.type === ui.sheetType));
  sheetEls.minutesCol.hidden = ui.sheetType !== 'task'; // 所要時間はタスクのみ（繰り返しは両方）
  $('#event-only-fields').hidden = ui.sheetType !== 'event';
  const geo = $('#f-gcal-event-only'); // Meet・招待メールは予定だけ
  if (geo) geo.hidden = ui.sheetType !== 'event';
}

// カスタムトグル（iOSでネイティブcheckboxがシート内で反応しづらいため自前）
function setOpt(sel, on) { $(sel).classList.toggle('is-on', !!on); }
function getOpt(sel) { return $(sel).classList.contains('is-on'); }
$('#opt-push').addEventListener('click', () => {
  setOpt('#opt-push', !getOpt('#opt-push'));
  if (!getOpt('#opt-push')) setOpt('#opt-meet', false); // 登録オフならMeetもオフ
});
$('#opt-month').addEventListener('click', () => setOpt('#opt-month', !getOpt('#opt-month')));
$('#opt-solid').addEventListener('click', () => setOpt('#opt-solid', !getOpt('#opt-solid')));
$('#opt-pin').addEventListener('click', () => setOpt('#opt-pin', !getOpt('#opt-pin')));
$('#opt-meet').addEventListener('click', () => {
  const on = !getOpt('#opt-meet');
  setOpt('#opt-meet', on);
  if (on) setOpt('#opt-push', true); // Meet発行はGoogle登録が前提
});
// 「＋ Zoom を開く」→ 新規会議ページを開いて、発行されたURLを会議リンク欄に貼ってもらう
$('#f-meeting-btns').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-meet]');
  if (!btn) return;
  window.open(btn.dataset.meet, '_blank', 'noopener');
  flashToast('新しい会議を作成→発行されたURLを会議リンク欄に貼ってね');
  $('#f-meeting').focus();
});

$('#fab').addEventListener('click', () => openSheet('add', {}));

$('#sheet-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const title = sheetEls.fTitle.value.trim();
  if (!title) {
    sheetEls.fTitle.classList.remove('shake');
    void sheetEls.fTitle.offsetWidth; // 連続submitでも振動し直す
    sheetEls.fTitle.classList.add('shake');
    sheetEls.fTitle.focus();
    return;
  }
  const dateKey = sheetEls.fDate.value || todayKey();
  let time = sheetEls.fTime.value || null;
  let timeEnd = $('#f-time-end').value || null;
  if (time && timeEnd && timeEnd < time) [time, timeEnd] = [timeEnd, time]; // 逆なら入れ替え
  const repeatVal = sheetEls.fRepeat.value || null;
  let endDate = $('#f-date-end').value || null; // 複数日予定の終了日
  if (endDate && (endDate <= dateKey || repeatVal)) endDate = null; // 開始日以前・繰り返しは複数日にしない
  const place = $('#f-place').value.trim() || null;
  const whoSel = [...document.querySelectorAll('#f-who-chips .who-chip.is-on')].map((b) => b.dataset.name);
  const whoFree = $('#f-who').value.split(/[、,]/).map((s) => s.trim()).filter(Boolean);
  const who = [...whoSel, ...whoFree.filter((n) => !whoSel.includes(n))];
  const rawMin = parseInt(sheetEls.fMinutes.value, 10);
  const minutes = Number.isInteger(rawMin) && rawMin >= 1 && rawMin <= 600 ? rawMin : null;
  const repeat = sheetEls.fRepeat.value || null;
  const memo = sheetEls.fMemo.value.trim() || null;
  const diary = sheetEls.fDiary.value.trim() || null;
  const meetUrl = $('#f-meeting').value.trim() || null;
  const link = $('#f-link').value.trim() || null; // リンク（YouTube等）
  const notePriv = sheetNotePriv || 'open'; // メモ・日記・詳細の公開範囲
  const pushGoogle = getOpt('#opt-push');
  const autoMeet = getOpt('#opt-meet');
  const attendees = $('#f-invite').value.split(/[、,\s]+/).map((s) => s.trim()).filter((s) => s.includes('@'));
  const inviteNote = $('#f-invite-note').value.trim() || null;
  const color = $('#f-colors .accent-swatch.is-active')?.dataset.color || null;
  const subs = (ui.sheetSubs || []).map((s) => ({ id: s.id || newId('s'), title: (s.title || '').trim(), done: !!s.done })).filter((s) => s.title);
  const hideMonth = !getOpt('#opt-month'); // 「月」カレンダーに表示しない
  const solidTimed = getOpt('#opt-solid') || undefined;
  const pinMonth = getOpt('#opt-pin'); // 「月」カレンダーで上に優先表示
  const calSelV = $('#f-cal').value;
  const calendarId = calSelV && calSelV !== 'c-default' ? calSelV : null;
  if (sharedBlocked(calendarId)) return; // 閲覧専用の共有カレンダーには追加できない
  if (ui.editing && sharedBlocked(ui.editing.ref.calendarId)) return;

  let syncTarget = null; // 保存後にGoogleへ反映する予定
  if (ui.editing) {
    applyEdit(ui.editing, { title, dateKey, time, minutes, repeat, memo, diary, color, calendarId, timeEnd, place, who, meetUrl, endDate, subs, link });
    if (notePriv && notePriv !== 'open') ui.editing.ref.notePriv = notePriv; else delete ui.editing.ref.notePriv;
    if (hideMonth) ui.editing.ref.hideMonth = true; else delete ui.editing.ref.hideMonth;
    if (solidTimed) ui.editing.ref.solidTimed = true; else delete ui.editing.ref.solidTimed;
    if (pinMonth) {
      ui.editing.ref.pin = true;
      ui.editing.ref.pinOrder = ui.editing.ref.pinOrder || Date.now();
    } else {
      delete ui.editing.ref.pin;
      delete ui.editing.ref.pinOrder;
    }
    ui.editing.ref.pushGoogle = pushGoogle;
    if (ui.editing.kind === 'event') {
      ui.editing.ref.attendees = attendees.length ? attendees : null;
      ui.editing.ref.inviteNote = inviteNote;
    }
    if (pushGoogle && gcalCanWrite() && !ui.editing.ref.repeat) syncTarget = { ev: ui.editing.ref, key: ui.editing.ref.date || dateKey, meet: autoMeet && ui.editing.kind === 'event' };
  } else if (ui.sheetType === 'event') {
    const base = { id: newId('e'), title, time, timeEnd: time ? timeEnd : null, place, who: who.length ? who : null, meetUrl, link: link || undefined, notePriv: notePriv !== 'open' ? notePriv : undefined, memo, diary, subs: subs.length ? subs : undefined, pushGoogle, attendees: attendees.length ? attendees : null, inviteNote, color, calendarId, hideMonth: hideMonth || undefined, solidTimed, pin: pinMonth || undefined, pinOrder: pinMonth ? Date.now() : undefined, by: (fbUser && fbUser.uid) || undefined, createdAt: Date.now() };
    const ev = repeat
      ? { ...base, repeat, startDate: dateKey, exDates: [], memoDates: {}, diaryDates: {} }
      : { ...base, date: dateKey, endDate };
    db.events.push(ev);
    ui.justAddedId = `${ev.id}@${dateKey}`;
    if (pushGoogle && gcalCanWrite() && !repeat) syncTarget = { ev, key: dateKey, meet: autoMeet };
  } else if (repeat) {
    const t = { id: newId('t'), title, place, who: who.length ? who : null, time, timeEnd: time ? timeEnd : null, minutes, repeat, startDate: dateKey, doneDates: {}, exDates: [], memo, memoDates: {}, diary, diaryDates: {}, link: link || undefined, notePriv: notePriv !== 'open' ? notePriv : undefined, subs: subs.length ? subs : undefined, color, calendarId, hideMonth: hideMonth || undefined, solidTimed, pin: pinMonth || undefined, pinOrder: pinMonth ? Date.now() : undefined, by: (fbUser && fbUser.uid) || undefined, createdAt: Date.now() };
    db.tasks.push(t);
    ui.justAddedId = `${t.id}@${dateKey}`;
  } else {
    const t = { id: newId('t'), title, place, who: who.length ? who : null, date: dateKey, time, timeEnd: time ? timeEnd : null, minutes, done: false, doneAt: null, memo, diary, link: link || undefined, notePriv: notePriv !== 'open' ? notePriv : undefined, subs: subs.length ? subs : undefined, color, calendarId, hideMonth: hideMonth || undefined, solidTimed, pin: pinMonth || undefined, pinOrder: pinMonth ? Date.now() : undefined, pushGoogle: pushGoogle || undefined, by: (fbUser && fbUser.uid) || undefined, createdAt: Date.now() };
    db.tasks.push(t);
    ui.justAddedId = `${t.id}@${dateKey}`;
    if (pushGoogle && gcalCanWrite()) syncTarget = { ev: t, key: dateKey, meet: false };
  }
  // 写真（思い出カレンダーのみ）。保存できた予定に対して、選んだぶんをアップロードする
  const savedRef = ui.editing ? ui.editing.ref
    : (ui.sheetType === 'event' ? db.events[db.events.length - 1] : db.tasks[db.tasks.length - 1]);
  const photoTarget = isMemoryCal(calendarId) ? { ref: savedRef, code: calendarId.slice(SH_PREFIX.length) } : null;
  if (photoTarget) memApplySheetPhotos(photoTarget.ref, photoTarget.code, ui.sheetPhotos || []);
  else if (savedRef && savedRef.photos) delete savedRef.photos; // 思い出カレンダー以外に移したら写真は外す

  save();
  closeSheet();
  renderAll();
  ui.justAddedId = null;
  if (syncTarget) gcalSyncEvent(syncTarget.ev, syncTarget.key, syncTarget.meet); // 非同期でGoogleへ
});

function newId(prefix) {
  return `${prefix}${Date.now()}${Math.random().toString(36).slice(2, 7)}`;
}

function setPerDayField(r, base, datesKey, key, val, perDay) {
  if (perDay) {
    r[datesKey] = r[datesKey] || {};
    if (val) r[datesKey][key] = val; else delete r[datesKey][key];
  } else if (val) {
    r[base] = val;
  } else {
    delete r[base];
  }
}

function applyEdit(item, { title, dateKey, time, minutes, repeat, memo, diary, color, calendarId, timeEnd, place, who, meetUrl, endDate, subs, link }) {
  const r = item.ref;
  // タイトル: 繰り返し中はカレンダー（日/週/時間/月）編集を「この日だけ」の上書きにする。
  // ベースと同じ内容に戻したら上書きを消す＝クリーンに戻す（以降はルーティンタブでの変更に自動追従）。
  if (Boolean(r.repeat) && Boolean(repeat)) {
    r.titleDates = r.titleDates || {};
    if (title && title !== r.title) r.titleDates[item.key] = title;
    else delete r.titleDates[item.key];
  } else {
    r.title = title;
  }
  // リンク: 繰り返し中はタイトルと同じく「この日だけ」の上書き。その日の実効値と同じなら上書きしない（クリーンのまま）
  if (Boolean(r.repeat) && Boolean(repeat)) {
    const eff = linkForKey(r, item.key);
    if ((link || null) !== (eff || null)) { r.linkDates = r.linkDates || {}; r.linkDates[item.key] = link || ''; }
  } else if (link) r.link = link; else delete r.link;
  r.color = color;
  r.calendarId = calendarId;
  if (canEditNotes(r)) setSubsFor(r, item.key, subs); // 繰り返しの詳細は「この日」だけに反映
  r.who = who?.length ? who : null;
  if (item.kind === 'event') {
    r.place = place;
    r.meetUrl = meetUrl;
    if (!repeat && endDate && endDate > dateKey) r.endDate = endDate; else delete r.endDate; // 複数日予定の終了日
  }
  // メモ・日記・時刻・タイマー時間: 繰り返し中は「この日」の分として独立保存、単発は本体に
  const perDay = Boolean(r.repeat) && Boolean(repeat);
  if (item.kind === 'task') {
    if (perDay) {
      if ((place || '') !== (r.place || '')) (r.placeDates ||= {})[item.key] = place || '';
      else if (r.placeDates) delete r.placeDates[item.key];
    } else {
      r.place = place;
      delete r.placeDates;
    }
  }
  const notesOk = canEditNotes(r); // 「共有・自分だけ書ける」で本人以外なら、メモ類は据え置き
  if (notesOk) {
    setPerDayField(r, 'memo', 'memoDates', item.key, memo, perDay);
    setPerDayField(r, 'diary', 'diaryDates', item.key, diary, perDay);
  }
  setPerDayField(r, 'time', 'timeDates', item.key, time || null, perDay);
  setPerDayField(r, 'timeEnd', 'timeEndDates', item.key, time ? timeEnd : null, perDay);
  if (item.kind !== 'event') setPerDayField(r, 'minutes', 'minutesDates', item.key, minutes, perDay);
  // 繰り返しの切替（タスク・予定共通）
  const wasRepeat = Boolean(r.repeat);
  const nowRepeat = Boolean(repeat);
  if (nowRepeat) {
    r.repeat = repeat;
    r.startDate = dateKey;
    r.exDates = r.exDates || [];
    if (item.kind === 'task' && !wasRepeat) {
      r.doneDates = r.done && r.date ? { [r.date]: r.doneAt || Date.now() } : {};
      delete r.done; delete r.doneAt;
    }
    delete r.date;
  } else {
    r.date = dateKey;
    if (wasRepeat) { // 繰り返し→単発へ
      if (item.kind === 'task') {
        r.done = Boolean((r.doneDates || {})[dateKey]);
        r.doneAt = (r.doneDates || {})[dateKey] || null;
        delete r.doneDates;
      }
      delete r.repeat; delete r.startDate; delete r.exDates; delete r.titleDates; delete r.linkDates; delete r.linkFrom; delete r.subsDates;
    }
  }
}

/* ========== countdown timer（実行中は1つ・復元可能） ========== */

let tickId = null;

let audioCtx = null;
function ensureAudio() { // must be called from a user gesture (autoplay policy)
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch (err) { audioCtx = null; }
}
function chime() {
  if (!audioCtx) return;
  try {
    [659.25, 987.77].forEach((freq, i) => { // E5 → B5, quiet and short
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const t = audioCtx.currentTime + i * 0.18;
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.05, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t); osc.stop(t + 1);
    });
  } catch (err) { /* sound is a garnish — never break the timer for it */ }
}

function fmtMs(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function remainingMs() {
  const r = db.running;
  if (!r) return 0;
  if (r.mode === 'countup') return (r.elapsedMs || 0) + (r.paused || r.finished ? 0 : Math.max(0, Date.now() - r.segmentAt));
  return r.paused || r.finished ? (r.remainingMs || 0) : Math.max(0, r.endAt - Date.now());
}

function chooseTaskTimer(it) {
  const { body, close } = openUtilityDialog(it.title);
  body.append(el('p', 'section-label', 'タイマー'));
  const choices = el('div', 'timer-choices');
  [10, 20, 30, 40, 50, 60].forEach((minutes) => {
    const button = el('button', 'timer-choice mono', `${minutes}分`);
    button.type = 'button';
    button.addEventListener('click', () => { close(); startTimer({ ...it, minutes }); });
    choices.append(button);
  });
  const up = el('button', 'cta ghost', 'カウントアップ · 0秒から');
  up.type = 'button';
  up.addEventListener('click', () => { close(); startTimer(it, 'countup'); });
  body.append(choices, up);
}

function startTimer(it, mode = 'countdown') {
  if (db.running && !window.confirm('実行中のタイマーを終了して、このタスクを始めますか？')) return;
  ensureAudio();
  const now = Date.now();
  const totalMs = mode === 'countup' ? 0 : it.minutes * 60000;
  db.running = {
    mode,
    elapsedMs: 0,
    segmentAt: now,
    taskId: it.ref.id,
    dateKey: it.key,
    title: it.title,
    time: it.time || null,
    totalMs,
    startedAt: now,
    endAt: mode === 'countup' ? null : now + totalMs,
    remainingMs: null,
    paused: false,
    finished: false,
  };
  save();
  const rail0 = document.getElementById('fa-metro-rail');
  if (rail0) delete rail0.dataset.built; // 設定時間が変わるので駅を作り直す
  startTick();
  openFocus();
  renderAll();
}

function startTick() {
  clearInterval(tickId);
  tickId = setInterval(() => {
    updateFocusClock(); // 一時停止中でも隅の時計だけは進める
    const r = db.running;
    if (!r || r.paused || r.finished) return;
    if (r.mode !== 'countup' && r.endAt - Date.now() <= 0) finishTimer();
    updateTimerUI();
  }, 200);
}

function pauseTimer() {
  const r = db.running;
  if (!r || r.paused || r.finished) return;
  if (r.mode === 'countup') r.elapsedMs = remainingMs();
  else r.remainingMs = Math.max(0, r.endAt - Date.now());
  r.endAt = null;
  r.paused = true;
  save();
  updateTimerUI();
}
function resumeTimer() {
  const r = db.running;
  if (!r) return;
  if (r.mode === 'countup') {
    r.segmentAt = Date.now();
    r.paused = false;
    save(); updateTimerUI();
    return;
  }
  if (r.finished) { r.finished = false; r.remainingMs = r.totalMs; } // もう一度
  r.endAt = Date.now() + (r.remainingMs ?? r.totalMs);
  r.remainingMs = null;
  r.paused = false;
  save();
  updateTimerUI();
}
// タイマーを n 分のばす（実行中でも一時停止中でも、終了後の再開でも足せる）
function addTimerMinutes(n) {
  const r = db.running;
  if (!r || r.mode === 'countup') return;
  const add = n * 60000;
  r.totalMs = Math.max(0, (r.totalMs || 0) + add);
  if (r.finished) { // 時間になったあとに足したら、その分だけまた動き出す
    r.finished = false;
    r.paused = false;
    r.remainingMs = null;
    r.endAt = Date.now() + add;
    startTick();
  } else if (r.paused) {
    r.remainingMs = Math.max(0, (r.remainingMs || 0) + add);
  } else {
    r.endAt = (r.endAt || Date.now()) + add;
  }
  save();
  updateTimerUI();
  renderAll();
}

function finishTimer() {
  const r = db.running;
  if (!r) return;
  const title = r.title || 'タイマー';
  r.finished = true;
  r.paused = false;
  r.remainingMs = 0;
  r.endAt = null;
  save();
  chime();
  notifyTimerDone(title);
  updateTimerUI();
}
// 終了通知: バイブ（Android）＋通知バナー（許可時）。音はchime()で別途
function notifyTimerDone(title) {
  try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (err) { /* 非対応端末は無視 */ }
  if (!db.settings.timerNotify) return;
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const body = `「${title}」が終わりました`;
  try {
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then((reg) => reg.showNotification('タイマー終了', { body, tag: 'tc-timer', vibrate: [200, 100, 200] })).catch(() => { new Notification('タイマー終了', { body }); });
    } else {
      new Notification('タイマー終了', { body });
    }
  } catch (err) { /* 通知が使えなくてもタイマー自体は完了している */ }
}
function stopTimer() { // 実行を中断してリセット（タスクは未完了のまま）
  db.running = null;
  save();
  closeFocus();
  document.title = BASE_TITLE;
  renderAll();
}
function completeRunning() {
  const r = db.running;
  if (!r) return;
  const t = db.tasks.find((x) => x.id === r.taskId);
  if (t && !taskDoneOn(t, r.dateKey)) {
    if (t.repeat) { t.doneDates = t.doneDates || {}; t.doneDates[r.dateKey] = Date.now(); }
    else { t.done = true; t.doneAt = Date.now(); }
    autoFillTimerTime(t, r.dateKey, r); // 開始/終了時刻を実績で自動記録
  }
  db.running = null;
  save();
  closeFocus();
  document.title = BASE_TITLE;
  renderAll();
}

// 選んだデザインの中身を組み立てる（フォーカス画面を開いたとき・設定を変えたとき）
function buildFocusArt() {
  const st = db.running?.mode === 'countup' ? '' : timerStyleId();
  const art = $('#focus-art');
  const ring = $('#focus-ring');
  const focus = $('#focus');
  if (!art || !focus) return;
  focus.dataset.timer = st;
  const system=SystemTimers.styles.find(t=>t.id===st);
  for(const key of Object.keys(SystemTimers.styles[0].vars)) {
    if(system) focus.style.setProperty(key,system.vars[key]);
    else focus.style.removeProperty(key);
  }
  if (!st) { delete art.dataset.built; art.hidden = true; art.innerHTML = ''; if (ring) ring.hidden = false; return; }
  if (ring) ring.hidden = true;
  art.hidden = false;
  if (art.dataset.built !== st) { art.innerHTML = TIMER_ART[st] || ''; art.dataset.built = st; }
  // メトロは駅（区間）を残り時間に応じて並べる
  const rail = $('#fa-metro-rail');
  if (rail && !rail.dataset.built) {
    const r = db.running;
    const total = Math.max(1, Math.round((r ? r.totalMs : 0) / 60000));
    const stops = 5;
    let html = '';
    for (let i = 0; i <= stops; i += 1) {
      const min = Math.round((total * i) / stops);
      const label = i === 0 ? '出発' : i === stops ? '終点 — 完了' : `第${i}区間`;
      html += `<div class="m-stop" data-i="${i}"><span class="m-dot"></span><span class="m-name">${label}</span><span class="m-min mono">${String(min).padStart(2, '0')}:00</span></div>`;
    }
    rail.innerHTML = `<div class="m-line"><span class="m-line-fill"></span></div>${html}<span class="m-train" id="fa-metro-train">${ICONS.play}</span>`;
    rail.dataset.built = '1';
  }
}
// 残り時間の割合（1=満タン, 0=終わり）を各デザインに反映
function updateFocusArt(progress, label) {
  const st = timerStyleId();
  if (!st) return;
  const art = $('#focus-art');
  if (!art || art.hidden) return;
  const r = db.running;
  const done = Math.max(0, Math.min(1, 1 - progress)); // 経過の割合
  if (FOCUS_SCENES[st] || SystemTimers.art[st]) art.style.setProperty('--remaining', String(1 - done));
  if (['aquarium', 'cosmos', 'woodland'].includes(st)) {
    const fill = art.querySelector('.aq-fill');
    if (fill) fill.style.width = `${done * 100}%`;
    $('#focus').classList.toggle('aq-paused', !!r?.paused || !!r?.finished);
  }
  const setTxt = r ? `SET ${Math.round(r.totalMs / 60000)}分${r.time ? ` ・ ${r.time}` : ''}` : '';
  art.querySelector('.sys-face .fa-time')?.classList.toggle('long-time',label.length>5);
  art.querySelectorAll('.fa-time').forEach((e) => { e.textContent = label; });
  art.querySelectorAll('.fa-set').forEach((e) => { e.textContent = setTxt; });
  art.querySelectorAll('.fa-task').forEach((e) => { e.textContent = (r && r.title) || ''; });

  if (st === 'neon' || st === 'turntable' || st === 'night') { // リング系: 円周に対する残りぶん
    const circ = st === 'neon' ? 766.5 : st === 'night' ? 779 : 842;
    art.querySelectorAll('.fa-prog').forEach((c) => {
      c.style.strokeDasharray = String(circ);
      c.style.strokeDashoffset = String(circ * (1 - progress));
    });
  }
  if (st === 'night') {
    const orbit = art.querySelector('.ns-orbit');
    if (orbit) orbit.style.transform = `rotate(${done * 360}deg)`;
  }
  if (st === 'turntable') { // トーンアームは進むほど内側へ
    const arm = $('#fa-tt-arm');
    if (arm) arm.style.transform = `rotate(${34 - done * 18}deg)`;
  }
  if (st === 'sand') { // 上の砂は減り、下の山は増える
    const top = art.querySelector('.s-top');
    const bot = art.querySelector('.s-bot');
    if (top) { const h = 92 * progress; top.setAttribute('y', String(152 - h)); top.setAttribute('height', String(h)); }
    if (bot) { const h = 62 * done; bot.setAttribute('y', String(278 - h)); bot.setAttribute('height', String(h)); }
    const stream = art.querySelector('.s-stream');
    if (stream) stream.style.opacity = progress > 0 && progress < 1 ? '.9' : '0';
  }
  if (st === 'liquid') { // 水位＝残り
    const w = art.querySelector('.l-water');
    if (w) w.style.height = `${Math.max(0, Math.min(100, progress * 100))}%`;
  }
  if (st === 'onsen') {
    const w = art.querySelector('.o-water');
    if (w) w.style.height = `${Math.max(22, Math.min(82, 22 + done * 60))}%`;
    const fill = art.querySelector('.o-bar-fill');
    if (fill) fill.style.width = `${done * 100}%`;
  }
  if (st === 'metro') { // 電車が終点へ進む
    const rail = $('#fa-metro-rail');
    const train = $('#fa-metro-train');
    if (rail && train) {
      const stops = [...rail.querySelectorAll('.m-stop')];
      train.style.top = `${done * 100}%`;
      const fill = rail.querySelector('.m-line-fill');
      if (fill) fill.style.height = `${done * 100}%`;
      stops.forEach((el, i) => el.classList.toggle('is-passed', done >= i / (stops.length - 1) - 0.001));
    }
  }
  if (st === 'bloom') { // 経過で葉が増え、完走で花が咲く
    const leaves = art.querySelectorAll('.b-leaf');
    leaves.forEach((el, i) => el.classList.toggle('is-on', done >= (i + 1) / (leaves.length + 1)));
    const fl = art.querySelector('.b-flower');
    if (fl) fl.classList.toggle('is-on', done >= 0.995);
    const bar = art.querySelector('.b-bar-fill');
    if (bar) bar.style.width = `${done * 100}%`;
    const pct = art.querySelector('.b-pct');
    if (pct) pct.textContent = `${Math.round(done * 100)}%`;
    const hint = art.querySelector('.b-hint');
    if (hint) {
      const left = [...leaves].filter((el) => !el.classList.contains('is-on')).length;
      hint.textContent = done >= 0.995 ? '咲きました！' : left ? `あと${left}枚の葉っぱで開花` : 'もうすぐ開花';
    }
  }
  if (st === 'forest') {
    const fill = art.querySelector('.fr-bar-fill');
    if (fill) fill.style.width = `${done * 100}%`;
    const hint = art.querySelector('.fr-hint');
    if (hint) hint.textContent = done >= 0.995 ? '森を抜けました' : `${Math.round(done * 100)}%`;
    art.querySelectorAll('.fr-ray').forEach((ray, i) => ray.classList.toggle('is-on', done >= (i + 1) / 4));
  }
}

// 横画面（iPhoneはステータスバーが隠れる）用に、フォーカス画面の隅へ現在時刻を出す
function updateFocusClock() {
  const focus = $('#focus');
  if (!focus || focus.hidden) return;
  const el = $('#focus-clock');
  if (!el) return;
  const d = new Date();
  const t = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (el.textContent !== t) el.textContent = t;
}

function updateTimerUI() {
  const r = db.running;
  if (!r) return;
  const rem = remainingMs();
  const label = fmtMs(r.mode === 'countup' ? Math.floor(rem / 1000) * 1000 : rem);
  const progress = r.mode === 'countup' ? 1 : r.totalMs > 0 ? Math.min(1, rem / r.totalMs) : 0;
  document.title = r.paused ? BASE_TITLE : `${label}｜${BASE_TITLE}`;

  const focus = $('#focus');
  if (!focus.hidden) {
    $('#focus-time').textContent = label;
    $('#ring-fg').style.strokeDashoffset = String(FOCUS_CIRC * (1 - progress));
    focus.classList.toggle('is-paused', r.paused && !r.finished);
    focus.classList.toggle('is-finished', r.finished);
    $('#timer-toggle').innerHTML = (r.paused || r.finished) ? ICONS.play : ICONS.pause;
    $('#timer-plus1').hidden = r.mode === 'countup';
    $('#clock-start').hidden = !$('#clock-option').checked || r.mode === 'countup' || r.paused || r.finished || !rem;
    $('#focus-set').textContent = r.mode === 'countup' ? (r.paused ? 'カウントアップ · 一時停止中' : 'カウントアップ') : r.finished
      ? 'おつかれさま！'
      : `SET ${Math.round(r.totalMs / 60000)}分${r.time ? ` ・ ${r.time}` : ''}`;
    updateFocusArt(progress, label);
  }
  const runFg = document.querySelector('.run-card .rr-fg');
  if (runFg) {
    runFg.style.strokeDashoffset = String(RUN_CIRC * (1 - progress));
    const timeEl = document.querySelector('.run-card .run-time');
    if (timeEl) timeEl.textContent = label;
  }
}

function buildRunCard() {
  const r = db.running;
  const card = el('div', 'run-card');
  card.setAttribute('role', 'button');
  card.innerHTML = `
    <span class="run-ringwrap">
      <svg class="run-ring" viewBox="0 0 88 88" aria-hidden="true">
        <circle class="rr-bg" cx="44" cy="44" r="40"/>
        <circle class="rr-fg" cx="44" cy="44" r="40"/>
      </svg>
      ${r.paused || r.finished ? ICONS.play : ICONS.pause}
    </span>
    <span class="run-info">
      <span class="run-title"></span>
      <div class="run-time mono">--:--</div>
      <span class="run-set mono">${r.mode === 'countup' ? 'カウントアップ' : `SET ${Math.round(r.totalMs / 60000)}分`}${r.finished ? ' ・ 時間になりました' : r.paused ? ' ・ 一時停止中' : ''}</span>
    </span>
    <button class="run-expand" aria-label="フォーカス画面を開く">${ICONS.maximize}</button>`;
  card.querySelector('.run-title').textContent = r.title;
  card.addEventListener('click', () => { openFocus(); });
  setTimeout(updateTimerUI, 0);
  return card;
}

function openFocus() {
  const r = db.running;
  if (!r) return;
  $('#focus-task').textContent = r.title;
  const eb = $('#focus-eyebrow'); // その日の日付・曜日も見えるように
  if (eb) {
    const d = fromKey(r.dateKey || todayKey());
    eb.textContent = `FOCUS · ${d.getMonth() + 1}/${d.getDate()}（${WD_JA[d.getDay()]}）`;
  }
  buildFocusArt();
  // リンク（YouTube等）があれば、タイマーを止めずにそのまま開けるように出す
  const linkEl = $('#focus-link');
  if (linkEl) {
    const t = db.tasks.find((x) => x.id === r.taskId);
    const url = t ? linkForKey(t, r.dateKey || todayKey()) : null;
    linkEl.hidden = !url;
    if (url) linkEl.href = url;
  }
  $('#focus').hidden = false;
  document.body.style.overflow = 'hidden';
  updateFocusClock();
  applyThemeColor(r.mode === 'countup' ? screenTopColor() : TIMER_TOP[timerStyleId()]);

  // 「つぎ」= 今日の未完了・時間つきタスクのうち実行中でないもの
  const next = itemsFor(todayKey()).find((i) => i.kind === 'task' && !i.done && i.minutes && i.ref.id !== r.taskId);
  $('#focus-next').hidden = !next;
  if (next) {
    $('#focus-next-title').textContent = next.title;
    $('#focus-next-time').textContent = next.time || `${next.minutes}分`;
  }
  updateTimerUI();
}
function closeFocus() {
  $('#focus').hidden = true;
  document.body.style.overflow = '';
  applyThemeColor();
}

$('#focus-close').addEventListener('click', () => { closeFocus(); renderAll(); }); // タイマーは走り続ける
$('#timer-plus1').addEventListener('click', () => addTimerMinutes(1));
$('#timer-stop').addEventListener('click', stopTimer);
$('#timer-done').addEventListener('click', completeRunning);
$('#timer-toggle').addEventListener('click', () => {
  const r = db.running;
  if (!r) return;
  if (r.paused || r.finished) resumeTimer();
  else pauseTimer();
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (!$('#focus').hidden) { closeFocus(); renderAll(); return; }
  if (!$('#detail-scrim').hidden) { $('#detail-scrim').hidden = true; return; }
  if (!$('#anniv-scrim').hidden) { $('#anniv-scrim').hidden = true; return; }
  if (!$('#search-scrim').hidden) { $('#search-scrim').hidden = true; return; }
  if (!sheetEls.scrim.hidden) { closeSheet(); return; }
  if (!$('#confirm-scrim').hidden) { closeConfirm(); return; }
  if (!$('#picker-scrim').hidden) { closePicker(); return; }
  if (!$('#routine-scrim').hidden) { $('#routine-scrim').hidden = true; return; }
  if (!$('#share-scrim').hidden) { $('#share-scrim').hidden = true; return; }
  if (!$('#rdel-scrim').hidden) { $('#rdel-scrim').hidden = true; return; }
  if (!$('#vb-scrim').hidden) { $('#vb-scrim').hidden = true; return; }
  if (!$('#vb-slot-scrim').hidden) $('#vb-slot-scrim').hidden = true;
});


/* ========== v4: ルーティンパッケージ ========== */

const R_DEFAULT_TARGET = 3; // 週3日でOK（仕様§7）

function routineTasks(r) { return db.tasks.filter((t) => t.routineId === r.id); }
// ルーティンに属する項目（タスク型はdb.tasks、予定型はdb.events）
function routineItems(r) { return [...db.tasks.filter((t) => t.routineId === r.id), ...db.events.filter((e) => e.routineId === r.id)]; }
function routineArr(r) { return (r.type === 'event') ? db.events : db.tasks; }
function routineDoneDay(r, key) {
  return db.tasks.some((t) => t.routineId === r.id && taskDoneOn(t, key) && (t.repeat ? true : t.date === key));
}
function routineWeek(r, weekStart) {
  const days = [];
  for (let i = 0; i < 7; i += 1) days.push(routineDoneDay(r, toKey(addDays(weekStart, i))));
  const done = days.filter(Boolean).length;
  return { days, done, pass: done >= (r.targetPerWeek || R_DEFAULT_TARGET) };
}
function routineStreakWeeks(r, weekStart = startOfWeekMon(new Date())) {
  let s = weekStart;
  let n = routineWeek(r, s).pass ? 1 : 0;
  s = addDays(s, -7);
  while (s >= fromKey(r.startDate || todayKey()) || routineWeek(r, s).pass) {
    if (!routineWeek(r, s).pass) break;
    n += 1;
    s = addDays(s, -7);
  }
  return n;
}

function refreshRoutineDay() {
  if (ui.screen === 'routines' && ui.routineTab === 'routines' && $('#routines-body').dataset.day !== todayKey()) renderRoutines();
}
function scheduleRoutineDay() {
  const now = new Date();
  setTimeout(() => { refreshRoutineDay(); scheduleRoutineDay(); }, addDays(now, 1) - now + 100);
}
scheduleRoutineDay();
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshRoutineDay(); });

function renderRoutines() {
  const body = $('#routines-body');
  body.textContent = '';

  // ルーティン｜パッケージ｜ビジョン 切替
  const rvSeg = el('div', 'seg rv-seg');
  [['routines', 'ルーティン'], ['packages', 'パッケージ'], ['vision', 'ビジョン']].forEach(([v, label]) => {
    const b = el('button', `seg-btn${(ui.routineTab || 'routines') === v ? ' is-active' : ''}`, label);
    b.type = 'button';
    b.addEventListener('click', () => { ui.routineTab = v; renderAll(); });
    rvSeg.append(b);
  });
  body.append(rvSeg);
  if ((ui.routineTab || 'routines') === 'vision') { vbPicked = null; renderVisions(body); return; }
  if ((ui.routineTab || 'routines') === 'packages') { renderPackages(body); return; }

  const tKey = todayKey();
  body.dataset.day = tKey;
  const ended = r => Boolean(r.periodEnd && r.periodEnd < tKey);
  const archived = !!ui.showEndedRoutines;
  const rows = db.routines.filter(r => ended(r) === archived);
  const status = el('div');
  status.id = 'routine-status';
  for (const [past, label] of [[false, '進行中'], [true, '終了済み']]) {
    const b = el('button', '', label);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(archived === past));
    b.append(el('small', '', String(archived === past ? rows.length : db.routines.length - rows.length)));
    b.onclick = () => { ui.showEndedRoutines = past; renderRoutines(); };
    status.append(b);
  }
  body.append(status);
  if (archived) rows.sort((a,b) => b.periodEnd.localeCompare(a.periodEnd));

  const ctaRow = el('div', 'r-cta-row');
  const addBtn = el('button', 'cta', '＋ 新しいルーティン');
  addBtn.type = 'button';
  addBtn.addEventListener('click', () => openRoutineSheet(null));
  const importBtn = el('button', 'cta ghost', '読み込む');
  importBtn.type = 'button';
  importBtn.addEventListener('click', openImportSheet);
  ctaRow.append(addBtn, importBtn);
  if (!archived) body.append(ctaRow);

  if (!rows.length) {
    body.append(el('p', 'empty', archived ? '終了日の翌日から、ここに表示されます。' : db.routines.length ? '進行中のルーティンはありません。' : 'ゴールに向けた習慣の束を「ルーティン」としてまとめられます。例：「ダイエット計画」に ウォーキング・体重記録…。週の目標日数をクリアすると合格！'));
    return;
  }

  for (const r of rows) {
    const weekStart = startOfWeekMon(fromKey(archived ? r.periodEnd : tKey));
    const accent = (ACCENTS[r.color] || ACCENTS.green)[effectiveDark() ? 'dark' : 'light'];
    const card = el('div', `r-card${r.pausedFrom ? ' is-paused' : ''}`);
    card.style.borderLeftColor = accent;

    const head = el('div', 'r-head');
    const titleRow = el('div', 'r-title-row');
    titleRow.append(el('span', 'r-title', r.title));
    if (r.pausedFrom) titleRow.append(el('span', 'r-paused-chip', '一時停止中'));
    head.append(titleRow);
    if (r.goal) head.append(el('p', 'r-goal', `ゴール: ${r.goal}`));
    if (r.periodStart || r.periodEnd) { // プロジェクト期間
      const fmt = (k) => { if (!k) return ''; const d = fromKey(k); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; };
      const p = el('p', 'r-period');
      p.innerHTML = ICONS.calendar;
      p.append(` ${fmt(r.periodStart) || '開始'}〜${fmt(r.periodEnd) || '無期限'}`);
      head.append(p);
    }

    if (r.type === 'event') { // 予定ルーティンは達成トラッキングなし
      head.append(el('span', 'r-type-chip', '予定'));
    } else {
      const w = routineWeek(r, weekStart);
      const weekRow = el('div', 'r-week');
      if (archived) weekRow.append(el('span', 'r-count', '最終週'));
      const dots = el('span', 'r-dots');
      w.days.forEach((done, i) => {
        const key = toKey(addDays(weekStart, i));
        const d = el('span', `rdot${done ? ' done' : ''}${key === tKey ? ' today' : ''}`);
        if (done) d.style.background = accent;
        dots.append(d);
      });
      weekRow.append(dots);
      weekRow.append(el('span', 'r-count', `${w.done}/${r.targetPerWeek || R_DEFAULT_TARGET}日`));
      if (w.pass) weekRow.append(el('span', 'pass-chip', archived ? '合格' : '今週合格'));
      const streakEl = el('span', 'r-streak');
      streakEl.append('連続 ');
      streakEl.append(el('b', '', String(routineStreakWeeks(r, weekStart))));
      streakEl.append('週');
      weekRow.append(streakEl);
      head.append(weekRow);
    }
    card.append(head);

    const list = el('ul', 'r-item-list');
    for (const t of routineItems(r)) {
      const li = el('li');
      li.append(el('span', 'chip', repeatLabelOf(t)));
      li.append(el('span', 'r-item-title', t.title));
      if (t.time) li.append(el('span', 'r-item-time', t.time));
      if (t.minutes) li.append(el('span', 'r-item-time', `${t.minutes}分`));
      list.append(li);
    }
    if (routineItems(r).length === 0) {
      const li = el('li');
      li.append(el('span', 'r-item-title', `${r.type === 'event' ? '予定' : 'タスク'}がまだありません（編集から追加）`));
      list.append(li);
    }
    card.append(list);

    const actions = el('div', 'r-actions');
    const toggle = el('button', 'pill-btn', r.pausedFrom ? '再開する' : '一時停止');
    toggle.type = 'button';
    toggle.addEventListener('click', () => {
      r.pausedFrom = r.pausedFrom ? null : todayKey();
      r.active = !r.pausedFrom;
      save(); renderAll();
    });
    if (!archived) actions.append(toggle);
    actions.append(el('span', 'spacer'));
    const editBtn = el('button', 'iconbtn');
    editBtn.type = 'button'; editBtn.setAttribute('aria-label', '編集');
    editBtn.innerHTML = ICONS.pencil;
    editBtn.addEventListener('click', () => openRoutineSheet(r));
    const shareBtn = el('button', 'iconbtn');
    shareBtn.type = 'button'; shareBtn.setAttribute('aria-label', '共有');
    shareBtn.innerHTML = ICONS.copy;
    shareBtn.addEventListener('click', () => openShareSheet(r));
    const delBtn = el('button', 'iconbtn');
    delBtn.type = 'button'; delBtn.setAttribute('aria-label', '削除');
    delBtn.innerHTML = ICONS.trash;
    delBtn.addEventListener('click', () => {
      rdelTarget = r;
      $('#rdel-name').textContent = `「${r.title}」`;
      $('#rdel-scrim').hidden = false;
    });
    actions.append(editBtn, shareBtn, delBtn);
    card.append(actions);

    // タップで直近12週の合否履歴を開閉
    head.addEventListener('click', () => {
      const existing = card.querySelector('.r-history');
      if (existing) { existing.remove(); return; }
      const hist = el('div', 'r-history');
      for (let wk = 0; wk < 12; wk += 1) {
        const ws = addDays(weekStart, -7 * wk);
        if (toKey(addDays(ws, 6)) < (r.periodStart || r.startDate || tKey) && wk > 0) break;
        const info = routineWeek(r, ws);
        const row = el('div', 'r-hist-row');
        row.append(el('span', 'r-hist-label', `${ws.getMonth() + 1}/${ws.getDate()}〜`));
        const hd = el('span', 'r-dots');
        info.days.forEach((done) => {
          const d = el('span', `rdot${done ? ' done' : ''}`);
          if (done) d.style.background = accent;
          hd.append(d);
        });
        row.append(hd);
        row.append(info.pass ? el('span', 'pass-chip r-hist-pass', '合格') : el('span', 'r-hist-none', '─'));
        hist.append(row);
      }
      card.append(hist);
    });

    body.append(card);
  }
}

/* ----- 作成／編集シート ----- */

let routineEditing = null; // 編集中のルーティン（nullなら新規）
let rdelTarget = null;

const WD_MON_FIRST = [1, 2, 3, 4, 5, 6, 0]; // 月〜日
function routineItemRow(data = {}) {
  const row = el('div', 'r-item-row');
  const title = document.createElement('input');
  title.type = 'text'; title.maxLength = 80; title.placeholder = '例：ウォーキング'; title.value = data.title || '';
  const rep = document.createElement('select');
  [['daily', '毎日'], ['weekday', '平日'], ['weekend', '土日祝'], ['weekdays', '曜日で'], ['weekly', '毎週'], ['monthly', '毎月']].forEach(([v, l]) => {
    const o = document.createElement('option'); o.value = v; o.textContent = l; rep.append(o);
  });
  rep.value = data.repeat || 'daily';
  const time = document.createElement('input');
  time.type = 'time'; time.step = 300; time.className = 'mono'; time.value = data.time || '';
  const min = document.createElement('input');
  min.type = 'number'; min.min = 5; min.max = 600; min.step = 5; min.placeholder = '分'; min.className = 'mono'; min.value = data.minutes || '';
  const rm = el('button', 'del-btn');
  rm.type = 'button'; rm.setAttribute('aria-label', 'この行を削除'); rm.innerHTML = ICONS.trash;
  rm.addEventListener('click', () => row.remove());
  // 曜日チップ（「曜日で」を選んだときだけ表示。出勤=月〜金 など）
  const wd = el('div', 'r-wd');
  const chosen = new Set(data.weekdays || []);
  const wdBtns = WD_MON_FIRST.map((dow) => {
    const b = el('button', `r-wd-chip${chosen.has(dow) ? ' is-on' : ''}`, WD_JA[dow]);
    b.type = 'button'; b.dataset.dow = String(dow);
    b.addEventListener('click', () => b.classList.toggle('is-on'));
    wd.append(b);
    return b;
  });
  const syncWd = () => { wd.style.display = rep.value === 'weekdays' ? 'flex' : 'none'; };
  rep.addEventListener('change', syncWd);
  syncWd();

  // 予定・タスクごとの個別オプション（色 / 上に固定 / 月に出さない）
  const opts = el('div', 'r-item-opts');
  const colorWrap = el('div', 'r-item-colors');
  let curColor = data.color || ''; // '' = ルーティンの色を継承
  const swatchEls = [];
  ['', ...Object.keys(ACCENTS)].forEach((id) => {
    const sw = el('button', `r-csw${id === '' ? ' is-none' : ''}${curColor === id ? ' is-active' : ''}`);
    sw.type = 'button'; sw.dataset.color = id;
    if (id) sw.style.background = effectiveDark() ? ACCENTS[id].dark : ACCENTS[id].light;
    sw.setAttribute('aria-label', id ? ACCENTS[id].name : 'ルーティンの色を継承');
    if (id === '') sw.textContent = '継';
    sw.addEventListener('click', () => { curColor = id; swatchEls.forEach((b) => b.classList.toggle('is-active', b.dataset.color === id)); });
    colorWrap.append(sw); swatchEls.push(sw);
  });
  const pin = el('button', `r-opt-chip${data.pin ? ' is-on' : ''}`);
  pin.type = 'button'; pin.innerHTML = `${ICONS.pin}<span>上に固定</span>`;
  pin.setAttribute('aria-label', '月カレンダーで日付の真下に優先表示');
  pin.addEventListener('click', () => pin.classList.toggle('is-on'));
  const hide = el('button', `r-opt-chip${data.hideMonth ? ' is-on' : ''}`);
  hide.type = 'button'; hide.textContent = '月に出さない';
  hide.setAttribute('aria-label', '月カレンダーにこの項目を表示しない');
  hide.addEventListener('click', () => hide.classList.toggle('is-on'));
  opts.append(colorWrap, pin, hide);

  // リンク（YouTube等）。貼るとこの項目の予定・タスクから開ける（変更は今日以降にだけ反映）
  const linkRow = el('div', 'r-item-link');
  const link = document.createElement('input');
  link.type = 'url'; link.maxLength = 500; link.inputMode = 'url';
  link.placeholder = 'リンク（任意・YouTubeなどのURL）';
  link.value = data.link || '';
  linkRow.append(link);

  row.append(title, rep, time, min, rm, wd, opts, linkRow);
  if (data.itemId) row.dataset.itemId = data.itemId;
  row._fields = {
    title, rep, time, min,
    getWeekdays: () => wdBtns.filter((b) => b.classList.contains('is-on')).map((b) => Number(b.dataset.dow)),
    getColor: () => curColor || null,
    getPin: () => pin.classList.contains('is-on'),
    getHideMonth: () => hide.classList.contains('is-on'),
    getLink: () => link.value.trim() || null,
  };
  return row;
}

function openRoutineSheet(r) {
  routineEditing = r;
  $('#r-sheet-title').textContent = r ? 'ルーティンを編集' : '新しいルーティン';
  $('#r-title').value = r ? r.title : '';
  $('#r-goal').value = r ? (r.goal || '') : '';
  $('#r-start').value = r ? (r.periodStart || '') : '';
  $('#r-end').value = r ? (r.periodEnd || '') : '';
  $('#r-target').value = String(r ? (r.targetPerWeek || R_DEFAULT_TARGET) : R_DEFAULT_TARGET);
  const colors = $('#r-colors');
  colors.textContent = '';
  const current = r ? (r.color || 'green') : 'green';
  for (const [id, a] of Object.entries(ACCENTS)) {
    const swx = el('button', `accent-swatch${current === id ? ' is-active' : ''}`);
    swx.type = 'button';
    swx.dataset.color = id;
    swx.style.background = effectiveDark() ? a.dark : a.light;
    swx.setAttribute('aria-label', a.name);
    if (current === id) swx.innerHTML = ICONS.check;
    swx.addEventListener('click', () => {
      colors.querySelectorAll('.accent-swatch').forEach((b) => { b.classList.remove('is-active'); b.innerHTML = ''; });
      swx.classList.add('is-active');
      swx.innerHTML = ICONS.check;
    });
    colors.append(swx);
  }
  const items = $('#r-items');
  items.textContent = '';
  if (r) {
    for (const t of routineItems(r)) {
      items.append(routineItemRow({ itemId: t.id, title: t.title, repeat: t.repeat, weekdays: t.weekdays, time: t.time, minutes: t.minutes, color: t.color, pin: t.pin, hideMonth: t.hideMonth, link: linkForKey(t, todayKey()) }));
    }
  }
  if (!items.children.length) items.append(routineItemRow());
  setOpt('#opt-r-month', !(r && r.hideMonth));
  setRType(r && r.type === 'event' ? 'event' : 'task');
  $('#routine-scrim').hidden = false;
  $('#r-title').focus();
}
$('#opt-r-month').addEventListener('click', () => setOpt('#opt-r-month', !getOpt('#opt-r-month')));
$('#r-add-item').addEventListener('click', () => $('#r-items').append(routineItemRow()));
$('#routine-scrim').addEventListener('click', (e) => { if (e.target === e.currentTarget) $('#routine-scrim').hidden = true; });

// ルーティンの種類（タスク＝習慣 / 予定＝出勤・休みなど）
let rSheetType = 'task';
function setRType(t) {
  rSheetType = t === 'event' ? 'event' : 'task';
  const isEvent = rSheetType === 'event';
  document.querySelectorAll('#r-type-seg button').forEach((b) => b.classList.toggle('is-active', b.dataset.rtype === rSheetType));
  const goalLabel = $('#r-goal-label');
  if (goalLabel) goalLabel.textContent = isEvent ? 'メモ（任意）' : 'ゴール（なんのため？）';
  const itemsLabel = $('#r-items-label');
  if (itemsLabel) itemsLabel.textContent = isEvent ? '予定（曜日ごとに設定できます）' : '習慣タスク（チェックさえ入れば合格 — 時間は目安）';
  const addBtn = $('#r-add-item');
  if (addBtn) addBtn.textContent = isEvent ? '＋ 予定を追加' : '＋ 習慣タスクを追加';
  const targetCol = $('#r-target') ? $('#r-target').closest('.f-col') : null;
  if (targetCol) targetCol.style.display = isEvent ? 'none' : ''; // 週の目標は習慣のみ
}
document.querySelectorAll('#r-type-seg button').forEach((b) => b.addEventListener('click', () => setRType(b.dataset.rtype)));

$('#r-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const title = $('#r-title').value.trim();
  if (!title) {
    $('#r-title').classList.remove('shake');
    void $('#r-title').offsetWidth;
    $('#r-title').classList.add('shake');
    $('#r-title').focus();
    return;
  }
  const goal = $('#r-goal').value.trim() || null;
  const color = $('#r-colors .accent-swatch.is-active')?.dataset.color || 'green';
  const target = parseInt($('#r-target').value, 10) || R_DEFAULT_TARGET;
  let periodStart = $('#r-start').value || null;
  let periodEnd = $('#r-end').value || null;
  if (periodStart && periodEnd && periodEnd < periodStart) [periodStart, periodEnd] = [periodEnd, periodStart];
  // 「期間はじめ」を指定したら、そこを繰り返しの起点にする（過去日付なら過去分もカレンダーに出す・週/月/年の周期もその日基準）
  const routineStart = periodStart || todayKey();

  const hideMonth = !getOpt('#opt-r-month');
  const rtype = rSheetType === 'event' ? 'event' : 'task';
  let r = routineEditing;
  if (!r) {
    r = { id: newId('r'), title, goal, color, type: rtype, targetPerWeek: target, active: true, pausedFrom: null, startDate: routineStart, periodStart, periodEnd, hideMonth: hideMonth || undefined, createdAt: Date.now() };
    db.routines.push(r);
  } else {
    r.title = title; r.goal = goal; r.color = color; r.type = rtype; r.targetPerWeek = target; r.periodStart = periodStart; r.periodEnd = periodEnd;
    if (periodStart) r.startDate = periodStart; // 期間はじめを指定/変更したら起点もそこに合わせる（過去分も出す）
    if (hideMonth) r.hideMonth = true; else delete r.hideMonth;
  }

  // アイテム行と実データ（タスク or 予定）を同期（行が消えた=削除、idなし=新規）
  const arr = rtype === 'event' ? db.events : db.tasks;
  const keptIds = new Set();
  for (const row of $('#r-items').children) {
    const f = row._fields;
    const t2 = f.title.value.trim();
    if (!t2) continue;
    const minRaw = parseInt(f.min.value, 10);
    const minutes = Number.isInteger(minRaw) && minRaw >= 1 && minRaw <= 600 ? minRaw : null;
    const time = f.time.value || null;
    let repeat = f.rep.value;
    let weekdays = repeat === 'weekdays' ? f.getWeekdays() : null;
    if (repeat === 'weekdays' && (!weekdays || !weekdays.length)) { repeat = 'daily'; weekdays = null; } // 曜日未選択なら毎日扱い
    const itemColorSel = f.getColor(); // 予定・タスクごとの色（null＝ルーティン色を継承）
    const itemPin = f.getPin(); // 月カレンダーで日付の真下に固定
    const itemHide = f.getHideMonth(); // 月カレンダーに出さない
    const existing = row.dataset.itemId ? arr.find((x) => x.id === row.dataset.itemId) : null;
    if (existing) {
      existing.title = t2; existing.time = time; existing.repeat = repeat;
      if (weekdays) existing.weekdays = weekdays; else delete existing.weekdays;
      if (rtype === 'event') delete existing.minutes; else existing.minutes = minutes;
      if (periodStart) existing.startDate = periodStart; // 期間はじめに合わせて起点を更新（過去分の表示に反映）
      if (itemColorSel) existing.color = itemColorSel; else delete existing.color;
      if (itemPin) existing.pin = true; else delete existing.pin;
      if (itemHide) existing.hideMonth = true; else delete existing.hideMonth;
      setRoutineLink(existing, f.getLink()); // リンクの変更は「今日以降」だけに反映（過去の予定はそのまま）
      keptIds.add(existing.id);
    } else {
      const today = todayKey();
      const itemStart = r.periodStart && r.periodStart > today ? r.periodStart : today;
      const base = { id: newId(rtype === 'event' ? 'e' : 't'), routineId: r.id, title: t2, time, repeat, weekdays: weekdays || undefined, startDate: itemStart, exDates: [], color: itemColorSel || undefined, pin: itemPin || undefined, hideMonth: itemHide || undefined, link: f.getLink() || undefined, createdAt: Date.now() };
      if (rtype === 'event') { arr.push(base); } else { arr.push({ ...base, minutes, doneDates: {}, memo: null, memoDates: {} }); }
      keptIds.add(base.id);
    }
  }
  // 行から消えた項目は「過去の記録を残す」ため、削除ではなく昨日でカット（過去がなければ削除）
  const cutoff = toKey(addDays(new Date(), -1));
  const handleRemoved = (x) => {
    if (x.startDate && x.startDate > cutoff) return false; // 過去がない（今日以降開始）→ 削除
    delete x.routineId; if (x.repeat) x.repeatEnd = cutoff; return true; // 過去あり → 残して未来だけ止める
  };
  db.tasks = db.tasks.filter((t) => t.routineId !== r.id || keptIds.has(t.id) || handleRemoved(t));
  db.events = db.events.filter((e) => e.routineId !== r.id || keptIds.has(e.id) || handleRemoved(e));

  ui.showEndedRoutines = Boolean(periodEnd && periodEnd < todayKey());
  save();
  $('#routine-scrim').hidden = true;
  routineEditing = null;
  renderAll();
});

/* ----- 削除 ----- */

// mode: 'keepPast'（今日以降だけやめる・過去の記録は残す） / 'all'（過去も含めぜんぶ消す）
function deleteRoutine(r, mode) {
  const rIndex = db.routines.indexOf(r);
  const affTasks = db.tasks.filter((t) => t.routineId === r.id);
  const affEvents = db.events.filter((e) => e.routineId === r.id);
  const affected = [...affTasks, ...affEvents];
  const snapshot = affected.map((x) => ({ ref: x, routineId: x.routineId, repeatEnd: x.repeatEnd })); // Undo用
  db.routines.splice(rIndex, 1);
  if (mode === 'keepPast') {
    const cutoff = toKey(addDays(new Date(), -1)); // 昨日まで残す（当日より前）
    affected.forEach((x) => {
      delete x.routineId; // ルーティンから切り離す
      if (x.repeat) x.repeatEnd = cutoff; // 未来を止める（過去の occurrences・doneDates は残る）
      else if (x.date && x.date >= todayKey()) { // 単発で今日以降のものは消す対象に
        if (x.doneDates !== undefined || x.minutes !== undefined) db.tasks = db.tasks.filter((t) => t !== x);
        else db.events = db.events.filter((e) => e !== x);
      }
    });
  } else { // all
    db.tasks = db.tasks.filter((t) => t.routineId !== r.id);
    db.events = db.events.filter((e) => e.routineId !== r.id);
  }
  save(); renderAll();
  const msg = mode === 'keepPast' ? `「${r.title}」を今日以降やめました（過去の記録は残っています）` : `「${r.title}」を削除しました`;
  showUndoToast(msg, () => {
    db.routines.splice(Math.min(rIndex, db.routines.length), 0, r);
    snapshot.forEach((s) => {
      s.ref.routineId = s.routineId;
      if (s.repeatEnd) s.ref.repeatEnd = s.repeatEnd; else delete s.ref.repeatEnd;
    });
    if (mode === 'all') { db.tasks.push(...affTasks); db.events.push(...affEvents); }
    else { // keepPast の単発削除ぶんを戻す
      affTasks.forEach((t) => { if (!db.tasks.includes(t)) db.tasks.push(t); });
      affEvents.forEach((e) => { if (!db.events.includes(e)) db.events.push(e); });
    }
    save(); renderAll();
  });
}
$('#rdel-keep').addEventListener('click', () => { $('#rdel-scrim').hidden = true; if (rdelTarget) deleteRoutine(rdelTarget, 'keepPast'); rdelTarget = null; });
$('#rdel-all').addEventListener('click', () => { $('#rdel-scrim').hidden = true; if (rdelTarget) deleteRoutine(rdelTarget, 'all'); rdelTarget = null; });
$('#rdel-cancel').addEventListener('click', () => { $('#rdel-scrim').hidden = true; rdelTarget = null; });
$('#rdel-scrim').addEventListener('click', (e) => { if (e.target === e.currentTarget) { e.currentTarget.hidden = true; rdelTarget = null; } });

/* ----- 共有（エクスポート／インポート） ----- */

function openShareSheet(r) {
  $('#share-title').textContent = `共有: ${r.title}`;
  const payload = {
    taskCalendarRoutine: 1,
    routine: { title: r.title, goal: r.goal, color: r.color, targetPerWeek: r.targetPerWeek },
    items: routineTasks(r).map((t) => ({ title: t.title, repeat: t.repeat, time: t.time, minutes: t.minutes })),
  };
  const ta = $('#share-text');
  ta.value = JSON.stringify(payload);
  ta.readOnly = true;
  $('#share-copy').hidden = false;
  $('#share-import').hidden = true;
  $('#share-hint').textContent = 'このテキストをコピーして、LINEやメールで送ってください。受け取った人は「読み込む」に貼り付けます。';
  $('#share-scrim').hidden = false;
}
function openImportSheet() {
  $('#share-title').textContent = 'ルーティンを読み込む';
  const ta = $('#share-text');
  ta.value = '';
  ta.readOnly = false;
  $('#share-copy').hidden = true;
  $('#share-import').hidden = false;
  $('#share-hint').textContent = '共有されたテキストを貼り付けて「読み込む」を押してください。読み込んだルーティンは一時停止の状態で入ります。';
  $('#share-scrim').hidden = false;
  ta.focus();
}
$('#share-copy').addEventListener('click', async () => {
  const ta = $('#share-text');
  try {
    await navigator.clipboard.writeText(ta.value);
    $('#share-hint').textContent = 'コピーしました！';
  } catch (err) {
    ta.select();
    document.execCommand('copy');
    $('#share-hint').textContent = 'コピーしました！';
  }
});
$('#share-import').addEventListener('click', () => {
  let data;
  try {
    data = JSON.parse($('#share-text').value);
  } catch (err) { data = null; }
  if (!data || data.taskCalendarRoutine !== 1 || !data.routine || typeof data.routine.title !== 'string' || !Array.isArray(data.items)) {
    $('#share-hint').textContent = '読み込めませんでした。共有テキストをそのまま貼り付けているか確認してください。';
    return;
  }
  let title = data.routine.title.slice(0, 60);
  if (db.routines.some((x) => x.title === title)) title += '（2）';
  const r = {
    id: newId('r'),
    title,
    goal: typeof data.routine.goal === 'string' ? data.routine.goal.slice(0, 120) : null,
    color: ACCENTS[data.routine.color] ? data.routine.color : 'green',
    targetPerWeek: Math.min(7, Math.max(1, parseInt(data.routine.targetPerWeek, 10) || R_DEFAULT_TARGET)),
    active: false,
    pausedFrom: todayKey(), // 無効状態で入る（仕様§3）
    startDate: todayKey(),
    createdAt: Date.now(),
  };
  db.routines.push(r);
  for (const it of data.items.slice(0, 30)) {
    if (typeof it.title !== 'string' || !it.title.trim()) continue;
    db.tasks.push({
      id: newId('t'),
      routineId: r.id,
      title: it.title.trim().slice(0, 80),
      time: typeof it.time === 'string' && /^\d\d:\d\d$/.test(it.time) ? it.time : null,
      minutes: Number.isInteger(it.minutes) && it.minutes >= 1 && it.minutes <= 600 ? it.minutes : null,
      repeat: REPEAT_LABEL[it.repeat] ? it.repeat : 'daily',
      startDate: todayKey(),
      doneDates: {}, exDates: [], memo: null, memoDates: {},
      createdAt: Date.now(),
    });
  }
  $('#share-scrim').hidden = true;
  renderAll();
  save();
  showUndoToast(`「${r.title}」を読み込みました（一時停止中）`, () => {
    db.routines = db.routines.filter((x) => x.id !== r.id);
    db.tasks = db.tasks.filter((t) => t.routineId !== r.id);
    save(); renderAll();
  });
});
$('#share-scrim').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.hidden = true; });


/* ========== v8: ビジョンボード（思い出すためのページ） ========== */

const VB_SLOTS = { t1: 1, t2: 2, t3: 3, t4: 4 };
const VB_MAX_PHOTOS = 30; // 仕様: iOS PWAの保存領域の安全圏
const VB_ROTS = [0, -6, 6, -12, 12];
let vbPicked = null; // 自由配置で選択中の {it, node}

/* --- 画像はIndexedDBへ（localStorageを圧迫しない） --- */
let vbDbPromise = null;
function vbOpenDb() {
  if (!vbDbPromise) {
    vbDbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open('tc-images', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('images');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return vbDbPromise;
}
function vbPut(key, blob) {
  return vbOpenDb().then((d) => new Promise((resolve, reject) => {
    const tx = d.transaction('images', 'readwrite');
    tx.objectStore('images').put(blob, key);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  }));
}
function vbGet(key) {
  return vbOpenDb().then((d) => new Promise((resolve, reject) => {
    const req = d.transaction('images').objectStore('images').get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  }));
}
function vbDel(key) {
  return vbOpenDb().then((d) => new Promise((resolve, reject) => {
    const tx = d.transaction('images', 'readwrite');
    tx.objectStore('images').delete(key);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  }));
}
const vbUrlCache = new Map();
async function vbImageUrl(key) {
  if (vbUrlCache.has(key)) return vbUrlCache.get(key);
  try {
    const blob = await vbGet(key);
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    vbUrlCache.set(key, url);
    return url;
  } catch (err) { return null; }
}
function vbShrink(file, maxSide = 1280, square = false) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const side = Math.min(img.width, img.height);
        const w = square ? side : img.width, h = square ? side : img.height;
        const scale = Math.min(1, maxSide / Math.max(w,h));
        const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(w * scale));
        cv.height = Math.max(1, Math.round(h * scale));
        cv.getContext('2d').drawImage(img, (img.width-w)/2, (img.height-h)/2, w,h, 0,0, cv.width,cv.height);
        cv.toBlob(b => b ? resolve(b) : reject(new Error('encode failed')), square ? 'image/webp' : 'image/jpeg', 0.82);
      } catch (err) { reject(err); }
      finally { URL.revokeObjectURL(img.src); }
    };
    img.onerror = () => { URL.revokeObjectURL(img.src); reject(new Error('image load failed')); };
    img.src = URL.createObjectURL(file);
  });
}
function vbPhotoCount() { return db.boardItems.filter((i) => i.kind === 'photo').length; }

/* --- 一覧 --- */

function renderVisions(body) {
  const row = el('div', 'r-cta-row');
  const add = el('button', 'cta', '＋ 新しいボード');
  add.type = 'button';
  add.addEventListener('click', openVbSheet);
  row.append(add);
  body.append(row);
  body.append(el('p', 'vb-count', `写真 ${vbPhotoCount()}/${VB_MAX_PHOTOS}枚`));
  if (db.boards.length === 0) {
    body.append(el('p', 'empty', '写真やことばを貼って「なぜ続けるのか」を思い出すページ。テンプレートに写真をはめるか、自由に貼り付けるかを選べます。'));
    return;
  }
  for (const board of db.boards) body.append(buildBoardCard(board));
}

function buildBoardCard(board) {
  const card = el('div', 'vb-card');
  const head = el('div', 'vb-head');
  const title = document.createElement('input');
  title.type = 'text'; title.maxLength = 40; title.value = board.title;
  title.addEventListener('blur', () => { board.title = title.value.trim() || board.title; save(); });
  const del = el('button', 'iconbtn');
  del.type = 'button'; del.setAttribute('aria-label', 'ボードを削除'); del.innerHTML = ICONS.trash;
  del.addEventListener('click', () => {
    const bIndex = db.boards.indexOf(board);
    const items = db.boardItems.filter((i) => i.boardId === board.id);
    db.boards.splice(bIndex, 1);
    db.boardItems = db.boardItems.filter((i) => i.boardId !== board.id);
    save(); renderAll();
    // 画像Blobは消さない（元に戻せるように。孤児Blobは軽微）
    showUndoToast(`「${board.title}」を削除しました`, () => {
      db.boards.splice(Math.min(bIndex, db.boards.length), 0, board);
      db.boardItems.push(...items);
      save(); renderAll();
    });
  });
  head.append(title, del);
  card.append(head);

  if (board.mode === 'free') card.append(buildFreeBoard(board));
  else card.append(buildTplGrid(board));

  const memo = document.createElement('textarea');
  memo.className = 'vb-memo';
  memo.placeholder = 'このボードのテーマ・意図・意味をメモ…';
  memo.value = board.memo || '';
  let mt = null;
  memo.addEventListener('input', () => { board.memo = memo.value; clearTimeout(mt); mt = setTimeout(save, 300); });
  card.append(memo);
  return card;
}

/* --- テンプレート型（コラージュ） --- */

function buildTplGrid(board) {
  const tpl = board.template || 't4';
  const grid = el('div', `vb-grid ${tpl}`);
  const items = db.boardItems.filter((i) => i.boardId === board.id);
  for (let slot = 0; slot < VB_SLOTS[tpl]; slot += 1) {
    const wrap = el('div', 'vb-slot-wrap');
    const it = items.find((x) => x.slot === slot);
    const btn = el('button', it ? 'vb-slot filled' : 'vb-slot');
    btn.type = 'button';
    if (it) {
      const img = document.createElement('img');
      img.alt = it.text || '';
      vbImageUrl(it.imageKey).then((u) => { if (u) img.src = u; });
      btn.append(img);
      btn.addEventListener('click', () => { ui.vbSlotTarget = it; $('#vb-slot-scrim').hidden = false; });
      const cap = document.createElement('input');
      cap.type = 'text'; cap.className = 'vb-caption'; cap.maxLength = 80;
      cap.placeholder = 'この写真の意図・テーマ…';
      cap.value = it.text || '';
      let ct = null;
      cap.addEventListener('input', () => { it.text = cap.value; clearTimeout(ct); ct = setTimeout(save, 300); });
      wrap.append(btn, cap);
    } else {
      btn.innerHTML = ICONS.plus;
      btn.setAttribute('aria-label', '写真を追加');
      btn.addEventListener('click', () => vbPickPhoto({ boardId: board.id, slot }));
      wrap.append(btn);
    }
    grid.append(wrap);
  }
  return grid;
}

/* --- 自由配置型 --- */

function buildFreeBoard(board) {
  const wrapper = el('div');
  const canvas = el('div', 'vb-canvas');
  for (const it of db.boardItems.filter((i) => i.boardId === board.id)) {
    canvas.append(buildFreeItem(it, canvas));
  }
  const tools = el('div', 'vb-tools');
  const mk = (label, fn) => { const b = el('button', 'pill-btn', label); b.type = 'button'; b.addEventListener('click', fn); tools.append(b); };
  mk('＋写真', () => vbPickPhoto({ boardId: board.id, free: true }));
  mk('＋ことば', () => {
    db.boardItems.push({ id: newId('vi'), boardId: board.id, kind: 'word', text: 'ことば', x: 32, y: 42, w: 16, rot: 0, createdAt: Date.now() });
    save(); renderAll();
  });
  mk('小さく', () => vbScale(-1));
  mk('大きく', () => vbScale(1));
  mk('回転', vbRotate);
  mk('削除', vbDeletePicked);
  wrapper.append(canvas, tools);
  return wrapper;
}

function buildFreeItem(it, canvas) {
  let node;
  if (it.kind === 'photo') {
    node = el('div', 'vb-item');
    const img = document.createElement('img');
    vbImageUrl(it.imageKey).then((u) => { if (u) img.src = u; });
    node.append(img);
    node.style.width = `${it.w || 38}%`;
  } else {
    node = el('div', 'vb-item word');
    node.contentEditable = 'true';
    node.textContent = it.text || '';
    node.style.fontSize = `${it.w || 16}px`;
    node.addEventListener('blur', () => {
      it.text = node.textContent.trim();
      save();
      if (!it.text) { db.boardItems = db.boardItems.filter((x) => x.id !== it.id); save(); renderAll(); }
    });
  }
  node.style.left = `${it.x}%`;
  node.style.top = `${it.y}%`;
  node.style.transform = `rotate(${it.rot || 0}deg)`;

  let sx = 0; let sy = 0; let ox = 0; let oy = 0; let dragging = false; let moved = false;
  node.addEventListener('pointerdown', (e) => {
    if (it.kind === 'word' && document.activeElement === node) return; // 文字編集中はドラッグしない
    dragging = true; moved = false;
    sx = e.clientX; sy = e.clientY; ox = it.x; oy = it.y;
    try { node.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
  });
  node.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const r = canvas.getBoundingClientRect();
    const dx = ((e.clientX - sx) / r.width) * 100;
    const dy = ((e.clientY - sy) / r.height) * 100;
    if (Math.abs(dx) + Math.abs(dy) > 1.5) moved = true;
    it.x = Math.min(92, Math.max(0, ox + dx));
    it.y = Math.min(94, Math.max(0, oy + dy));
    node.style.left = `${it.x}%`;
    node.style.top = `${it.y}%`;
  });
  const up = () => { if (dragging) { dragging = false; if (moved) save(); } };
  node.addEventListener('pointerup', up);
  node.addEventListener('pointercancel', up);
  node.addEventListener('click', () => {
    canvas.querySelectorAll('.vb-item').forEach((n) => n.classList.remove('is-picked'));
    node.classList.add('is-picked');
    vbPicked = { it, node };
  });
  return node;
}

function vbApplyPicked() {
  const { it, node } = vbPicked;
  if (it.kind === 'photo') node.style.width = `${it.w}%`;
  else node.style.fontSize = `${it.w || 16}px`;
  node.style.transform = `rotate(${it.rot || 0}deg)`;
}
function vbScale(dir) {
  if (!vbPicked) { flashToast('写真かことばをタップして選んでね'); return; }
  const it = vbPicked.it;
  if (it.kind === 'photo') it.w = Math.min(90, Math.max(14, (it.w || 38) + dir * 6));
  else it.w = Math.min(34, Math.max(10, (it.w || 16) + dir * 2));
  vbApplyPicked(); save();
}
function vbRotate() {
  if (!vbPicked) { flashToast('写真かことばをタップして選んでね'); return; }
  const it = vbPicked.it;
  it.rot = VB_ROTS[(VB_ROTS.indexOf(it.rot || 0) + 1) % VB_ROTS.length];
  vbApplyPicked(); save();
}
function vbDeletePicked() {
  if (!vbPicked) { flashToast('写真かことばをタップして選んでね'); return; }
  const it = vbPicked.it;
  const index = db.boardItems.indexOf(it);
  db.boardItems.splice(index, 1);
  vbPicked = null;
  save(); renderAll();
  showUndoToast('削除しました', () => {
    db.boardItems.splice(Math.min(index, db.boardItems.length), 0, it);
    save(); renderAll();
  });
}

/* --- 写真ピッカー --- */

function vbPickPhoto(target) {
  if (!target.replaceItem && vbPhotoCount() >= VB_MAX_PHOTOS) {
    flashToast(`写真は${VB_MAX_PHOTOS}枚まで。どれか削除してから追加してね`);
    return;
  }
  ui.vbFileTarget = target;
  const input = $('#vb-file');
  input.value = '';
  input.click();
}
$('#vb-file').addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  const target = ui.vbFileTarget;
  ui.vbFileTarget = null;
  e.target.value = '';
  if (!file || !target) return;
  try {
    const blob = await vbShrink(file);
    const key = newId('img');
    await vbPut(key, blob);
    if (target.replaceItem) {
      target.replaceItem.imageKey = key; // 旧Blobは残す（元に戻す安全側）
    } else if (target.free) {
      db.boardItems.push({ id: newId('vi'), boardId: target.boardId, kind: 'photo', imageKey: key, x: 28, y: 26, w: 40, rot: 0, text: null, createdAt: Date.now() });
    } else {
      db.boardItems.push({ id: newId('vi'), boardId: target.boardId, kind: 'photo', imageKey: key, slot: target.slot, text: null, createdAt: Date.now() });
    }
    save(); renderAll();
  } catch (err) {
    console.warn('vision photo failed', err);
    flashToast('写真を保存できませんでした（容量や形式を確認してね）');
  }
});

/* --- 差し替え／削除シート --- */

$('#vb-slot-replace').addEventListener('click', () => {
  const it = ui.vbSlotTarget;
  $('#vb-slot-scrim').hidden = true;
  ui.vbSlotTarget = null;
  if (it) vbPickPhoto({ replaceItem: it });
});
$('#vb-slot-delete').addEventListener('click', () => {
  const it = ui.vbSlotTarget;
  $('#vb-slot-scrim').hidden = true;
  ui.vbSlotTarget = null;
  if (!it) return;
  const index = db.boardItems.indexOf(it);
  db.boardItems.splice(index, 1);
  save(); renderAll();
  showUndoToast('写真を削除しました', () => {
    db.boardItems.splice(Math.min(index, db.boardItems.length), 0, it);
    save(); renderAll();
  });
});
$('#vb-slot-cancel').addEventListener('click', () => { $('#vb-slot-scrim').hidden = true; ui.vbSlotTarget = null; });
$('#vb-slot-scrim').addEventListener('click', (e) => { if (e.target === e.currentTarget) { e.currentTarget.hidden = true; ui.vbSlotTarget = null; } });

/* --- 新規ボードシート --- */

let vbNewMode = 'template';
let vbNewTpl = 't1';
function openVbSheet() {
  vbNewMode = 'template'; vbNewTpl = 't1';
  $('#vb-title').value = '';
  document.querySelectorAll('#vb-mode-seg button').forEach((b) => b.classList.toggle('is-active', b.dataset.vbMode === 'template'));
  document.querySelectorAll('#vb-tpl-pick button').forEach((b) => b.classList.toggle('is-active', b.dataset.tpl === 't1'));
  $('#vb-template-row').hidden = false;
  $('#vb-scrim').hidden = false;
  $('#vb-title').focus();
}
$('#vb-mode-seg').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-vb-mode]');
  if (!btn) return;
  vbNewMode = btn.dataset.vbMode;
  document.querySelectorAll('#vb-mode-seg button').forEach((b) => b.classList.toggle('is-active', b === btn));
  $('#vb-template-row').hidden = vbNewMode !== 'template';
});
$('#vb-tpl-pick').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-tpl]');
  if (!btn) return;
  vbNewTpl = btn.dataset.tpl;
  document.querySelectorAll('#vb-tpl-pick button').forEach((b) => b.classList.toggle('is-active', b === btn));
});
$('#vb-save').addEventListener('click', () => {
  const title = $('#vb-title').value.trim() || 'ビジョンボード';
  db.boards.push({ id: newId('b'), title, mode: vbNewMode, template: vbNewTpl, memo: '', order: db.boards.length, createdAt: Date.now() });
  $('#vb-scrim').hidden = true;
  ui.routineTab = 'vision';
  save(); renderAll();
});
$('#vb-close').addEventListener('click', () => { $('#vb-scrim').hidden = true; });
$('#vb-scrim').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.hidden = true; });


/* ========== v11: 検索（タスク・予定・メモをキーワードで探して、その日へジャンプ） ========== */

function searchAll(qRaw) {
  const q = qRaw.trim().toLowerCase();
  if (!q) return [];
  const hit = (s) => typeof s === 'string' && s.toLowerCase().includes(q);
  const out = [];
  for (const t of db.tasks) {
    const memoDayHit = Object.entries(t.memoDates || {}).find(([, v]) => hit(v));
    const titleDayHit = Object.entries(t.titleDates || {}).find(([, v]) => hit(v)); // 「この日だけ」タイトル
    const placeDayHit = Object.entries(t.placeDates || {}).find(([, v]) => hit(v));
    if (!hit(t.title) && !hit(t.memo) && !hit(t.place) && !placeDayHit && !memoDayHit && !titleDayHit) continue;
    let key = t.date || t.startDate;
    if (t.repeat) {
      if (titleDayHit && !hit(t.title)) key = titleDayHit[0]; // その日だけのタイトルがヒット → その日へ
      else if (placeDayHit && !hit(t.title)) key = placeDayHit[0];
      else if (memoDayHit && !hit(t.title)) key = memoDayHit[0]; // 日記（日ごとメモ）がヒット → その日へ
      else { // 直近の出現日へ（今日から1年以内・なければ開始日）
        for (let i = 0; i < 366; i += 1) { const k = toKey(addDays(new Date(), i)); if (occursOn(t, k)) { key = k; break; } }
      }
    }
    out.push({ kind: 'task', ref: t, key, title: (titleDayHit && !hit(t.title)) ? titleDayHit[1] : t.title, repeat: t.repeat || null });
  }
  for (const e of db.events) {
    const titleDayHit = Object.entries(e.titleDates || {}).find(([, v]) => hit(v)); // 「この日だけ」タイトル
    if (!hit(e.title) && !hit(e.memo) && !hit(e.place) && !(e.who || []).some(hit) && !titleDayHit) continue;
    const key = (titleDayHit && !hit(e.title)) ? titleDayHit[0] : (e.date || e.startDate);
    out.push({ kind: 'event', ref: e, key, title: (titleDayHit && !hit(e.title)) ? titleDayHit[1] : e.title, repeat: e.repeat || null });
  }
  return out.sort((a, b) => (b.key || '').localeCompare(a.key || '')).slice(0, 50);
}

function renderSearchResults() {
  const q = $('#search-input').value;
  const list = $('#search-results');
  list.textContent = '';
  const results = searchAll(q);
  if (q.trim() && !results.length) {
    list.append(el('p', 'hint', '見つかりませんでした'));
    return;
  }
  for (const r of results) {
    const row = el('button', 'sr-row');
    row.type = 'button';
    const left = el('span', 'sr-title');
    const dot = el('span', 'ccdot');
    const col = itemColor({ ref: r.ref, kind: r.kind });
    if (col) dot.style.background = col;
    left.append(dot, r.title);
    if (r.repeat) left.append(el('span', 'sr-repeat', REPEAT_LABEL[r.repeat]));
    const d = fromKey(r.key);
    const date = el('span', `sr-date mono${dayColorClass(d)}`, `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日（${WD_JA[d.getDay()]}）`);
    row.append(left, date);
    row.addEventListener('click', () => {
      $('#search-scrim').hidden = true;
      // いま見ているビュー（日・週・時間・月）のまま、その日付へジャンプ
      if (ui.view === 'year') ui.view = 'month';
      ui.cursor = d;
      if (ui.view === 'month') ui.selectedKey = r.key;
      ui.selectedItemId = `${r.ref.id}@${r.key}`;
      setScreen('cal');
    });
    list.append(row);
  }
}

$('#search-open').addEventListener('click', () => {
  $('#search-scrim').hidden = false;
  $('#search-input').value = '';
  $('#search-results').textContent = '';
  $('#search-input').focus();
});
$('#search-close').addEventListener('click', () => { $('#search-scrim').hidden = true; stopVoice(); });
$('#search-scrim').addEventListener('click', (e) => { if (e.target === e.currentTarget) { e.currentTarget.hidden = true; stopVoice(); } });
$('#search-input').addEventListener('input', renderSearchResults);

/* ========== 音声で検索（Web Speech API・対応端末のみ・候補はリスト表示）==========
   話した言葉を検索ボックスに入れて、既存の検索でマッチする予定を一覧表示する。
   iOSのホーム画面アプリ等・非対応環境ではマイクを自動で隠す（邪魔にならない）。 */
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
let voiceRec = null;
let voiceActive = false;
function voiceSupported() { return Boolean(SpeechRec); }
function setVoiceStatus(msg, on) {
  const el2 = $('#voice-status');
  if (!el2) return;
  el2.textContent = msg || '';
  el2.hidden = !msg;
  const mic = $('#search-mic');
  if (mic) mic.classList.toggle('is-listening', !!on);
}
function stopVoice() {
  voiceActive = false;
  try { if (voiceRec) voiceRec.stop(); } catch (e) { /* noop */ }
  setVoiceStatus('', false);
}
function startVoice() {
  if (!voiceSupported()) { flashToast('この端末では音声入力が使えません'); return; }
  if (voiceActive) { stopVoice(); return; }
  try {
    voiceRec = new SpeechRec();
    voiceRec.lang = 'ja-JP';
    voiceRec.interimResults = true;
    voiceRec.maxAlternatives = 1;
    voiceRec.continuous = false;
    voiceActive = true;
    setVoiceStatus('聞き取り中… 話してください', true);
    voiceRec.onresult = (ev) => {
      let text = '';
      for (let i = 0; i < ev.results.length; i += 1) text += ev.results[i][0].transcript;
      text = text.replace(/[。、.\s]+$/, '').trim();
      $('#search-input').value = text;
      renderSearchResults();
      if (ev.results[ev.results.length - 1].isFinal) setVoiceStatus(`「${text}」で検索中`, false);
    };
    voiceRec.onerror = (ev) => {
      voiceActive = false;
      const code = ev && ev.error;
      if (code === 'not-allowed' || code === 'service-not-allowed') setVoiceStatus('マイクの使用が許可されていません（設定を確認してね）', false);
      else if (code === 'no-speech') setVoiceStatus('うまく聞き取れませんでした。もう一度どうぞ', false);
      else setVoiceStatus('音声入力を使えませんでした', false);
    };
    voiceRec.onend = () => { voiceActive = false; const mic = $('#search-mic'); if (mic) mic.classList.remove('is-listening'); };
    voiceRec.start();
  } catch (e) {
    voiceActive = false;
    setVoiceStatus('音声入力を開始できませんでした', false);
  }
}
function openSearch(voice) {
  $('#search-scrim').hidden = false;
  $('#search-input').value = '';
  $('#search-results').textContent = '';
  setVoiceStatus('', false);
  if (voice && voiceSupported()) startVoice(); else $('#search-input').focus();
}
if (voiceSupported()) { // 対応端末だけマイクを出す
  $('#voice-open').hidden = false;
  $('#search-mic').hidden = false;
  $('#voice-open').addEventListener('click', () => openSearch(true));
  $('#search-mic').addEventListener('click', startVoice);
}

/* ========== v13: Googleカレンダー連携（第1弾: メインカレンダーの読み込み・表示）==========
   OAuthはライブラリ不要のリダイレクト方式（インプリシットフロー）— CDN禁止方針と両立。
   トークンはこの端末のみに保存（クラウドへは送らない）。表示のみで書き込み権限は求めない。 */

const GCAL_SCOPE = 'https://www.googleapis.com/auth/calendar.events'; // 読み書き（第2弾: 双方向）
let gcalEvents = {};  // dateKey -> [{id,title,time,timeEnd,place}]
let gcalFetched = {}; // 'YYYY-MM' -> true | 'loading' | false

function gcalToken() {
  const g = db.settings.gcal;
  return g && g.token && g.exp > Date.now() ? g.token : null;
}
// 連携済み（フィルタチップに「Googleカレンダー」を出す条件）
function gcalConnected() { return Boolean(db.settings.gcal); }
// 常時連携の中継Worker（Notion連携と同じURL・合言葉を使う。設定済みならゼロ設定で常時連携に）
function gcalWorkerCfg() {
  const n = db.settings.notion || {};
  return n.url && n.secret ? { url: n.url.replace(/\/+$/, ''), secret: n.secret } : null;
}
// トークンが切れていたら、リフレッシュトークンで静かに更新（常時連携の心臓部）
let gcalRefreshing = null; // 同時多発を1本にまとめる
async function gcalRefreshIfNeeded() {
  const g = db.settings.gcal;
  if (!g) return null;
  if (g.token && g.exp > Date.now()) return g.token;
  const w = gcalWorkerCfg();
  if (!g.refresh || !w) return null;
  if (gcalRefreshing) return gcalRefreshing;
  gcalRefreshing = (async () => {
    try {
      const res = await fetch(`${w.url}/gcal/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TC-Secret': w.secret },
        body: JSON.stringify({ refreshToken: g.refresh }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.access_token) return null;
      g.token = data.access_token;
      g.exp = Date.now() + ((data.expires_in || 3600) - 60) * 1000;
      persistLocal();
      return g.token;
    } catch (err) { return null; } finally { gcalRefreshing = null; }
  })();
  return gcalRefreshing;
}
function gcalConnect() {
  if (!window.TC_GCAL_CLIENT_ID) { flashToast('先にクライアントIDの設定が必要です（下の手順を見てね）'); return; }
  const useCode = Boolean(gcalWorkerCfg()); // Worker があれば常時連携（codeフロー）、なければ従来（1時間）
  const params = new URLSearchParams({
    client_id: window.TC_GCAL_CLIENT_ID,
    redirect_uri: location.origin + location.pathname,
    response_type: useCode ? 'code' : 'token',
    scope: GCAL_SCOPE,
    include_granted_scopes: 'true',
    state: 'tc-gcal',
  });
  if (useCode) { params.set('access_type', 'offline'); params.set('prompt', 'consent'); }
  location.href = `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}
// 認可画面から戻ってきた時（従来: URLフラグメントのアクセストークン）
(() => {
  if (!location.hash.includes('access_token')) return;
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('state') !== 'tc-gcal' || !h.get('access_token')) return;
  db.settings.gcal = {
    token: h.get('access_token'),
    exp: Date.now() + ((parseInt(h.get('expires_in'), 10) || 3600) - 60) * 1000,
    on: true,
  };
  persistLocal();
  history.replaceState(null, '', location.pathname + location.search);
  flashToast('Googleカレンダーと連携しました');
})();
// 認可画面から戻ってきた時（常時連携: ?code= をWorkerでトークンに交換）
(() => {
  const q = new URLSearchParams(location.search);
  if (q.get('state') !== 'tc-gcal' || !q.get('code')) return;
  const code = q.get('code');
  q.delete('code'); q.delete('state'); q.delete('scope'); q.delete('authuser'); q.delete('prompt');
  history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : ''));
  const w = gcalWorkerCfg();
  if (!w) return;
  fetch(`${w.url}/gcal/exchange`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-TC-Secret': w.secret },
    body: JSON.stringify({ code, redirectUri: location.origin + location.pathname }),
  }).then((res) => res.json().then((data) => {
    if (!res.ok || !data.access_token) { flashToast(`Google連携に失敗しました（${data.error || res.status}）`); return; }
    db.settings.gcal = {
      token: data.access_token,
      exp: Date.now() + ((data.expires_in || 3600) - 60) * 1000,
      refresh: data.refresh_token || (db.settings.gcal && db.settings.gcal.refresh) || null,
      on: true,
    };
    persistLocal();
    flashToast(db.settings.gcal.refresh ? 'Googleカレンダーと連携しました（常時連携・自動更新）' : 'Googleカレンダーと連携しました');
    renderAll();
  })).catch(() => flashToast('Google連携に失敗しました（Workerを確認してね）'));
})();
function gcalDisconnect() {
  delete db.settings.gcal;
  gcalEvents = {};
  gcalFetched = {};
  persistLocal();
  renderAll();
}

async function gcalEnsureMonth(key) {
  const m = key.slice(0, 7); // 月単位でまとめて取得（通信回数を抑える）
  if (gcalFetched[m]) return;
  const token = gcalToken() || await gcalRefreshIfNeeded(); // 切れていたら自動で更新（常時連携）
  if (!token) return;
  gcalFetched[m] = 'loading';
  try {
    const [y, mo] = m.split('-').map(Number);
    const q = new URLSearchParams({
      timeMin: new Date(y, mo - 1, 1).toISOString(),
      timeMax: new Date(y, mo, 1).toISOString(),
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '250',
      fields: 'items(id,summary,start,end,location,hangoutLink)',
    });
    const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${q}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401 || res.status === 403) { // トークン切れ → 自動更新できれば静かに再取得
      db.settings.gcal.exp = 0;
      persistLocal();
      gcalFetched[m] = false;
      const fresh = await gcalRefreshIfNeeded();
      if (fresh) { gcalEnsureMonth(key); return; } // 常時連携: 更新後にもう一度
      if (ui.screen === 'settings') renderGcalCard();
      return;
    }
    const data = await res.json();
    // この月の既存データを一旦クリア（再取得時に二重登録されるのを防ぐ）
    Object.keys(gcalEvents).forEach((k) => { if (k.slice(0, 7) === m) delete gcalEvents[k]; });
    for (const it of data.items || []) {
      const sd = it.start || {};
      const ed = it.end || {};
      const dateKey = (sd.dateTime || sd.date || '').slice(0, 10);
      if (!dateKey) continue;
      (gcalEvents[dateKey] = gcalEvents[dateKey] || []).push({
        id: it.id,
        title: it.summary || '（タイトルなし）',
        time: sd.dateTime ? sd.dateTime.slice(11, 16) : '',
        timeEnd: ed.dateTime ? ed.dateTime.slice(11, 16) : null,
        place: it.location || null,
        hangoutLink: it.hangoutLink || null,
      });
    }
    gcalFetched[m] = true;
    renderAll();
  } catch (err) {
    console.warn('gcal fetch failed', err);
    gcalFetched[m] = false;
  }
}

function gcalItemsFor(key) {
  const g = db.settings.gcal;
  if (!g || g.on === false) return [];
  gcalEnsureMonth(key); // 未取得の月なら裏で取得→届いたら再描画
  return (gcalEvents[key] || [])
    .filter(e => !e.id || ![...db.tasks,...db.events].some(x => x.gcalId === e.id))
    .filter((e) => !db.events.some((l) => l.date === key && (l.time || '') === (e.time || '') && l.title === e.title))
    .map((e) => ({ kind: 'gcal', id: `g${e.id}@${key}`, ref: e, key, title: e.title, time: e.time, timeEnd: e.timeEnd || null, minutes: null, repeat: null, done: false }));
}

/* ===== 双方向書き込み（アプリの予定→Google・Meet自動発行）===== */
const TC_TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Tokyo';
function gcalCanWrite() { return Boolean(gcalToken() || (db.settings.gcal && db.settings.gcal.refresh && gcalWorkerCfg())); }

async function gcalWrite(method, path, body) {
  if (!TaskareVault.ok() || TaskareVault.needsReview()) throw Error('restore');
  const token = gcalToken() || await gcalRefreshIfNeeded(); // 切れていたら自動で更新（常時連携）
  if (!token) throw new Error('no-token');
  const res = await fetch(`https://www.googleapis.com/calendar/v3/${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 || res.status === 403) {
    if (db.settings.gcal) { db.settings.gcal.exp = 0; persistLocal(); }
    throw new Error('scope-or-expired'); // 権限不足／期限切れ → 再連携が必要
  }
  if (!res.ok) throw new Error(`gcal ${res.status}`);
  return res.status === 204 ? null : res.json();
}

function gcalEventBody(ev, key, wantMeet) {
  const dateStr = ev.date || key;
  const body = { summary: ev.title };
  if (ev.place) body.location = ev.place;
  const name = ((db.settings.senderName || db.settings.userName) || '').trim(); // 差出人名が無ければユーザー名
  const descParts = [
    (ev.attendees || []).length && name ? `${name}さんからのご案内です。` : '',
    (ev.who || []).length ? `誰と: ${ev.who.join('、')}` : '',
    ev.memo || '',
    ev.inviteNote ? `【追記】${ev.inviteNote}` : '',
  ].filter(Boolean);
  if (descParts.length) body.description = descParts.join('\n');
  if (ev.time) {
    const endT = ev.timeEnd || tgMinToStr(Math.min(1439, tgStrToMin(ev.time) + 60));
    // 終了日が入っていればそこまで。無くて終了時刻が開始より前なら日をまたいだ扱いにする（例 22:00〜01:00）
    const endDay = ev.endDate && ev.endDate > dateStr
      ? ev.endDate
      : (tgStrToMin(endT) <= tgStrToMin(ev.time) ? toKey(addDays(fromKey(dateStr), 1)) : dateStr);
    body.start = { dateTime: `${dateStr}T${ev.time}:00`, timeZone: TC_TZ };
    body.end = { dateTime: `${endDay}T${endT}:00`, timeZone: TC_TZ };
  } else {
    // 終日は「終わりの日の翌日」がGoogleの終了日。複数日（旅行など）もそのまま帯になる
    const last = ev.endDate && ev.endDate > dateStr ? ev.endDate : dateStr;
    body.start = { date: dateStr };
    body.end = { date: toKey(addDays(fromKey(last), 1)) };
  }
  if ((ev.attendees || []).length) body.attendees = ev.attendees.map((email) => ({ email }));
  if (wantMeet) body.conferenceData = { createRequest: { requestId: `tc-${Math.random().toString(36).slice(2)}`, conferenceSolutionKey: { type: 'hangoutsMeet' } } };
  return body;
}

// アプリの予定をGoogleへ反映（作成/更新）。Meet希望なら会議リンクも発行。結果をローカルに保存
async function gcalSyncEvent(ev, key, wantMeet) {
  if (ev.repeat) { flashToast('繰り返しの予定はGoogle連携の対象外です（単発の予定のみ）'); return; }
  try {
    const send = (ev.attendees || []).length ? '&sendUpdates=all' : ''; // 招待メールを送る
    const q = `?conferenceDataVersion=1${send}`;
    let out;
    if (ev.gcalId) out = await gcalWrite('PATCH', `calendars/primary/events/${ev.gcalId}${q}`, gcalEventBody(ev, key, wantMeet && !ev.hangoutLink));
    else out = await gcalWrite('POST', `calendars/primary/events${q}`, gcalEventBody(ev, key, wantMeet));
    if (out && out.id) {
      ev.gcalId = out.id;
      if (out.hangoutLink) ev.hangoutLink = out.hangoutLink;
    }
    gcalFetched = {}; // 取得キャッシュを無効化（次表示で最新を取り直す）
    persistLocal();
    renderAll();
    const invited = (ev.attendees || []).length ? '・招待メールを送信しました' : '';
    flashToast((wantMeet ? 'Googleに登録し、会議リンクを発行しました' : 'Googleカレンダーに登録しました') + invited);
  } catch (err) {
    if (String(err.message).includes('scope')) { flashToast('Googleへの書き込み権限がありません。設定から「再連携」してね'); if (ui.screen === 'settings') renderGcalCard(); }
    else flashToast('Googleへの登録に失敗しました');
  }
}
async function gcalDeleteEvent(gcalId) {
  try { await gcalWrite('DELETE', `calendars/primary/events/${gcalId}`); gcalFetched = {}; } catch (err) { /* ローカル削除は済んでいる */ }
}

function renderGcalCard() {
  const wrap = $('#gcal-body');
  if (!wrap) return;
  wrap.textContent = '';
  if (!window.TC_GCAL_CLIENT_ID) {
    wrap.append(el('p', 'hint', '準備がまだです。Google Cloud ConsoleでOAuthクライアント（ウェブアプリ）を作成し、firebase-config.js の TC_GCAL_CLIENT_ID に貼り付けると使えるようになります（無料・PRの手順参照）。'));
    return;
  }
  // redirect_uri_mismatch対策: 実際に送るリダイレクトURIをそのまま表示（コンソールにこれを登録）
  const redirectUri = location.origin + location.pathname;
  const uriRow = el('div', 'gcal-uri');
  uriRow.append(el('span', 'gcal-uri-label', 'このアプリの承認済みリダイレクトURI'));
  const codeRow = el('div', 'sh-coderow');
  codeRow.append(el('span', 'sh-code mono', redirectUri));
  const cp = el('button', 'iconbtn');
  cp.type = 'button'; cp.setAttribute('aria-label', 'コピー'); cp.innerHTML = ICONS.copy;
  cp.addEventListener('click', () => navigator.clipboard?.writeText(redirectUri).then(() => flashToast('コピーしました')).catch(() => flashToast(redirectUri)));
  codeRow.append(cp);
  uriRow.append(codeRow);
  uriRow.append(el('p', 'hint', 'エラー「redirect_uri_mismatch」が出るときは、Google Cloud Console のOAuthクライアントの「承認済みのリダイレクトURI」に、上のURIを完全一致で追加してください（承認済みのJavaScript生成元にはドメインだけを追加）。'));
  wrap.append(uriRow);

  const g = db.settings.gcal;
  if (!g) {
    const btn = el('button', 'cta', 'Googleカレンダーと連携する');
    btn.type = 'button';
    btn.addEventListener('click', gcalConnect);
    wrap.append(btn);
    return;
  }
  const row = el('div', 'sync-row');
  const always = Boolean(g.refresh && gcalWorkerCfg()); // 常時連携（自動更新）モード
  const expired = !gcalToken() && !always;
  if (!expired) {
    const review = el('button','cta ghost','未登録の予定を確認・Google側を整理');
    review.id='google-review-open';
    review.onclick=GoogleReview.open;
    wrap.append(review,el('p','hint','開始日から1〜3か月を照合。確認するだけでは追加・削除されません。'));
  }
  row.append(el('span', 'sync-email', 'Googleカレンダー'));
  row.append(el('span', `sync-state${expired ? '' : ' ok'}`, always ? '常時連携中（自動更新）' : expired ? '接続の期限切れ（再連携してね）' : '連携中'));
  wrap.append(row);
  if (expired) {
    const re = el('button', 'cta', '再連携する');
    re.type = 'button';
    re.addEventListener('click', gcalConnect);
    wrap.append(re);
  }
  if (!always && gcalWorkerCfg()) {
    const up = el('button', 'cta ghost', '常時連携に切り替える（再連携1回）');
    up.type = 'button';
    up.addEventListener('click', gcalConnect);
    wrap.append(up);
    wrap.append(el('p', 'hint', 'Workerの更新（notion-worker.jsの貼り替え＋Googleのクライアントシークレット登録）が済んでいれば、1回の再連携で以後は自動更新になります。'));
  }
  const tg = el('label', 'sync-toggle');
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.checked = g.on !== false;
  cb.addEventListener('change', () => { g.on = cb.checked; persistLocal(); renderAll(); });
  tg.append(cb, ' Googleの予定をカレンダーに表示する');
  wrap.append(tg);

  const auto = el('label', 'sync-toggle');
  const acb = document.createElement('input');
  acb.type = 'checkbox';
  acb.checked = !!db.settings.gcalAutoPush;
  acb.addEventListener('change', () => { db.settings.gcalAutoPush = acb.checked; save(); });
  auto.append(acb, ' 新しい予定・タスクを、はじめからGoogleにも登録する');
  wrap.append(auto);
  wrap.append(el('p', 'hint', '追加画面の「これをGoogleカレンダーにも登録する」が最初からオンになります（1件ずつオフにもできます）。くりかえしの予定・タスクは対象外です。'));

  const out = el('button', 'cta ghost', '連携を解除');
  out.type = 'button';
  out.addEventListener('click', gcalDisconnect);
  wrap.append(out);
}

/* ========== v9: クラウド同期（Firebase Phase A — ログイン＋自分のデータのバックアップ/復元） ========== */

const SYNC_KEYS_ARR = ['tasks', 'events', 'routines', 'calendars', 'boards', 'boardItems', 'sharedJoined', 'people', 'anniversaries', 'annivFolders', 'colorRules', 'packages', 'originNotes'];
const SYNC_KEYS_OBJ = ['notes', 'goals', 'sleep', 'periodNotes', 'dayLogs', 'peopleProfiles'];
const SH_PREFIX = 's:'; // 共有カレンダー所属の calendarId は 's:招待コード'
function isSharedCal(id) { return typeof id === 'string' && id.startsWith(SH_PREFIX); }
let fbReady = false;
let fbUser = null;
let fbPushTimer = null;
let syncStatus = 'off'; // off | loading | synced | error | offline
let syncErrCode = ''; // 直近の同期エラーコード（原因の切り分け用に画面に出す）
function fbErrCode(err) { return (err && (err.code || err.message)) || 'unknown'; }

function setSyncStatus(st) {
  syncStatus = st;
  if (ui.screen === 'settings') renderSyncCard();
}
function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) { resolve(); return; }
    const sc = document.createElement('script');
    sc.src = src;
    sc.onload = resolve;
    sc.onerror = () => reject(new Error(`load failed: ${src}`));
    document.head.append(sc);
  });
}
let firebaseLoading;
function ensureFirebase() {
  if (!firebaseLoading) firebaseLoading = startFirebase().catch(err => { firebaseLoading = null; throw err; });
  return firebaseLoading;
}
async function startFirebase() { // SDKは必要になった時だけ読み込む（同梱・CDN不使用）
  if (fbReady) return true;
  if (!window.TC_FIREBASE_CONFIG) return false;
  await loadScriptOnce('vendor/firebase-app-compat.js?v=29');
  await loadScriptOnce('vendor/firebase-auth-compat.js?v=29');
  await loadScriptOnce('vendor/firebase-firestore-compat.js?v=29');
  window.firebase.initializeApp(window.TC_FIREBASE_CONFIG);
  fbReady = true;
  // リダイレクト方式ログインの戻りを回収（失敗理由もここで分かる）
  window.firebase.auth().getRedirectResult().catch((err) => {
    console.warn('redirect login failed', err);
    setSyncStatus('error');
    flashToast(`ログインできませんでした（${(err && err.code) || 'unknown'}）`);
  });
  window.firebase.auth().onAuthStateChanged((user) => {
    TaskareVault.stop();
    shUnlistenAll();
    fbUser = user;
    window.TaskareBuddy?.controller?.identity();
    if (user) {
      if (!TaskareVault.validOwner(user.uid,user.email)) {
        setSyncStatus('error');
        flashToast('別のアカウントです。元のアカウントでログインしてください');
        fbUser = null;
        window.firebase.auth().signOut().catch(()=>{});
        return;
      }
      preparePersonalSync(user);
      db.settings.syncUser = { email: user.email || '' };
      if (!persistLocal()) return;
      if (TaskareVault.enabled()) TaskareVault.sync();
      if (!TaskareVault.needsReview()) shListenAll();
    } else {
      setSyncStatus('off');
    }
    if (ui.screen === 'settings') { renderSyncCard(); renderSharedCard(); }
  });
  return true;
}
function userDocRef() { return window.firebase.firestore().collection('users').doc(fbUser.uid); }

async function redirectLogin(provider) {
  sessionStorage.setItem('taskare-redirect-login','1');
  try { await window.firebase.auth().signInWithRedirect(provider); }
  catch (error) { sessionStorage.removeItem('taskare-redirect-login'); throw error; }
}
async function cloudLogin() {
  try {
    setSyncStatus('loading');
    if (!navigator.onLine) { setSyncStatus('offline'); flashToast('オフラインです。電波のある場所でお試しを'); return; }
    if (!(await ensureFirebase())) { setSyncStatus('error'); return; }
    const provider = new window.firebase.auth.GoogleAuthProvider();
    // ホーム画面から開いたPWA（standalone）はポップアップが開けないことが多い → 最初からリダイレクト方式
    const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (standalone) { await redirectLogin(provider); return; }
    await window.firebase.auth().signInWithPopup(provider);
  } catch (err) {
    const code = (err && err.code) || '';
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment' || code === 'auth/cancelled-popup-request') {
      try { await redirectLogin(new window.firebase.auth.GoogleAuthProvider()); return; } catch (e2) { err = e2; }
    }
    console.warn('login failed', err);
    setSyncStatus('error');
    flashToast(`ログインできませんでした（${(err && err.code) || '設定を確認してね'}）`);
  }
}
/* メールアドレス＋パスワードの新規登録／ログイン（Googleが使えない環境でもOK・承認済みドメイン設定が不要） */
function emailAuthMsg(err) {
  const c = (err && err.code) || '';
  if (c === 'auth/email-already-in-use') return 'このメールアドレスは登録済みです。「ログイン」を押してね';
  if (c === 'auth/invalid-email') return 'メールアドレスの形式が正しくないみたい';
  if (c === 'auth/weak-password' || c === 'auth/missing-password') return 'パスワードは6文字以上で入力してね';
  if (c === 'auth/invalid-credential' || c === 'auth/wrong-password' || c === 'auth/user-not-found') return 'メールアドレスかパスワードが違います';
  if (c === 'auth/too-many-requests') return '試行回数が多すぎます。少し待ってからどうぞ';
  if (c === 'auth/operation-not-allowed') return 'メール/パスワードのログインがFirebase側で無効です（コンソールで有効化）';
  if (c === 'auth/network-request-failed') return '通信に失敗しました。電波を確認してね';
  return `うまくいきませんでした（${c || 'unknown'}）`;
}
async function cloudEmailAuth(mode) {
  const email = $('#sy-email').value.trim();
  const pass = $('#sy-pass').value;
  if (!email || !pass) { flashToast('メールアドレスとパスワードを入力してね'); return; }
  try {
    setSyncStatus('loading');
    if (!navigator.onLine) { setSyncStatus('offline'); flashToast('オフラインです。電波のある場所でお試しを'); return; }
    if (!(await ensureFirebase())) { setSyncStatus('error'); return; }
    if (mode === 'signup') {
      await window.firebase.auth().createUserWithEmailAndPassword(email, pass);
      flashToast('アカウントを作成してログインしました');
    } else {
      await window.firebase.auth().signInWithEmailAndPassword(email, pass);
    }
  } catch (err) {
    console.warn('email auth failed', err);
    setSyncStatus('error');
    flashToast(emailAuthMsg(err));
  }
}
async function cloudResetPass() {
  const email = $('#sy-email').value.trim();
  if (!email) { flashToast('先にメールアドレスを入力してね'); return; }
  try {
    if (!(await ensureFirebase())) return;
    await window.firebase.auth().sendPasswordResetEmail(email);
    flashToast('再設定メールを送りました。受信箱を確認してね');
  } catch (err) { flashToast(emailAuthMsg(err)); }
}

async function cloudLogout() {
  TaskareVault.stop();
  try { if (fbReady) await window.firebase.auth().signOut(); } catch (err) { /* ローカルは無事 */ }
  shUnlistenAll();
  fbUser = null;
  delete db.settings.syncUser;
  db.settings.lastSyncAt = null;
  persistLocal();
  setSyncStatus('off');
  renderAll();
}

function scheduleCloudPush() { TaskareVault.schedule(); }

function preparePersonalSync(user) {
  if (TaskareVault.linked(user.uid) || db.settings.syncUser) return;
  db.settings.syncEnabled = false;
}

function renderSyncCard() {
  const wrap = $('#sync-body');
  if (!wrap) return;
  wrap.textContent = '';
  if (db.settings.syncUser && fbUser) {
    const row = el('div', 'sync-row');
    row.append(el('span', 'sync-email', db.settings.syncUser.email || 'ログイン中'));
    const syncOn = db.settings.syncEnabled !== false;
    const st = el('span', `sync-state${syncStatus === 'synced' ? ' ok' : syncStatus === 'error' ? ' err' : ''}`);
    st.textContent = TaskareVault.describe();
    row.append(st);
    wrap.append(row);
    if (!syncOn) wrap.append(el('p','hint','現在、記録と家計簿の同期は停止中です。すでに同期した内容はクラウドに残ります。同期すると日記やプロフィールもクラウドに保存され、読み取り権限のある管理者が閲覧できます。共有・外部連携は別設定です。'));
    TaskareVault.panel(wrap);
    // 同期する・しないの切替（ログインしたままでもオフにできる）
    const tg = el('label', 'sync-toggle');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = syncOn;
    cb.addEventListener('change', () => {
      if (cb.checked && !confirm('日記・プロフィール・家計簿などを同期しますか？ クラウドの読み取り権限を持つ管理者が内容を閲覧できます。初回は次の画面で比較してから確定します。')) {
        cb.checked = false;
        return;
      }
      TaskareVault.stop();
      db.settings.syncEnabled = cb.checked;
      if (!TaskareVault.toggle(cb.checked)) {
        db.settings.syncEnabled = syncOn;
        cb.checked = syncOn;
        return;
      }
      if (cb.checked) TaskareVault.sync(true); else setSyncStatus('off');
      renderSyncCard();
    });
    tg.append(cb, ' 記録と家計簿を同期する');
    wrap.append(tg);
    const out = el('button', 'cta ghost', 'ログアウト');
    out.type = 'button';
    out.addEventListener('click', cloudLogout);
    wrap.append(out);
  } else {
    const btn = el('button', 'cta', 'Googleでログイン');
    btn.type = 'button';
    btn.addEventListener('click', cloudLogin);
    wrap.append(btn);
    wrap.append(el('p', 'sync-or', 'または、メールアドレスで'));
    const email = document.createElement('input');
    email.type = 'email'; email.id = 'sy-email'; email.placeholder = 'メールアドレス'; email.autocomplete = 'email';
    const pass = document.createElement('input');
    pass.type = 'password'; pass.id = 'sy-pass'; pass.placeholder = 'パスワード（6文字以上）'; pass.autocomplete = 'current-password';
    wrap.append(email, pass);
    const row = el('div', 'sync-btnrow');
    const loginB = el('button', 'cta ghost', 'ログイン');
    loginB.type = 'button';
    loginB.addEventListener('click', () => cloudEmailAuth('login'));
    const signupB = el('button', 'cta ghost', '新規登録');
    signupB.type = 'button';
    signupB.addEventListener('click', () => cloudEmailAuth('signup'));
    row.append(loginB, signupB);
    wrap.append(row);
    const reset = el('button', 'sync-reset', 'パスワードを忘れたとき');
    reset.type = 'button';
    reset.addEventListener('click', cloudResetPass);
    wrap.append(reset);
  }
}

// 以前ログインしていたら起動時に静かに再接続（オフラインならスキップ）
function returningFromLogin() {
  try {
    const redirect = sessionStorage.getItem('taskare-redirect-login');
    sessionStorage.removeItem('taskare-redirect-login');
    return redirect === '1';
  } catch { return false; }
}
if ((returningFromLogin() || (db.settings.syncUser && !TaskareVault.needsReview())) && navigator.onLine && TaskareVault.ok()) {
  ensureFirebase().catch(() => setSyncStatus('error'));
}
window.addEventListener('online', () => {
  if (db.settings.syncUser && db.settings.syncEnabled!==false && !fbReady && !TaskareVault.needsReview() && TaskareVault.ok()) {
    ensureFirebase().catch(()=>setSyncStatus('error'));
  }
});

/* ========== v10: 共有カレンダー（Firebase Phase B）==========
   Firestoreの shared/{招待コード} 1ドキュメント = 1共有カレンダー。
   項目はローカルでは db.tasks / db.events に calendarId='s:コード' で入るので、
   チェック・スワイプ・チップ・色などの既存機能がそのまま使える。
   db.sharedJoined（参加コード一覧）は自分のクラウドにも同期、
   db.sharedCache（タイトル・色・権限などの控え）はこの端末のみ。 */

let shPushTimer = null;
const shUnsubs = {}; // code -> onSnapshot解除関数
const shSnap = {};   // code -> 最後に送受信した項目のJSON（差分がない書き込みを抑止）

function shDocRef(code) { return window.firebase.firestore().collection('shared').doc(code); }
function shNewCode() { // 招待コード8桁（紛らわしい I/O/0/1 は使わない）
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const buf = new Uint8Array(8);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => chars[b % chars.length]).join('');
}
function shRole(code) {
  const c = db.sharedCache[code];
  return c ? c.role : null; // 'owner' | 'editor' | 'viewer'
}
/* 編集をブロックすべきなら toast を出して true を返す（個人カレンダーは常に false） */
function sharedBlocked(calId) {
  if (!isSharedCal(calId)) return false;
  if (!fbUser) { flashToast('共有カレンダーの編集にはログインが必要です'); return true; }
  const role = shRole(calId.slice(SH_PREFIX.length));
  if (role === 'owner' || role === 'editor') return false;
  flashToast('このカレンダーは閲覧専用です');
  return true;
}

/* ===== 共有カレンダーの予定を、自分のカレンダーにも「控え」として残す =====
   設定ONのあいだ、共有の予定・タスクを自分のカレンダー(c-default)へ自動コピーする。
   共有に参加しているあいだ控えは隠しておき（＝二重表示しない）、共有が削除/退出で無くなった
   時点で自動的に自分の予定として現れる。 */
// 写真・スタンプ・コメントは共有カレンダー側の持ち物なので控えには写さない（写真は共有と一緒に消える）
const MIRROR_SKIP = new Set(['id', 'calendarId', 'by', 'mirrorOf', 'mirrorCode', 'gcalId', 'pushGoogle', 'photos', 'stamps', 'comments']);
function isHiddenMirror(x) { // 元の共有カレンダーがまだ手元にある控え＝隠す
  return Boolean(x && x.mirrorCode) && db.sharedJoined.includes(x.mirrorCode);
}
function syncSharedMirrors(onlyCode) {
  const codes = onlyCode ? [onlyCode] : db.sharedJoined;
  if (!codes.length) return;
  for (const key of ['tasks', 'events']) {
    const arr = db[key];
    const byMirror = new Map(arr.filter((x) => x.mirrorOf).map((x) => [x.mirrorOf, x]));
    const liveIds = new Set();
    for (const code of codes) {
      const calId = SH_PREFIX + code;
      for (const src of arr.filter((x) => x.calendarId === calId)) {
        liveIds.add(src.id);
        let m = byMirror.get(src.id);
        if (!m) { // 新しく控えを作る
          m = { id: newId(key === 'tasks' ? 't' : 'e'), calendarId: 'c-default', mirrorOf: src.id, mirrorCode: code, createdAt: Date.now() };
          arr.push(m);
        }
        m.mirrorCode = code;
        for (const k of Object.keys(m)) { if (!MIRROR_SKIP.has(k) && !(k in src)) delete m[k]; } // 消えた項目を落とす
        for (const [k, v] of Object.entries(src)) { if (!MIRROR_SKIP.has(k)) m[k] = v; }
      }
    }
    // 参加中の共有から消えた予定の控えは、その共有ぶんだけ掃除する
    db[key] = arr.filter((x) => !(x.mirrorOf && codes.includes(x.mirrorCode) && !liveIds.has(x.mirrorOf)));
  }
}

/* ===== メモ・日記・詳細の公開範囲（共有カレンダーのとき） =====
   'open'    … 共有して、お互い見える・書ける（これまでどおり）
   'locked'  … 共有して見えるが、書けるのは入れた本人だけ
   'private' … 相手には送らない（自分だけ）
   予定ごとの指定（notePriv）が無ければ、設定の既定（notePrivDefault）を使う。 */
const NOTE_FIELDS = ['memo', 'diary', 'memoDates', 'diaryDates', 'subs'];
function notePrivOf(x) {
  return (x && x.notePriv) || db.settings.notePrivDefault || 'open';
}
// メモ・日記・詳細をこの人が書き換えられるか（'locked' は入れた本人だけ）
function canEditNotes(x) {
  if (!x || !isSharedCal(x.calendarId)) return true;
  if (notePrivOf(x) !== 'locked') return true;
  return !x.by || Boolean(fbUser && x.by === fbUser.uid);
}

function shItemsFor(code) { // 共有ドキュメントに入れる形（calendarIdは持たせない）
  const calId = SH_PREFIX + code;
  const strip = (x) => {
    const y = { ...x };
    delete y.calendarId;
    if (notePrivOf(x) === 'private') for (const f of NOTE_FIELDS) delete y[f]; // 「共有しない」ぶんは送らない
    return y;
  };
  return {
    tasks: db.tasks.filter((t) => t.calendarId === calId).map(strip),
    events: db.events.filter((e) => e.calendarId === calId).map(strip),
  };
}

function sharedSignature(data) {
  return JSON.stringify([data.tasks || [], data.events || []], (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map(k => [k,v[k]])) : v);
}
async function acceptSharedSnapshot(code, data, current) {
  if (!current() || !TaskareVault.ok() || TaskareVault.needsReview()) return;
  if (!Array.isArray(data.tasks) || !Array.isArray(data.events)) throw Error('invalid shared data');
  const local = shItemsFor(code);
  const before = sharedSignature(local);
  const incoming = sharedSignature(data);
  const prior = shSnap[code];
  if (before !== incoming && (local.tasks.length || local.events.length || prior)) {
    if (prior === incoming) {
      const cache = db.sharedCache[code];
      if (cache) {
        cache.members = data.members || {};
        cache.role = data.ownerUid === myUid() ? 'owner' : data.members?.[myUid()]?.role || 'viewer';
        persistLocal();
        renderAll();
      }
      return;
    }
    await TaskareVault.protect('shared');
    if (!current() || sharedSignature(shItemsFor(code)) !== before || prior !== shSnap[code]) return;
    if ((!prior || before !== prior) && !confirm('端末と共有カレンダーの記録が異なります。端末の控えを保存しました。共有側の内容を表示しますか？ キャンセルすると送信を停止します。')) {
      delete shSnap[code];
      shUnsubs[code]?.();
      delete shUnsubs[code];
      flashToast('共有の同期を停止しました。再読み込みの前にバックアップを保存してください');
      return;
    }
  }
  shApplyRemote(code, data);
}
function shApplyRemote(code, data) {
  const isOwner = fbUser && data.ownerUid === fbUser.uid;
  const me = fbUser && (data.members || {})[fbUser.uid];
  // 過去に保存されていたメールアドレスは使わないので、オーナーが開いたら削除しておく（プライバシー）
  if (isOwner && Object.prototype.hasOwnProperty.call(data, 'ownerEmail')) {
    try { shDocRef(code).update({ ownerEmail: window.firebase.firestore.FieldValue.delete() }); } catch (e) { /* 次回でよい */ }
  }
  if (fbUser && !isOwner && !me) { // オーナーに共有を解除された
    shLeaveLocal(code);
    flashToast(`「${data.title || code}」の共有が解除されました`);
    renderAll();
    return;
  }
  db.sharedCache[code] = {
    title: data.title || '', color: data.color || 'blue', ownerUid: data.ownerUid,
    members: data.members || {}, role: isOwner ? 'owner' : (me ? me.role : 'viewer'),
    updatedAt: data.updatedAt || 0,
    kind: data.kind === 'memory' ? 'memory' : 'plan', // 'plan'=予定を合わせる／'memory'=思い出をためる
  };
  const calId = SH_PREFIX + code;
  // 「共有しない」にしたメモ・日記は相手に送っていないので、受信データで消えないよう手元の内容を戻す
  const keepLocal = new Map();
  for (const x of [...db.tasks, ...db.events]) {
    if (x.calendarId === calId && notePrivOf(x) === 'private') keepLocal.set(x.id, x);
  }
  const tag = (x) => {
    const y = { ...x, calendarId: calId };
    const mine = keepLocal.get(x.id);
    if (mine) for (const f of NOTE_FIELDS) { if (mine[f] !== undefined) y[f] = mine[f]; }
    return y;
  };
  db.tasks = db.tasks.filter((t) => t.calendarId !== calId).concat((data.tasks || []).map(tag));
  db.events = db.events.filter((e) => e.calendarId !== calId).concat((data.events || []).map(tag));
  shSnap[code] = sharedSignature(data);
  if (db.settings.mirrorShared) syncSharedMirrors(code); // 相手の変更も控えに反映
  persistLocal(); // save()にしない（クラウド押し上げのループを避ける）
  renderAll();
}

function shListen(code) {
  if (shUnsubs[code] || !fbReady || !fbUser) return;
  const uid = myUid();
  let serial = 0;
  const unsubscribe = shDocRef(code).onSnapshot({includeMetadataChanges:true}, (snap) => {
    if (snap.metadata?.fromCache || snap.metadata?.hasPendingWrites) return;
    const ticket = ++serial;
    const current = () => uid === myUid() && ticket === serial && shUnsubs[code] === unsubscribe && db.sharedJoined.includes(code);
    if (!snap.exists) {
      delete shSnap[code];
      flashToast('共有先を確認できません。端末の記録を残して送信を停止しました');
      return;
    }
    acceptSharedSnapshot(code,snap.data(),current).catch(() => {
      if (!current()) return;
      delete shSnap[code];
      flashToast('安全に控えを作れないため、共有の更新を保留しました');
    });
  }, (err) => {
    delete shUnsubs[code];
    delete shSnap[code];
    if (err.code === 'permission-denied') {
      if (db.sharedCache[code]) db.sharedCache[code].role = 'viewer';
      flashToast('共有へのアクセスが停止しました。端末の控えは残っています');
    }
  });
  shUnsubs[code] = unsubscribe;
}
function shListenAll() { db.sharedJoined.forEach(shListen); }
function shUnlistenAll() {
  Object.keys(shUnsubs).forEach((code) => { shUnsubs[code](); delete shUnsubs[code]; });
}

/* この端末から外す（ドキュメントは触らない） */
/* 共有をやめる前に「予定を自分のカレンダーに残すか」を確認して、残すなら控えを作っておく。
   控えは共有から抜けた瞬間に自分の予定として見えるようになる（isHiddenMirror）。 */
function askKeepSharedCopy(code) {
  const calId = SH_PREFIX + code;
  const n = db.tasks.filter((t) => t.calendarId === calId).length + db.events.filter((e) => e.calendarId === calId).length;
  if (!n) return;
  const title = (db.sharedCache[code] || {}).title || code;
  if (window.confirm(`「${title}」の予定・タスク${n}件を、自分のカレンダーに残しますか？\n\n[OK]残す（自分の予定としてコピー）／[キャンセル]残さない`)) {
    syncSharedMirrors(code); // 設定OFFでもこのときだけ控えを作る
  }
}

function shLeaveLocal(code) {
  if (shUnsubs[code]) { shUnsubs[code](); delete shUnsubs[code]; }
  db.sharedJoined = db.sharedJoined.filter((c) => c !== code);
  delete db.sharedCache[code];
  const calId = SH_PREFIX + code;
  db.tasks = db.tasks.filter((t) => t.calendarId !== calId);
  db.events = db.events.filter((e) => e.calendarId !== calId);
  if (Array.isArray(db.settings.calendarFilter)) db.settings.calendarFilter = 'all';
  save(); // sharedJoinedの変更を自分のクラウドにも反映
}

async function shPush(code) {
  const c = db.sharedCache[code];
  if (!fbReady || !fbUser || !c || c.role === 'viewer') return;
  const { tasks, events } = shItemsFor(code);
  const j = sharedSignature({tasks, events});
  if (!shSnap[code] || shSnap[code] === j) return; // 変わっていなければ書かない（無料枠にやさしく）
  const updatedAt = Date.now();
  const ref = shDocRef(code);
  const prior = shSnap[code];
  const uid = myUid();
  await window.firebase.firestore().runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists || uid !== myUid() || db.sharedCache[code] !== c ||
        prior !== shSnap[code] || sharedSignature(snap.data()) !== prior ||
        sharedSignature(shItemsFor(code)) !== j || !TaskareVault.ok() || TaskareVault.needsReview()) throw Error('shared changed');
    tx.update(ref,{ tasks, events, updatedAt });
  });
  if (uid !== myUid() || db.sharedCache[code] !== c || shSnap[code] !== prior) return;
  shSnap[code] = j;
  c.updatedAt = updatedAt;
  persistLocal();
}
function scheduleSharedPush() {
  if (!fbUser || !db.sharedJoined.length) return;
  clearTimeout(shPushTimer);
  shPushTimer = setTimeout(() => {
    if (TaskareVault.needsReview() || !TaskareVault.ok()) return;
    db.sharedJoined.forEach((code) => shPush(code).catch((err) => console.warn('shared push failed', err?.code)));
  }, 3000);
}

async function shCreate(title, kind = 'plan') {
  if (!navigator.onLine) { flashToast('オフラインです'); return; }
  if (!(await ensureFirebase()) || !fbUser) { flashToast('先にGoogleでログインしてね'); return; }
  const code = shNewCode();
  const mem = kind === 'memory';
  const data = { title, color: mem ? 'pink' : 'blue', kind: mem ? 'memory' : 'plan', ownerUid: fbUser.uid, members: {}, updatedAt: Date.now(), tasks: [], events: [] };
  try {
    await shDocRef(code).set(data);
    db.sharedJoined.push(code);
    // 種類・権限の控えを先に置く（onSnapshotを待たずに「思い出」タブへ入れるように）
    db.sharedCache[code] = { title, color: data.color, kind: data.kind, ownerUid: fbUser.uid, members: {}, role: 'owner', updatedAt: data.updatedAt };
    save();
    shListen(code);
    flashToast(`「${title}」を作成しました。参加IDを登録してから招待してね`);
    if (mem) setScreen('memories'); else renderAll();
  } catch (err) { console.warn(err); flashToast('作成できませんでした'); }
}

async function shJoin(codeRaw) {
  const code = (codeRaw || '').trim().toUpperCase();
  if (!code) return;
  if (db.sharedJoined.includes(code)) {
    if (!shUnsubs[code] && fbUser && navigator.onLine) {
      shListen(code);
      flashToast('共有の権限と記録を再確認します');
    } else flashToast('参加済みです');
    return;
  }
  if (!navigator.onLine) { flashToast('オフラインです'); return; }
  if (!(await ensureFirebase()) || !fbUser) { flashToast('先にGoogleでログインしてね'); return; }
  try {
    const snap = await shDocRef(code).get({source:'server'});
    if (!snap.exists) { flashToast('その招待コードは見つかりませんでした'); return; }
    const data = snap.data();
    if (data.ownerUid !== fbUser.uid && !(data.members || {})[fbUser.uid]) {
      flashToast('先にオーナーに参加IDを登録してもらってください');
      return;
    }
    db.sharedJoined.push(code);
    save();
    shListen(code);
    flashToast(`「${data.title}」に参加しました`);
    renderAll();
  } catch (err) { console.warn(err); flashToast('参加IDの登録と招待コードを確認してください'); }
}

/* オーナー: メンバーの権限変更（editor/viewer）・解除（null） */
async function shSetRole(code, uid, role) {
  const c = db.sharedCache[code];
  if (!c || c.role !== 'owner') return;
  try {
    const FV = window.firebase.firestore.FieldValue;
    await shDocRef(code).update({ [`members.${uid}`]: role ? { ...(c.members[uid] || {}), role } : FV.delete() });
    flashToast(role ? '権限を変更しました' : '共有を解除しました');
  } catch (err) { console.warn(err); flashToast('変更できませんでした'); }
}
async function shDelete(code) {
  const c = db.sharedCache[code];
  if (!c || c.role !== 'owner') return;
  const title = c.title || code;
  askKeepSharedCopy(code);
  try {
    if (shUnsubs[code]) { shUnsubs[code](); delete shUnsubs[code]; }
    await memDeleteAllPhotos(code); // 写真は別ドキュメントなので、消し忘れて容量を食わないよう先に片づける
    await shDocRef(code).delete();
    shLeaveLocal(code);
    flashToast(`「${title}」を削除しました`);
    renderAll();
  } catch (err) { console.warn(err); flashToast('削除できませんでした'); }
}
async function shLeave(code) {
  const c = db.sharedCache[code];
  askKeepSharedCopy(code);
  try {
    if (fbUser && c && c.role !== 'owner') {
      await shDocRef(code).update({ [`members.${fbUser.uid}`]: window.firebase.firestore.FieldValue.delete() });
    }
  } catch (err) { /* 外れられなくてもローカルからは退出する */ }
  shLeaveLocal(code);
  flashToast('退出しました');
  renderAll();
}

const ROLE_LABEL = { owner: 'オーナー', editor: '編集可', viewer: '閲覧専用' };

function showMemberId(wrap) {
  const uid = myUid();
  if (!uid) return;
  const copy = el('button','cta ghost','自分の参加IDをコピー');
  copy.type = 'button';
  copy.onclick = async () => {
    try { await navigator.clipboard.writeText(uid); flashToast('参加IDをコピーしました'); }
    catch { prompt('この参加IDをコピーしてください',uid); }
  };
  wrap.append(copy,el('p','hint','参加IDはアカウント固有です。信頼できるオーナーだけに伝えてください。'));
}
function memberInvite(code) {
  const button = el('button','cta ghost','参加IDで招待する');
  button.type = 'button';
  button.onclick = async () => {
    const uid = (prompt('相手から受け取った参加IDを貼り付けてください') || '').trim();
    if (!uid) return;
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid) || uid === myUid()) return flashToast('相手の参加IDを確認してください');
    if (!confirm('参加ID ' + uid + ' に、このカレンダーの過去の記録と写真を含む閲覧を許可しますか？')) return;
    const ref = shDocRef(code);
    try {
      await window.firebase.firestore().runTransaction(async tx => {
        const doc = (await tx.get(ref)).data();
        if (!doc || !myUid() || doc.ownerUid !== myUid() || Object.hasOwn(doc.members,uid)) throw Error('membership');
        tx.update(ref,new window.firebase.firestore.FieldPath('members',uid),{role:'viewer'});
      });
      flashToast('閲覧を許可しました。相手に招待コードを伝えてください');
    } catch { flashToast('登録済みの参加IDか、接続と権限を確認してください'); }
  };
  return button;
}
function renderSharedCard() {
  const wrap = $('#shared-body');
  if (!wrap) return;
  wrap.textContent = '';
  if (!db.settings.syncUser) {
    wrap.append(el('p', 'hint', '上の「アカウントと同期」からGoogleでログインすると使えます。'));
    return;
  }
  showMemberId(wrap);
  const dark = effectiveDark();
  for (const code of db.sharedJoined) {
    if (isMemCode(code)) continue; // 思い出シェアカレンダーは専用のカードで管理する
    const c = db.sharedCache[code] || { title: code, color: 'blue', role: 'viewer', members: {} };
    const row = el('div', 'sh-cal');
    const head = el('div', 'sh-head');
    const dot = el('span', 'ccdot');
    dot.style.background = (ACCENTS[c.color] || ACCENTS.blue)[dark ? 'dark' : 'light'];
    head.append(dot, el('strong', '', c.title || code), el('span', 'sh-role', ROLE_LABEL[c.role] || ''));
    row.append(head);
    const codeRow = el('div', 'sh-coderow');
    codeRow.append(el('span', 'sh-code mono', code));
    const cp = el('button', 'iconbtn');
    cp.type = 'button'; cp.setAttribute('aria-label', '招待コードをコピー'); cp.innerHTML = ICONS.copy;
    cp.addEventListener('click', () => {
      navigator.clipboard?.writeText(code).then(() => flashToast('招待コードをコピーしました')).catch(() => flashToast(`招待コード: ${code}`));
    });
    codeRow.append(cp);
    row.append(codeRow);
    if (c.role === 'owner') {
      const members = Object.entries(c.members || {});
      row.append(memberInvite(code));
      for (const [uid, m] of members) {
        const mr = el('div', 'sh-member');
        mr.append(el('span', 'sh-email', m.email || '参加ID …' + uid.slice(-8)));
        const sel = document.createElement('select');
        for (const [v, label] of [['editor', '編集可'], ['viewer', '閲覧専用'], ['remove', '解除（非表示）']]) {
          const o = document.createElement('option');
          o.value = v; o.textContent = label;
          sel.append(o);
        }
        sel.value = m.role === 'viewer' ? 'viewer' : 'editor';
        sel.addEventListener('change', () => shSetRole(code, uid, sel.value === 'remove' ? null : sel.value));
        mr.append(sel);
        row.append(mr);
      }
      const delBtn = el('button', 'cta ghost danger', 'この共有カレンダーを削除');
      delBtn.type = 'button';
      delBtn.addEventListener('click', () => shDelete(code));
      row.append(delBtn);
    } else {
      const leaveBtn = el('button', 'cta ghost', '退出する');
      leaveBtn.type = 'button';
      leaveBtn.addEventListener('click', () => shLeave(code));
      row.append(leaveBtn);
    }
    wrap.append(row);
  }
  // 作成・参加フォーム
  const mkForm = (ph, btnLabel, maxLen, onGo) => {
    const fr = el('div', 'sh-form');
    const input = document.createElement('input');
    input.type = 'text'; input.placeholder = ph; input.maxLength = maxLen;
    const go = el('button', 'cta ghost', btnLabel);
    go.type = 'button';
    go.addEventListener('click', () => { const v = input.value.trim(); if (v) { onGo(v); input.value = ''; } });
    fr.append(input, go);
    return fr;
  };
  wrap.append(mkForm('新しい共有カレンダー名', '作成', 20, (v) => shCreate(v, 'plan')));
  wrap.append(mkForm('招待コードで参加', '参加', 8, shJoin));
}


/* ========== v87: 思い出シェアカレンダー ==========
   仲間・家族・仕事仲間と「終わったこと」を持ち寄るための共有カレンダー。
   ・種類は共有ドキュメントの kind ('plan' | 'memory')。'memory' はふだんの
     「日・週・時間・月・年」には出さず、専用の「思い出」タブだけに出す
     （端末ごとの設定 memShowInCal でカレンダーにも出せる）。
   ・スタンプ／ひとことコメント／セット記録（既存の「詳細」を流用）は
     予定そのものに持たせるので、既存の共有のしくみでそのまま同期される。
   ・写真は共有ドキュメントとは別に shared/{code}/photos/{写真ID} へ1枚1件で保存する。
     本体ドキュメントは変更のたびに丸ごと書き換えるので、そこに写真を入れると
     1MiBの上限と書き込み量をすぐ食いつぶしてしまうため。
     Cloud Storage ではなく Firestore に入れているのは、無料枠（Sparkプラン）だけで
     動かすため＝予期しない課金が起きないようにするため。
     容量を守るために「1件あたり4枚」「1カレンダー100枚」「長辺1280px・1枚240KBまで」に
     圧縮＆制限している（100枚でも約24MB。無料枠の保存容量1GiBに対して十分に小さい）。
   ・一度読んだ写真は端末のIndexedDBに残すので、2回目以降は通信も読み取り回数も使わない。 */

const MEM_MAX_PER_ITEM = 4;      // 1つの思い出につき写真4枚まで（「ベストを濃く残す」方針）
const MEM_MAX_PER_CAL = 100;     // 1つの思い出カレンダーにつき写真100枚まで
const MEM_PHOTO_BYTES = 240 * 1024; // 1枚の上限（圧縮後）
const MEM_PHOTO_EDGE = 1280;     // 長辺
const MEM_STAMPS = ['❤️', '🔥', '😂', '🥹', '👏', '🎉', '🍻', '📸'];
const MEM_COMMENT_MAX = 30;      // 1つの思い出につきコメント30件まで

function isMemCode(code) { return (db.sharedCache[code] || {}).kind === 'memory'; }
function memCodes() { return db.sharedJoined.filter(isMemCode); }
function isMemoryCal(calId) { return isSharedCal(calId) && isMemCode(calId.slice(SH_PREFIX.length)); }
function memShownInCal(code) { return Boolean((db.settings.memShowInCal || {})[code]); }
/* ふだんの画面（日・週・時間・月・年）から隠すべきか */
function memHiddenHere(x) {
  const calId = x && x.calendarId;
  if (!isMemoryCal(calId)) return false;
  return !memShownInCal(calId.slice(SH_PREFIX.length));
}
function memCodeOf(x) {
  const calId = x && x.calendarId;
  return isMemoryCal(calId) ? calId.slice(SH_PREFIX.length) : null;
}
function memCanEdit(code) {
  const role = shRole(code);
  return Boolean(myUid()) && (role === 'owner' || role === 'editor');
}
/* 表示名（スタンプ・コメントの「だれが」）。設定の名前 → メール → 「メンバー」 */
function myUid() { return (fbUser && fbUser.uid) || null; }
function myDisplayName() {
  return (db.settings.userName || '').trim()
    || ((fbUser && fbUser.displayName) || '').trim()
    || ((fbUser && fbUser.email) || '').split('@')[0]
    || 'わたし';
}

/* ===== 写真の置き場所 ===== */

function memPhotoCol(code) { return shDocRef(code).collection('photos'); }
function memPhotoItems(code) { // その思い出カレンダーの予定・タスク（写真の持ち主）
  const calId = SH_PREFIX + code;
  return [...db.tasks, ...db.events].filter((x) => x.calendarId === calId);
}
function memPhotosOf(code) { return memPhotoItems(code).flatMap((x) => x.photos || []); }
function memPhotoCount(code) { return memPhotosOf(code).length; }
function memPhotoBytes(code) { return memPhotosOf(code).reduce((n, p) => n + (p.b || 0), 0); }
function fmtBytes(n) {
  if (!n) return '0KB';
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)}MB` : `${Math.round(n / 1024)}KB`;
}

/* 長辺1280pxのJPEGへ。上限バイトに収まるまで画質を落とす（無料枠を守るため） */
function memShrink(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = async () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, MEM_PHOTO_EDGE / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(img.width * scale));
      cv.height = Math.max(1, Math.round(img.height * scale));
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      const enc = (q) => new Promise((ok) => cv.toBlob(ok, 'image/jpeg', q));
      let blob = null;
      for (const q of [0.82, 0.72, 0.62, 0.52, 0.42]) {
        blob = await enc(q); // eslint-disable-line no-await-in-loop
        if (blob && blob.size <= MEM_PHOTO_BYTES) break;
      }
      if (!blob) { reject(new Error('encode failed')); return; }
      resolve({ blob, w: cv.width, h: cv.height });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image load failed')); };
    img.src = url;
  });
}

/* 端末キャッシュ（既存のビジョンボードと同じIndexedDBを使う） */
function memCacheKey(id) { return `mp:${id}`; }
const memUrlCache = new Map();
async function memPhotoUrl(code, p) {
  const key = memCacheKey(p.id);
  if (memUrlCache.has(key)) return memUrlCache.get(key);
  let blob = null;
  try { blob = await vbGet(key); } catch (e) { blob = null; }
  if (!blob) { // まだ端末に無いのでクラウドから1回だけ取る
    if (!(await ensureFirebase()) || !myUid()) return null;
    try {
      const snap = await memPhotoCol(code).doc(p.id).get();
      if (!snap.exists) return null;
      const d = snap.data();
      const bytes = d.bin && d.bin.toUint8Array ? d.bin.toUint8Array() : null;
      blob = bytes ? new Blob([bytes], { type: 'image/jpeg' }) : null;
      if (!blob) return null;
      await vbPut(key, blob);
    } catch (err) { console.warn('memory photo get failed', err); return null; }
  }
  const url = URL.createObjectURL(blob);
  memUrlCache.set(key, url);
  return url;
}
async function memPhotoUpload(code, blob, meta) {
  if (!(await ensureFirebase()) || !myUid()) throw new Error('not signed in');
  const id = newId('ph');
  const buf = new Uint8Array(await blob.arrayBuffer());
  await memPhotoCol(code).doc(id).set({
    bin: window.firebase.firestore.Blob.fromUint8Array(buf),
    w: meta.w, h: meta.h, b: blob.size, at: Date.now(), by: myUid(),
  });
  await vbPut(memCacheKey(id), blob); // 自分の端末では取り直さない
  return { id, w: meta.w, h: meta.h, b: blob.size };
}
async function memPhotoDelete(code, id) {
  try { await memPhotoCol(code).doc(id).delete(); } catch (err) { console.warn('memory photo delete failed', err); }
  const key = memCacheKey(id);
  if (memUrlCache.has(key)) { URL.revokeObjectURL(memUrlCache.get(key)); memUrlCache.delete(key); }
  try { await vbDel(key); } catch (e) { /* 端末のキャッシュは残っても害はない */ }
}
/* カレンダーを削除するとき、写真ドキュメントも消す（残すと無料枠を食べ続けるため） */
async function memDeleteAllPhotos(code) {
  if (!isMemCode(code) || !myUid()) return;
  const ids = memPhotosOf(code).map((p) => p.id);
  for (const id of ids) await memPhotoDelete(code, id); // eslint-disable-line no-await-in-loop
}
/* どの思い出からも参照されていない写真を掃除する（削除の取り消しなどで置き去りになった分） */
async function memGcPhotos(code) {
  if (!(await ensureFirebase()) || !myUid()) { flashToast('先にGoogleでログインしてね'); return; }
  const keep = new Set(memPhotosOf(code).map((p) => p.id));
  try {
    const snap = await memPhotoCol(code).get();
    const stray = snap.docs.filter((d) => !keep.has(d.id));
    for (const d of stray) await d.ref.delete(); // eslint-disable-line no-await-in-loop
    flashToast(stray.length ? `使っていない写真${stray.length}枚を片づけました` : '片づける写真はありませんでした');
    renderAll();
  } catch (err) { console.warn(err); flashToast('片づけできませんでした'); }
}

/* ===== 編集シートの写真欄 ===== */

function sheetMemCode() {
  const calSel = $('#f-cal');
  const calId = calSel ? calSel.value : '';
  return isMemoryCal(calId) ? calId.slice(SH_PREFIX.length) : null;
}
function renderSheetPhotos() {
  const wrap = $('#f-photos-wrap');
  if (!wrap) return;
  const code = sheetMemCode();
  wrap.hidden = !code;
  const maxEl = $('#f-photo-max');
  if (maxEl) maxEl.textContent = String(MEM_MAX_PER_ITEM);
  if (!code) return;
  const list = ui.sheetPhotos || (ui.sheetPhotos = []);
  const grid = $('#f-photos');
  grid.textContent = '';
  list.forEach((p, i) => {
    const cell = el('div', 'mem-ph');
    const img = document.createElement('img');
    img.alt = '';
    if (p.blob) img.src = URL.createObjectURL(p.blob);
    else memPhotoUrl(code, p).then((u) => { if (u) img.src = u; });
    cell.append(img);
    const rm = el('button', 'mem-ph-x');
    rm.type = 'button';
    rm.setAttribute('aria-label', '写真を外す');
    rm.textContent = '×';
    rm.addEventListener('click', () => { list.splice(i, 1); renderSheetPhotos(); });
    cell.append(rm);
    grid.append(cell);
  });
  const room = MEM_MAX_PER_ITEM - list.length;
  const calRoom = MEM_MAX_PER_CAL - memPhotoCount(code) - list.filter((p) => p.blob).length;
  if (room > 0 && calRoom > 0 && memCanEdit(code)) {
    const add = el('button', 'mem-ph mem-ph-add');
    add.type = 'button';
    add.innerHTML = `${ICONS.camera}<span>写真を選ぶ</span>`;
    add.addEventListener('click', () => $('#f-photo-input').click());
    grid.append(add);
  }
  const hint = $('#f-photo-hint');
  if (hint) {
    hint.textContent = memCanEdit(code)
      ? `このカレンダーの写真 ${memPhotoCount(code)}/${MEM_MAX_PER_CAL}枚（約${fmtBytes(memPhotoBytes(code))}）。長辺1280pxに縮めて保存します。`
      : 'このカレンダーは閲覧専用なので、写真は追加できません。';
  }
}
$('#f-photo-input')?.addEventListener('change', async (e) => {
  const code = sheetMemCode();
  const files = [...(e.target.files || [])];
  e.target.value = '';
  if (!code || !files.length) return;
  const list = ui.sheetPhotos || (ui.sheetPhotos = []);
  for (const file of files) {
    if (list.length >= MEM_MAX_PER_ITEM) { flashToast(`写真は1件${MEM_MAX_PER_ITEM}枚までです`); break; }
    if (memPhotoCount(code) + list.filter((p) => p.blob).length >= MEM_MAX_PER_CAL) { flashToast(`このカレンダーは写真${MEM_MAX_PER_CAL}枚までです`); break; }
    try {
      const { blob, w, h } = await memShrink(file); // eslint-disable-line no-await-in-loop
      list.push({ id: null, blob, w, h, b: blob.size });
    } catch (err) { console.warn(err); flashToast('この写真は読み込めませんでした'); }
  }
  renderSheetPhotos();
});
/* 保存時：まだクラウドに無い写真を上げ、外された写真を消す */
function memApplySheetPhotos(ref, code, list) {
  if (!ref) return;
  const before = (ref.photos || []).map((p) => p.id);
  const kept = list.filter((p) => p.id).map((p) => ({ id: p.id, w: p.w, h: p.h, b: p.b }));
  ref.photos = kept.length ? kept : undefined;
  if (!ref.photos) delete ref.photos;
  const removed = before.filter((id) => !kept.some((p) => p.id === id));
  removed.forEach((id) => memPhotoDelete(code, id));
  const pending = list.filter((p) => !p.id && p.blob);
  if (!pending.length) return;
  flashToast(`写真${pending.length}枚を保存中…`);
  (async () => {
    for (const p of pending) {
      try {
        const saved = await memPhotoUpload(code, p.blob, p); // eslint-disable-line no-await-in-loop
        ref.photos = [...(ref.photos || []), saved];
      } catch (err) {
        console.warn(err);
        // ルール未更新だと permission-denied になるので、原因が分かる文言にする
        flashToast(fbErrCode(err).includes('permission')
          ? '写真を保存できません。編集権限と共有設定を確認してください'
          : '写真を保存できませんでした');
      }
    }
    save();
    renderAll();
  })();
}

/* ===== スタンプ・ひとことコメント ===== */

function memStampToggle(ref, emoji) {
  const code = memCodeOf(ref);
  if (!code || !memCanEdit(code)) { flashToast('このカレンダーは閲覧専用です'); return; }
  const uid = myUid();
  const list = (ref.stamps || []).filter((s) => s.uid !== uid);
  const mine = (ref.stamps || []).find((s) => s.uid === uid);
  if (!mine || mine.e !== emoji) list.push({ uid, name: myDisplayName(), e: emoji, at: Date.now() });
  ref.stamps = list.length ? list : undefined;
  if (!ref.stamps) delete ref.stamps;
  save();
  renderMemories();
}
function memAddComment(ref, text) {
  const code = memCodeOf(ref);
  if (!code || !memCanEdit(code)) { flashToast('このカレンダーは閲覧専用です'); return; }
  const body = (text || '').trim().slice(0, 200);
  if (!body) return;
  const list = [...(ref.comments || []), { id: newId('cm'), uid: myUid(), name: myDisplayName(), t: body, at: Date.now() }];
  ref.comments = list.slice(-MEM_COMMENT_MAX);
  save();
  renderMemories();
}
function memDeleteComment(ref, id) {
  const list = (ref.comments || []).filter((c) => c.id !== id);
  ref.comments = list.length ? list : undefined;
  if (!ref.comments) delete ref.comments;
  save();
  renderMemories();
}

/* ===== 写真の拡大表示 ===== */

function openPhoto(url, caption) {
  const view = $('#photo-view');
  if (!view || !url) return;
  $('#photo-view-img').src = url;
  $('#photo-cap').textContent = caption || '';
  view.hidden = false;
  document.body.style.overflow = 'hidden';
}
function closePhoto() {
  const view = $('#photo-view');
  if (!view) return;
  view.hidden = true;
  document.body.style.overflow = '';
}
$('#photo-close')?.addEventListener('click', closePhoto);
$('#photo-view')?.addEventListener('click', (e) => { if (e.target === e.currentTarget) closePhoto(); });

/* ===== 「思い出」タブ ===== */

function memCurrentCode() {
  const codes = memCodes();
  if (!codes.length) return null;
  if (ui.memCode && codes.includes(ui.memCode)) return ui.memCode;
  ui.memCode = codes[0];
  return ui.memCode;
}
function renderMemCals() {
  const wrap = $('#mem-cals');
  if (!wrap) return;
  wrap.textContent = '';
  const codes = memCodes();
  wrap.hidden = codes.length < 2;
  if (codes.length < 2) return;
  const cur = memCurrentCode();
  for (const code of codes) {
    const c = db.sharedCache[code] || {};
    const b = el('button', `mem-cal-chip${code === cur ? ' is-on' : ''}`, c.title || code);
    b.type = 'button';
    b.addEventListener('click', () => { ui.memCode = code; renderMemories(); });
    wrap.append(b);
  }
}

/* その思い出カレンダーの中身を新しい順に。日付のあるものだけを並べる */
function memEntries(code) {
  const calId = SH_PREFIX + code;
  const out = [];
  for (const x of [...db.events, ...db.tasks]) {
    if (x.calendarId !== calId) continue;
    const key = x.repeat ? x.startDate : x.date;
    if (!key) continue;
    out.push({ kind: db.events.includes(x) ? 'event' : 'task', ref: x, key, id: `${x.id}@${key}`, title: titleForKey(x, key), time: timeOn(x, key), timeEnd: timeEndOn(x, key), repeat: x.repeat || null, done: x.repeat ? taskDoneOn(x, key) : Boolean(x.done) });
  }
  return out.sort((a, b) => (b.key.localeCompare(a.key)) || ((b.ref.createdAt || 0) - (a.ref.createdAt || 0)));
}

function renderMemories() {
  const body = $('#mem-body');
  if (!body) return;
  renderMemCals();
  body.textContent = '';
  const code = memCurrentCode();
  const titleEl = $('#mem-title');
  if (!code) {
    if (titleEl) titleEl.textContent = '思い出';
    body.append(el('p', 'empty', '思い出シェアカレンダーがまだありません。設定の「思い出シェアカレンダー」から作れます。'));
    const go = el('button', 'cta', '設定を開く');
    go.type = 'button';
    go.addEventListener('click', () => setScreen('settings'));
    body.append(go);
    return;
  }
  const c = db.sharedCache[code] || {};
  if (titleEl) titleEl.textContent = c.title || '思い出';
  const canEdit = memCanEdit(code);

  const cta = el('div', 'r-cta-row');
  const add = el('button', 'cta', '＋ 思い出を追加');
  add.type = 'button';
  add.disabled = !canEdit;
  add.addEventListener('click', () => { ui.sheetType = 'event'; openSheet('add', { type: 'event', dateKey: todayKey(), calId: SH_PREFIX + code }); });
  cta.append(add);
  body.append(cta);

  const entries = memEntries(code);
  // 「去年の今日」は次のフェーズ。まずは新しい順のタイムラインと月の区切り
  if (!entries.length) {
    body.append(el('p', 'empty', 'まだ思い出がありません。「＋ 思い出を追加」から、行った日・タイトル・写真・セット記録を残せます。招待コードは設定から共有できます。'));
    return;
  }
  let lastMonth = '';
  for (const it of entries) {
    const mk = it.key.slice(0, 7);
    if (mk !== lastMonth) {
      lastMonth = mk;
      const [y, m] = mk.split('-');
      body.append(el('p', 'mem-month', `${y}年${Number(m)}月`));
    }
    body.append(buildMemCard(it, code, canEdit));
  }
  const foot = el('p', 'hint', `写真 ${memPhotoCount(code)}/${MEM_MAX_PER_CAL}枚（約${fmtBytes(memPhotoBytes(code))}）・招待コード ${code}`);
  body.append(foot);
}

function buildMemCard(it, code, canEdit) {
  const card = el('article', 'mem-card');
  const d = fromKey(it.key);

  const head = el('button', 'mem-head');
  head.type = 'button';
  const day = el('span', 'mem-date mono', `${d.getMonth() + 1}/${d.getDate()}`);
  const wd = el('span', 'mem-wd', `（${WD_JA[d.getDay()]}）`);
  const ttl = el('span', 'mem-title', it.title);
  head.append(day, wd, ttl);
  head.addEventListener('click', () => openDetail(it));
  card.append(head);

  const meta = [];
  if (it.time) meta.push(it.time + (it.timeEnd ? `〜${it.timeEnd}` : ''));
  if (placeOn(it.ref, it.key)) meta.push(placeOn(it.ref, it.key));
  if ((it.ref.who || []).length) meta.push(it.ref.who.join('、'));
  if (meta.length) card.append(el('p', 'mem-meta', meta.join(' ・ ')));

  // 写真（ベスト数枚）
  const photos = it.ref.photos || [];
  if (photos.length) {
    const grid = el('div', `mem-photos n${Math.min(4, photos.length)}`);
    photos.forEach((p) => {
      const cell = el('button', 'mem-ph');
      cell.type = 'button';
      const img = document.createElement('img');
      img.alt = '';
      img.loading = 'lazy';
      memPhotoUrl(code, p).then((u) => { if (u) { img.src = u; cell.dataset.url = u; } else cell.classList.add('is-missing'); });
      cell.append(img);
      cell.addEventListener('click', () => { if (cell.dataset.url) openPhoto(cell.dataset.url, `${d.getMonth() + 1}/${d.getDate()} ${it.title}`); });
      grid.append(cell);
    });
    card.append(grid);
  }

  // セット記録（既存の「詳細」をそのまま使う）
  const subs = subsFor(it.ref, it.key);
  if (subs.length) {
    const list = el('ol', 'mem-set');
    subs.forEach((s) => list.append(el('li', '', s.title)));
    card.append(el('p', 'mem-set-label', 'セット記録'));
    card.append(list);
  }

  const link = linkForKey(it.ref, it.key);
  if (link) card.append(buildLinkCard(link, 'mem'));

  const memo = it.ref.memo;
  if (memo) card.append(el('p', 'mem-memo', memo));

  // スタンプ
  const stamps = it.ref.stamps || [];
  const srow = el('div', 'mem-stamps');
  const counts = new Map();
  for (const s of stamps) counts.set(s.e, [...(counts.get(s.e) || []), s.name || 'メンバー']);
  const mine = stamps.find((s) => s.uid === myUid()) || null;
  for (const e of MEM_STAMPS) {
    const who = counts.get(e) || [];
    if (!who.length && (!canEdit || (ui.memStampOpen !== it.id))) continue;
    const b = el('button', `mem-stamp${mine && mine.e === e ? ' is-mine' : ''}`);
    b.type = 'button';
    b.append(el('span', 'mem-stamp-e', e));
    if (who.length) b.append(el('span', 'mem-stamp-n mono', String(who.length)));
    b.title = who.join('、');
    b.addEventListener('click', () => memStampToggle(it.ref, e));
    srow.append(b);
  }
  if (canEdit && ui.memStampOpen !== it.id) {
    const more = el('button', 'mem-stamp mem-stamp-more');
    more.type = 'button';
    more.setAttribute('aria-label', 'スタンプを押す');
    more.innerHTML = `${ICONS.heart}`;
    more.addEventListener('click', () => { ui.memStampOpen = it.id; renderMemories(); });
    srow.append(more);
  }
  if (srow.childElementCount) card.append(srow);
  if (stamps.length) {
    const names = [...new Set(stamps.map((s) => `${s.e}${s.name || 'メンバー'}`))].join(' ');
    card.append(el('p', 'mem-stamp-who', names));
  }

  // ひとことコメント
  const comments = it.ref.comments || [];
  if (comments.length) {
    const list = el('div', 'mem-comments');
    for (const cm of comments) {
      const row = el('div', 'mem-cm');
      row.append(el('span', 'mem-cm-name', cm.name || 'メンバー'));
      row.append(el('span', 'mem-cm-text', cm.t));
      if (cm.uid === myUid()) {
        const x = el('button', 'mem-cm-x');
        x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'コメントを削除');
        x.addEventListener('click', () => memDeleteComment(it.ref, cm.id));
        row.append(x);
      }
      list.append(row);
    }
    card.append(list);
  }
  if (canEdit) {
    const form = el('div', 'mem-cm-form');
    const input = document.createElement('input');
    input.type = 'text'; input.maxLength = 200; input.placeholder = 'ひとこと残す';
    const go = el('button', 'mem-cm-go');
    go.type = 'button';
    go.innerHTML = ICONS.send;
    go.setAttribute('aria-label', 'コメントを送る');
    const send = () => { const v = input.value; input.value = ''; memAddComment(it.ref, v); };
    go.addEventListener('click', send);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } });
    form.append(input, go);
    card.append(form);
  }
  return card;
}

/* ===== 設定の「思い出シェアカレンダー」カード ===== */

function renderMemCalCard() {
  const wrap = $('#memcal-body');
  if (!wrap) return;
  wrap.textContent = '';
  const maxEl = $('#memcal-max');
  if (maxEl) maxEl.textContent = String(MEM_MAX_PER_ITEM);
  if (!db.settings.syncUser) {
    wrap.append(el('p', 'hint', '上の「アカウントと同期」からGoogleでログインすると使えます。'));
    return;
  }
  const dark = effectiveDark();
  for (const code of memCodes()) {
    const c = db.sharedCache[code] || { title: code, color: 'pink', role: 'viewer', members: {} };
    const row = el('div', 'sh-cal');
    const head = el('div', 'sh-head');
    const dot = el('span', 'ccdot');
    dot.style.background = (ACCENTS[c.color] || ACCENTS.pink)[dark ? 'dark' : 'light'];
    head.append(dot, el('strong', '', c.title || code), el('span', 'sh-role', ROLE_LABEL[c.role] || ''));
    row.append(head);
    const codeRow = el('div', 'sh-coderow');
    codeRow.append(el('span', 'sh-code mono', code));
    const cp = el('button', 'iconbtn');
    cp.type = 'button'; cp.setAttribute('aria-label', '招待コードをコピー'); cp.innerHTML = ICONS.copy;
    cp.addEventListener('click', () => {
      navigator.clipboard?.writeText(code).then(() => flashToast('招待コードをコピーしました')).catch(() => flashToast(`招待コード: ${code}`));
    });
    codeRow.append(cp);
    row.append(codeRow);

    const showLbl = el('label', 'vis-row');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = memShownInCal(code);
    cb.addEventListener('change', () => {
      db.settings.memShowInCal = db.settings.memShowInCal || {};
      if (cb.checked) db.settings.memShowInCal[code] = true; else delete db.settings.memShowInCal[code];
      save();
      renderAll();
    });
    showLbl.append(cb, document.createTextNode(' ふだんのカレンダー（日・週・時間・月）にも出す'));
    row.append(showLbl);

    row.append(el('p', 'hint', `写真 ${memPhotoCount(code)}/${MEM_MAX_PER_CAL}枚・約${fmtBytes(memPhotoBytes(code))}（無料枠の保存容量1GiBに対して十分に小さい範囲です）`));

    if (c.role === 'owner') {
      const members = Object.entries(c.members || {});
      row.append(memberInvite(code));
      for (const [uid, m] of members) {
        const mr = el('div', 'sh-member');
        mr.append(el('span', 'sh-email', m.email || '参加ID …' + uid.slice(-8)));
        const sel = document.createElement('select');
        for (const [v, label] of [['editor', '書き込める'], ['viewer', '見るだけ'], ['remove', '解除（非表示）']]) {
          const o = document.createElement('option');
          o.value = v; o.textContent = label;
          sel.append(o);
        }
        sel.value = m.role === 'viewer' ? 'viewer' : 'editor';
        sel.addEventListener('change', () => shSetRole(code, uid, sel.value === 'remove' ? null : sel.value));
        mr.append(sel);
        row.append(mr);
      }
      const gc = el('button', 'cta ghost', '使っていない写真を片づける');
      gc.type = 'button';
      gc.addEventListener('click', () => memGcPhotos(code));
      row.append(gc);
      const delBtn = el('button', 'cta ghost danger', 'この思い出カレンダーを削除（写真も消えます）');
      delBtn.type = 'button';
      delBtn.addEventListener('click', () => { if (window.confirm(`「${c.title || code}」を削除します。共有した写真もすべて消えます。よろしいですか？`)) shDelete(code); });
      row.append(delBtn);
    } else {
      const leaveBtn = el('button', 'cta ghost', '退出する');
      leaveBtn.type = 'button';
      leaveBtn.addEventListener('click', () => shLeave(code));
      row.append(leaveBtn);
    }
    wrap.append(row);
  }
  const fr = el('div', 'sh-form');
  const input = document.createElement('input');
  input.type = 'text'; input.placeholder = '例：ライブ仲間・家族・チーム'; input.maxLength = 20;
  const go = el('button', 'cta ghost', '作成');
  go.type = 'button';
  go.addEventListener('click', () => { const v = input.value.trim(); if (v) { input.value = ''; shCreate(v, 'memory'); } });
  fr.append(input, go);
  wrap.append(fr);
  wrap.append(el('p', 'hint', '参加する側は、上の「共有カレンダー」の「招待コードで参加」からどちらの種類にも参加できます。'));
}


/* ========== v93: 今日の整理（朝と夜の見直し） ==========
   朝：今日の予定・タスクを一覧で見て、やらないものをまとめて外す／足りないものを足す。
   夜：できたものにチェックを入れて締める。
   外すのは「その日だけ」。くりかえし（ルーティン）は exDates にこの日を足すだけなので、
   ほかの日や設定そのものには影響しない。 */

function tidyGreeting() {
  const h = new Date().getHours();
  if (h < 11) return { title: '朝の整理', lead: '今日やることを決めてしまおう。やらないものは外して、足りないものは足せます。' };
  if (h >= 17) return { title: '夜の整理', lead: 'おつかれさま。できたものにチェックして、やらなかったものは今日から外しておけます。' };
  return { title: '今日の整理', lead: '今日の予定とタスクを見直せます。外すのは「今日だけ」です。' };
}
function tidyItems() { return itemsFor(todayKey()).filter(passFilter); }
function tidyKindLabel(it) {
  if (it.kind === 'gcal') return 'Google';
  if (it.ref.routineId || it.repeat) return 'ルーティン';
  return it.kind === 'event' ? '予定' : 'タスク';
}
function tidySelectable(it) {
  if (it.kind === 'gcal') return false; // Google側の予定はここからは触らない
  return !isSharedCal(it.ref.calendarId) || !sharedReadOnly(it.ref.calendarId);
}
function sharedReadOnly(calId) {
  if (!isSharedCal(calId)) return false;
  const role = shRole(calId.slice(SH_PREFIX.length));
  return !(role === 'owner' || role === 'editor');
}

function openTidy() {
  ui.tidySel = new Set();
  renderTidy();
  $('#tidy-scrim').hidden = false;
  document.body.style.overflow = 'hidden';
}
function closeTidy() {
  $('#tidy-scrim').hidden = true;
  document.body.style.overflow = '';
}

function renderTidy() {
  const listEl = $('#tidy-list');
  const actEl = $('#tidy-actions');
  if (!listEl || !actEl) return;
  const g = tidyGreeting();
  const d = new Date();
  $('#tidy-title').textContent = `${g.title}（${d.getMonth() + 1}/${d.getDate()}（${WD_JA[d.getDay()]}））`;
  $('#tidy-lead').textContent = g.lead;

  const items = tidyItems();
  const sel = ui.tidySel;
  listEl.textContent = '';
  if (!items.length) {
    listEl.append(el('p', 'empty', '今日はまだ何もありません。下の「追加」から入れられます。'));
  }
  // 選べるものだけ「すべて選ぶ」の対象にする
  const pickable = items.filter(tidySelectable);
  if (pickable.length) {
    const all = el('button', 'tidy-all');
    all.type = 'button';
    const allOn = pickable.every((i) => sel.has(i.id));
    all.textContent = allOn ? 'すべて解除' : 'すべて選ぶ';
    all.addEventListener('click', () => {
      if (allOn) sel.clear(); else pickable.forEach((i) => sel.add(i.id));
      renderTidy();
    });
    listEl.append(all);
  }
  for (const it of items) {
    const can = tidySelectable(it);
    const row = el(can ? 'button' : 'div', `tidy-row${sel.has(it.id) ? ' is-sel' : ''}${it.done ? ' is-done' : ''}${can ? '' : ' is-locked'}`);
    if (can) row.type = 'button';
    const box = el('span', 'tidy-box');
    if (sel.has(it.id)) box.innerHTML = ICONS.check;
    row.append(box);
    const mid = el('span', 'tidy-mid');
    const top = el('span', 'tidy-toprow');
    if (it.time) top.append(el('span', 'tidy-time mono', it.time + (it.timeEnd ? `〜${it.timeEnd}` : '')));
    top.append(el('span', 'tidy-ttl', it.title));
    mid.append(top);
    const tags = el('span', 'tidy-tags');
    tags.append(el('span', `tidy-tag tag-${it.kind}`, tidyKindLabel(it)));
    if (it.done) tags.append(el('span', 'tidy-tag tag-done', 'できた'));
    if (it.kind === 'task' && it.ref.minutes) tags.append(el('span', 'tidy-tag', `${it.ref.minutes}分`));
    mid.append(tags);
    row.append(mid);
    if (can) row.addEventListener('click', () => { if (sel.has(it.id)) sel.delete(it.id); else sel.add(it.id); renderTidy(); });
    listEl.append(row);
  }

  actEl.textContent = '';
  const picked = items.filter((i) => sel.has(i.id));
  const pickedTasks = picked.filter((i) => i.kind === 'task' && !i.done);
  const evening = new Date().getHours() >= 17;

  const mkDone = () => {
    const b = el('button', `cta${evening ? '' : ' ghost'}`, `選んだタスクをできたにする（${pickedTasks.length}）`);
    b.type = 'button';
    b.disabled = !pickedTasks.length;
    b.addEventListener('click', () => { pickedTasks.forEach((i) => toggleItem(i)); ui.tidySel = new Set(); renderTidy(); });
    return b;
  };
  const mkDrop = () => {
    const b = el('button', `cta${evening ? ' ghost' : ''}`, `選んだものを今日だけ外す（${picked.length}）`);
    b.type = 'button';
    b.disabled = !picked.length;
    b.addEventListener('click', tidyDropSelected);
    return b;
  };
  // 朝は「外す」を、夜は「できた」を前に出す
  if (evening) { actEl.append(mkDone(), mkDrop()); } else { actEl.append(mkDrop(), mkDone()); }

  const add = el('button', 'cta ghost', '＋ 予定・タスクを追加');
  add.type = 'button';
  add.addEventListener('click', () => { closeTidy(); openSheet('add', { dateKey: todayKey() }); });
  actEl.append(add);
  actEl.append(el('p', 'hint', '「今日だけ外す」は、くりかえしの予定・タスクならこの日の分だけを消します。ルーティンの設定やほかの日は変わりません。'));
}

/* 選んだものを今日の予定から外す。くりかえしは exDates（この日だけ）、単発は削除。まとめて元に戻せる */
function tidyDropSelected() {
  const items = tidyItems();
  const picked = items.filter((i) => ui.tidySel.has(i.id) && tidySelectable(i));
  if (!picked.length) return;
  const undo = [];
  for (const it of picked) {
    if (it.ref.repeat) {
      it.ref.exDates = it.ref.exDates || [];
      if (!it.ref.exDates.includes(it.key)) {
        it.ref.exDates.push(it.key);
        undo.push({ type: 'ex', ref: it.ref, key: it.key });
      }
    } else {
      const arr = it.kind === 'event' ? db.events : db.tasks;
      const idx = arr.indexOf(it.ref);
      if (idx >= 0) {
        arr.splice(idx, 1);
        undo.push({ type: 'del', arr, idx, ref: it.ref, gcalId: it.ref.gcalId || null });
        if (it.ref.gcalId) gcalDeleteEvent(it.ref.gcalId); // Google側からも消す
      }
    }
  }
  ui.tidySel = new Set();
  save();
  renderAll();
  renderTidy();
  showUndoToast(`${picked.length}件を今日から外しました`, () => {
    for (const u of undo) {
      if (u.type === 'ex') u.ref.exDates = u.ref.exDates.filter((k) => k !== u.key);
      else {
        u.arr.splice(Math.min(u.idx, u.arr.length), 0, u.ref);
        if (u.gcalId && u.ref.pushGoogle && gcalCanWrite()) { delete u.ref.gcalId; gcalSyncEvent(u.ref, u.ref.date, false); }
      }
    }
    save();
    renderAll();
    renderTidy();
  });
}

$('#month-select').addEventListener('click',openMonthSelect);
$('#tidy-open')?.addEventListener('click', openTidy);
$('#tidy-close')?.addEventListener('click', closeTidy);
$('#tidy-scrim')?.addEventListener('click', (e) => { if (e.target === e.currentTarget) closeTidy(); });

/* ========== v15: ホーム表示のON/OFF（使わないビュー・タブを隠す） ========== */

const HIDE_VIEWS = [['week', '週ビュー'], ['grid', '時間ビュー'], ['year', '年ビュー']];
const HIDE_NAVS = [['insights', '振り返り'], ['anniv', '記念日'], ['people', 'プロフィール帳'], ['tasks', 'タスク'], ['routines', 'ルーティン'], ['ledger', '家計簿'], ['memories', '思い出']];
const NAV_SCREEN = { people: 'peoplebook', tasks: 'tasklist', memories: 'memories' }; // data-nav と画面名が違うものだけ対応表
// 日ビューに出るカード（後から追加された機能ぶんも隠せるように）
function hideSections() { return [['sleep', '睡眠の記録'], ['daylog', dayLogName()]]; }
function sectionHidden(key) { return !!(db.settings.hidden || {})[`section:${key}`]; }

function applyVisibility() {
  const h = db.settings.hidden || {};
  for (const [v] of HIDE_VIEWS) {
    const btn = document.querySelector(`.seg-btn[data-view="${v}"]`);
    if (btn) btn.hidden = !!h[`view:${v}`];
  }
  for (const [n] of HIDE_NAVS) {
    const btn = document.querySelector(`#bottomnav button[data-nav="${n}"]`);
    if (btn) btn.hidden = !!h[`nav:${n}`];
  }
  // 「思い出」は思い出シェアカレンダーが1つも無いあいだは出さない（ふだんは自分用がメインなので）
  const memBtn = document.querySelector('#bottomnav button[data-nav="memories"]');
  if (memBtn && !memCodes().length) memBtn.hidden = true;
  if (ui.screen === 'memories' && memBtn && memBtn.hidden) ui.screen = 'cal';
  // タブが多いときは文字を小さくして2行になるのを防ぐ
  const nav = $('#bottomnav');
  if (nav) nav.classList.toggle('is-dense', nav.querySelectorAll('button:not([hidden])').length >= 7);
  // 隠したビュー・画面を今開いていたら安全な場所へ退避
  if (h[`view:${ui.view}`] && ui.screen === 'cal' && !(ui.schedMode && ui.view === 'grid')) ui.view = 'day';
  if (ui.screen !== 'ledger' && h[`nav:${ui.screen}`]) { ui.screen = 'cal'; }
  for (const [nav, scr] of Object.entries(NAV_SCREEN)) { // data-navと画面名が違うもの（タスク等）
    if (h[`nav:${nav}`] && ui.screen === scr) ui.screen = 'cal';
  }
}

/* 表示モード（プリセット）: 表示する項目のON/OFFをまとめて切り替え・保存できる。
   デフォルト＝新しく入った人が最初に見る、そぎ落とした構成。フルカスタム＝全部表示。
   お気に入り＝自分の構成を2つまで保存。PRESET_DEFAULTはファイル冒頭で定義（loadDbより前）。 */
function hiddenSig(map) { return Object.keys(map || {}).filter((k) => (map || {})[k]).sort().join('|'); }
function currentPresetId() {
  const cur = hiddenSig(db.settings.hidden);
  if (cur === hiddenSig({})) return 'full';
  if (cur === hiddenSig(PRESET_DEFAULT)) return 'default';
  const favs = db.settings.favPresets || [];
  for (let i = 0; i < favs.length; i += 1) { if (favs[i] && hiddenSig(favs[i].hidden) === cur) return `fav${i}`; }
  return 'custom';
}
function dismissArrange() {
  offerSetup = false;
  try { localStorage.setItem('taskare-arranged', '1'); } catch { /* Session only. */ }
}

function openArrange() {
  const { body, close } = openUtilityDialog('表示を整理する');
  const goals = [
    ['小さな習慣を続けたい', ['nav:routines','nav:tasks']],
    ['予定とやることを整えたい', ['nav:tasks','view:grid']],
    ['日記で自分を振り返りたい', ['section:daylog']],
    ['大切な人との時間を残したい', ['nav:people','nav:anniv','nav:memories']],
    ['生活リズムを整えたい', ['section:sleep']],
    ['お金の流れを知りたい', ['nav:ledger']],
  ];
  const fields = [...HIDE_NAVS.map(([k,v]) => ['nav:'+k,v]), ['view:grid','時間ビュー'],
    ...hideSections().map(([k,v]) => ['section:'+k,v])];
  const group = el('fieldset','arrange-options');
  group.append(el('legend','','どんな毎日を送りたいですか？（複数可）'));
  const options = goals.map(([title,keys]) => {
    const label = el('label');
    const input = el('input');
    input.type = 'checkbox';
    label.append(input, title);
    group.append(label);
    return { input, keys };
  });
  const views = el('fieldset','arrange-options arrange-views');
  views.append(el('legend','','最初に開く画面は？'));
  for (const [value,label] of [['day','今日'],['week','週'],['month','月']]) {
    const item = el('label');
    const radio = el('input');
    radio.type = 'radio';
    radio.name = 'arrange-view';
    radio.value = value;
    radio.checked = value === (['week','month'].includes(db.settings.startView) ? db.settings.startView : 'day');
    item.append(radio,label);
    views.append(item);
  }
  const preview = el('p','arrange-preview');
  preview.setAttribute('aria-live','polite');
  const apply = el('button','arrange-btn','この表示で始める');
  const plan = () => {
    const chosen = options.filter(o => o.input.checked);
    const show = new Set(['nav:insights', ...chosen.flatMap(o => o.keys)]);
    const hidden = { ...db.settings.hidden };
    for (const [key] of fields) {
      if (show.has(key)) delete hidden[key]; else hidden[key] = true;
    }
    const startView = views.querySelector(':checked').value;
    if (startView === 'week') delete hidden['view:week'];
    return { hidden, startView, chosen, show };
  };
  function refresh() {
    const {chosen,show} = plan();
    apply.disabled = !chosen.length;
    const available = fields.filter(([key]) => key !== 'nav:memories' || memCodes().length);
    const labels = available.filter(([key]) => show.has(key)).map(([,v]) => v);
    const removed = available.filter(([key]) => !show.has(key) && !db.settings.hidden?.[key]).map(([,v]) => v);
    preview.textContent = chosen.length ? '今日・カレンダーに加えて表示するもの　' + labels.join('、') + (removed.length ? '。非表示になるもの　' + removed.join('、') : '') : 'ひとつ選ぶと、表示する機能を確認できます。';
  }
  body.append(group,views,preview,el('p','hint','選ばなかった機能の記録も残ります。設定でいつでも再表示できます。同期中は他の端末にも表示設定が反映されます。'),apply);
  body.onchange = refresh;
  refresh();
  apply.onclick = () => {
    const {hidden,startView} = plan();
    const settings = {...db.settings,hidden,startView};
    const updatedAt = Date.now();
    if (!TaskareVault.ok() || !TaskareVault.store({...db,settings,updatedAt})) {
      preview.textContent = '保存できませんでした。表示は変更していません。';
      return;
    }
    Object.assign(db,{settings,updatedAt});
    dismissArrange();
    close();
    ui.screen = 'cal';
    ui.view = startView;
    ui.cursor = new Date();
    ui.selectedKey = todayKey();
    renderAll();
    scheduleCloudPush();
  };
}

function applyHiddenPreset(map) {
  db.settings.hidden = { ...(map || {}) };
  save();
  applyVisibility();
  renderAll();
}
function saveFavPreset() {
  const favs = db.settings.favPresets = db.settings.favPresets || [];
  if (favs.filter(Boolean).length >= 2) { flashToast('お気に入りは2つまで。不要なものを削除してね'); return; }
  const title = (prompt('お気に入りの名前を決めてね（例：仕事用・週末用）', '') || '').trim();
  if (!title) return;
  const snap = { title: title.slice(0, 16), hidden: { ...(db.settings.hidden || {}) } };
  const empty = favs.findIndex((f) => !f);
  if (empty >= 0) favs[empty] = snap; else favs.push(snap);
  save();
  renderAll();
  flashToast(`「${snap.title}」を保存しました`);
}
function deleteFavPreset(i) {
  const favs = db.settings.favPresets || [];
  favs[i] = null;
  if (!favs.some(Boolean)) db.settings.favPresets = [];
  save();
  renderAll();
}
function renderModePicker(wrap) {
  const cur = currentPresetId();
  wrap.append(el('p', 'vis-group', '表示モード'));
  const row = el('div', 'mode-row');
  const mk = (id, label, apply, delFn) => {
    const chip = el('button', `mode-chip${cur === id ? ' is-on' : ''}`);
    chip.type = 'button';
    chip.append(el('span', 'mode-chip-t', label));
    chip.addEventListener('click', apply);
    if (delFn) {
      const x = el('span', 'mode-del', '×');
      x.addEventListener('click', (e) => { e.stopPropagation(); delFn(); });
      chip.append(x);
    }
    row.append(chip);
  };
  mk('full', 'フルカスタム', () => applyHiddenPreset({}));
  mk('default', 'デフォルト', () => applyHiddenPreset(PRESET_DEFAULT));
  (db.settings.favPresets || []).forEach((f, i) => { if (f) mk(`fav${i}`, f.title, () => applyHiddenPreset(f.hidden), () => deleteFavPreset(i)); });
  wrap.append(row);
  if ((db.settings.favPresets || []).filter(Boolean).length < 2) {
    const saveBtn = el('button', 'mode-save', '＋ 今の表示をお気に入りに保存');
    saveBtn.type = 'button';
    saveBtn.addEventListener('click', saveFavPreset);
    wrap.append(saveBtn);
  }
  wrap.append(el('p', 'hint', cur === 'custom' ? '今は「カスタム」表示です。お気に入りに保存できます。' : 'フルカスタム＝全機能／デフォルト＝おすすめの最小構成。下のチェックで個別にも調整できます。'));
}
function renderVisibilityCard() {
  const wrap = $('#visibility-body');
  if (!wrap) return;
  wrap.textContent = '';
  const h = db.settings.hidden = db.settings.hidden || {};
  renderModePicker(wrap);
  const mk = (k, label) => {
    const row = el('label', 'vis-row');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !h[k]; // チェック=表示
    cb.addEventListener('change', () => {
      if (cb.checked) delete h[k]; else h[k] = true;
      save();
      applyVisibility();
      renderAll();
    });
    row.append(cb, ` ${label}`);
    wrap.append(row);
  };
  wrap.append(el('p', 'vis-group', 'ビュー・タブ'));
  HIDE_VIEWS.forEach(([v, label]) => mk(`view:${v}`, label));
  HIDE_NAVS.forEach(([n, label]) => mk(`nav:${n}`, label));
  wrap.append(el('p', 'vis-group', '日ビューのカード'));
  hideSections().forEach(([s, label]) => mk(`section:${s}`, label));
}

/* ========== v14: 記念日（あと◯日カウントダウン） ========== */

function annivRepeat(a) { return a.repeat || (a.yearly === false ? 'once' : 'yearly'); } // 旧データ互換
function annivNext(a) { // 次の到来日と残り日数
  const nextKey = TaskareReminders.next(a, todayKey());
  if (nextKey) {
    const next = fromKey(nextKey);
    return { next, days: Math.round((TaskareReminders.parse(nextKey) - TaskareReminders.parse(todayKey())) / 86400000),
      years: a.holiday ? null : next.getFullYear() - Number(a.date.slice(0, 4)), rep: annivRepeat(a) };
  }
  return { next: null, days: Infinity, years: null, rep: annivRepeat(a) };
}
// この日付に記念日が当たるか（月カレンダーの星印用・繰り返しを考慮）
function annivOccursOn(a, dateObj) {
  return TaskareReminders.occurs(a, toKey(dateObj));
}
function dayHasAnniv(dateObj) { return db.anniversaries.some((a) => annivOccursOn(a, dateObj)); }
const ANNIV_ICONS = ['sparkles', 'heart', 'cake', 'party'];
function annivIconName(a) { return (a && ANNIV_ICONS.includes(a.icon)) ? a.icon : 'sparkles'; }
function annivOnDay(dateObj) { return db.anniversaries.find((a) => annivOccursOn(a, dateObj)) || null; }

function annivFolder(id) {
  return db.annivFolders.find(folder => folder.id === id);
}

function renderAnnivFolders(body) {
  const current = annivFolder(ui.annivFolder);
  if (!current && ui.annivFolder !== '') ui.annivFolder = null;
  const matches = a => ui.annivFolder === null || (annivFolder(a.folderId)?.id || '') === ui.annivFolder;
  const bar = el('div','anniv-folders');
  const select = el('select');
  select.setAttribute('aria-label','記念日のフォルダ');
  select.add(new Option('すべての記念日','all'));
  for (const folder of db.annivFolders) select.add(new Option(folder.name,folder.id));
  select.add(new Option('未分類',''));
  select.value = ui.annivFolder ?? 'all';
  select.onchange = () => { ui.annivFolder = select.value === 'all' ? null : select.value; renderAnniv(); };
  bar.append(select);
  const editor = el('form','anniv-folder-edit');
  editor.hidden = true;
  const input = el('input');
  input.placeholder = '例：誕生日';
  input.setAttribute('aria-label','フォルダ名');
  input.maxLength = 32;
  input.required = true;
  const submit = el('button','','保存');
  const cancel = el('button','','閉じる');
  cancel.type = 'button';
  cancel.onclick = () => { editor.hidden = true; };
  const remove = el('button','folder-remove','フォルダを解除');
  remove.type = 'button';
  remove.onclick = () => {
    if (!confirm('フォルダを解除しますか？ 中の記念日は「未分類」に残ります。')) return;
    db.anniversaries.filter(matches).forEach(a => { delete a.folderId; });
    db.annivFolders = db.annivFolders.filter(folder => folder !== current);
    ui.annivFolder = '';
    save(); renderAnniv();
  };
  editor.append(input,submit,cancel,remove);
  const open = (title,folder) => {
    const button = el('button','',title);
    button.type = 'button';
    button.onclick = () => {
      editor.hidden = false;
      input.setCustomValidity('');
      input.value = folder?.name || '';
      remove.hidden = !folder;
      submit.textContent = folder ? '保存' : '作成';
      input.focus();
      editor.onsubmit = e => {
        e.preventDefault();
        const name = input.value.trim();
        if (!name || ['未分類','すべての記念日'].includes(name) ||
            db.annivFolders.some(f => f !== folder && f.name === name)) {
          input.setCustomValidity('別のフォルダ名を入力してください');
          input.reportValidity();
          return;
        }
        const target = folder || {id:newId('af')};
        target.name = name;
        if (!folder) db.annivFolders.push(target);
        ui.annivFolder = target.id;
        save(); renderAnniv();
      };
    };
    bar.append(button);
  };
  input.oninput = () => input.setCustomValidity('');
  open('＋ フォルダ');
  if (current) open('編集',current);
  body.append(bar,editor);
  return db.anniversaries.filter(matches);
}

function renderAnniv() {
  const body = $('#anniv-body');
  body.textContent = '';
  const add = el('button', 'cta', '＋ 記念日を追加');
  add.type = 'button';
  add.addEventListener('click', () => openAnnivSheet());
  body.append(add);

  const notify = el('button', 'cta ghost', '通知の設定');
  notify.type = 'button';
  notify.addEventListener('click', () => { setScreen('settings'); $('#reminder-settings').closest('.acc')?.classList.add('is-open'); $('#reminder-settings').scrollIntoView({ block: 'center' }); });
  body.append(notify);
  const entries = renderAnnivFolders(body);
  if(entries.length) {
    const bulk=el('button','cta ghost','選択');
    bulk.onclick=()=>ProfilePaper.bulk(false,entries.map(a=>({id:a.id,label:a.title+'　'+a.date})));
    body.append(bulk);
  }
  const due = TaskareReminders.due(entries, todayKey());
  if (due.length) body.append(el('p', 'reminder-today', due.map((a) => `${a.title}：${a.days ? `あと${a.days}日` : '今日'}`).join(' / ')));

  const list = entries
    .map((a) => ({ a, ...annivNext(a) }))
    .sort((x, y) => x.days - y.days);
  if (!list.length) {
    body.append(el('p', 'hint', 'つきあった日・誕生日・入社日など、大切な日を登録すると「あと◯日」で表示されます。'));
    return;
  }
  const REP_LABEL = { yearly: '毎年', monthly: '毎月', once: '単発' };
  for (const { a, days, years, next, rep } of list) {
    if (!next) {
      const repair = el('button', 'cta ghost', `${a.title}：日付を確認`);
      repair.onclick = () => openAnnivSheet(a); body.append(repair); continue;
    }
    const card = el('div', 'anniv-card');
    const ic = el('span', 'anniv-ic');
    ic.innerHTML = ICONS[annivIconName(a)];
    card.append(ic);
    const main = el('div', 'anniv-main');
    main.append(el('span', 'anniv-title', a.title));
    const sub = `${next.getFullYear()}年${next.getMonth() + 1}月${next.getDate()}日（${WD_JA[next.getDay()]}）・${REP_LABEL[rep]}${rep === 'yearly' && years ? `・${years}周年` : ''}`;
    main.append(el('span', 'anniv-sub', sub));
    const folder = annivFolder(a.folderId);
    if (folder && ui.annivFolder === null) main.append(el('span','anniv-folder-name',folder.name));
    for (const name of a.people || []) {
      if (db.peopleProfiles?.[name]?._removed) continue;
      const link = el('button','pill-btn anniv-person',whoLabel(name)+' ›');
      link.onclick = event => { event.stopPropagation(); openPerson(name); };
      main.append(link);
    }
    if (a.memo) main.append(el('p', 'anniv-memo', a.memo));
    if (a.reminders?.length) main.append(el('span', 'anniv-sub', `通知：${a.reminders.map((n) => n ? `${n}日前` : '当日').join('・')}`));
    card.append(main);
    const badge = el('div', `anniv-badge${days === 0 ? ' is-today' : ''}`);
    badge.innerHTML = days === 0 ? '<b>当日</b>' : days < 0 ? `<b>${-days}</b>日前` : `あと<b>${days}</b>日`;
    card.append(badge);
    card.addEventListener('click', () => openAnnivSheet(a)); // タップで編集（削除はシート内のボタン）
    body.append(card);
  }
}

let annivEditing = null;
function openAnnivSheet(a = null) {
  annivEditing = a;
  const linked = new Set(a?.people || []);
  const picker = $('#a-people'), search = $('#a-find');
  const names = [...new Set([...linked,...allPeopleNames().filter(n=>!db.peopleProfiles?.[n]?._removed)])];
  const describe = () => {
    $('#a-links summary').textContent = linked.size ? '誰の記念日？ · ' + [...linked].map(whoLabel).join('、') : '誰の記念日？（複数選択）';
  };
  $('#a-links').open = false;
  picker.replaceChildren(); search.value = '';
  for (const name of names) {
    const row = el('label','ms-row'), box = el('input');
    box.type='checkbox'; box.checked=linked.has(name); box.value=name;
    box.onchange=()=>{ if (box.checked) linked.add(name); else linked.delete(name); describe(); };
    row.append(box,el('span','',whoLabel(name))); picker.append(row);
  }
  if (!names.length) picker.append(el('p','anniv-sub','プロフ帳に人を追加すると選べます'));
  search.oninput=()=>{ for (const row of picker.querySelectorAll('label')) row.hidden=!!search.value && !whoMatches(row.firstChild.value,search.value.trim()); };
  describe();
  const folder = $('#a-folder');
  folder.replaceChildren(new Option('未分類',''));
  db.annivFolders.forEach(f => folder.add(new Option(f.name,f.id)));
  folder.value = annivFolder(a ? a.folderId : ui.annivFolder)?.id || '';
  $('#anniv-sheet-title').textContent = a ? '記念日を編集' : '記念日を追加';
  $('#a-title').value = a ? a.title : '';
  $('#a-memo').value = a?.memo || '';
  $('#a-date').value = a ? a.date : todayKey();
  $('#a-repeat').value = a ? annivRepeat(a) : 'yearly';
  const holidaySelect = $('#a-holiday');
  holidaySelect.replaceChildren(new Option('日付を指定', ''));
  Object.entries(TaskareReminders.holidays).forEach(([id, h]) => holidaySelect.add(new Option(h[0], id)));
  holidaySelect.value = a?.holiday || '';
  $('#anniv-date-fields').hidden = !!holidaySelect.value;
  holidaySelect.onchange = () => {
    $('#anniv-date-fields').hidden = !!holidaySelect.value;
    if (!$('#a-title').value.trim() && holidaySelect.value) $('#a-title').value = TaskareReminders.holidays[holidaySelect.value][0];
  };
  $('#a-reminders').replaceChildren();
  TaskareReminders.offsets.forEach((n) => {
    const label = el('label', 'reminder-choice');
    const input = document.createElement('input'); input.type = 'checkbox'; input.value = n;
    input.checked = !!a?.reminders?.includes(n);
    label.append(input, document.createTextNode(n === 7 ? '1週間前' : n ? `${n}日前` : '当日'));
    $('#a-reminders').append(label);
  });
  setAnnivIconSel(a ? a.icon : 'sparkles');
  $('#anniv-delete').hidden = !a;
  $('#anniv-scrim').hidden = false;
  $('#a-title').focus();
}
function deleteAnniv(a) {
  const idx = db.anniversaries.indexOf(a);
  if (idx < 0) return flashToast('記念日が更新されました。開き直してください');
  db.anniversaries.splice(idx, 1);
  if (!save()) { db.anniversaries.splice(idx,0,a); return flashToast('保存できないため削除を中止しました'); }
  scheduleReminderSync(); renderAnniv(); refreshPersonAnniversaries();
  showUndoToast(`「${a.title}」を削除しました`, () => {
    if (db.anniversaries.some(entry=>entry.id===a.id)) return;
    db.anniversaries.splice(Math.min(idx, db.anniversaries.length), 0, a);
    if (!save()) { db.anniversaries.splice(db.anniversaries.indexOf(a),1); return flashToast('取り消しを保存できませんでした'); }
    scheduleReminderSync(); renderAnniv(); refreshPersonAnniversaries();
  });
}
// 記念日アイコンの選択UI（絵文字ではなく線アイコン）
document.querySelectorAll('#a-icon-seg button').forEach((b) => {
  b.innerHTML = ICONS[b.dataset.icon] || ICONS.sparkles;
  b.addEventListener('click', () => {
    document.querySelectorAll('#a-icon-seg button').forEach((x) => x.classList.remove('is-active'));
    b.classList.add('is-active');
  });
});
function setAnnivIconSel(name) {
  const n = ANNIV_ICONS.includes(name) ? name : 'sparkles';
  document.querySelectorAll('#a-icon-seg button').forEach((b) => b.classList.toggle('is-active', b.dataset.icon === n));
}
function getAnnivIconSel() {
  const b = document.querySelector('#a-icon-seg button.is-active');
  return b ? b.dataset.icon : 'sparkles';
}
$('#anniv-close').addEventListener('click', () => { $('#anniv-scrim').hidden = true; });
$('#anniv-scrim').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.hidden = true; });
$('#anniv-delete').addEventListener('click', () => {
  if (annivEditing) { $('#anniv-scrim').hidden = true; deleteAnniv(annivEditing); annivEditing = null; }
});
$('#anniv-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const title = $('#a-title').value.trim();
  if (!title) { $('#a-title').focus(); return; }
  const holiday = $('#a-holiday').value;
  const date = holiday ? TaskareReminders.holiday(holiday, new Date().getFullYear()) : $('#a-date').value || todayKey();
  const repeat = holiday ? 'yearly' : $('#a-repeat').value;
  const reminders = [...document.querySelectorAll('#a-reminders input:checked')].map((input) => Number(input.value));
  const icon = getAnnivIconSel();
  const people = Array.from(document.querySelectorAll('#a-people input:checked'),box=>box.value);
  const folderId = $('#a-folder').value;
  const memo = $('#a-memo').value.trim();
  const prior = db.anniversaries;
  if (annivEditing && !prior.includes(annivEditing)) return flashToast('記念日が更新されました。開き直してください');
  db.anniversaries = prior.slice();
  if (annivEditing) {
    const updated = {...annivEditing};
    db.anniversaries[prior.indexOf(annivEditing)] = updated;
    Object.assign(updated,{title,date,repeat,icon,holiday,reminders,memo,folderId,people});
    delete updated.yearly;
  } else {
    db.anniversaries.push({ id: newId('a'), title, date, repeat, icon, holiday, reminders, memo, folderId, people });
  }
  if (!save()) { db.anniversaries = prior; return flashToast('保存できませんでした。入力は残っています'); }
  if (ui.annivFolder != null) ui.annivFolder = folderId;
  $('#anniv-scrim').hidden = true;
  scheduleReminderSync();
  annivEditing = null;
  renderAnniv(); refreshPersonAnniversaries();
});

/* ========== v14: 色ルール（色の意味を自分で決めるメモ） ========== */

function renderColorRuleCard() {
  const wrap = $('#colorrule-body');
  if (!wrap) return;
  wrap.textContent = '';
  const dark = effectiveDark();
  if (!db.colorRules.length) { // 何もなければ使い方の例（薄く表示）
    for (const [ex, cid] of [['村山さん', 'blue'], ['遊び', 'green'], ['仕事', 'orange']]) {
      const row = el('div', 'cr-row is-example');
      const sw = el('span', 'cr-swatch');
      sw.style.background = (ACCENTS[cid] || ACCENTS.green)[dark ? 'dark' : 'light'];
      row.append(sw, el('span', 'cr-label', `例：${ex}`));
      wrap.append(row);
    }
  }
  for (const rule of db.colorRules) {
    const row = el('div', 'cr-row');
    const sw = el('button', 'cr-swatch');
    sw.type = 'button';
    sw.style.background = (ACCENTS[rule.color] || ACCENTS.green)[dark ? 'dark' : 'light'];
    sw.setAttribute('aria-label', '色を切り替え');
    sw.addEventListener('click', () => {
      rule.color = ACCENT_KEYS[(ACCENT_KEYS.indexOf(rule.color) + 1) % ACCENT_KEYS.length];
      save(); renderColorRuleCard();
    });
    const name = document.createElement('input');
    name.type = 'text'; name.maxLength = 20; name.value = rule.label;
    name.addEventListener('blur', () => { rule.label = name.value.trim() || rule.label; save(); });
    const del = el('button', 'iconbtn');
    del.type = 'button'; del.setAttribute('aria-label', '削除'); del.innerHTML = ICONS.trash;
    del.addEventListener('click', () => {
      const idx = db.colorRules.indexOf(rule);
      db.colorRules.splice(idx, 1);
      save(); renderColorRuleCard();
    });
    row.append(sw, name, del);
    wrap.append(row);
  }
  const form = el('div', 'sh-form');
  const input = document.createElement('input');
  input.type = 'text'; input.maxLength = 20; input.placeholder = '名前や意味（例：村山さん / 遊び）';
  const add = el('button', 'cta ghost', '追加');
  add.type = 'button';
  add.addEventListener('click', () => {
    const v = input.value.trim();
    if (!v) return;
    db.colorRules.push({ id: newId('cr'), label: v, color: ACCENT_KEYS[db.colorRules.length % ACCENT_KEYS.length] });
    input.value = '';
    save(); renderColorRuleCard();
  });
  form.append(input, add);
  wrap.append(form);
}

/* ========== v14: 期間のふりかえりメモ（週・月・年ごとに書き溜め→見返し） ========== */

function periodNoteKey(period, offset = 0) {
  const start = periodStart(period, offset);
  if (period === 'week') return `w:${toKey(start)}`;
  if (period === 'month') return `m:${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`;
  return `y:${start.getFullYear()}`;
}
function periodNoteLabel(key) {
  const [t, rest] = key.split(':');
  if (t === 'w') { const s = fromKey(rest); const e2 = addDays(s, 6); return `${s.getMonth() + 1}/${s.getDate()}〜${e2.getMonth() + 1}/${e2.getDate()}の週`; }
  if (t === 'm') { const [y, m] = rest.split('-'); return `${y}年${Number(m)}月`; }
  return `${rest}年`;
}
function renderPeriodNote(container, period, periodLabel, offset = 0) {
  const key = periodNoteKey(period, offset);
  const card = el('div', 'card chart-card');
  card.append(el('p', 'section-label', `${periodLabel}のふりかえりメモ`));
  const ta = document.createElement('textarea');
  ta.className = 'period-note';
  ta.rows = 2;
  ta.maxLength = 1000;
  ta.placeholder = `${periodLabel}どうだった？よかったこと・気づき・来${period === 'week' ? '週' : period === 'month' ? '月' : '年'}やりたいこと…`;
  ta.value = db.periodNotes[key] || '';
  ta.addEventListener('blur', () => {
    const v = ta.value.trim();
    if (v) db.periodNotes[key] = v; else delete db.periodNotes[key];
    save();
  });
  card.append(ta);
  // これまでのメモ（同じ種類＝週なら週・月なら月…を新しい順に）
  const past = Object.keys(db.periodNotes)
    .filter((k) => k[0] === key[0] && k !== key)
    .sort().reverse();
  if (past.length) {
    const rev = el('div', 'pn-review');
    rev.append(el('p', 'section-label', 'これまでのメモ'));
    for (const k of past) {
      const row = el('div', 'pn-row');
      row.append(el('span', 'pn-date', periodNoteLabel(k)));
      row.append(el('span', 'pn-text', db.periodNotes[k]));
      rev.append(row);
    }
    card.append(rev);
  }
  container.append(card);
}


/* ========== v92: 天気（Open-Meteo）と祝日（holidays-jp） ==========
   どちらも APIキー不要・登録不要・無料。CORSも許可されているので中継サーバーは要らない。
   取れなかったときは今までどおりの表示に戻るだけ（オフラインでも壊れない）。 */

/* ----- 天気（Open-Meteo） ----- */

const WX_PLACES = [
  { id: 'sapporo', name: '札幌', lat: 43.06, lon: 141.35 },
  { id: 'sendai', name: '仙台', lat: 38.27, lon: 140.87 },
  { id: 'niigata', name: '新潟', lat: 37.90, lon: 139.02 },
  { id: 'kanazawa', name: '金沢', lat: 36.56, lon: 136.66 },
  { id: 'tokyo', name: '東京', lat: 35.68, lon: 139.76 },
  { id: 'yokohama', name: '横浜', lat: 35.44, lon: 139.64 },
  { id: 'shizuoka', name: '静岡', lat: 34.98, lon: 138.38 },
  { id: 'nagoya', name: '名古屋', lat: 35.18, lon: 136.91 },
  { id: 'kyoto', name: '京都', lat: 35.01, lon: 135.77 },
  { id: 'osaka', name: '大阪', lat: 34.69, lon: 135.50 },
  { id: 'kobe', name: '神戸', lat: 34.69, lon: 135.20 },
  { id: 'hiroshima', name: '広島', lat: 34.39, lon: 132.46 },
  { id: 'takamatsu', name: '高松', lat: 34.34, lon: 134.05 },
  { id: 'fukuoka', name: '福岡', lat: 33.59, lon: 130.40 },
  { id: 'kagoshima', name: '鹿児島', lat: 31.60, lon: 130.56 },
  { id: 'naha', name: '那覇', lat: 26.21, lon: 127.68 },
];
const WX_TTL = 3 * 60 * 60 * 1000; // 3時間ごとに取り直す（無料枠にやさしく）
let wxFetching = false;

function wxCfg() { return db.settings.weather || (db.settings.weather = { on: false, place: 'tokyo' }); }
function wxPlace() {
  const c = wxCfg();
  if (c.place === 'here' && typeof c.lat === 'number') return { key: `here:${c.lat.toFixed(2)},${c.lon.toFixed(2)}`, name: c.name || '現在地', lat: c.lat, lon: c.lon };
  const p = WX_PLACES.find((x) => x.id === c.place) || WX_PLACES.find((x) => x.id === 'tokyo');
  return { key: p.id, name: p.name, lat: p.lat, lon: p.lon };
}
/* WMOの天気コード → 絵文字・ことば・Notionの「天気」（晴れ／くもり／雨／雪の4択） */
function wxLook(code) {
  const c = Number(code);
  if (c === 0) return { e: '☀️', t: '晴れ', n: '晴れ' };
  if (c === 1) return { e: '🌤', t: 'おおむね晴れ', n: '晴れ' };
  if (c === 2) return { e: '⛅️', t: '晴れときどきくもり', n: '晴れ' };
  if (c === 3) return { e: '☁️', t: 'くもり', n: 'くもり' };
  if (c === 45 || c === 48) return { e: '🌫', t: 'きり', n: 'くもり' };
  if (c >= 51 && c <= 57) return { e: '🌦', t: '霧雨', n: '雨' };
  if (c >= 61 && c <= 67) return { e: '🌧', t: '雨', n: '雨' };
  if (c >= 71 && c <= 77) return { e: '❄️', t: '雪', n: '雪' };
  if (c >= 80 && c <= 82) return { e: '🌦', t: 'にわか雨', n: '雨' };
  if (c === 85 || c === 86) return { e: '🌨', t: 'にわか雪', n: '雪' };
  if (c >= 95) return { e: '⛈', t: '雷雨', n: '雨' };
  return { e: '🌡', t: '—', n: null };
}
function wxFor(key) {
  if (!wxCfg().on) return null;
  const w = db.weather;
  if (!w || !w.daily) return null;
  const d = w.daily[key];
  return d ? { ...d, look: wxLook(d.c) } : null;
}
function wxText(key) { // 「☀️ 晴れ 32°/24° ☔️20%」
  const d = wxFor(key);
  if (!d) return '';
  const pop = typeof d.pop === 'number' && d.pop >= 20 ? ` ☔️${d.pop}%` : '';
  return `${d.look.e} ${d.look.t} ${d.hi}°/${d.lo}°${pop}`;
}
async function wxFetch(force) {
  const c = wxCfg();
  if (!c.on || wxFetching || !navigator.onLine) return;
  const p = wxPlace();
  const cache = db.weather;
  if (!force && cache && cache.place === p.key && Date.now() - cache.at < WX_TTL) return;
  wxFetching = true;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}`
      + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
      + '&timezone=Asia%2FTokyo&forecast_days=10&past_days=3';
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    const d = await res.json();
    const times = (d.daily && d.daily.time) || [];
    if (!times.length) throw new Error('no data');
    const daily = {};
    times.forEach((k, i) => {
      daily[k] = {
        c: d.daily.weather_code[i],
        hi: Math.round(d.daily.temperature_2m_max[i]),
        lo: Math.round(d.daily.temperature_2m_min[i]),
        pop: d.daily.precipitation_probability_max[i],
      };
    });
    db.weather = { place: p.key, name: p.name, at: Date.now(), daily };
    persistLocal();
    renderAll();
  } catch (err) {
    console.warn('weather fetch failed', err); // 取れなくても今までどおり動く
  } finally {
    wxFetching = false;
  }
}
function wxUseHere() { // 現在地から緯度経度を1回だけもらう（保存はこの端末のみ）
  if (!navigator.geolocation) { flashToast('この端末では現在地を使えません'); return; }
  flashToast('現在地を確認しています…');
  navigator.geolocation.getCurrentPosition((pos) => {
    const c = wxCfg();
    c.place = 'here';
    c.lat = Math.round(pos.coords.latitude * 100) / 100; // 細かすぎる位置は持たない
    c.lon = Math.round(pos.coords.longitude * 100) / 100;
    c.name = '現在地';
    c.on = true;
    persistLocal();
    wxFetch(true);
    renderAll();
  }, () => { flashToast('現在地を取得できませんでした（設定から地点を選んでね）'); }, { timeout: 8000, maximumAge: 30 * 60 * 1000 });
}

/* ----- 祝日（holidays-jp・APIキー不要の静的JSON） ----- */

const HD_TTL = 30 * 24 * 60 * 60 * 1000; // 祝日はめったに変わらないので30日に1回でいい
let hdFetching = false;
function holidayName(d) {
  const h = db.holidays;
  if (!h || !h.map) return null;
  const k = toKey(d);
  if (k < h.min || k > h.max) return null; // 取得できている範囲の外は分からない
  return h.map[k] || null;
}
function holidayCovered(d) {
  const h = db.holidays;
  if (!h || !h.map) return false;
  const k = toKey(d);
  return k >= h.min && k <= h.max;
}
async function hdFetch() {
  if (hdFetching || !navigator.onLine) return;
  const h = db.holidays;
  if (h && h.at && Date.now() - h.at < HD_TTL) return;
  hdFetching = true;
  try {
    const res = await fetch('https://holidays-jp.github.io/api/v1/date.json');
    if (!res.ok) throw new Error(String(res.status));
    const map = await res.json();
    const keys = Object.keys(map).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort();
    if (!keys.length) throw new Error('no data');
    db.holidays = { at: Date.now(), min: keys[0], max: keys[keys.length - 1], map };
    persistLocal();
    renderAll();
  } catch (err) {
    console.warn('holidays fetch failed', err); // 取れなければ従来の計算のまま
  } finally {
    hdFetching = false;
  }
}

/* ----- 設定カード ----- */

function renderWeatherCard() {
  const wrap = $('#weather-body');
  if (!wrap) return;
  wrap.textContent = '';
  const c = wxCfg();

  const tg = el('label', 'sync-toggle');
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.checked = !!c.on;
  cb.addEventListener('change', () => {
    c.on = cb.checked;
    persistLocal();
    if (c.on) wxFetch(true); else renderAll();
    renderWeatherCard();
  });
  tg.append(cb, ' 天気を表示する');
  wrap.append(tg);

  if (!c.on) {
    wrap.append(el('p', 'hint', 'オンにすると「日」と「時間」の画面に天気が出ます。Open-Meteo（APIキー不要・無料）から3時間おきに取得します。'));
    return;
  }

  wrap.append(el('label', 'f-label', '地点'));
  const sel = document.createElement('select');
  for (const p of WX_PLACES) {
    const o = document.createElement('option');
    o.value = p.id; o.textContent = p.name;
    sel.append(o);
  }
  if (c.place === 'here') {
    const o = document.createElement('option');
    o.value = 'here'; o.textContent = `現在地（${c.lat}, ${c.lon}）`;
    sel.append(o);
  }
  sel.value = c.place || 'tokyo';
  sel.addEventListener('change', () => { c.place = sel.value; persistLocal(); wxFetch(true); });
  wrap.append(sel);

  const here = el('button', 'cta ghost', '現在地から設定する');
  here.type = 'button';
  here.addEventListener('click', wxUseHere);
  wrap.append(here);

  const now = wxText(todayKey());
  wrap.append(el('p', 'hint', now
    ? `今日の${(db.weather || {}).name || ''}：${now}（${new Date(db.weather.at).toLocaleString('ja-JP')} 更新）`
    : '天気はまだ取得できていません（オフラインのときは前回の内容を使います）。'));
  wrap.append(el('p', 'hint', '位置情報はこの端末にだけ保存され、どこにも送りません（天気の取得に緯度経度だけを使います）。'));
}

/* ========== v15: Notion連携（Cloudflare Worker中継で日々の記録をNotionへ） ========== */

let notionPushTimer = null;
let notionBacklogRunning = false;
function notionCfg() { return db.settings.notion || (db.settings.notion = { url: '', secret: '', dbId: '', on: false }); }
function notionReady() { const n = notionCfg(); return Boolean(n.url && n.secret && n.dbId); }

// その日の記録をひとまとめに（日記＝タスク/予定の日記＋ひとことメモ）
function notionDayPayload(key) {
  const n = notionCfg();
  const diaries = [];
  const memos = [];
  const log = db.dayLogs[key];
  if (log) diaries.push(`【${dayLogName()}】${log}`);
  const note = db.notes[key];
  if (note) diaries.push(`【ひとこと】${note}`);
  for (const it of itemsFor(key)) {
    if (it.kind === 'event') memos.push(`【予定】${it.time ? `${it.time} ` : ''}${it.title}`);
    const dv = diaryFor(it);
    if (dv) diaries.push(`【${it.title}】${dv}`);
    const mv = memoFor(it);
    if (mv) memos.push(`【${it.title}】${mv}`);
    const subs = subsFor(it.ref, it.key);
    if (subs && subs.length) memos.push(`【${it.title}｜詳細】${subs.map((s) => `${s.done ? '✓' : '・'}${s.title}`).join(' ')}`);
  }
  const d = fromKey(key);
  const rec = db.sleep[key] || {};
  return {
    dbId: n.dbId,
    date: key,
    title: `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日（${WD_JA[d.getDay()]}）`,
    diary: diaries.join('\n') || null,       // あのね。ノート＋ひとこと＋各タスク/予定の日記（全文）
    memo: memos.join('\n') || null,          // 各タスク/予定の「メモ」をまとめて反映
    doneCount: tasksStatsFor(key).done,
    bed: rec.bed || null,
    wake: rec.wake || null,
    // その日にやったタスク名（設定ONのときだけ。空の日も送って前日の内容が残らないようにする）
    tasks: n.tasks ? itemsFor(key).filter((i) => i.kind === 'task' && i.done).map((i) => `・${i.title}`).join('\n') : undefined,
    // 天気（設定ONのときだけ）。Notion側は「晴れ／くもり／雨／雪」のセレクトなので、その4つに寄せる。
    // データが無い日は送らない＝手で選んだ天気を空で上書きしない
    weather: (n.weather && wxCfg().on && ((wxFor(key) || {}).look || {}).n) || undefined,
  };
}

function notionPayloadSig(payload) {
  return JSON.stringify(payload);
}
function notionDayMeaningful(key, payload = notionDayPayload(key)) {
  return Boolean(payload.diary || payload.memo || payload.doneCount || payload.bed || payload.wake || payload.tasks);
}
function notionCandidateKeysThrough(untilKey = todayKey()) {
  return Array.from({ length: 10 }, (_, i) => toKey(addDays(fromKey(untilKey), -i)));
}
function notionUnsyncedKeys(untilKey = todayKey()) {
  const n = notionCfg();
  n.syncedDays = n.syncedDays || {};
  return notionCandidateKeysThrough(untilKey).filter((key) => {
    const payload = notionDayPayload(key);
    if (!notionDayMeaningful(key, payload)) return false;
    return n.syncedDays[key] !== notionPayloadSig(payload);
  });
}

async function notionPush(key, { silent = true, archive = false } = {}) {
  if (TaskareVault.needsReview() || !TaskareVault.ok()) return false;
  const n = notionCfg();
  if (!notionReady()) { if (!silent) flashToast('先にNotion連携の設定（URL・合言葉・DB ID）を入れてね'); return false; }
  const payload = notionDayPayload(key);
  if (!notionDayMeaningful(key, payload)) { if (!silent) flashToast('この日はNotionに送る記録がまだありません'); return false; }
  try {
    const res = await fetch(n.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-TC-Secret': n.secret },
      body: JSON.stringify({ ...payload, archiveDiary: archive && payload.diary?.length > 2000 }),
    });
    const data = await res.json().catch(() => ({}));
    if (data.ok && ((archive && payload.diary?.length > 2000 && !data.archived) || (payload.diary?.length > 95000 && !data.fullDiary))) {
      data.error = '本文保存未確認・Notion中継を更新してください';
    }
    if (!res.ok || data.error || data.ok !== true) {
      const code = [data.error || res.status, data.status].filter(Boolean).join(' ');
      n.syncErrors = n.syncErrors || {};
      n.syncErrors[key] = `送信エラー (${code})`;
      persistLocal();
      if (!silent) flashToast(`Notionへ送れませんでした（${code}）`);
      return false;
    }
    n.syncedDays = n.syncedDays || {};
    n.syncedDays[key] = notionPayloadSig(payload);
    if (n.syncErrors) delete n.syncErrors[key];
    n.lastPushAt = Date.now();
    n.lastPushKey = key;
    persistLocal();
    if (!silent) flashToast(data.archived ? 'Notionのページ本文にも保存しました' : data.updated ? 'Notionのページを更新しました' : 'Notionにページを作成しました');
    if (ui.screen === 'settings') renderNotionCard();
    return true;
  } catch (err) {
    n.syncErrors = n.syncErrors || {};
    n.syncErrors[key] = '通信に失敗しました';
    persistLocal();
    if (!silent) flashToast('Notionへの送信に失敗しました（Worker URLを確認してね）');
    return false;
  }
}
async function notionPushBacklog({ silent = true } = {}) {
  if (notionBacklogRunning) return false;
  if (!notionReady()) { if (!silent) flashToast('先にNotion連携の設定（URL・合言葉・DB ID）を入れてね'); return false; }
  const keys = notionUnsyncedKeys(todayKey());
  if (!keys.length) { if (!silent) flashToast('Notionに未反映の日はありません'); return true; }
  notionBacklogRunning = true;
  if (ui.screen === 'settings') refreshNotionShortcut(keys);
  let ok = 0;
  try {
    for (const key of keys) {
      const pushed = await notionPush(key, { silent: true });
      if (pushed) ok += 1;
    }
  } finally {
    notionBacklogRunning = false;
  }
  if (!silent) flashToast(ok === keys.length ? `${ok}日分をNotionに反映しました` : `${ok}/${keys.length}日分を反映しました（失敗日は再送できます）`);
  if (ui.screen === 'settings') renderNotionCard();
  return ok === keys.length;
}
// 保存後の自動送信（ON時・未反映の日だけ・8秒デバウンスで無料枠にやさしく）
function scheduleNotionPush() {
  if (!notionCfg().on || !notionReady()) return;
  clearTimeout(notionPushTimer);
  notionPushTimer = setTimeout(() => notionPushBacklog({ silent: true }), 8000);
}

function refreshNotionShortcut(unsynced = notionReady() ? notionUnsyncedKeys(todayKey()) : []) {
  const shortcut = $('.notion-shortcut');
  if (shortcut) {
    shortcut.hidden = !notionReady();
    shortcut.disabled = notionBacklogRunning || !unsynced.length;
    shortcut.textContent = notionBacklogRunning ? 'Notionに送信中…' : unsynced.length
      ? `Notionに送る · 直近10日の未反映 ${unsynced.length}日分` : 'Notion · 直近10日は反映済み';
  }
}

function renderNotionCard() {
  const wrap = $('#notion-body');
  if (!wrap) return;
  const connection = el('details', 'notion-connection');
  connection.open = !!wrap.querySelector('details[open]');
  connection.append(el('summary', '', notionReady() ? '接続設定（設定済み）' : '接続設定'));
  wrap.textContent = '';
  const n = notionCfg();
  const field = (label, key, ph, type) => {
    const l = el('label', 'f-label', label);
    const inp = document.createElement('input');
    inp.type = type || 'text';
    inp.autocomplete = 'off';
    inp.id = 'notion-' + key;
    l.htmlFor = inp.id;
    inp.value = n[key] || '';
    inp.placeholder = ph;
    inp.addEventListener('change', () => {
      n[key] = inp.value.trim();
      persistLocal();
      connection.querySelector('summary').textContent = notionReady() ? '接続設定（設定済み）' : '接続設定';
      btn.disabled = !notionReady();
      allBtn.disabled = !notionReady() || notionBacklogRunning;
      refreshNotionShortcut();
    });
    connection.append(l, inp);
  };
  wrap.append(connection);
  field('Worker URL', 'url', 'https://xxx.workers.dev');
  field('合言葉（Workerに設定した TC_SHARED_SECRET）', 'secret', '長めの文字列', 'password');
  field('NotionデータベースID', 'dbId', '32桁の英数字', 'password');

  const tg = el('label', 'sync-toggle');
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.checked = n.on !== false && !!n.on;
  cb.addEventListener('change', () => { n.on = cb.checked; persistLocal(); });
  tg.append(cb, ' 保存時に自動でNotionへ送る（未反映の日）');
  wrap.append(tg);

  const tg2 = el('label', 'sync-toggle');
  const cb2 = document.createElement('input');
  cb2.type = 'checkbox';
  cb2.checked = !!n.tasks;
  cb2.addEventListener('change', () => { n.tasks = cb2.checked; persistLocal(); });
  tg2.append(cb2, ' その日にやったタスクの名前も送る');
  wrap.append(tg2);
  wrap.append(el('p', 'hint', 'オンにすると、完了したタスクのタイトルだけを箇条書きでNotionの「タスク」プロパティに入れます。使う前に、Notionのデータベースに「タスク」という名前のテキスト（リッチテキスト）プロパティを追加して、Workerを最新の notion-worker.js に貼り替えてください。'));

  const tg3 = el('label', 'sync-toggle');
  const cb3 = document.createElement('input');
  cb3.type = 'checkbox';
  cb3.checked = !!n.weather;
  cb3.addEventListener('change', () => { n.weather = cb3.checked; persistLocal(); renderNotionCard(); });
  tg3.append(cb3, ' その日の天気も送る');
  wrap.append(tg3);
  wrap.append(el('p', 'hint', wxCfg().on
    ? 'Notionの「天気」（晴れ／くもり／雨／雪のセレクト）に自動で入ります。手で選んだ内容は上書きされます。'
    : '※ 先に「天気」の設定をオンにしてください（オフのあいだは送られません）。Notionの「天気」（晴れ／くもり／雨／雪のセレクト）に自動で入ります。'));

  const btn = el('button', 'cta', '今日の記録をNotionに送る');
  btn.type = 'button';
  btn.disabled = !notionReady();
  btn.addEventListener('click', () => notionPush(todayKey(), { silent: false }));
  wrap.append(btn);

  const unsynced = notionReady() ? notionUnsyncedKeys(todayKey()) : [];
  refreshNotionShortcut(unsynced);
  const allBtn = el('button', 'cta ghost', unsynced.length ? `直近10日間の未反映${unsynced.length}日分を送る` : '直近10日間の未反映を確認');
  allBtn.type = 'button';
  allBtn.disabled = !notionReady() || notionBacklogRunning;
  allBtn.addEventListener('click', () => notionPushBacklog({ silent: false }));
  wrap.append(allBtn);
  wrap.append(el('p', 'hint', '対象は今日を含む10日間。あのね。ノートはNotionの「日記」に入ります。'));
  for (const key of unsynced) {
    if (n.syncErrors?.[key]) wrap.append(el('p', 'hint', `${key}：${n.syncErrors[key]}`));
  }

  if (n.lastPushAt) wrap.append(el('p', 'hint', `最後に送信: ${new Date(n.lastPushAt).toLocaleString('ja-JP')}${n.lastPushKey ? `（${n.lastPushKey}）` : ''}`));
}

// 天気と祝日は起動の少しあとに取りにいく（初回描画を邪魔しない）
setTimeout(() => { hdFetch(); wxFetch(); }, 1500);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { hdFetch(); wxFetch(); } });

/* ========== PWA ========== */

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      // オフライン対応が効かないだけでアプリ本体は動く
      console.warn('Task Calendar: service worker registration failed', err);
    });
  });
}

/* ========== init ========== */

window.addEventListener('pageshow', () => { if (db.settings.paletteRotation) refreshRotation(); });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && db.settings.paletteRotation) refreshRotation();
});

TaskareVault.boot();
applyTheme();
applyFont();
applySize();
applyStyle();
applyPalette();
applyZoomLock();
applyStickyHeader();
// 実行中タイマーの復元（リロード・再起動後）
if (db.running) {
  const r = db.running;
  if (!r.paused && !r.finished && r.endAt && r.endAt - Date.now() <= 0) {
    r.finished = true;
    r.remainingMs = 0;
    r.endAt = null;
    save();
  }
  startTick();
}
ui.selectedKey = todayKey();
if (new URLSearchParams(location.search).get('reminders') === '1') {
  db.settings.hidden = db.settings.hidden || {};
  delete db.settings.hidden['nav:anniv'];
  ui.screen = 'anniv';
}
// 起動時に開くビュー（設定。既定は「日」。隠しているビューなら applyVisibility が安全に「日」へ退避）
ui.view = db.settings.startView || 'day';
applyAppIcon();
const verEl = document.getElementById('app-version');
if (verEl) verEl.textContent = `TaskARE ${APP_VERSION}`;
// シート等モーダルの「暗い余白」を指でドラッグしても背面（カレンダー）が動かないように＝iOSの揺れ防止。
// 中身（シート）のスクロールは target が余白そのものではないので妨げない。
document.querySelectorAll('[id$="-scrim"]').forEach((scrim) => {
  scrim.addEventListener('touchmove', (e) => { if (e.target === scrim) e.preventDefault(); }, { passive: false });
});
renderAll();
if (window.TaskareBuddy) window.TaskareBuddy.controller = window.TaskareBuddy.init({ guide: HELP_FAQ, getUser: () => fbUser, apiUrl: () => window.TC_BUDDY_API_URL || '' });
