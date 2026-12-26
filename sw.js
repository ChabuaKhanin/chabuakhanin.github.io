const CACHE_NAME = 'chao-khanin-tipomia-v15';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './video-tools.js',
  './pdf-tools.js',
  './img-tools.js',
  './pro-tools.js',
  './extra-tools.js',
  './manifest.json',
  './media/aai-jong-lao.mp3',
  './vendor/lame.min.js',
  './vendor/pdf-lib.min.js',
  './vendor/pdf-encrypt.umd.js',
  './vendor/pdf.min.js',
  './vendor/pdf.worker.min.js',
  './vendor/jszip.min.js',
  './vendor/mammoth.browser.min.js',
  './vendor/xlsx.full.min.js',
  './vendor/pptxgen.min.js',
  './vendor/docx.iife.js',
  './vendor/html2canvas.min.js',
  './vendor/qrcode.js',
  './vendor/jsQR.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.pathname.includes('/vendor/')) {
    event.respondWith(caches.match(event.request).then((c) => c || fetch(event.request)));
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }))
  );
});
