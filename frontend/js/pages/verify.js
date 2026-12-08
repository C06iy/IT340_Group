/**
 * ============================================================================
 * js/pages/verify.js — Locked Verification Subfolder (/site/<user>/verification)
 * ============================================================================
 * DELIVERABLE 2 IMPLEMENTATION:
 * - Keeps access to the user's subdomain locked until they submit the exact 6-digit
 *   verification code sent to their registered email address.
 * - Exchanges the verified OTP for a refreshed JWT (verified: true) and unlocks
 *   the owner's profile dashboard (/site/<username>).
 * ============================================================================
 * js/pages/verify.js — Subdomain Verification Subfolder (/site/<user>/verification)
 * ============================================================================
 * Supports both `dossier_challenge` (from loginPage in script (3).js) and
 * existing JWT session verification via POST /api/auth/verify.
 */
(function (global) {
  'use strict';

  const { createApp, ref, reactive } = Vue;
  const Core = global.DossierCore;

  const app = createApp({
    setup: function () {
      const uname = Core.pathInfo().username;
      const me = ref(Core.getUser());
      const challenge = ref(Core.getChallenge());
      const code = ref('');
      const busy = ref(false);
      const cooldown = ref(0);
      const msg = reactive({ text: '', kind: '' });
      const next = Core.safeNext(new URLSearchParams(location.search).get('next'));
      let ok = true;

      const hasChallengeForUser = !!(
        challenge.value &&
        (!challenge.value.username || challenge.value.username.toLowerCase() === uname)
      );

      if (!Core.getToken() && !hasChallengeForUser) {
        Core.goLogin();
        ok = false;
      } else if (me.value && me.value.username && me.value.username !== uname && !hasChallengeForUser) {
        window.location.replace(Core.sitePath(me.value.username, 'verification'));
        ok = false;
      } else if (Core.getToken() && me.value && me.value.verified === true && !hasChallengeForUser) {
        window.location.replace(next || Core.sitePath(me.value.username));
        ok = false;
      }

      function say(text, kind) {
        msg.text = text;
        msg.kind = kind || '';
      }

      function expired(e) {
        if (e.status === 401) {
          Core.clearSession();
          Core.goLogin();
          return true;
        }
        return false;
      }

      async function submit() {
        if (!/^\d{6}$/.test(code.value.trim())) {
          return say('Enter the 6-digit code from your email.', 'err');
        }
        busy.value = true;
        say('Checking...');

        try {
          const payload = { code: code.value.trim(), username: uname };
          if (challenge.value && challenge.value.challengeId) {
            payload.challengeId = challenge.value.challengeId;
          }

          const d = await Core.api('/api/auth/verify', {
            method: 'POST',
            body: payload
          });

          Core.clearChallenge();
          if (d.token || d.user) {
            Core.saveSession(
              d.token || Core.getToken(),
              d.user || { username: uname, verified: true }
            );
          }

          say('Verified! Opening your page...', 'ok');
          const targetUser = (d.user && d.user.username) || uname;
          setTimeout(function () {
            window.location.href = next || Core.sitePath(targetUser);
          }, 600);
        } catch (e) {
          if (!expired(e)) {
            say(e.message, 'err');
            busy.value = false;
          }
        }
      }

      async function resend() {
        say('Sending...');
        try {
          const body = challenge.value && challenge.value.challengeId
            ? { challengeId: challenge.value.challengeId, username: uname }
            : { username: uname };
          const d = await Core.api('/api/auth/resend', { method: 'POST', body: body });
          say(d.message, d.emailSent ? 'ok' : 'err');
          cooldown.value = 60;
          const t = setInterval(function () {
            cooldown.value--;
            if (cooldown.value <= 0) clearInterval(t);
          }, 1000);
        } catch (e) {
          if (!expired(e)) {
            say(e.message, 'err');
            const m = /(\d+)s/.exec(e.message);
            if (e.status === 429 && m) cooldown.value = Number(m[1]);
          }
        }
      }

      function logout() {
        Core.clearSession();
        window.location.href = '/index.html';
      }

      return { uname, code, busy, msg, cooldown, submit, resend, logout, ok };
    }
  });

  app.component('site-header', global.DossierHeader);
  app.mount('#app');
})(window);
