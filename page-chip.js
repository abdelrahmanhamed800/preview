/* Small always-reachable links on the study pages: the app has no address bar,
   so after signing in there has to be a visible way to the task list (and the
   admin page for the owner). Renders nothing while signed out. */
(function () {
  'use strict';
  var SELF = (document.currentScript && document.currentScript.src) || '';
  var BASE = SELF ? SELF.replace(/[^\/]*$/, '') : '/';
  function when(cb, n) {
    n = n || 0;
    if (window.StudyAuth && window.StudyAuth.onChange) return cb();
    if (n > 60) return;
    setTimeout(function () { when(cb, n + 1); }, 100);
  }
  when(function () {
    var bar = null;
    function paint(u) {
      if (!u) { if (bar && bar.parentNode) bar.parentNode.removeChild(bar); bar = null; return; }
      if (bar) {
        var a = bar.querySelector('[data-admin]');
        if (a) a.hidden = !u.isOwner;
        return;
      }
      bar = document.createElement('div');
      bar.className = 'sa-chips';
      var t = document.createElement('a');
      t.className = 'sa-chip'; t.href = BASE + 'tasks.html'; t.textContent = 'قايمة مهامي';
      var ad = document.createElement('a');
      ad.className = 'sa-chip sa-chip-owner'; ad.href = BASE + 'admin.html';
      ad.textContent = 'لوحة المتابعة'; ad.setAttribute('data-admin', '');
      ad.hidden = !u.isOwner;
      bar.appendChild(t); bar.appendChild(ad);
      document.documentElement.appendChild(bar);
    }
    window.StudyAuth.onChange(paint);
  });
})();
