/* Tile Tally service worker: caches the app so it opens offline. Bump VERSION when files change. */
var VERSION = 'tile-tally-v3';
var SLOW_MS = 3000; /* on a weak connection, show the saved copy after this long */
var FILES = ['./', 'index.html', 'style.css', 'engine.js', 'riichi.js', 'app.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png', 'icons/dragon.png', 'icons/dragon-green.png'];

/* one missing file must not stop the whole install, so add them one by one */
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return Promise.all(FILES.map(function (f) { return c.add(f).catch(function () { /* skip it; fetch() will cache it later */ }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

/* Network first, so updates arrive as soon as you're online. If the network is slow (SLOW_MS) or down,
   use the saved copy; a slow request keeps going in the background and refreshes the cache. */
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  var finish, alive = new Promise(function (r) { finish = r; });
  var answer = caches.open(VERSION).then(function (cache) {
    var net = fetch(req).then(function (res) {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    });
    net.then(finish, finish); /* keep the worker alive until the request ends, even after a saved copy answered */
    var slow = new Promise(function (resolve) {
      setTimeout(function () { cache.match(req).then(function (r) { if (r) resolve(r); }); }, SLOW_MS);
    });
    return Promise.race([net, slow]).catch(function () {
      return cache.match(req).then(function (r) { return r || cache.match('index.html'); });
    });
  });
  answer.catch(finish);
  e.respondWith(answer);
  e.waitUntil(alive);
});
