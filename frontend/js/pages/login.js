/**
 * ============================================================================
 * js/pages/login.js — Credential Login & Subfolder Routing Gate
 * ============================================================================
 * DELIVERABLES 2 & 3 IMPLEMENTATION:
 * - Authenticates username + password via POST /api/auth/login.
 * - If user.verified === false: locks subdomain access by redirecting to
 *   /site/<username>/verification (Deliverable 2).
 * - If user.verified === true: greets the user with their subdomain owner
 *   profile dashboard at /site/<username> (Deliverable 3).
 * ============================================================================
 * js/pages/login.js — Login with `dossier_challenge` Verification Routing
 * ============================================================================
 * Matches `script (3).js`: stores `dossier_challenge` in sessionStorage when
 * login initiates email verification, and routes to /site/<username>/verification
 * (or directly to the profile dashboard if already verified with a token).
 */
(function (global) {
  'use strict';

  const { createApp, ref, reactive } = Vue;
  const Core = global.DossierCore;

  const app = createApp({
    setup: function () {
      const form = reactive({ username: '', password: '' });
      const msg = reactive({ text: '', kind: '' });
      const busy = ref(false);
      const next = Core.safeNext(new URLSearchParams(location.search).get('next'));

      async function submit() {
        if (!form.username || !form.password) {
          msg.text = 'Enter your username and password.';
          msg.kind = 'err';
          return;
        }

        busy.value = true;
        msg.text = 'Signing in...';
        msg.kind = '';

        try {
          const d = await Core.api('/api/auth/login', {
            method: 'POST',
            body: { username: form.username, password: form.password }
          });

          if (d.token && d.user) {
            Core.saveSession(d.token, d.user);
          }

          if (d.challengeId) {
            Core.saveChallenge({
              challengeId: d.challengeId,
              purpose: 'login_verification',
              username: form.username
            });
          }

          msg.text = d.challengeId ? 'Verification code sent.' : 'Signed in.';
          msg.kind = 'ok';

          const qs = next ? '?next=' + encodeURIComponent(next) : '';
          if (d.token && d.user && d.user.verified === true) {
            window.location.href = next || Core.sitePath(d.user.username);
          } else {
            window.location.href = Core.sitePath(form.username, 'verification') + qs;
          }
        } catch (e) {
          msg.text = e.message;
          msg.kind = 'err';
          busy.value = false;
        }
      }

      return { form, msg, busy, submit };
    }
  });

  app.component('site-header', global.DossierHeader);
  app.mount('#app');
})(window);
