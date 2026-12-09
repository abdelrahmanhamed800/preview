/* «ذاكر معي» — sign-in gate, session, daily list, activity. Talks to the Worker;
   nothing here decides anything: every call is checked on the server.
   Self-contained: it finds its own folder, loads gate.css from it, and works on
   any page that includes this one script. */
(function () {
  'use strict';
  var SELF = (document.currentScript && document.currentScript.src) || '';
  var BASE = SELF ? SELF.replace(/[^\/]*$/, '') : '/';
  var API = (window.STUDY_API || 'https://study.abdelrahmanham88.workers.dev').replace(/\/+$/, '');
  var state = { user: null, ready: false };
  var subs = [];
  var TOKEN_KEY = 'study.token';
  var THEME_KEYS = ['ah-theme', 'theme'];
  var LANG_KEYS = ['ah-lang', 'lang'];

  var TXT = {
    ar: {
      title: 'ادخل عشان تكمل',
      sub: 'سجّل حسابك مرة واحدة، وبعدها ادخل بالإيميل وكلمة السر. قايمة مهامك تفضل معاك على أي جهاز.',
      tabIn: 'دخول', tabUp: 'حساب جديد',
      in: 'دخول', up: 'اعمل حساب',
      name: 'اسمك الثنائي', email: 'الإيميل',
      pass: 'كلمة السر', passNew: 'كلمة السر (٨ حروف على الأقل)',
      wait: 'ثانية واحدة…',
      upHint: 'حساب جديد للزوار الجدد: اسمك الثنائي، إيميلك، وكلمة سر.',
      theme: 'الوضع الليلي', lang: 'English'
    },
    en: {
      title: 'Sign in to continue',
      sub: 'Create your account once, then sign in with your email and password. Your task list follows you on any device.',
      tabIn: 'Sign in', tabUp: 'New account',
      in: 'Sign in', up: 'Create account',
      name: 'Your full name', email: 'Email',
      pass: 'Password', passNew: 'Password (8+ characters)',
      wait: 'One second…',
      upHint: 'New account: your full name, your email, then a password.',
      theme: 'Dark mode', lang: 'العربية'
    }
  };
  var ERR = {
    ar: {
      email: 'اكتب إيميل صح.',
      name: 'اكتب اسمك الأول والتاني.',
      weak: 'كلمة السر ٨ حروف أو أرقام على الأقل.',
      exists: 'الإيميل ده متسجل قبل كده. اعمل دخول.',
      bad: 'الإيميل أو كلمة السر غلط.',
      banned: 'الحساب ده متوقف.',
      owner_email: 'الإيميل ده بتاع صاحب الموقع. اعمل دخول بكلمة السر بتاعتك.',
      network: 'النت مش واصل. جرّب تاني.',
      server: 'حصلت مشكلة. جرّب تاني.'
    },
    en: {
      email: 'Enter a valid email.',
      name: 'Enter your first and last name.',
      weak: 'Password must be 8 characters or more.',
      exists: 'That email is already registered. Sign in instead.',
      bad: 'Wrong email or password.',
      banned: 'This account is suspended.',
      owner_email: 'That is the site owner email. Sign in with your password.',
      network: 'No connection. Try again.',
      server: 'Something went wrong. Try again.'
    }
  };

  /* ---------- storage helpers ---------- */
  function lsGet(keys) {
    for (var i = 0; i < keys.length; i++) {
      try { var v = localStorage.getItem(keys[i]); if (v) return v; } catch (e) {}
    }
    return '';
  }
  function lsSet(keys, v) {
    for (var i = 0; i < keys.length; i++) { try { localStorage.setItem(keys[i], v); } catch (e) {} }
  }
  function curLang() {
    var l = lsGet(LANG_KEYS) || document.documentElement.getAttribute('lang') || 'ar';
    return l === 'en' ? 'en' : 'ar';
  }
  function curTheme() {
    var t = lsGet(THEME_KEYS) || document.documentElement.getAttribute('data-theme');
    if (!t) { try { t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; } catch (e) { t = 'light'; } }
    return t === 'dark' ? 'dark' : 'light';
  }
  function T() { return TXT[curLang()]; }
  function E(k) { return (ERR[curLang()] || ERR.ar)[k] || ERR.ar[k] || ERR.ar.server; }

  /* ---------- api ---------- */
  function token() { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; } }
  function setToken(t) { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch (e) {} }

  /* last known visitor, so a returning visit paints the page at once and the
     check happens behind it. It is only a guess: the server still decides. */
  var USER_KEY = 'study.user';
  function cachedUser() {
    try {
      var u = JSON.parse(localStorage.getItem(USER_KEY) || 'null');
      if (!u || !u.id || !u.name) return null;
      if (Date.now() - (u.at || 0) > 30 * 864e5) return null;
      return u;
    } catch (e) { return null; }
  }
  function saveUser(u) {
    try {
      if (!u) { localStorage.removeItem(USER_KEY); return; }
      localStorage.setItem(USER_KEY, JSON.stringify({ id: u.id, name: u.name, email: u.email, role: u.role, isOwner: u.isOwner, at: Date.now() }));
    } catch (e) {}
  }

  /* neutral state while the session is being checked: the page's own background,
     no form. The words only show up if the check is actually taking a while. */
  var loadEl = null, loadTimer = null;
  function paintLoad(text, retry) {
    if (!loadEl) return;
    loadEl.innerHTML = '';
    loadEl.appendChild(el('div', 'sa-load-t', text));
    if (retry) {
      var b = el('button', 'sa-load-retry', 'جرّب تاني');
      b.type = 'button';
      b.addEventListener('click', function () { loading(true, { text: 'ثانية واحدة…' }); boot(true); });
      loadEl.appendChild(b);
    }
  }
  function loading(on, opts) {
    opts = opts || {};
    if (loadTimer) { clearTimeout(loadTimer); loadTimer = null; }
    if (!on) {
      if (loadEl) { loadEl.hidden = true; loadEl.innerHTML = ''; }
      return;
    }
    if (!loadEl) {
      loadEl = el('div', 'sa-load');
      loadEl.id = 'sa-load';
      (document.documentElement || document.body).appendChild(loadEl);
    }
    loadEl.hidden = false;
    loadEl.innerHTML = '';
    if (opts.text) { paintLoad(opts.text, opts.retry); return; }
    loadTimer = setTimeout(function () { paintLoad('ثانية واحدة…', null); }, 1200);
  }

  async function api(path, opts) {
    opts = opts || {};
    var headers = { 'Content-Type': 'application/json' };
    var t = token();
    if (t) headers.Authorization = 'Bearer ' + t;
    var res;
    try {
      res = await fetch(API + path, { method: opts.method || 'GET', headers: headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
    } catch (e) { throw { code: 'network' }; }
    var data = null;
    try { data = await res.json(); } catch (e) { data = {}; }
    if (!res.ok) {
      if (res.status === 401) { setToken(''); }
      throw { code: (data && data.error) || 'server', status: res.status };
    }
    return data;
  }

  /* ---------- gate ---------- */
  var gateEl, msgEl, tabIn, tabUp, formIn, formUp, mailIn, passIn, nameUp, mailUp, passUp;
  var titleEl, subEl, bIn, bUp, themeBtn, langBtn, avaEl, upHint;

  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }

  function ensureCss() {
    if (document.querySelector('link[data-sa-css]')) return;
    var l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = BASE + 'gate.css?v=13'; l.setAttribute('data-sa-css', '');
    (document.head || document.documentElement).appendChild(l);
  }

  function buildGate() {
    if (gateEl) return;
    gateEl = el('div', 'sa-gate'); gateEl.id = 'sa-gate';
    gateEl.hidden = true; /* nothing shows until the server has answered */

    /* the page's own two switches, same place, same look */
    var tools = el('div', 'sa-tools');
    themeBtn = el('button', 'sa-tool'); themeBtn.type = 'button';
    langBtn = el('button', 'sa-tool'); langBtn.type = 'button';
    tools.appendChild(themeBtn); tools.appendChild(langBtn);
    gateEl.appendChild(tools);

    var card = el('div', 'sa-card');
    var ava = el('div', 'sa-ava');
    var img = el('img', 'sa-portrait'); img.src = BASE + 'portrait-s.jpg'; img.alt = ''; img.width = 88; img.height = 88; img.decoding = 'async';
    ava.appendChild(img);
    card.appendChild(ava);
    titleEl = el('h1', 'sa-title', T().title);
    subEl = el('p', 'sa-sub', T().sub);
    card.appendChild(titleEl);
    card.appendChild(subEl);

    var tabs = el('div', 'sa-tabs');
    tabIn = el('button', 'sa-tab', T().tabIn); tabIn.type = 'button';
    tabUp = el('button', 'sa-tab', T().tabUp); tabUp.type = 'button';
    tabs.appendChild(tabIn); tabs.appendChild(tabUp);
    card.appendChild(tabs);

    formIn = el('form', 'sa-form-col');
    mailIn = el('input', 'sa-input'); mailIn.type = 'email'; mailIn.placeholder = T().email; mailIn.autocomplete = 'email';
    passIn = el('input', 'sa-input'); passIn.type = 'password'; passIn.placeholder = T().pass; passIn.autocomplete = 'current-password';
    bIn = el('button', 'sa-go', T().in); bIn.type = 'submit';
    formIn.appendChild(mailIn); formIn.appendChild(passIn); formIn.appendChild(bIn);
    formIn.addEventListener('submit', function (e) { e.preventDefault(); doLogin(); });
    card.appendChild(formIn);

    formUp = el('form', 'sa-form-col');
    upHint = el('p', 'sa-hint', T().upHint);
    formUp.appendChild(upHint);
    nameUp = el('input', 'sa-input'); nameUp.type = 'text'; nameUp.placeholder = T().name; nameUp.autocomplete = 'name';
    mailUp = el('input', 'sa-input'); mailUp.type = 'email'; mailUp.placeholder = T().email; mailUp.autocomplete = 'email';
    passUp = el('input', 'sa-input'); passUp.type = 'password'; passUp.placeholder = T().passNew; passUp.autocomplete = 'new-password';
    bUp = el('button', 'sa-go', T().up); bUp.type = 'submit';
    formUp.appendChild(nameUp); formUp.appendChild(mailUp); formUp.appendChild(passUp); formUp.appendChild(bUp);
    formUp.addEventListener('submit', function (e) { e.preventDefault(); doSignup(); });
    card.appendChild(formUp);

    msgEl = el('p', 'sa-msg', '');
    card.appendChild(msgEl);
    gateEl.appendChild(card);

    tabIn.addEventListener('click', function () { swap(false); });
    tabUp.addEventListener('click', function () { swap(true); });
    themeBtn.addEventListener('click', function () { toggleTheme(); });
    langBtn.addEventListener('click', function () { toggleLang(); });

    /* the photo drifts with the pointer, like the page portrait */
    gateEl.addEventListener('mousemove', function (e) {
      if (!avaEl) return;
      var r = gateEl.getBoundingClientRect();
      var dx = (e.clientX - r.left) / r.width - 0.5;
      var dy = (e.clientY - r.top) / r.height - 0.5;
      avaEl.style.setProperty('--sax', (dx * 10).toFixed(1) + 'px');
      avaEl.style.setProperty('--say', (dy * 8).toFixed(1) + 'px');
    });
    gateEl.addEventListener('mouseleave', function () {
      if (!avaEl) return;
      avaEl.style.setProperty('--sax', '0px'); avaEl.style.setProperty('--say', '0px');
    });

    (document.documentElement || document.body).appendChild(gateEl);
    avaEl = ava;
    paint();
    swap(false);
    /* some pages rewrite their body after load; keep the gate on top of the document */
    setInterval(function () {
      if (gateEl && gateEl.parentNode && state.user) return;
      if (gateEl && !gateEl.isConnected && !state.user) (document.documentElement || document.body).appendChild(gateEl);
    }, 700);
  }

  function paint() {
    if (!gateEl) return;
    var t = T();
    titleEl.textContent = t.title;
    subEl.textContent = t.sub;
    tabIn.textContent = t.tabIn;
    tabUp.textContent = t.tabUp;
    bIn.textContent = t.in;
    bUp.textContent = t.up;
    upHint.textContent = t.upHint;
    mailIn.placeholder = t.email;
    passIn.placeholder = t.pass;
    nameUp.placeholder = t.name;
    mailUp.placeholder = t.email;
    passUp.placeholder = t.passNew;
    langBtn.textContent = curLang() === 'ar' ? 'EN' : 'ع';
    langBtn.setAttribute('aria-label', t.lang);
    var dark = curTheme() === 'dark';
    themeBtn.textContent = dark ? '☀' : '☾';
    themeBtn.setAttribute('aria-label', t.theme);
    themeBtn.setAttribute('title', t.theme);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }

  function toggleTheme() {
    var next = curTheme() === 'dark' ? 'light' : 'dark';
    lsSet(THEME_KEYS, next);
    document.documentElement.setAttribute('data-theme', next);
    try {
      var m = document.querySelector('meta[name="theme-color"]');
      if (m) m.setAttribute('content', next === 'dark' ? '#0D0706' : '#F1E9E4');
    } catch (e) {}
    paint();
  }

  function toggleLang() {
    var next = curLang() === 'ar' ? 'en' : 'ar';
    lsSet(LANG_KEYS, next);
    paint();
    /* the page keeps its own language script: reload so it picks the same choice up */
    if (document.getElementById('lang')) setTimeout(function () { location.reload(); }, 200);
  }

  function swap(up) {
    tabIn.classList.toggle('on', !up); tabUp.classList.toggle('on', up);
    formIn.hidden = up; formUp.hidden = !up;
    say('');
    try { (up ? nameUp : mailIn).focus({ preventScroll: true }); } catch (e) {}
  }
  function say(t, kind) { if (!msgEl) return; msgEl.textContent = t || ''; msgEl.className = 'sa-msg' + (kind ? ' ' + kind : ''); }
  function showGate(on) {
    buildGate();
    gateEl.hidden = !on;
    if (on) { try { performance.mark('sa-form'); } catch (e) {} }
    document.documentElement.classList.toggle('sa-gated', !!on);
    if (on) setTimeout(function () { try { mailIn.focus({ preventScroll: true }); } catch (e) {} }, 60);
  }

  async function doLogin() {
    say(T().wait);
    try {
      var d = await api('/api/login', { method: 'POST', body: { email: mailIn.value, password: passIn.value } });
      setToken(d.token); applyUser(d.user); passIn.value = '';
    } catch (e) { say(E(e.code), 'bad'); }
  }
  async function doSignup() {
    say(T().wait);
    try {
      var d = await api('/api/signup', { method: 'POST', body: { name: nameUp.value, email: mailUp.value, password: passUp.value } });
      setToken(d.token); applyUser(d.user); passUp.value = '';
    } catch (e) {
      if (e.code === 'exists') { swap(false); mailIn.value = mailUp.value; say(E('exists'), 'bad'); return; }
      say(E(e.code), 'bad');
    }
  }

  /* ---------- state ---------- */
  function applyUser(u) {
    var changed = !state.user || !u || state.user.id !== u.id;
    state.user = u ? { id: u.id, name: u.name, email: u.email, role: u.role, isOwner: u.role === 'owner' } : null;
    try { document.documentElement.classList.remove('sa-checking', 'sa-boot'); } catch (e) {}
    saveUser(state.user);
    if (state.user) { try { performance.mark('sa-page'); } catch (e) {} }
    loading(false);
    showGate(!state.user);
    if (state.user && changed) logPage();
    subs.forEach(function (cb) { try { cb(state.user); } catch (e) {} });
  }

  /* ---------- activity ---------- */
  function logPage() {
    var key = 'study.logged:' + location.pathname;
    var last = 0;
    try { last = parseInt(localStorage.getItem(key) || '0', 10); } catch (e) {}
    if (Date.now() - last < 30 * 60 * 1000) return;
    try { localStorage.setItem(key, String(Date.now())); } catch (e) {}
    api('/api/activity', { method: 'POST', body: { page: location.pathname } }).catch(function () {});
  }

  /* ---------- tasks ---------- */
  async function listTasks() { var d = await api('/api/tasks'); return d.tasks || []; }
  async function addTask(text) { var d = await api('/api/tasks', { method: 'POST', body: { text: text, day: todayKey() } }); return d.task; }
  async function setTask(id, done) { return api('/api/tasks/' + id, { method: 'PATCH', body: { done: done } }); }
  async function removeTask(id) { return api('/api/tasks/' + id, { method: 'DELETE' }); }

  function todayKey(d) {
    d = d || new Date();
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  /* ---------- admin ---------- */
  async function adminUsers() { var d = await api('/api/admin/users'); return d.users || []; }
  async function adminUser(id) { return api('/api/admin/user/' + id); }
  async function adminBan(id, banned) { return api('/api/admin/ban', { method: 'POST', body: { userId: id, banned: !!banned } }); }
  async function adminReset(id) { return api('/api/admin/reset', { method: 'POST', body: { userId: id } }); }

  /* ---------- boot ---------- */
  var resolveReady;
  var ready = new Promise(function (r) { resolveReady = r; });

  function meRequest() {
    if (window.__studyMe) return window.__studyMe;
    var r = api('/api/me').then(
      function (d) { return { ok: true, status: 200, data: d }; },
      function (e) { return { ok: false, status: e.status || 0, data: { error: e.code } }; }
    );
    window.__studyMe = r;
    return r;
  }

  async function boot(again) {
    ensureCss();
    buildGate();
    if (!token()) { applyUser(null); state.ready = true; resolveReady(); return; }
    /* a visitor we already know: paint the page now, confirm behind it */
    var known = window.__studyUser || cachedUser();
    if (known && !again) { applyUser(known); state.ready = true; resolveReady(); }
    else loading(true);
    var res = await (again ? (window.__studyMe = null, meRequest()) : meRequest());
    if (res && res.ok && res.data && res.data.user) {
      applyUser(res.data.user);
    } else if (res && (res.status === 401 || res.status === 403)) {
      setToken('');
      applyUser(null);
      if (res.status === 403) say(E('banned'), 'bad');
    } else if (!known) {
      /* the check never went through. No form: a form would say he is signed out
         when he is not. Offer a retry on the page background instead. */
      loading(true, { text: E('network'), retry: true });
    }
    state.ready = true; resolveReady();
  }

  window.StudyAuth = {
    ready: ready,
    get user() { return state.user; },
    onChange: function (cb) { subs.push(cb); if (state.ready) cb(state.user); },
    signOut: function () { setToken(''); applyUser(null); say(''); swap(false); },
    tasks: { list: listTasks, add: addTask, set: setTask, remove: removeTask },
    admin: { users: adminUsers, user: adminUser, ban: adminBan, reset: adminReset },
    todayKey: todayKey
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
