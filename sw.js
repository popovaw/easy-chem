/* Public learning files only. Never cache auth, API or student submissions. */
const CACHE_NAME = 'easy-chem-static-v13';
const SHELL = [
  '/', '/index.html', '/manifest.webmanifest',
  '/assets/portal.css', '/assets/portal-home.js', '/assets/trainer-clean.css', '/assets/site.css', '/assets/brand-overrides.css', '/assets/hub.css', '/assets/home-progress.js', '/assets/entry-preferences.js',
  '/assets/cloud-config.js', '/assets/cloud.js',
  '/assets/heritage-logo.jpeg', '/assets/quiz-ui.js', '/assets/quiz-ui.css', '/assets/pwa-ui.js', '/assets/pwa-chrome.css',
  '/assets/icon.svg', '/assets/icon-192.png', '/assets/icon-512.png',
  '/assets/apple-touch-icon.png', '/ege/',
  '/ege/app.css','/ege/ege.css','/ege/ege.js','/ege/chem-utils.js','/ege/question-layout.js',
  '/oge/', '/oge/app.css', '/oge/student.css', '/oge/student-cabinet.css',
  '/oge/app.js', '/oge/mobile-quiz.js', '/oge/mobile-quiz.css', '/oge/chem-utils.js', '/oge/bank-approved.js', '/oge/bank-fipi-approved.js', '/oge/answer-utils.js',
  '/oge/student-cabinet.js', '/oge/rio-story.js', '/oge/rio-theory.js'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([
    caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('easy-chem-static-') && k !== CACHE_NAME).map(k => caches.delete(k)))),
    self.clients.claim()
  ]));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('bank-review') || url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/') || url.pathname.startsWith('/account/') || url.pathname.startsWith('/teacher/') || url.pathname.startsWith('/student/')) return;

  const eligible = url.pathname.endsWith('/') || /\.(html|js|css|svg|png|jpe?g|webmanifest)$/.test(url.pathname);
  if (!eligible) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
      }
      return response;
    }).catch(async () => {
      const cached = await caches.match(request);
      return cached || caches.match('/index.html');
    }));
    return;
  }

  // Prefer current published assets while online. Offline lessons use the last cached copy.
  event.respondWith(fetch(request).then(response => {
    if (response.ok && response.type === 'basic') {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
    }
    return response;
  }).catch(() => caches.match(request)));

});
