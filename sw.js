
const CACHE = 'barname-v4';
const ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './css/tailwind.css',
  './js/data.js',
  './js/components.js',
  './js/schedule.js',
  './js/tasks.js',
  './js/app.js',
  './libs/alpine.min.js',
  './libs/chart.umd.js',
  './libs/iro.min.js',
  './libs/sortable.min.js',
  './libs/jalalidatepicker.min.js',
  './libs/jalalidatepicker.min.css',
  './fonts/Vazirmatn-Variable.woff2',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

const NEVER_CACHE = [
  '/data.json',
  'data.json'
];

function shouldNeverCache(url) {
  const path = new URL(url).pathname;
  return NEVER_CACHE.some(f => path.endsWith(f)) || path.includes('data.json') || path.startsWith('/api/');
}

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = req.url;

  if (req.method !== 'GET') {
    return;
  }

  if (shouldNeverCache(url)) {
    e.respondWith(
      fetch(req, { cache: 'no-store' })
        .catch(() => new Response(JSON.stringify({ error: 'offline' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' }
        }))
    );
    return;
  }

  if (req.headers.get('accept')?.includes('text/html') || url.endsWith('.html') || url.endsWith('/')) {
    e.respondWith(
      fetch(req)
        .then(res => {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(req, clone));
          return res;
        })
        .catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(cached => {
      if (cached) return cached;
      return fetch(req).then(res => {

        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(req, clone));
        }
        return res;
      }).catch(() => caches.match('./index.html'));
    })
  );
});

self.addEventListener('message', e => {
  if (e.data === 'CLEAR_CACHE') {
    caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k))))
      .then(() => self.clients.matchAll().then(clients => {
        clients.forEach(c => c.postMessage('CACHE_CLEARED'));
      }));
  }
  if (e.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
