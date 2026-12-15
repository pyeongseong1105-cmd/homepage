// 생산기술 오피스 서비스 워커: 앱 화면을 저장해 두고, 새 버전이 있으면 네트워크에서 먼저 받는다.
const C = 'office-v13';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return; // 팀 서버 호출(POST)은 건드리지 않는다
  const u = new URL(r.url);
  const save = res => { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)); return res; };
  if (u.origin === self.location.origin) {
    // no-cache: 브라우저 캐시가 있어도 서버에 새 버전이 있는지 먼저 확인
    e.respondWith(fetch(r, { cache: 'no-cache' }).then(save).catch(() => caches.match(r).then(m => m || caches.match('index.html'))));
  } else if (u.host === 'fonts.googleapis.com' || u.host === 'fonts.gstatic.com') {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(save)));
  }
});
