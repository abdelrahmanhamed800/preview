/* «ذاكر معي» — keeps the gate files on the device so a slow mobile connection
   does not hold the page up, and keeps the last copy of each page so a dead
   connection still opens the site. Pages are asked for from the network first;
   the saved copy is only a fallback, so a new page always shows up. */
'use strict';
var VERSION = 'v13';
var CACHE = 'sa-' + VERSION;
var SCOPE = self.registration.scope;
var FILES = ['study-gate.js', 'auth.js', 'page-chip.js', 'study-config.js', 'gate.css', 'study.css', 'portrait.jpg', 'portrait-s.jpg'];
var ASSETS = FILES.map(function (f) { return new URL(f, SCOPE).toString(); });
var FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
var NET_TIMEOUT = 4000;

self.addEventListener('install', function (e) {
  e.waitUntil((async function () {
    var c = await caches.open(CACHE);
    await Promise.all(ASSETS.map(function (u) {
      return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function (e) {
  e.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.map(function (k) {
      return (k.indexOf('sa-') === 0 && k !== CACHE) ? caches.delete(k) : Promise.resolve(false);
    }));
    await self.clients.claim();
  })());
});

function timeoutFetch(req, ms) {
  return new Promise(function (resolve, reject) {
    var done = false;
    var t = setTimeout(function () { if (!done) { done = true; reject(new Error('timeout')); } }, ms);
    fetch(req).then(function (r) {
      if (!done) { done = true; clearTimeout(t); resolve(r); }
    }, function (err) {
      if (!done) { done = true; clearTimeout(t); reject(err); }
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  var same = url.origin === self.location.origin;

  /* pages: fresh from the network, saved copy only when the network stalls */
  if (req.mode === 'navigate') {
    e.respondWith((async function () {
      var c = await caches.open(CACHE);
      var key = new Request(url.origin + url.pathname);
      try {
        var r = await timeoutFetch(req, NET_TIMEOUT);
        if (r && r.ok) c.put(key, r.clone());
        return r;
      } catch (err) {
        var hit = await c.match(key, { ignoreSearch: true });
        if (hit) return hit;
        throw err;
      }
    })());
    return;
  }

  /* the gate and the page furniture: saved copy first, refreshed behind it */
  if (same && ASSETS.indexOf(url.origin + url.pathname) !== -1) {
    e.respondWith((async function () {
      var c = await caches.open(CACHE);
      var hit = await c.match(req, { ignoreSearch: true });
      if (hit) {
        fetch(req).then(function (r) { if (r && r.ok) c.put(req, r.clone()); }).catch(function () {});
        return hit;
      }
      var r = await fetch(req);
      if (r && r.ok) c.put(req, r.clone());
      return r;
    })());
    return;
  }

  /* the page fonts: once downloaded they never need the network again */
  if (FONT_HOSTS.indexOf(url.hostname) !== -1) {
    e.respondWith((async function () {
      var c = await caches.open(CACHE);
      var hit = await c.match(req, { ignoreSearch: true });
      if (hit) return hit;
      var r = await fetch(req);
      if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone());
      return r;
    })());
  }
});
