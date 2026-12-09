/* One line puts the site login on a page:
     <script src="/preview/study-gate.js"></script>     (preview)
     <script src="/study-gate.js"></script>             (live)
   It paints the page's own background at once, starts the session check before
   anything else loads, and loads the gate styles plus the client in parallel so
   a returning visitor goes straight to the page and a new visitor never sees a
   form flash. */
(function () {
  'use strict';
  var SELF = (document.currentScript && document.currentScript.src) || '';
  var BASE = SELF ? SELF.replace(/[^\/]*$/, '') : '/';
  var API = 'https://study.abdelrahmanham88.workers.dev';
  var V = '?v=13';

  var root = document.documentElement;
  var head = document.head || root;
  var tok = '', cached = null, theme = '';
  try { tok = localStorage.getItem('study.token') || ''; } catch (e) {}
  try { cached = JSON.parse(localStorage.getItem('study.user') || 'null'); } catch (e) {}
  try { theme = localStorage.getItem('ah-theme') || localStorage.getItem('theme') || ''; } catch (e) {}
  if (theme !== 'dark' && theme !== 'light') {
    try { theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; } catch (e) { theme = 'light'; }
  }
  var fresh = !!(cached && cached.id && cached.name && (Date.now() - (cached.at || 0)) < 30 * 864e5);

  /* the page's own background from the first byte: no white flash, no form flash */
  var boot = document.createElement('style');
  boot.id = 'sa-boot';
  boot.textContent = 'html.sa-boot{background:' + (theme === 'dark' ? '#0D0706' : '#F1E9E4') + '}' +
    'html.sa-boot body{visibility:hidden!important;overflow:hidden!important}';
  head.appendChild(boot);

  try { performance.mark('sa-boot'); } catch (e) {}

  if (!tok) root.className += ' sa-boot sa-gated';
  else if (!fresh) root.className += ' sa-boot sa-checking';

  /* warm the API connection and get the gate styles in parallel with the scripts */
  function add(tag, attrs) {
    var n = document.createElement(tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    head.appendChild(n);
    return n;
  }
  add('link', { rel: 'preconnect', href: API, crossorigin: '' });
  if (!document.querySelector('link[data-sa-css]')) add('link', { rel: 'stylesheet', href: BASE + 'gate.css' + V, 'data-sa-css': '' });

  /* the session check starts here, before the rest of the code arrives */
  window.__studyMe = tok ? fetch(API + '/api/me', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
    body: '{}'
  }).then(function (r) {
    return r.json().then(
      function (d) { return { ok: r.ok, status: r.status, data: d || {} }; },
      function () { return { ok: r.ok, status: r.status, data: {} }; }
    );
  }).catch(function () { return { ok: false, status: 0, data: {} }; }) : Promise.resolve(null);
  window.__studyUser = fresh ? cached : null;

  /* the client and the chip load side by side, not one after the other */
  ['auth.js', 'page-chip.js'].forEach(function (f) {
    var s = document.createElement('script');
    s.src = BASE + f + V;
    s.async = true;
    head.appendChild(s);
  });

  /* keep these files on the device: the next visit does not wait on the network */
  if ('serviceWorker' in navigator) {
    try {
      navigator.serviceWorker.register(BASE + 'sw.js', { scope: BASE, updateViaCache: 'none' }).catch(function () {});
    } catch (e) {}
  }
})();
