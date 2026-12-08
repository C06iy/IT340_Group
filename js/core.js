/**
 * ============================================================================
 * js/core.js — Dossier Core Utilities, Session & Challenge State, API Client
 * ============================================================================
 * ISOLATION & SECURITY RULES:
 * - Never talks directly to PostgreSQL; all requests go through /api/... via Apache.
 * - Sends user inputs as JSON; SQL parameterization stays on the Node.js backend.
 * - Renders untrusted user HTML/CSS inside <iframe sandbox=""> with strict CSP.
 */
(function (global) {
  'use strict';

  const DossierCore = {};

  // Same-origin API base (Apache proxies /api/ to the backend over Tailscale)
  DossierCore.API_BASE = '';

  // Client-side validation rules matching backend auth validation
  DossierCore.USERNAME_RE = /^[a-zA-Z0-9_]{4,15}$/;
  DossierCore.PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*])[A-Za-z\d!@#$%^&*]{8,64}$/;

  const TOKEN_KEY = 'dossier_token';
  const USER_KEY = 'dossier_user';
  const CHALLENGE_KEY = 'dossier_challenge';

  DossierCore.log = function (level, category, message, meta) {
    const stamp = new Date().toISOString();
    const prefix = `[DOSSIER-LOG][${stamp}][${category}]`;
    if (level === 'error') console.error(prefix, message, meta || '');
    else if (level === 'warn') console.warn(prefix, message, meta || '');
    else console.info(prefix, message, meta || '');
  };

  DossierCore.esc = function (str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  DossierCore.safeHref = function (url) {
    try {
      const parsed = new URL(String(url || '').trim());
      return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : '';
    } catch (e) {
      return '';
    }
  };

  DossierCore.safeNext = function (nextPath) {
    return typeof nextPath === 'string' && /^\/[A-Za-z0-9_\-./]*$/.test(nextPath) && nextPath.indexOf('//') !== 0
      ? nextPath
      : '';
  };

  DossierCore.formatDate = function (iso) {
    return iso ? new Date(iso).toLocaleDateString() : '';
  };

  DossierCore.stars = function (n) {
    const count = Math.max(0, Math.min(5, Number(n) || 0));
    return '★'.repeat(count) + '☆'.repeat(5 - count);
  };

  DossierCore.ageFrom = function (iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return '';
    const now = new Date();
    let age = now.getFullYear() - Number(m[1]);
    if (
      now.getMonth() + 1 < Number(m[2]) ||
      (now.getMonth() + 1 === Number(m[2]) && now.getDate() < Number(m[3]))
    ) {
      age--;
    }
    return age >= 0 ? age : '';
  };

  DossierCore.formatBirthday = function (iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m
      ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString(undefined, {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        })
      : '';
  };

  // Absolute paths prevent relative asset breakage on nested routes like /site/alice/verification
  DossierCore.sitePath = function (username, section) {
    return '/site/' + username + (section ? '/' + section : '');
  };

  DossierCore.pathInfo = function () {
    const m = location.pathname.match(/^\/site\/([a-z0-9_]{4,15})(?:\.dossier)?(?:\/(verification|view))?\/?$/i);
    if (m) return { username: m[1].toLowerCase(), section: m[2] || '' };
    const q = new URLSearchParams(location.search).get('u');
    if (q && DossierCore.USERNAME_RE.test(q)) return { username: q.toLowerCase(), section: '' };
    return { username: '', section: '' };
  };

  /* -------------------- Session & Login Challenge Helpers -------------------- */
  DossierCore.getToken = function () {
    try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; }
  };

  DossierCore.getUser = function () {
    try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch (e) { return null; }
  };

  DossierCore.saveSession = function (token, user) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch (e) { /* Ignore storage errors */ }
  };

  DossierCore.clearSession = function () {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      sessionStorage.removeItem(CHALLENGE_KEY);
    } catch (e) { /* Ignore */ }
  };

  DossierCore.saveChallenge = function (challenge) {
    try {
      sessionStorage.setItem(CHALLENGE_KEY, JSON.stringify(challenge));
    } catch (e) { /* Ignore */ }
  };

  DossierCore.getChallenge = function () {
    try {
      return JSON.parse(sessionStorage.getItem(CHALLENGE_KEY));
    } catch (e) {
      return null;
    }
  };

  DossierCore.clearChallenge = function () {
    try {
      sessionStorage.removeItem(CHALLENGE_KEY);
    } catch (e) { /* Ignore */ }
  };

  DossierCore.goLogin = function () {
    window.location.replace('/login.html?next=' + encodeURIComponent(location.pathname));
  };

  /* -------------------- Backend Fetch Wrapper -------------------- */
  DossierCore.api = async function (path, opts) {
    opts = opts || {};
    const headers = {};
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    const token = DossierCore.getToken();
    if (token) headers['Authorization'] = 'Bearer ' + token;

    let res;
    try {
      res = await fetch(DossierCore.API_BASE + path, {
        method: opts.method || 'GET',
        headers: headers,
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
      });
    } catch (e) {
      DossierCore.log('error', 'NETWORK', 'Request failed for ' + path, e);
      const err = new Error("Can't reach the server. Is the backend running?");
      err.status = 0;
      throw err;
    }

    const data = await res.json().catch(function () { return {}; });
    if (!res.ok) {
      DossierCore.log('warn', 'API_ERROR', `${opts.method || 'GET'} ${path} -> ${res.status}`, data);
      const err = new Error(data.message || 'Request failed (' + res.status + ').');
      err.status = res.status;
      err.code = data.code;
      throw err;
    }
    return data;
  };

  /* -------------------- Sandboxed Website Rendering & PDF Print -------------------- */
  const SITE_CSP = "default-src 'none'; img-src https: data:; style-src 'unsafe-inline'; font-src https: data:";

  DossierCore.defaultIndex = function (username) {
    return '<h1>Welcome to ' + DossierCore.esc(username) + "'s website</h1>\n<p>This site has not been edited yet.</p>\n";
  };

  DossierCore.DEFAULT_CSS =
    'body{font-family:Georgia,serif;max-width:640px;margin:48px auto;padding:0 20px;color:#142030}h1{color:#2F4BD8}';

  DossierCore.siteDoc = function (files, username, extraCss) {
    files = files || {};
    const hasHtml = !!(files['index.html'] && files['index.html'].trim());
    const html = hasHtml ? files['index.html'] : DossierCore.defaultIndex(username);
    const css = files['style.css'] || (hasHtml ? '' : DossierCore.DEFAULT_CSS);
    const clean = function (c) { return String(c || '').replace(/<\/style/gi, '<\\/style'); };

    return (
      '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
      '<meta http-equiv="Content-Security-Policy" content="' + SITE_CSP + '">' +
      '<style>' + clean(css) + '</style>' +
      '<style>' + clean(extraCss) + '</style>' +
      '</head><body>' + html + '</body></html>'
    );
  };

  DossierCore.printHtml = function (html) {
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
  };

  global.DossierCore = DossierCore;
})(window);
