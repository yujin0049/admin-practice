/* 실행 시 항상 새 버전을 먼저 받는다(네트워크 우선, 캐시 무시). 인터넷이 없을 때만 저장본. */
var CACHE = 'admin-practice-v03r2';
var FILES = [
  './', './index.html', './manifest.webmanifest',
  './css/style.css?v=03r2', './js/tasks.js?v=03r2', './js/app.js?v=03r2',
  './icons/apple-touch-icon.png', './icons/icon-192.png', './icons/icon-512.png',
  './icons/icon-maskable-512.png', './icons/favicon-32.png'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  /* version.json 은 저장하지 않음(강제 갱신 확인용) */
  if (url.pathname.indexOf('version.json') >= 0) {
    e.respondWith(fetch(req, { cache: 'no-store' }).catch(function () { return new Response('{"version":""}', { headers: { 'Content-Type': 'application/json' } }); }));
    return;
  }
  e.respondWith(
    fetch(req, { cache: 'no-store' }).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then(function (hit) {
        if (hit) return hit;
        if (req.mode === 'navigate') return caches.match('./index.html');
      });
    })
  );
});
