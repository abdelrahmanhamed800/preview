/* «ذاكر معي» — sign-in gate, session, daily list, activity. Talks to the Worker;
   nothing here decides anything: every call is checked on the server. */
(function () {
  'use strict';
  var API = (window.STUDY_API || '').replace(/\/+$/, '');
  var state = { user: null, ready: false };
  var subs = [];
  var TOKEN_KEY = 'study.token';

  var T = {
    title: 'ادخل عشان تكمل',
    sub: 'سجّل حسابك مرة واحدة، وبعدها ادخل بالإيميل وكلمة السر. قايمة مهامك تفضل معاك على أي جهاز.',
    tabIn: 'دخول',
    tabUp: 'حساب جديد',
    in: 'دخول',
    up: 'اعمل حساب',
    name: 'اسمك الثنائي',
    email: 'الإيميل',
    pass: 'كلمة السر',
    wait: 'ثانية واحدة…'
  };
  var ERR = {
    email: 'اكتب إيميل صح.',
    name: 'اكتب اسمك الأول والتاني.',
    weak: 'كلمة السر ٨ حروف أو أرقام على الأقل.',
    exists: 'الإيميل ده متسجل قبل كده. اعمل دخول.',
    bad: 'الإيميل أو كلمة السر غلط.',
    banned: 'الحساب ده متوقف.',
    owner_email: 'الإيميل ده بتاع صاحب الموقع. اعمل دخول بكلمة السر بتاعتك.',
    network: 'النت مش واصل. جرّب تاني.',
    server: 'حصلت مشكلة. جرّب تاني.'
  };

  /* ---------- api ---------- */
  function token() { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; } }
  function setToken(t) { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch (e) {} }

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

  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }

  function buildGate() {
    if (gateEl) return;
    gateEl = el('div', 'sa-gate'); gateEl.id = 'sa-gate';
    var card = el('div', 'sa-card');
    var img = el('img', 'sa-portrait'); img.src = '/preview/portrait.jpg'; img.alt = '';
    card.appendChild(img);
    card.appendChild(el('h1', 'sa-title', T.title));
    card.appendChild(el('p', 'sa-sub', T.sub));

    var tabs = el('div', 'sa-tabs');
    tabIn = el('button', 'sa-tab on', T.tabIn); tabIn.type = 'button';
    tabUp = el('button', 'sa-tab', T.tabUp); tabUp.type = 'button';
    tabs.appendChild(tabIn); tabs.appendChild(tabUp);
    card.appendChild(tabs);

    formIn = el('form', 'sa-form-col');
    mailIn = el('input', 'sa-input'); mailIn.type = 'email'; mailIn.placeholder = T.email; mailIn.autocomplete = 'email'; mailIn.dir = 'ltr'; mailIn.required = true;
    passIn = el('input', 'sa-input'); passIn.type = 'password'; passIn.placeholder = T.pass; passIn.autocomplete = 'current-password'; passIn.required = true;
    var bIn = el('button', 'sa-go', T.in); bIn.type = 'submit';
    formIn.appendChild(mailIn); formIn.appendChild(passIn); formIn.appendChild(bIn);
    formIn.addEventListener('submit', function (e) { e.preventDefault(); doLogin(); });
    card.appendChild(formIn);

    formUp = el('form', 'sa-form-col'); formUp.hidden = true;
    nameUp = el('input', 'sa-input'); nameUp.type = 'text'; nameUp.placeholder = T.name; nameUp.autocomplete = 'name'; nameUp.required = true;
    mailUp = el('input', 'sa-input'); mailUp.type = 'email'; mailUp.placeholder = T.email; mailUp.autocomplete = 'email'; mailUp.dir = 'ltr'; mailUp.required = true;
    passUp = el('input', 'sa-input'); passUp.type = 'password'; passUp.placeholder = T.pass + ' (٨ حروف على الأقل)'; passUp.autocomplete = 'new-password'; passUp.required = true;
    var bUp = el('button', 'sa-go', T.up); bUp.type = 'submit';
    formUp.appendChild(nameUp); formUp.appendChild(mailUp); formUp.appendChild(passUp); formUp.appendChild(bUp);
    formUp.addEventListener('submit', function (e) { e.preventDefault(); doSignup(); });
    card.appendChild(formUp);

    msgEl = el('p', 'sa-msg'); msgEl.setAttribute('role', 'status');
    card.appendChild(msgEl);

    tabIn.addEventListener('click', function () { swap(false); });
    tabUp.addEventListener('click', function () { swap(true); });

    gateEl.appendChild(card);
    (document.documentElement || document.body).appendChild(gateEl);
    /* some pages rewrite their body after load; keep the gate on top of the document */
    setInterval(function () {
      if (gateEl && gateEl.parentNode && state.user) return;
      if (gateEl && !gateEl.isConnected && !state.user) (document.documentElement || document.body).appendChild(gateEl);
    }, 700);
  }
  function swap(up) {
    tabIn.classList.toggle('on', !up); tabUp.classList.toggle('on', up);
    formIn.hidden = up; formUp.hidden = !up;
    say('');
    (up ? nameUp : mailIn).focus();
  }
  function say(t, kind) { if (!msgEl) return; msgEl.textContent = t || ''; msgEl.className = 'sa-msg' + (kind ? ' ' + kind : ''); }
  function showGate(on) {
    buildGate();
    gateEl.hidden = !on;
    document.documentElement.classList.toggle('sa-gated', !!on);
    if (on) setTimeout(function () { try { mailIn.focus(); } catch (e) {} }, 60);
  }

  async function doLogin() {
    say(T.wait);
    try {
      var d = await api('/api/login', { method: 'POST', body: { email: mailIn.value, password: passIn.value } });
      setToken(d.token); applyUser(d.user); passIn.value = '';
    } catch (e) { say(ERR[e.code] || ERR.server, 'bad'); }
  }
  async function doSignup() {
    say(T.wait);
    try {
      var d = await api('/api/signup', { method: 'POST', body: { name: nameUp.value, email: mailUp.value, password: passUp.value } });
      setToken(d.token); applyUser(d.user); passUp.value = '';
    } catch (e) {
      if (e.code === 'exists') { swap(false); mailIn.value = mailUp.value; say(ERR.exists, 'bad'); return; }
      say(ERR[e.code] || ERR.server, 'bad');
    }
  }

  /* ---------- state ---------- */
  function applyUser(u) {
    var changed = !state.user || !u || state.user.id !== u.id;
    state.user = u ? { id: u.id, name: u.name, email: u.email, role: u.role, isOwner: u.role === 'owner' } : null;
    try { document.documentElement.classList.remove('sa-checking'); } catch (e) {}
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

  async function boot() {
    buildGate();
    if (!token()) { applyUser(null); state.ready = true; resolveReady(); return; }
    try {
      var d = await api('/api/me');
      applyUser(d.user);
    } catch (e) {
      applyUser(null);
      if (e.code === 'banned') say(ERR.banned, 'bad');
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
