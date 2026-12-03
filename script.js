/* Dossier shared script (Vue 3).
   One file, one small Vue app per page. <body data-page="..."> says which app to start.
   WHY Vue from a CDN: no build step, so the Apache server only serves plain files.

   ISOLATION RULE: this file never mentions the database. Its ONLY network calls are fetch() to
   /api/..., which Apache forwards to the Node.js backend. Only the backend talks to PostgreSQL. */
(function () {
  'use strict';

  /* Failsafe: if the Vue file was blocked or couldn't download, v-cloak would leave a blank page.
     Show the reason instead so it can be fixed. */
  if (typeof Vue === 'undefined') {
    var app = document.getElementById('app');
    if (app) app.removeAttribute('v-cloak');
    document.body.insertAdjacentHTML('afterbegin',
      '<p style="padding:16px;font:16px monospace;color:#B3261E">Vue did not load. Check this browser can reach ' +
      'cdnjs.cloudflare.com (or self-host vue.global.prod.min.js), and press F12 > Console for details.</p>');
    return;
  }

  const { createApp, ref, reactive, computed, onMounted } = Vue;

  /* Base URL for API calls. '' = same origin, so '/api/...' goes to Apache, which proxies it to the
     backend (recommended; no CORS needed). To call the backend directly instead, set this to
     'http://100.87.144.102:3000' and put the frontend's origin in the backend's CORS_ORIGIN. */
  const API_BASE = 'http://100.87.144.102:3000';

  /* Same rules the backend enforces (routes/auth.js). Only for instant feedback;
     the server re-checks everything, so these are a convenience, never security. */
  const USERNAME_RE = /^[a-zA-Z0-9_]{4,15}$/;
  const PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*])[A-Za-z\d!@#$%^&*]{8,64}$/;

  /* Freeform tool blocks (deliverable 4): what each block type needs. Must match BLOCKS in routes/sites.js. */
  const BLOCK_TYPES = {
    heading: { label: 'Heading', text: true, url: false, textHint: 'Section heading' },
    text:    { label: 'Text', text: true, url: false, textHint: 'A paragraph' },
    quote:   { label: 'Quote', text: true, url: false, textHint: 'A quote or testimonial' },
    button:  { label: 'Button', text: true, url: true, textHint: 'Button label' },
    image:   { label: 'Image', text: true, url: true, textHint: 'Caption (optional)' },
    divider: { label: 'Divider', text: false, url: false, textHint: '' }
  };

  /* ---------------- small helpers ---------------- */

  /* Escapes text before it goes into a generated HTML string (export documents only).
     Inside Vue templates {{ }} already escapes, so this is just for the strings we build by hand. */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* Only http(s) links are allowed in href/src. Blocks javascript: URLs even if bad data got stored.
     Returns '' for anything unsafe or empty. */
  function safeHref(u) {
    try {
      const x = new URL(String(u || '').trim());
      return x.protocol === 'http:' || x.protocol === 'https:' ? x.href : '';
    } catch (e) { return ''; }
  }

  function formatDate(iso) { return new Date(iso).toLocaleDateString(); }
  function stars(n) { return '★'.repeat(n) + '☆'.repeat(5 - n); }

  /* ---------------- session (who is logged in) ---------------- */
  /* The backend returns { token, user }. We keep both in localStorage so a page reload stays logged in.
     Trade-off: localStorage is readable by any script on this origin, which is why the CSP in the
     Apache config only allows our own script + the Vue CDN. try/catch because storage can be blocked. */
  const TOKEN_KEY = 'dossier_token', USER_KEY = 'dossier_user';
  function getToken() { try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; } }
  function getUser() { try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch (e) { return null; } }
  function saveSession(token, user) {
    try { localStorage.setItem(TOKEN_KEY, token); localStorage.setItem(USER_KEY, JSON.stringify(user)); } catch (e) { /* ignore */ }
  }
  function clearSession() {
    try { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY); } catch (e) { /* ignore */ }
  }

  /* Reactive login state + logout, used by the header of every page. */
  function useSession() {
    const user = ref(getUser());
    function logout() { clearSession(); user.value = null; window.location.href = 'index.html'; }
    return { user, logout };
  }

  /* ---------------- the ONE function that talks to the backend ---------------- */
  /* api(path, {method, body}) -> parsed JSON, or throws Error(message) with .status set.
     Adds the login token automatically, so pages never handle it. */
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
      /* 401 on a protected call = token expired. Forget it so the page can send the user to login. */
      if (res.status === 401 && token && path.indexOf('/api/auth/') !== 0) clearSession();
      throw err;
    }
    return data;
  }

  /* ---------------- search box (deliverable 8) ---------------- */
  /* Used on every page that has the header search. Waits 250 ms after the last keystroke, calls the
     backend, and ignores out-of-date answers (seq) so a slow response can't overwrite a newer one. */
  function useSearch() {
    const query = ref(''), results = ref([]), open = ref(false), loading = ref(false), error = ref('');
    let timer = null, seq = 0;

    function show() {
      open.value = true;
      clearTimeout(timer);
      const q = query.value.trim();
      if (!q) { results.value = []; loading.value = false; error.value = ''; return; }
      loading.value = true;
      timer = setTimeout(async function () {
        const mine = ++seq;
        try {
          const d = await api('/api/sites/search?q=' + encodeURIComponent(q));
          if (mine === seq) { results.value = d.results; error.value = ''; }
        } catch (e) {
          if (mine === seq) { results.value = []; error.value = e.message; }
        } finally {
          if (mine === seq) loading.value = false;
        }
      }, 250);
    }
    /* The dropdown opens ONLY when the search box is clicked/focused/typed in (show) and closes as soon as
       anything else is pressed or focused. pointerdown (not click) so it also closes instantly on touch
       screens; focusin so tabbing away with the keyboard closes it too; Escape closes and un-focuses. */
    function close() { open.value = false; }
    document.addEventListener('pointerdown', function (e) { if (!e.target.closest('.mid')) close(); });
    document.addEventListener('focusin', function (e) { if (!e.target.closest('.mid')) close(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { close(); if (document.activeElement && document.activeElement.closest('.mid')) document.activeElement.blur(); }
    });

    return { query, results, open, loading, error, show };
  }

  /* ---------------- site data shape ---------------- */
  /* Forces ANY object (server reply, imported file) into the exact shape the editor expects:
     right fields, right types, capped lengths. Used on load, on import and before save. */
  function normalizeSite(o) {
    o = o && typeof o === 'object' ? o : {};
    const s = function (v, n) { return String(v == null ? '' : v).slice(0, n); };
    const arr = function (v, n) { return Array.isArray(v) ? v.slice(0, n) : []; };
    return {
      title: s(o.title, 80), headline: s(o.headline, 140), bio: s(o.bio, 2000),
      accent: /^#[0-9a-fA-F]{6}$/.test(o.accent) ? o.accent : '#2F4BD8',
      resume_url: s(o.resume_url, 300), linkedin_url: s(o.linkedin_url, 300), portfolio_url: s(o.portfolio_url, 300),
      links: arr(o.links, 12).map(function (l) { return { label: s(l && l.label, 40), url: s(l && l.url, 300) }; }),
      images: arr(o.images, 12).map(function (i) { return { url: s(i && i.url, 300), caption: s(i && i.caption, 120) }; }),
      blocks: arr(o.blocks, 40).filter(function (b) { return b && BLOCK_TYPES[b.type]; })
        .map(function (b) { return { type: b.type, text: s(b.text, 1000), url: s(b.url, 300) }; })
    };
  }

  /* ---------------- file helpers for export ---------------- */
  function download(filename, content, mime) {
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  /* Prints an HTML string through a hidden iframe (no popup blockers, no inline script needed). */
  function printHtml(html) {
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    f.srcdoc = html;
    f.onload = function () {
      f.contentWindow.focus();
      f.contentWindow.print();
      setTimeout(function () { f.remove(); }, 60000);
    };
    document.body.appendChild(f);
  }

  /* Builds a stand-alone HTML document for the "poster / resume / document" export (deliverable 6).
     Links are printed as visible text because paper can't be clicked. */
  function buildDocument(s, username, mode) {
    const links = [];
    if (safeHref(s.resume_url)) links.push(['Resume', s.resume_url]);
    if (safeHref(s.linkedin_url)) links.push(['LinkedIn', s.linkedin_url]);
    if (safeHref(s.portfolio_url)) links.push(['Portfolio', s.portfolio_url]);
    s.links.forEach(function (l) { if (safeHref(l.url)) links.push([l.label || 'Link', l.url]); });
    const linkHtml = links.map(function (l) { return '<li><b>' + esc(l[0]) + '</b> ' + esc(l[1]) + '</li>'; }).join('');

    const blockHtml = s.blocks.map(function (b) {
      if (b.type === 'heading') return '<h2>' + esc(b.text) + '</h2>';
      if (b.type === 'text') return '<p>' + esc(b.text) + '</p>';
      if (b.type === 'quote') return '<blockquote>' + esc(b.text) + '</blockquote>';
      if (b.type === 'button') return '<p><b>' + esc(b.text) + '</b> ' + esc(b.url) + '</p>';
      if (b.type === 'image' && safeHref(b.url)) return '<figure><img src="' + esc(safeHref(b.url)) + '" alt="' + esc(b.text) + '"><figcaption>' + esc(b.text) + '</figcaption></figure>';
      if (b.type === 'divider') return '<hr>';
      return '';
    }).join('');

    const imgHtml = s.images.filter(function (i) { return safeHref(i.url); }).map(function (i) {
      return '<figure><img src="' + esc(safeHref(i.url)) + '" alt="' + esc(i.caption) + '"><figcaption>' + esc(i.caption) + '</figcaption></figure>';
    }).join('');

    const a = s.accent;
    const base = 'body{font-family:Helvetica,Arial,sans-serif;color:#142030;line-height:1.5}img{max-width:100%}ul{padding-left:0;list-style:none}';
    const css = {
      poster: '@page{size:A3 portrait;margin:0}' + base + 'body{margin:0;min-height:100vh;box-sizing:border-box;padding:70px;border-top:46px solid ' + a + ';display:flex;flex-direction:column;justify-content:center}h1{font-size:88px;line-height:1.05;margin:0 0 18px}.hl{font-size:36px;color:' + a + ';margin:0 0 30px}.bio{font-size:24px;max-width:26em}li{font-size:22px;margin:6px 0}.url{margin-top:40px;font-size:22px;letter-spacing:.06em;color:#566275}',
      resume: '@page{size:A4;margin:18mm}' + base + 'h1{margin:0;font-size:34px}.hl{margin:2px 0 14px;color:' + a + ';font-size:16px}h2{border-bottom:2px solid ' + a + ';padding-bottom:3px;font-size:16px;text-transform:uppercase;letter-spacing:.08em;margin-top:22px}li{font-size:13px}.url{font-size:12px;color:#566275}',
      document: '@page{size:A4;margin:20mm}' + base + 'body{font-family:Georgia,serif}h1{font-size:30px;margin:0}.hl{font-style:italic;margin:4px 0 18px}h2{font-size:20px;margin-top:26px}blockquote{border-left:4px solid ' + a + ';margin:14px 0;padding-left:14px}.url{font-size:12px;color:#566275}'
    }[mode] || '';

    let body = '<h1>' + esc(s.title || username) + '</h1>' + (s.headline ? '<p class="hl">' + esc(s.headline) + '</p>' : '');
    if (mode === 'poster') {
      body += (s.bio ? '<p class="bio">' + esc(s.bio.slice(0, 320)) + '</p>' : '') + '<ul>' + linkHtml + '</ul>';
    } else {
      body += (s.bio ? '<p>' + esc(s.bio) + '</p>' : '') + (linkHtml ? '<h2>Links</h2><ul>' + linkHtml + '</ul>' : '') + blockHtml + (imgHtml ? '<h2>Pictures</h2>' + imgHtml : '');
    }
    body += '<p class="url">' + esc(username) + '.dossier.org</p>';
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>' + esc(s.title || username) + '</title><style>' + css + '</style></head><body>' + body + '</body></html>';
  }

  /* ======================= PAGE APPS ======================= */

  /* ---- Homepage (index.html) ---- */
  function homePage() {
    return Object.assign({ safeHref }, useSession(), useSearch());
  }

  /* ---- Login (login.html) ---- */
  function loginPage() {
    const form = reactive({ username: '', password: '' });
    const msg = reactive({ text: '', kind: '' });
    const busy = ref(false);

    async function submit() {
      if (!form.username || !form.password) { msg.text = 'Enter your username and password.'; msg.kind = 'err'; return; }
      busy.value = true; msg.text = 'Signing in...'; msg.kind = '';
      try {
        const d = await api('/api/auth/login', { method: 'POST', body: { username: form.username, password: form.password } });
        saveSession(d.token, d.user);
        msg.text = 'Signed in. Taking you to your page...'; msg.kind = 'ok';
        setTimeout(function () { window.location.href = 'dashboard.html'; }, 500);
      } catch (e) {
        msg.text = e.message; msg.kind = 'err'; busy.value = false; /* 401 wrong login, 429 rate limited, 500 server */
      }
    }
    return { form, msg, busy, submit };
  }

  /* ---- Register (register.html) ---- */
  function registerPage() {
    const form = reactive({ username: '', password: '', email: '' });
    const msg = reactive({ text: '', kind: '' });
    const busy = ref(false);
    function fail(t) { msg.text = t; msg.kind = 'err'; }

    async function submit() {
      if (!USERNAME_RE.test(form.username)) return fail('Username must be 4-15 characters: letters, numbers or underscores.');
      if (!form.email) return fail('Enter your email.');
      if (!PASSWORD_RE.test(form.password)) return fail('Password must be 8-64 characters with an uppercase letter, a lowercase letter, a number and one of !@#$%^&*');

      busy.value = true; msg.text = 'Creating your site...'; msg.kind = '';
      try {
        const d = await api('/api/auth/register', { method: 'POST', body: { username: form.username, email: form.email, password: form.password } });
        /* Deliverable 11: the backend already created the page and logged us in, so go straight to it. */
        saveSession(d.token, d.user);
        msg.text = 'Account created! Opening your new page...'; msg.kind = 'ok';
        setTimeout(function () { window.location.href = 'dashboard.html?welcome=1'; }, 700);
      } catch (e) {
        fail(e.message); busy.value = false; /* 400 invalid, 409 taken, 429 rate limited */
      }
    }
    return { form, msg, busy, submit };
  }

  /* ---- Dashboard / editor (dashboard.html) ---- */
  function dashboardPage() {
    const session = useSession();
    const search = useSearch();
    if (!getToken()) { window.location.replace('login.html'); } /* not logged in -> login */

    const site = reactive(Object.assign({ username: '' }, normalizeSite({})));
    const status = reactive({ text: '', kind: '' });
    const loading = ref(true), saving = ref(false);
    const following = ref([]), favorites = ref([]);
    const exportMode = ref('poster');
    const welcome = new URLSearchParams(window.location.search).has('welcome');

    function say(text, kind) { status.text = text; status.kind = kind || ''; }
    function applySite(s) { Object.assign(site, normalizeSite(s)); if (s && s.username) site.username = s.username; }

    onMounted(async function () {
      if (!getToken()) return;
      try {
        const d = await api('/api/me/site');
        applySite(d.site);
        const lists = await Promise.all([api('/api/me/following'), api('/api/me/favorites')]);
        following.value = lists[0].sites; favorites.value = lists[1].sites;
      } catch (e) {
        if (e.status === 401) { clearSession(); window.location.replace('login.html'); return; }
        say(e.message, 'err');
      } finally { loading.value = false; }
    });

    /* Save = PUT the whole page. Blank rows are dropped first; the server re-validates everything. */
    async function save() {
      saving.value = true; say('Saving...');
      const p = normalizeSite(site);
      p.links = p.links.filter(function (l) { return l.url; });
      p.images = p.images.filter(function (i) { return i.url; });
      try {
        const d = await api('/api/me/site', { method: 'PUT', body: p });
        applySite(d.site); say('Saved.', 'ok');
      } catch (e) {
        if (e.status === 401) { window.location.replace('login.html'); return; }
        say(e.message, 'err');
      } finally { saving.value = false; }
    }

    function addLink() { site.links.push({ label: '', url: '' }); }
    function addImage() { site.images.push({ url: '', caption: '' }); }
    function addBlock(type) { if (site.blocks.length < 40) site.blocks.push({ type: type, text: '', url: '' }); }
    function moveBlock(i, dir) { const j = i + dir; if (j < 0 || j >= site.blocks.length) return; site.blocks.splice(j, 0, site.blocks.splice(i, 1)[0]); }

    /* Deliverable 6: poster / resume / document. */
    function exportDoc(print) {
      const html = buildDocument(normalizeSite(site), site.username, exportMode.value);
      if (print) printHtml(html); else download('dossier-' + site.username + '-' + exportMode.value + '.html', html, 'text/html');
    }

    /* Deliverable 10: export the page as a file, import it later. */
    function exportJson() {
      const payload = { dossier_export: 1, exported_at: new Date().toISOString(), site: normalizeSite(site) };
      download('dossier-' + site.username + '.json', JSON.stringify(payload, null, 2), 'application/json');
    }
    function importJson(ev) {
      const file = ev.target.files && ev.target.files[0];
      ev.target.value = ''; /* lets the same file be chosen again later */
      if (!file) return;
      if (file.size > 200 * 1024) { say('That file is too large to be a Dossier export.', 'err'); return; }
      const reader = new FileReader();
      reader.onload = function () {
        try {
          const obj = JSON.parse(reader.result);
          if (!obj || typeof obj !== 'object' || (!obj.site && obj.dossier_export !== 1)) throw new Error('bad');
          Object.assign(site, normalizeSite(obj.site || obj));
          say('Imported. Review the page above, then press Save.', 'ok');
        } catch (e) { say("That file isn't a valid Dossier export.", 'err'); }
      };
      reader.readAsText(file);
    }

    return Object.assign({ site, status, loading, saving, following, favorites, exportMode, welcome, blockTypes: BLOCK_TYPES,
      save, addLink, addImage, addBlock, moveBlock, exportDoc, exportJson, importJson }, session, search);
  }

  /* ---- Public site page (site.html) ---- */
  /* Username comes from ?u=alice, or from the subdomain alice.dossier.org (Apache rewrites / to site.html). */
  function siteUsername() {
    const q = new URLSearchParams(window.location.search).get('u');
    if (q) return q.toLowerCase();
    const m = window.location.hostname.match(/^([a-z0-9_]+)\.dossier\.org$/i);
    return m && m[1].toLowerCase() !== 'www' ? m[1].toLowerCase() : '';
  }

  function sitePage() {
    const session = useSession();
    const search = useSearch();
    const username = siteUsername();
    const site = ref(null), comments = ref([]);
    const pageError = ref(''), actionMsg = ref('');
    const draft = reactive({ body: '', rating: 0 });
    const commentMsg = reactive({ text: '', kind: '' });
    const posting = ref(false);

    const isOwner = computed(function () { return !!(session.user.value && site.value && session.user.value.username === site.value.username); });
    const rated = computed(function () { return comments.value.filter(function (c) { return c.rating; }).length; });
    const average = computed(function () {
      const r = comments.value.filter(function (c) { return c.rating; });
      return r.length ? (r.reduce(function (a, c) { return a + c.rating; }, 0) / r.length).toFixed(1) : '';
    });
    const hasLinks = computed(function () {
      const s = site.value;
      return !!(s && (safeHref(s.resume_url) || safeHref(s.linkedin_url) || safeHref(s.portfolio_url) || s.links.length));
    });

    onMounted(async function () {
      if (!username) { pageError.value = 'No profile specified. Try site.html?u=username'; return; }
      try {
        const d = await api('/api/sites/' + encodeURIComponent(username));
        site.value = d.site;
        document.title = (d.site.title || d.site.username) + ' | Dossier';
        comments.value = (await api('/api/sites/' + encodeURIComponent(username) + '/comments')).comments;
      } catch (e) {
        pageError.value = e.status === 404 ? 'No profile named "' + username + '" exists.' : e.message;
      }
    });

    /* Follow / favorite: POST to turn on, DELETE to turn off. Logged-out visitors go to login. */
    async function toggle(kind) {
      if (!session.user.value) { window.location.href = 'login.html'; return; }
      const key = kind === 'follow' ? 'is_following' : 'is_favorite';
      const countKey = kind === 'follow' ? 'followers' : 'favorites';
      const turnOn = !site.value[key];
      actionMsg.value = '';
      try {
        await api('/api/sites/' + encodeURIComponent(username) + '/' + kind, { method: turnOn ? 'POST' : 'DELETE' });
        site.value[key] = turnOn;
        site.value[countKey] += turnOn ? 1 : -1;
      } catch (e) { actionMsg.value = e.message; }
    }

    async function postComment() {
      if (!draft.body.trim()) { commentMsg.text = 'Write something first.'; commentMsg.kind = 'err'; return; }
      posting.value = true; commentMsg.text = '';
      try {
        const d = await api('/api/sites/' + encodeURIComponent(username) + '/comments', { method: 'POST', body: { body: draft.body, rating: draft.rating } });
        comments.value.unshift(d.comment);
        draft.body = ''; draft.rating = 0;
      } catch (e) { commentMsg.text = e.message; commentMsg.kind = 'err'; }
      finally { posting.value = false; }
    }

    async function removeComment(c) {
      try {
        await api('/api/comments/' + c.id, { method: 'DELETE' });
        comments.value = comments.value.filter(function (x) { return x.id !== c.id; });
      } catch (e) { commentMsg.text = e.message; commentMsg.kind = 'err'; }
    }

    return Object.assign({ site, comments, pageError, actionMsg, draft, commentMsg, posting, isOwner, rated, average,
      hasLinks, toggle, postComment, removeComment, safeHref, stars, formatDate }, session, search);
  }

  /* ---------------- start the right app for this page ---------------- */
  const pages = { home: homePage, login: loginPage, register: registerPage, dashboard: dashboardPage, site: sitePage };
  const setup = pages[document.body.dataset.page];
  if (setup) {
    try {
      createApp({ setup: setup }).mount('#app');
    } catch (e) {
      const app = document.getElementById('app');
      if (app) app.removeAttribute('v-cloak');
      document.body.insertAdjacentHTML('afterbegin',
        '<p style="padding:16px;font:16px monospace;color:#B3261E">Page failed to start: ' + esc(e.message) + '</p>');
      throw e;
    }
  }
})();
