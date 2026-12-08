/**
 * ============================================================================
 * js/header.js — Shared Vue Header & Dossier + Serper LinkedIn Search
 * ============================================================================
 */
(function (global) {
  'use strict';

  const { ref, reactive } = Vue;
  const Core = global.DossierCore;

  function useSession() {
    const user = ref(Core.getUser());
    function logout() {
      Core.clearSession();
      user.value = null;
      window.location.href = '/index.html';
    }
    return { user, logout };
  }

  function useSearch() {
    const query = ref('');
    const results = ref([]);
    const open = ref(false);
    const loading = ref(false);
    const error = ref('');
    const webOpen = ref(false);
    const webLoading = ref(false);
    const webError = ref('');
    const web = reactive({ linkedin: [], portfolios: [] });
    let timer = null;
    let seq = 0;

    function show() {
      open.value = true;
      webOpen.value = false;
      clearTimeout(timer);
      const q = query.value.trim();
      if (!q) {
        results.value = [];
        loading.value = false;
        error.value = '';
        return;
      }
      loading.value = true;
      timer = setTimeout(async function () {
        const mine = ++seq;
        try {
          const d = await Core.api('/api/portfolios/search?q=' + encodeURIComponent(q));
          if (mine === seq) {
            results.value = d.portfolios || [];
            error.value = '';
          }
        } catch (e) {
          if (mine === seq) {
            results.value = [];
            error.value = e.message;
          }
        } finally {
          if (mine === seq) loading.value = false;
        }
      }, 250);
    }

    async function webSearch() {
      const q = query.value.trim();
      if (!q) return;
      open.value = true;
      webOpen.value = true;
      webError.value = '';
      web.linkedin = [];
      web.portfolios = [];

      if (!Core.getToken()) {
        webError.value = 'Sign in to search the web for LinkedIn pages and portfolios.';
        return;
      }

      webLoading.value = true;
      try {
        const d = await Core.api('/api/profiles/search?q=' + encodeURIComponent(q));
        web.linkedin = d.linkedinProfiles || [];
        web.portfolios = d.portfolios || [];
        if (!web.linkedin.length && !web.portfolios.length) {
          webError.value = 'No web results.';
        }
      } catch (e) {
        webError.value = e.status === 403 ? 'Verify your email first.' : e.message;
      } finally {
        webLoading.value = false;
      }
    }

    function close() { open.value = false; }

    document.addEventListener('pointerdown', function (e) {
      if (!e.target.closest('.mid')) close();
    });
    document.addEventListener('focusin', function (e) {
      if (!e.target.closest('.mid')) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        close();
        if (document.activeElement && document.activeElement.closest('.mid')) {
          document.activeElement.blur();
        }
      }
    });

    return { query, results, open, loading, error, show, webSearch, webOpen, webLoading, webError, web };
  }

  global.DossierHeader = {
    props: { mode: { type: String, default: 'search' } },
    setup: function () {
      return Object.assign({ safeHref: Core.safeHref, sitePath: Core.sitePath }, useSession(), useSearch());
    },
    template: `
      <header class="bar">
        <div class="bar-inner" :class="{ 'no-mid': mode === 'plain' }">
          <a class="brand" href="/index.html" aria-label="Dossier home">Dossier<small>.org</small></a>
          <div class="mid" v-if="mode === 'search'">
            <form class="search" role="search" autocomplete="off" @submit.prevent="webSearch">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="11" cy="11" r="7"></circle>
                <path d="M20 20l-4-4"></path>
              </svg>
              <input
                type="search"
                placeholder="Search profiles, portfolios, LinkedIn"
                aria-label="Search profiles"
                :aria-expanded="String(open)"
                v-model="query"
                @input="show"
                @focus="show"
                @click="show"
              >
              <ul class="results" :hidden="!open">
                <li class="hd">Profiles on Dossier</li>
                <li class="none" v-if="!query.trim()">Type a name or title. Press Enter to also search the web for LinkedIn pages and portfolios.</li>
                <li class="none" v-else-if="loading">Searching...</li>
                <li class="none" v-else-if="error">{{ error }}</li>
                <li class="none" v-else-if="!results.length">No Dossier profiles found.</li>
                <li class="row" v-for="p in results" :key="p.id">
                  <a class="u" :href="sitePath(p.username)">{{ p.username }}.dossier.org</a>
                  <div class="d">{{ p.title }}</div>
                  <div class="d links" v-if="safeHref(p.linkedin_url)">
                    <a :href="safeHref(p.linkedin_url)" target="_blank" rel="noopener noreferrer">LinkedIn</a>
                  </div>
                </li>
                <template v-if="webOpen">
                  <li class="hd">Web results</li>
                  <li class="none" v-if="webLoading">Searching the web...</li>
                  <li class="none" v-else-if="webError">{{ webError }}</li>
                  <template v-else>
                    <li class="hd sub" v-if="web.linkedin.length">LinkedIn</li>
                    <li class="row" v-for="r in web.linkedin" :key="r.link">
                      <a class="u" :href="safeHref(r.link) || null" target="_blank" rel="noopener noreferrer">{{ r.title }}</a>
                      <div class="d">{{ r.snippet }}</div>
                    </li>
                    <li class="hd sub" v-if="web.portfolios.length">Portfolios</li>
                    <li class="row" v-for="r in web.portfolios" :key="r.link">
                      <a class="u" :href="safeHref(r.link) || null" target="_blank" rel="noopener noreferrer">{{ r.title }}</a>
                      <div class="d">{{ r.snippet }}</div>
                    </li>
                  </template>
                </template>
              </ul>
            </form>
          </div>
          <div class="mid" v-else-if="mode === 'login'">
            <p class="mid-text">Create your free website/profile here! &rarr;</p>
          </div>
          <div class="action">
            <template v-if="mode === 'login'"><a class="btn" href="/register.html">Register</a></template>
            <template v-else-if="mode === 'register'"><a class="btn ghost" href="/login.html">Sign in</a></template>
            <template v-else-if="user">
              <span class="who">{{ user.username }}</span>
              <a class="btn" :href="sitePath(user.username)">My page</a>
              <button class="btn ghost" type="button" @click="logout">Sign out</button>
            </template>
            <a class="btn" href="/login.html" v-else>Login / Register</a>
          </div>
        </div>
      </header>
    `
  };
})(window);
