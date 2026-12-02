/* The training calendar moved to /sandbox/calendar/.
   Phones that installed it from the old address still have the old service worker registered here.
   When it checks for an update it gets this file instead: clear the old offline copy, unregister,
   and send any open window over to the new address. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) { return Promise.all(keys.filter(function (k) { return k.indexOf('training-cal') === 0; }).map(function (k) { return caches.delete(k); })); })
      .then(function () { return self.registration.unregister(); })
      .then(function () { return self.clients.matchAll({ type: 'window' }); })
      .then(function (cs) { cs.forEach(function (c) { c.navigate('/sandbox/calendar/'); }); })
  );
});
