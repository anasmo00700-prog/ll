/* مسبحة الأذكار: service worker
   Keeps a copy of the site on the device so it opens and counts without internet.
   Pages come from the network first (so updates arrive) and fall back to the saved copy when offline or slow;
   fonts and icons come from the saved copy first.
   If you change a font, an icon or the manifest, raise VERSION so phones fetch the new files. */
'use strict';

var VERSION = 'misbaha-v1';
var CORE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icon.svg',
  'icons/icon-32.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'fonts/readex-pro-arabic.woff2',
  'fonts/readex-pro-latin.woff2',
  'fonts/reem-kufi-arabic.woff2',
  'fonts/reem-kufi-latin.woff2',
  'fonts/scheherazade-new-arabic.woff2',
  'fonts/scheherazade-new-latin.woff2'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(VERSION)
      .then(function (cache) {
        return cache.addAll(CORE.map(function (url) { return new Request(url, { cache: 'reload' }); }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys
          .filter(function (key) { return key.indexOf('misbaha-') === 0 && key !== VERSION; })
          .map(function (key) { return caches.delete(key); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(page(req, url));
    return;
  }

  event.respondWith(
    caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(VERSION).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      });
    })
  );
});

function saved(req) {
  return caches.match(req, { ignoreSearch: true }).then(function (hit) {
    return hit || caches.match('./');
  });
}

function page(req, url) {
  return new Promise(function (resolve) {
    var done = false;
    function finish(res) {
      if (!done && res) { done = true; resolve(res); }
    }
    var slow = setTimeout(function () { saved(req).then(finish); }, 3500);
    fetch(req).then(function (res) {
      clearTimeout(slow);
      if (res && res.ok && res.type === 'basic') {
        var copy = res.clone();
        caches.open(VERSION).then(function (cache) { cache.put(url.origin + url.pathname, copy); });
      }
      finish(res);
    }, function () {
      clearTimeout(slow);
      saved(req).then(function (hit) { finish(hit || Response.error()); });
    });
  });
}
