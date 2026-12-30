'use strict';

/* Task Calendar service worker — オフラインでも開けるようにする（PWA）。
   スコープはこのアプリのディレクトリのみ。他のNESTアプリには影響しない。 */

const CACHE_NAME = 'task-calendar-v144';
const ASSETS = [
  './assets/scene-sakura.webp',
  './assets/scene-seasalt.webp',
  './assets/scene-momiji.webp',
  './assets/scene-yukinko.webp',
  './assets/scene-fuurin.webp',
  './assets/scene-komorebi.webp',
  './assets/scene-hinoko.webp',
  './assets/scene-yamabiko.webp',
  './',
  './index.html',
  './style.css?v=142',
  './tokens.css?v=115',
  './vendor/readings.js?v=115',
  './event-tools.js?v=135',
  './profile-paper.js?v=128',
  './profile-paper.css?v=140',
  './profile-avatar.js?v=140',
  './assets/avatar-sheep.svg',
  './assets/avatar-squirrel.svg',
  './assets/avatar-bunny.svg',
  './assets/avatar-snake.svg',
  './assets/avatar-dog.svg',
  './assets/avatar-tiger.svg',
  './focus-scenes.js?v=126',
  './focus-scenes.css?v=121',
  './landscape.css?v=122',
  './ledger.css?v=144',
  './ledger.js?v=144',
  './vault.js?v=138',
  './vault.css?v=129',
  './starlight.js?v=132',
  './starlight.css?v=126',
  './local-tools.js?v=133',
  './month-select.js?v=142',
  './google-review.js?v=136',
  './system-palettes.css?v=139',
  './system-timers.css?v=141',
  './system-palettes.js?v=138',
  './system-timers.js?v=141',
  './app.js?v=144',
  './friend-poll.js?v=120',
  './friend-poll.css?v=120',
  './wardrobe.js?v=138',
  './wardrobe.css?v=122',
  './voice.js?v=132',
  './buddy.js?v=142',
  './buddy.css?v=120',
  './assets/toggle-squirrel.svg',
  './assets/toggle-sheep.svg',
  './assets/toggle-poodle.svg',
  './assets/buddy-moco.png',
  './assets/buddy-stella.png',
  './assets/buddy-poco.png',
  './booking-client.js?v=109',
  './booking.css?v=108',
  './reminder-core.js?v=108',
  './reminder-client.js?v=133',
  './record-tools.js?v=128',
  './expressive-themes.css?v=121',
  './assets/collage.png',
  './assets/gallery.png',
  './assets/aquarium.png',
  './assets/woodland.png',
  './assets/cosmos.png',
  './firebase-config.js?v=110',
  './vendor/firebase-app-compat.js?v=29',
  './vendor/firebase-auth-compat.js?v=29',
  './vendor/firebase-firestore-compat.js?v=29',
  './manifest.webmanifest',
  './icons/icon.svg?v=108',
  './icons/icon-dark.svg?v=108',
  './icons/default-dark-180.png',
  './icons/logo-512.png',
  './icons/logo-dark-512.png',
  './icons/logo-180.png',
  './icons/logo-dark-180.png',
  './icons/favicon-32.png?v=108',
  './icons/apple-touch-icon.png?v=108',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => /^task-calendar-v[0-9]+$/.test(k) && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  // ページ本体はネット優先（更新をすぐ反映）、圏外ならキャッシュへ
  if (request.mode === 'navigate') {
    // Never persist a sharing code or OAuth callback as a cache key.
    if (new URL(request.url).search) {
      event.respondWith(fetch(request,{cache:'no-store'}).catch(()=>caches.match('./index.html')));
      return;
    }
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return res;
        })
        .catch(() => caches.match(request).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  // CSS/JS/画像はキャッシュ優先＋裏で更新（stale-while-revalidate）
  event.respondWith(
    caches.match(request).then((hit) => {
      const refresh = fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => hit);
      return hit || refresh;
    })
  );
});

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data?.json() || {}; } catch { /* Always show a visible notification. */ }
  event.waitUntil(self.registration.showNotification(String(data.title || 'TaskARE').slice(0, 100), {
    body: String(data.body || '大切な日を確認しましょう。').slice(0, 800),
    icon: new URL('./icons/icon-192.png', self.registration.scope).href,
    tag: String(data.tag || 'taskare-reminder').slice(0, 100),
    data: { destination: 'reminders' },
  }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.destination === 'reminders' ? './?reminders=1' : './', self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clients) => {
    const existing = clients.find((client) => client.url.startsWith(self.registration.scope));
    if (existing) { await existing.navigate(url); return existing.focus(); }
    return self.clients.openWindow(url);
  }));
});
