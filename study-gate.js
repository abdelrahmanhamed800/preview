/* One line puts the site login on a page:
     <script src="/preview/study-gate.js"></script>     (preview)
     <script src="/study-gate.js"></script>             (live)
   It loads the gate styles, the API config, the session client and the
   signed-in links, and hides the page until the session is known. */
(function () {
  'use strict';
  var SELF = (document.currentScript && document.currentScript.src) || '';
  var BASE = SELF ? SELF.replace(/[^\/]*$/, '') : '/';
  var root = document.documentElement;
  var hasToken = false;
  try { hasToken = !!localStorage.getItem('study.token'); } catch (e) {}
  if (hasToken) {
    root.className += ' sa-checking';
    setTimeout(function () { try { root.classList.remove('sa-checking'); } catch (e) {} }, 6000);
  } else {
    root.className += ' sa-gated';
  }
  var m = SELF.match(/[?&]v=([^&]+)/);
  var V = '?v=' + (m ? m[1] : '12');
  var files = ['study-config.js', 'auth.js', 'page-chip.js'];
  (function next(i) {
    if (i >= files.length) return;
    var s = document.createElement('script');
    s.src = BASE + files[i] + V;
    s.onload = function () { next(i + 1); };
    s.onerror = function () { next(i + 1); };
    document.head.appendChild(s);
  })(0);
})();
