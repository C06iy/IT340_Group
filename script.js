/* Dossier shared script (Vue 3). One file, one small Vue app per page: <body data-page="..."> picks it.

   ISOLATION RULE (unchanged): this file never mentions the database. Its ONLY network calls are
   fetch() to /api/..., which Apache forwards to the Node.js backend. Only the backend talks to PostgreSQL.

   SQL-INJECTION RULE: nothing here builds SQL, and everything typed by a person is sent to the backend as
   JSON data. The backend then uses parameterized queries. (See GUIDE.md "SQL injection audit".) */
(function () {
  'use strict';

  /* Failsafe: if the Vue file could not load, say so instead of leaving a blank page (v-cloak hides it). */
  if (typeof Vue === 'undefined') {
    var shell = document.getElementById('app');
    if (shell) shell.removeAttribute('v-cloak');
    document.body.insertAdjacentHTML('afterbegin',
      '<p style="padding:16px;font:16px monospace;color:#B3261E">Vue did not load. Check that /vue.global.prod.min.js ' +
      'exists on the web server (GUIDE.md step 4), then press F12 > Console for details.</p>');
    return;
  }

  const { createApp, ref, reactive, computed, onMounted } = Vue;

  /* Same-origin: '/api/...' goes to Apache, which proxies it to the backend (no CORS needed). */
  const API_BASE = 'http://100.116.178.80:3000/';

  /* Same rules as the backend (routes/auth.js). Only for instant feedback; the server re-checks everything. */
  const USERNAME_RE = /^[a-zA-Z0-9_]{4,15}$/;
  const PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*])[A-Za-z\d!@#$%^&*]{8,64}$/;

  /* ======================= helpers ======================= */

  /* Escapes text placed into an HTML string by hand. (Inside Vue templates {{ }} already escapes.) */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* Only http(s) links may be used in href/src. Blocks javascript: URLs even if bad data got stored. */
  function safeHref(u) {
    try {
      const x = new URL(String(u || '').trim());
      return x.protocol === 'http:' || x.protocol === 'https:' ? x.href : '';
    } catch (e) { return ''; }
  }

  /* Only same-site paths are allowed as a "go here after login" target (stops open-redirect tricks). */
  function safeNext(n) {
    return typeof n === 'string' && /^\/[A-Za-z0-9_\-./]*$/.test(n) && n.indexOf('//') !== 0 ? n : '';
  }

  function formatDate(iso) { return iso ? new Date(iso).toLocaleDateString() : ''; }
  function stars(n) { return '★'.repeat(n) + '☆'.repeat(5 - n); }

  /* Age from a "YYYY-MM-DD" birthday (calculated, never stored, so it can't go out of date). */
  function ageFrom(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return '';
    const now = new Date();
    let age = now.getFullYear() - Number(m[1]);
    if (now.getMonth() + 1 < Number(m[2]) || (now.getMonth() + 1 === Number(m[2]) && now.getDate() < Number(m[3]))) age--;
    return age >= 0 ? age : '';
  }
  function formatBirthday(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '';
  }

  /* ---------- URLs. ABSOLUTE paths on purpose: a page opened at /site/alice/verification would
     otherwise look for /site/alice/styles.css and break. ---------- */
  function sitePath(username, section) { return '/site/' + username + (section ? '/' + section : ''); }

  /* Which user does this page belong to? Reads /site/<name>[.dossier][/verification|/view]
     (Apache rewrites those to the real .html files). */
  function pathInfo() {
    const m = location.pathname.match(/^\/site\/([a-z0-9_]{4,15})(?:\.dossier)?(?:\/(verification|view))?\/?$/i);
    if (m) return { username: m[1].toLowerCase(), section: m[2] || '' };
    const q = new URLSearchParams(location.search).get('u');
    if (q && USERNAME_RE.test(q)) return { username: q.toLowerCase(), section: '' };
    return { username: '', section: '' };
  }

  /* ======================= session ======================= */
  /* The backend returns { token, user:{id,username,email,verified} }. Kept in localStorage so a reload stays
     logged in. (Readable by scripts on this origin, which is why the Apache CSP only allows our own script.) */
  const TOKEN_KEY = 'dossier_token', USER_KEY = 'dossier_user';
  function getToken() { try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; } }
  function getUser() { try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch (e) { return null; } }
  function saveSession(token, user) {
    try { localStorage.setItem(TOKEN_KEY, token); localStorage.setItem(USER_KEY, JSON.stringify(user)); } catch (e) { /* ignore */ }
  }
  function clearSession() {
    try { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY); } catch (e) { /* ignore */ }
  }
  function useSession() {
    const user = ref(getUser());
    function logout() { clearSession(); user.value = null; window.location.href = '/index.html'; }
    return { user, logout };
  }
  function goLogin() { window.location.replace('/login.html?next=' + encodeURIComponent(location.pathname)); }

  /* ======================= the ONE function that talks to the backend ======================= */
  /* api(path, {method, body}) -> parsed JSON, or throws Error(message) with .status and .code. */
  async function api(path, opts) {
    opts = opts || {};
    const headers = {};
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    const token = getToken();
    if (token) headers['Authorization'] = 'Bearer ' + token;

    let res;
    try {
      res = await fetch(API_BASE + path, {
        method: opts.method || 'GET',
        headers: headers,
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
      });
    } catch (e) {
      const err = new Error("Can't reach the server. Is the backend running?");
      err.status = 0;
      throw err;
    }
    const data = await res.json().catch(function () { return {}; });
    if (!res.ok) {
      const err = new Error(data.message || 'Request failed (' + res.status + ').');
      err.status = res.status;
      err.code = data.code;
      throw err;
    }
    return data;
  }

  /* ======================= search (header) ======================= */
  /* Typing searches Dossier profiles (GET /api/portfolios/search, public).
     Pressing Enter ALSO searches the web for LinkedIn pages and portfolios (GET /api/profiles/search,
     login required and limited to 20 per 15 minutes by your profiles.js, so it only runs on Enter).
     The box opens ONLY when clicked/focused/typed in and closes as soon as anything else is pressed. */
  function useSearch() {
    const query = ref(''), results = ref([]), open = ref(false), loading = ref(false), error = ref('');
    const webOpen = ref(false), webLoading = ref(false), webError = ref('');
    const web = reactive({ linkedin: [], portfolios: [] });
    let timer = null, seq = 0;

    function show() {
      open.value = true;
      webOpen.value = false;
      clearTimeout(timer);
      const q = query.value.trim();
      if (!q) { results.value = []; loading.value = false; error.value = ''; return; }
      loading.value = true;
      timer = setTimeout(async function () {
        const mine = ++seq;
        try {
          const d = await api('/api/portfolios/search?q=' + encodeURIComponent(q));
          if (mine === seq) { results.value = d.portfolios; error.value = ''; }
        } catch (e) {
          if (mine === seq) { results.value = []; error.value = e.message; }
        } finally { if (mine === seq) loading.value = false; }
      }, 250);
    }

    async function webSearch() {
      const q = query.value.trim();
      if (!q) return;
      open.value = true; webOpen.value = true; webError.value = '';
      web.linkedin = []; web.portfolios = [];
      if (!getToken()) { webError.value = 'Sign in to search the web for LinkedIn pages and portfolios.'; return; }
      webLoading.value = true;
      try {
        const d = await api('/api/profiles/search?q=' + encodeURIComponent(q));
        web.linkedin = d.linkedinProfiles || [];
        web.portfolios = d.portfolios || [];
        if (!web.linkedin.length && !web.portfolios.length) webError.value = 'No web results.';
      } catch (e) {
        webError.value = e.status === 403 ? 'Verify your email first.' : e.message;
      } finally { webLoading.value = false; }
    }

    function close() { open.value = false; }
    document.addEventListener('pointerdown', function (e) { if (!e.target.closest('.mid')) close(); });
    document.addEventListener('focusin', function (e) { if (!e.target.closest('.mid')) close(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { close(); if (document.activeElement && document.activeElement.closest('.mid')) document.activeElement.blur(); }
    });

    return { query, results, open, loading, error, show, webSearch, webOpen, webLoading, webError, web };
  }

  /* ======================= the static website (safe rendering) ======================= */
  /* Owners write their own HTML and CSS. That is untrusted code, so it is ONLY ever shown inside an
     <iframe sandbox="">: no scripts, no forms, no access to Dossier's cookies/storage/login. The Content-Security-Policy
     <meta> inside the document is a second lock (no scripts, no network except https images/fonts). */
  const SITE_CSP = "default-src 'none'; img-src https: data:; style-src 'unsafe-inline'; font-src https: data:";

  function defaultIndex(username) {
    return '<h1>Welcome to ' + esc(username) + "'s website</h1>\n<p>This site has not been edited yet.</p>\n";
  }
  const DEFAULT_CSS = 'body{font-family:Georgia,serif;max-width:640px;margin:48px auto;padding:0 20px;color:#142030}h1{color:#2F4BD8}';

  function siteDoc(files, username, extraCss) {
    files = files || {};
    const hasHtml = !!(files['index.html'] && files['index.html'].trim());
    const html = hasHtml ? files['index.html'] : defaultIndex(username);
    const css = files['style.css'] || (hasHtml ? '' : DEFAULT_CSS);
    /* "</style" inside user CSS could end the style tag early, so it is neutralised. */
    const clean = function (c) { return String(c || '').replace(/<\/style/gi, '<\\/style'); };
    return '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
      '<meta http-equiv="Content-Security-Policy" content="' + SITE_CSP + '">' +
      '<style>' + clean(css) + '</style><style>' + clean(extraCss) + '</style></head><body>' + html + '</body></html>';
  }

  /* Prints an HTML string through a hidden iframe. allow-modals is required for print(); allow-same-origin lets
     us call print(); scripts stay OFF (no allow-scripts) and the CSP forbids them, so the owner's code cannot run. */
  function printHtml(html) {
    const f = document.createElement('iframe');
    f.setAttribute('sandbox', 'allow-same-origin allow-modals');
    f.style.cssText = 'position:fixed;left:-9999px;top:0;width:210mm;height:297mm;border:0';
    f.srcdoc = html;
    f.onload = function () {
      f.contentWindow.focus();
      f.contentWindow.print();
      setTimeout(function () { f.remove(); }, 60000);
    };
    document.body.appendChild(f);
  }

  /* ======================= shared header (a Vue component used by every page) ======================= */
  const HeaderComp = {
    props: { mode: { type: String, default: 'search' } },
    setup: function () { return Object.assign({ safeHref: safeHref }, useSession(), useSearch()); },
    template:
      '<header class="bar"><div class="bar-inner" :class="{ \'no-mid\': mode === \'plain\' }">' +
      '<a class="brand" href="/index.html" aria-label="Dossier home">Dossier<small>.org</small></a>' +
      '<div class="mid" v-if="mode === \'search\'">' +
        '<form class="search" role="search" autocomplete="off" @submit.prevent="webSearch">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-4-4"></path></svg>' +
          '<input type="search" placeholder="Search profiles, portfolios, LinkedIn" aria-label="Search profiles" :aria-expanded="String(open)" v-model="query" @input="show" @focus="show" @click="show">' +
          '<ul class="results" :hidden="!open">' +
            '<li class="hd">Profiles on Dossier</li>' +
            '<li class="none" v-if="!query.trim()">Type a name or title. Press Enter to also search the web for LinkedIn pages and portfolios.</li>' +
            '<li class="none" v-else-if="loading">Searching...</li>' +
            '<li class="none" v-else-if="error">{{ error }}</li>' +
            '<li class="none" v-else-if="!results.length">No Dossier profiles found.</li>' +
            '<li class="row" v-for="p in results" :key="p.id"><a class="u" :href="\'/site/\' + p.username">{{ p.username }}.dossier.org</a>' +
              '<div class="d">{{ p.title }}</div>' +
              '<div class="d links"><a v-if="safeHref(p.linkedin_url)" :href="safeHref(p.linkedin_url)" target="_blank" rel="noopener noreferrer">LinkedIn</a></div></li>' +
            '<template v-if="webOpen">' +
              '<li class="hd">Web results</li>' +
              '<li class="none" v-if="webLoading">Searching the web...</li>' +
              '<li class="none" v-else-if="webError">{{ webError }}</li>' +
              '<template v-else>' +
                '<li class="hd sub" v-if="web.linkedin.length">LinkedIn</li>' +
                '<li class="row" v-for="r in web.linkedin" :key="r.link"><a class="u" :href="safeHref(r.link) || null" target="_blank" rel="noopener noreferrer">{{ r.title }}</a><div class="d">{{ r.snippet }}</div></li>' +
                '<li class="hd sub" v-if="web.portfolios.length">Portfolios</li>' +
                '<li class="row" v-for="r in web.portfolios" :key="r.link"><a class="u" :href="safeHref(r.link) || null" target="_blank" rel="noopener noreferrer">{{ r.title }}</a><div class="d">{{ r.snippet }}</div></li>' +
              '</template>' +
            '</template>' +
          '</ul>' +
        '</form></div>' +
      '<div class="mid" v-else-if="mode === \'login\'"><p class="mid-text">Create your free website/profile here! &rarr;</p></div>' +
      '<div class="action">' +
        '<template v-if="mode === \'login\'"><a class="btn" href="/register.html">Register</a></template>' +
        '<template v-else-if="mode === \'register\'"><a class="btn ghost" href="/login.html">Sign in</a></template>' +
        '<template v-else-if="user"><span class="who">{{ user.username }}</span><a class="btn" :href="\'/site/\' + user.username">My page</a><button class="btn ghost" type="button" @click="logout">Sign out</button></template>' +
        '<a class="btn" href="/login.html" v-else>Login / Register</a>' +
      '</div></div></header>'
  };

  function start(setup) {
    const app = createApp({ setup: setup });
    app.component('site-header', HeaderComp);
    app.mount('#app');
  }

  /* ======================= PAGES ======================= */

  /* ---- Homepage: featured windows = the 3 newest sites, newest on the left (deliverable 7) ---- */
  function homePage() {
    const slots = ref([null, null, null]);
    onMounted(async function () {
      try {
        const d = await api('/api/portfolios/featured');
        slots.value = [0, 1, 2].map(function (i) {
          const p = d.portfolios[i];
          return p ? { username: p.username, title: p.title,
            doc: siteDoc({ 'index.html': p.index_html || '', 'style.css': p.style_css || '' }, p.username) } : null;
        });
      } catch (e) { /* leave the three empty windows; they still link to the homepage */ }
    });
    return { slots, sitePath };
  }

  /* ---- Register: success shows the popup under the form (deliverable 1) ---- */
  function registerPage() {
    const form = reactive({ username: '', password: '', email: '' });
    const msg = reactive({ text: '', kind: '' });
    const popup = reactive({ show: false, text: '', kind: '' });
    const busy = ref(false);
    function fail(t) { msg.text = t; msg.kind = 'err'; }

    async function submit() {
      if (!USERNAME_RE.test(form.username)) return fail('Username must be 4-15 characters: letters, numbers or underscores.');
      if (!form.email) return fail('Enter your email.');
      if (!PASSWORD_RE.test(form.password)) return fail('Password must be 8-64 characters with an uppercase letter, a lowercase letter, a number and one of !@#$%^&*');

      busy.value = true; msg.text = 'Creating your site...'; msg.kind = '';
      try {
        const d = await api('/api/auth/register', { method: 'POST', body: { username: form.username, email: form.email, password: form.password } });
        msg.text = '';
        popup.show = true;
        if (d.emailSent) {
          popup.kind = 'ok';
          popup.text = 'Verification code sent to your Dossier registered email address to continue with your new website!';
        } else {
          popup.kind = 'err';
          popup.text = 'Your account was created, but we could not send the verification email. Sign in and press "Resend code".';
        }
        /* busy stays true: the form is finished, the person continues to sign in. */
      } catch (e) { fail(e.message); busy.value = false; }
    }
    return { form, msg, popup, busy, submit };
  }

  /* ---- Login: verified -> profile dashboard (deliverable 3); not verified -> verification folder (deliverable 2) ---- */
  function loginPage() {
    const form = reactive({ username: '', password: '' });
    const msg = reactive({ text: '', kind: '' });
    const busy = ref(false);
    const next = safeNext(new URLSearchParams(location.search).get('next'));

    async function submit() {
      if (!form.username || !form.password) { msg.text = 'Enter your username and password.'; msg.kind = 'err'; return; }
      busy.value = true; msg.text = 'Signing in...'; msg.kind = '';
      try {
        const d = await api('/api/auth/login', { method: 'POST', body: { username: form.username, password: form.password } });
        saveSession(d.token, d.user);
        msg.text = 'Signed in.'; msg.kind = 'ok';
        const qs = next ? '?next=' + encodeURIComponent(next) : '';
        window.location.href = d.user.verified
          ? (next || sitePath(d.user.username))
          : sitePath(d.user.username, 'verification') + qs;
      } catch (e) { msg.text = e.message; msg.kind = 'err'; busy.value = false; }
    }
    return { form, msg, busy, submit };
  }

  /* ---- Verification page: /site/<user>/verification (deliverable 2) ---- */
  function verifyPage() {
    const uname = pathInfo().username;
    const me = ref(getUser());
    const code = ref(''), busy = ref(false), cooldown = ref(0);
    const msg = reactive({ text: '', kind: '' });
    const next = safeNext(new URLSearchParams(location.search).get('next'));
    let ok = true;

    /* Not logged in -> sign in first. Someone else's folder -> go to your own. Already verified -> go on. */
    if (!getToken() || !me.value) { goLogin(); ok = false; }
    else if (me.value.username !== uname) { window.location.replace(sitePath(me.value.username, 'verification')); ok = false; }
    else if (me.value.verified === true) { window.location.replace(next || sitePath(me.value.username)); ok = false; }

    function say(t, k) { msg.text = t; msg.kind = k || ''; }
    function expired(e) { if (e.status === 401) { clearSession(); goLogin(); return true; } return false; }

    async function submit() {
      if (!/^\d{6}$/.test(code.value.trim())) return say('Enter the 6-digit code from your email.', 'err');
      busy.value = true; say('Checking...');
      try {
        const d = await api('/api/auth/verify', { method: 'POST', body: { code: code.value.trim() } });
        saveSession(d.token, d.user); /* the new token says verified:true, which unlocks the site */
        say('Verified! Opening your page...', 'ok');
        setTimeout(function () { window.location.href = next || sitePath(d.user.username); }, 600);
      } catch (e) { if (!expired(e)) { say(e.message, 'err'); busy.value = false; } }
    }

    async function resend() {
      say('Sending...');
      try {
        const d = await api('/api/auth/resend', { method: 'POST' });
        say(d.message, d.emailSent ? 'ok' : 'err');
        cooldown.value = 60;
        const t = setInterval(function () { cooldown.value--; if (cooldown.value <= 0) clearInterval(t); }, 1000);
      } catch (e) {
        if (!expired(e)) {
          say(e.message, 'err');
          const m = /(\d+)s/.exec(e.message);
          if (e.status === 429 && m) cooldown.value = Number(m[1]);
        }
      }
    }
    function logout() { clearSession(); window.location.href = '/index.html'; }
    return { uname, code, busy, msg, cooldown, submit, resend, logout, ok };
  }

  /* ---- The actual website page: /site/<user>/view (deliverable 5) ---- */
  function viewPage() {
    const uname = pathInfo().username;
    const doc = ref(''), err = ref('');
    onMounted(async function () {
      try { doc.value = siteDoc((await api('/api/sitefiles/' + encodeURIComponent(uname))).files, uname); }
      catch (e) { err.value = e.message; }
    });
    return { uname, doc, err, sitePath };
  }

  /* ---- Profile dashboard: /site/<user> (deliverables 3, 4, 5, 6) ---- */
  const PAGE_MM = { A4: [210, 297], Letter: [215.9, 279.4] };

  function profilePage() {
    const uname = pathInfo().username;
    const me = ref(getUser());
    const portfolio = ref(null), followers = ref([]), following = ref([]), comments = ref([]), files = ref({});
    const loadError = ref(''), actionMsg = ref('');
    const draft = reactive({ text: '', rating: 0 });
    const cMsg = reactive({ text: '', kind: '' });
    const posting = ref(false);

    /* Locked until logged in AND verified (the backend enforces this too; this just routes the person). */
    if (!getToken() || !me.value) { goLogin(); }
    else if (me.value.verified !== true) { window.location.replace(sitePath(me.value.username, 'verification') + '?next=' + encodeURIComponent(location.pathname)); }
    else if (!uname) { loadError.value = 'No profile specified.'; }

    const isOwner = computed(function () { return !!(me.value && portfolio.value && me.value.id === portfolio.value.user_id); });
    const isFollowing = computed(function () { return !!(me.value && followers.value.some(function (f) { return f.id === me.value.id; })); });
    /* The owner's own ratings are left out of the average so nobody can rate their own page up. */
    const rated = computed(function () { return comments.value.filter(function (c) { return c.rating && portfolio.value && c.user_id !== portfolio.value.user_id; }); });
    const average = computed(function () { return rated.value.length ? (rated.value.reduce(function (a, c) { return a + c.rating; }, 0) / rated.value.length).toFixed(1) : ''; });
    const age = computed(function () { return portfolio.value ? ageFrom(portfolio.value.birthday) : ''; });
    const birthdayText = computed(function () { return portfolio.value ? formatBirthday(portfolio.value.birthday) : ''; });
    const previewDoc = computed(function () { return siteDoc(files.value, uname); });

    function routeError(e) {
      if (e.status === 401) { clearSession(); goLogin(); return; }
      if (e.code === 'EMAIL_NOT_VERIFIED') { window.location.replace(sitePath(me.value.username, 'verification')); return; }
      loadError.value = e.status === 404 ? 'No site named "' + uname + '" exists yet.' : e.message;
    }

    async function load() {
      try {
        let d;
        try { d = await api('/api/portfolios/user/' + encodeURIComponent(uname)); }
        catch (e) {
          /* The owner's first visit after verifying: their site does not exist yet, so create it (POST /api/portfolios). */
          if (e.status === 404 && me.value.username === uname) {
            await api('/api/portfolios', { method: 'POST', body: { title: uname, bio: '', linkedinUrl: '' } });
            d = await api('/api/portfolios/user/' + encodeURIComponent(uname));
          } else throw e;
        }
        portfolio.value = d.portfolio;
        const uid = d.portfolio.user_id, pid = d.portfolio.id;
        const r = await Promise.all([
          api('/api/follows/followers/' + uid), api('/api/follows/following/' + uid),
          api('/api/comments/' + pid), api('/api/sitefiles/' + encodeURIComponent(uname))
        ]);
        followers.value = r[0].followers; following.value = r[1].following;
        comments.value = r[2].comments; files.value = r[3].files;
      } catch (e) { routeError(e); }
    }
    onMounted(function () { if (getToken() && me.value && me.value.verified === true && uname) load(); });

    /* ----- follow / comment / share (deliverable 4: everyone, owner included) ----- */
    async function toggleFollow() {
      actionMsg.value = '';
      try {
        await api('/api/follows/' + portfolio.value.user_id, { method: isFollowing.value ? 'DELETE' : 'POST' });
        followers.value = (await api('/api/follows/followers/' + portfolio.value.user_id)).followers;
      } catch (e) { actionMsg.value = e.message; }
    }
    async function postComment() {
      if (!draft.text.trim()) { cMsg.text = 'Write a comment first.'; cMsg.kind = 'err'; return; }
      if (!draft.rating) { cMsg.text = 'Choose a rating from 1 to 5.'; cMsg.kind = 'err'; return; }
      posting.value = true; cMsg.text = '';
      try {
        await api('/api/comments/' + portfolio.value.id, { method: 'POST', body: { commentText: draft.text.trim(), rating: Number(draft.rating) } });
        comments.value = (await api('/api/comments/' + portfolio.value.id)).comments;
        draft.text = ''; draft.rating = 0;
      } catch (e) { cMsg.text = e.message; cMsg.kind = 'err'; }
      finally { posting.value = false; }
    }
    async function removeComment(c) {
      try {
        await api('/api/comments/' + c.id, { method: 'DELETE' });
        comments.value = comments.value.filter(function (x) { return x.id !== c.id; });
      } catch (e) { cMsg.text = e.message; cMsg.kind = 'err'; }
    }
    async function share() {
      const url = location.origin + sitePath(uname);
      try { await navigator.clipboard.writeText(url); actionMsg.value = 'Link copied: ' + url; }
      catch (e) { actionMsg.value = 'Copy this link: ' + url; } /* clipboard needs HTTPS */
    }

    /* ----- owner-only profile details (deliverable 6) ----- */
    const editing = ref(false);
    const form = reactive({ title: '', bio: '', linkedinUrl: '', realName: '', birthday: '', occupation: '', hobbies: '' });
    const formMsg = reactive({ text: '', kind: '' });
    function startEdit() {
      const p = portfolio.value;
      Object.assign(form, { title: p.title || '', bio: p.bio || '', linkedinUrl: p.linkedin_url || '', realName: p.real_name || '',
        birthday: p.birthday || '', occupation: p.occupation || '', hobbies: p.hobbies || '' });
      formMsg.text = ''; editing.value = true;
    }
    async function saveProfile() {
      formMsg.text = 'Saving...'; formMsg.kind = '';
      try {
        const d = await api('/api/portfolios/me', { method: 'PUT', body: Object.assign({}, form) });
        Object.assign(portfolio.value, d.portfolio);
        editing.value = false;
      } catch (e) { formMsg.text = e.message; formMsg.kind = 'err'; }
    }

    /* ----- file editor (owner only) ----- */
    const editor = reactive({ open: false, tab: 'index.html', drafts: { 'index.html': '', 'style.css': '' }, saved: { 'index.html': '', 'style.css': '' }, saving: false, text: '', kind: '' });
    const editorDoc = computed(function () { return siteDoc(editor.drafts, uname); });
    function isDirty(name) { return editor.drafts[name] !== editor.saved[name]; }
    function openEditor() {
      const f = files.value;
      const idx = f['index.html'] || defaultIndex(uname), css = f['style.css'] || DEFAULT_CSS;
      editor.drafts = { 'index.html': idx, 'style.css': css };
      editor.saved = { 'index.html': f['index.html'] || '', 'style.css': f['style.css'] || '' };
      editor.tab = 'index.html'; editor.text = ''; editor.open = true; exp.open = false;
    }
    function closeEditor() {
      if ((isDirty('index.html') || isDirty('style.css')) && !window.confirm('You have unsaved changes. Close anyway?')) return;
      editor.open = false;
    }
    async function saveFiles(names) {
      editor.saving = true; editor.text = 'Saving...'; editor.kind = '';
      try {
        for (const n of names) {
          await api('/api/sitefiles/me/' + n, { method: 'PUT', body: { content: editor.drafts[n] } });
          editor.saved[n] = editor.drafts[n];
          files.value = Object.assign({}, files.value, { [n]: editor.drafts[n] });
        }
        editor.text = 'Saved.'; editor.kind = 'ok';
      } catch (e) { editor.text = e.message; editor.kind = 'err'; }
      finally { editor.saving = false; }
    }

    /* ----- PDF export with a preview first (deliverable 6) ----- */
    const exp = reactive({ open: false, size: 'A4', orient: 'portrait', margin: 15 });
    const sheet = computed(function () {
      const mm = PAGE_MM[exp.size] || PAGE_MM.A4;
      let w = mm[0], h = mm[1];
      if (exp.orient === 'landscape') { const t = w; w = h; h = t; }
      const pxW = Math.round(w * 96 / 25.4), pxH = Math.round(h * 96 / 25.4);
      const scale = Math.min(1, Math.max(220, Math.min(620, window.innerWidth - 80)) / pxW);
      return { pxW, pxH, scale, boxW: Math.round(pxW * scale), boxH: Math.round(pxH * scale) };
    });
    /* Preview = the page at real paper size with the margins drawn in; the print version uses @page. */
    const exportPreviewDoc = computed(function () { return siteDoc(files.value, uname, 'html{box-sizing:border-box;padding:' + exp.margin + 'mm}body{margin:0}'); });
    function openExport() { exp.open = true; editor.open = false; }
    function doExport() {
      printHtml(siteDoc(files.value, uname, '@page{size:' + exp.size + ' ' + exp.orient + ';margin:' + exp.margin + 'mm}'));
    }

    return { uname, me, portfolio, followers, following, comments, loadError, actionMsg, draft, cMsg, posting,
      isOwner, isFollowing, rated, average, age, birthdayText, previewDoc,
      toggleFollow, postComment, removeComment, share, editing, form, formMsg, startEdit, saveProfile,
      editor, editorDoc, isDirty, openEditor, closeEditor, saveFiles, exp, sheet, exportPreviewDoc, openExport, doExport,
      sitePath, safeHref, stars, formatDate };
  }

  /* ---------------- start the right app for this page ---------------- */
  const pages = { home: homePage, login: loginPage, register: registerPage, verify: verifyPage, profile: profilePage, view: viewPage };
  const setup = pages[document.body.dataset.page];
  if (setup) {
    try { start(setup); }
    catch (e) {
      const shell = document.getElementById('app');
      if (shell) shell.removeAttribute('v-cloak');
      document.body.insertAdjacentHTML('afterbegin',
        '<p style="padding:16px;font:16px monospace;color:#B3261E">Page failed to start: ' + esc(e.message) + '</p>');
      throw e;
    }
  }
})();
