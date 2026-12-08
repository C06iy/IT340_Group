/**
 * ============================================================================
 * js/pages/register.js — User Registration Portal & Confirmation Popup
 * ============================================================================
 * DELIVERABLE 1 IMPLEMENTATION:
 * - Validates username, email, and password rules client-side and sends
 *   POST /api/auth/register to the Node.js backend.
 * - Displays the required popup underneath the registration portal:
 *   "Verification code sent to your Dossier registered email address to continue with your new website!"
 */
(function (global) {
  'use strict';

  const { createApp, ref, reactive } = Vue;
  const Core = global.DossierCore;

  const app = createApp({
    setup: function () {
      const form = reactive({ username: '', password: '', email: '' });
      const msg = reactive({ text: '', kind: '' });
      const popup = reactive({ show: false, text: '', kind: '' });
      const busy = ref(false);

      function fail(text) {
        msg.text = text;
        msg.kind = 'err';
      }

      async function submit() {
        if (!Core.USERNAME_RE.test(form.username)) {
          return fail('Username must be 4-15 characters: letters, numbers or underscores.');
        }
        if (!form.email) {
          return fail('Enter your email.');
        }
        if (!Core.PASSWORD_RE.test(form.password)) {
          return fail('Password must be 8-64 characters with an uppercase letter, a lowercase letter, a number and one of !@#$%^&*');
        }

        busy.value = true;
        msg.text = 'Creating your site...';
        msg.kind = '';

        try {
          const d = await Core.api('/api/auth/register', {
            method: 'POST',
            body: { username: form.username, email: form.email, password: form.password }
          });
          msg.text = '';
          popup.show = true;
          if (d.emailSent) {
            popup.kind = 'ok';
            popup.text =
              'Verification code sent to your Dossier registered email address to continue with your new website!';
          } else {
            popup.kind = 'err';
            popup.text =
              'Your account was created, but we could not send the verification email. Sign in and press "Resend code".';
          }
        } catch (e) {
          fail(e.message);
          busy.value = false;
        }
      }

      return { form, msg, popup, busy, submit };
    }
  });

  app.component('site-header', global.DossierHeader);
  app.mount('#app');
})(window);
