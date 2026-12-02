/* Offline support for the training calendar. Scope: /sandbox/calendar/ only.
   App files, the Firebase SDK and fonts are served from cache first and refreshed in the background
   (stale-while-revalidate), so the app opens instantly with no signal and picks up updates on the next launch.
   Data never goes through here: Firestore keeps its own offline copy in IndexedDB. */
var CACHE = 'sandbox-cal-v10';
var B = '/sandbox/calendar/';
var SHELL = [B, B + 'index.html', B + 'fb.js', B + 'core.js', B + 'lifts.js', B + 'lens.js', B + 'manifest.webmanifest',
  B + 'icons/apple-touch-icon.png', B + 'icons/icon-192.png', B + 'icons/favicon-32.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return (k.indexOf('sandbox-cal-') === 0 || k.indexOf('training-cal-') === 0) && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function cacheable(url) {
  if (url.origin === self.location.origin) return url.pathname.indexOf(B) === 0 || url.pathname === B.slice(0, -1);
  return url.hostname === 'www.gstatic.com' && url.pathname.indexOf('/firebasejs/') === 0
    || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (!cacheable(url)) return;
  // Every page navigation in scope is the one app page.
  var key = req.mode === 'navigate' ? B : req;
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(key).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && (res.ok || res.type === 'opaque')) c.put(key, res.clone());
        return res;
      });
      if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
      return net;
    });
  }));
});
