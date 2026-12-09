/* Account chip: sits next to the theme and language pills on every page.
   Owner shows his photo, everyone else shows initials. Tapping opens a small
   menu: name, email, the admin page for the owner, the task list, and sign out
   (which clears the session on the server too). */
(function () {
  'use strict';
  var SELF = (document.currentScript && document.currentScript.src) || '';
  var BASE = SELF ? SELF.replace(/[^\/]*$/, '') : '/';
  var API = (window.STUDY_API || '').replace(/\/+$/, '');

  function when(cb, n) {
    n = n || 0;
    if (window.StudyAuth && window.StudyAuth.onChange) return cb();
    if (n > 80) return;
    setTimeout(function () { when(cb, n + 1); }, 100);
  }
  function initials(name) {
    var p = (name || '').trim().split(/\s+/);
    var a = (p[0] || '').charAt(0), b = (p[1] || '').charAt(0);
    return (a + b).toUpperCase() || '؟';
  }

  when(function () {
    var wrap = null, chip = null, menu = null;

    function host() {
      var t = document.getElementById('theme');
      if (t && t.parentElement) return t.parentElement;
      var d = document.createElement('div');
      d.className = 'sa-acc-fixed';
      document.documentElement.appendChild(d);
      return d;
    }
    function closeMenu() { if (menu && menu.parentNode) menu.parentNode.removeChild(menu); menu = null; }

    function openMenu(u) {
      closeMenu();
      menu = document.createElement('div');
      menu.className = 'sa-acc-menu';
      var nm = document.createElement('div'); nm.className = 'sa-acc-name'; nm.textContent = u.name || '';
      var em = document.createElement('div'); em.className = 'sa-acc-mail'; em.textContent = u.email || '';
      menu.appendChild(nm); menu.appendChild(em);
      if (u.isOwner) {
        var a = document.createElement('a'); a.className = 'sa-acc-item'; a.href = BASE + 'admin.html'; a.textContent = 'لوحة المتابعة';
        menu.appendChild(a);
      }
      var t = document.createElement('a'); t.className = 'sa-acc-item'; t.href = BASE + 'tasks.html'; t.textContent = 'قايمة مهامي';
      menu.appendChild(t);
      var out = document.createElement('button'); out.type = 'button'; out.className = 'sa-acc-item sa-acc-out'; out.textContent = 'تسجيل الخروج';
      out.addEventListener('click', function (e) { e.stopPropagation(); signOut(); });
      menu.appendChild(out);
      wrap.appendChild(menu);
      setTimeout(function () {
        document.addEventListener('click', function h() { closeMenu(); document.removeEventListener('click', h); });
      }, 0);
    }

    async function signOut() {
      var tk = '';
      try { tk = localStorage.getItem('study.token') || ''; } catch (e) {}
      try {
        await fetch(API + '/api/logout', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk } });
      } catch (e) {}
      closeMenu();
      if (window.StudyAuth) window.StudyAuth.signOut();
      if (wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap);
      wrap = null; chip = null;
    }

    function paint(u) {
      closeMenu();
      if (!u) {
        if (wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap);
        wrap = null; chip = null;
        return;
      }
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.className = 'sa-acc-wrap';
        chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'sa-acc';
        chip.addEventListener('click', function (e) { e.stopPropagation(); menu ? closeMenu() : openMenu(window.StudyAuth.user || u); });
        wrap.appendChild(chip);
        var h = host();
        h.insertBefore(wrap, h.firstChild);
      }
      chip.innerHTML = '';
      chip.className = 'sa-acc' + (u.isOwner ? ' sa-acc-photo' : '');
      if (u.isOwner) {
        var im = document.createElement('img'); im.src = BASE + 'portrait-s.jpg'; im.alt = ''; chip.appendChild(im);
      } else {
        chip.textContent = initials(u.name);
      }
      chip.setAttribute('aria-label', (u.name || '') + ' — الحساب');
      chip.setAttribute('title', (u.name || '') + ' — الحساب');
    }

    window.StudyAuth.onChange(paint);
  });
})();
