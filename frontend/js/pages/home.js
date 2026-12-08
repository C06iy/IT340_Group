/**
 * ============================================================================
 * js/pages/home.js — Landing Page ("Freshest subdomains created on Dossier")
 * ============================================================================
 */
(function (global) {
  'use strict';

  const { createApp, ref, onMounted } = Vue;
  const Core = global.DossierCore;

  const app = createApp({
    setup: function () {
      const slots = ref([null, null, null]);

      onMounted(async function () {
        try {
          const d = await Core.api('/api/portfolios/featured');
          const list = d.portfolios || [];
          slots.value = [0, 1, 2].map(function (i) {
            const p = list[i];
            if (!p) return null;
            return {
              username: p.username,
              title: p.title,
              doc: Core.siteDoc(
                { 'index.html': p.index_html || '', 'style.css': p.style_css || '' },
                p.username
              )
            };
          });
        } catch (e) {
          /* Empty windows still link safely */
        }
      });

      return { slots, sitePath: Core.sitePath };
    }
  });

  app.component('site-header', global.DossierHeader);
  app.mount('#app');
})(window);
