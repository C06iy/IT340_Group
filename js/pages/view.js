/**
 * ============================================================================
 * js/pages/view.js — Full Subdomain Static Website Viewer (/site/<user>/view)
 * ============================================================================
 * DELIVERABLE 5 IMPLEMENTATION:
 * - Loaded when either the owner or a visitor clicks the interactive static
 *   preview box on the top-left of the owner's profile dashboard.
 * - Fetches index.html and style.css via GET /api/sitefiles/:username and
 *   renders the full website inside a sandboxed full-viewport iframe.
 */
(function (global) {
  'use strict';

  const { createApp, ref, onMounted } = Vue;
  const Core = global.DossierCore;

  const app = createApp({
    setup: function () {
      const uname = Core.pathInfo().username;
      const doc = ref('');
      const err = ref('');

      onMounted(async function () {
        if (!uname) {
          err.value = 'No subdomain username specified.';
          return;
        }
        try {
          const d = await Core.api('/api/sitefiles/' + encodeURIComponent(uname));
          doc.value = Core.siteDoc(d.files, uname);
        } catch (e) {
          err.value = e.message;
        }
      });

      return { uname, doc, err, sitePath: Core.sitePath };
    }
  });

  app.component('site-header', global.DossierHeader);
  app.mount('#app');
})(window);