/**
 * ============================================================================
 * js/pages/profile.js — Subdomain Profile Dashboard & Freeform Website Builder
 * ============================================================================
 * DELIVERABLES COVERED:
 * - Deliverable 3: Greets both verified owners and regular visitors at /site/<username>.
 * - Deliverable 4: Allows both owners and visitors to post comments, leave 1-5 star ratings,
 *                  and follow/unfollow subdomain profiles.
 * - Deliverable 5: Top-left static HTML website preview is clickable into /site/<username>/view.
 * - Deliverable 6: Owner-only editing for bottom-right profile details (real name, age,
 *                  birthday, occupation, hobbies, bio, LinkedIn) + PDF export with live preview.
 * - Deliverable 7: Owner-only Freeform Website Creation Tools featuring BOTH:
 *                  (a) Plug-and-Play Visual Block Builder (Vue.js section generator)
 *                  (b) Direct Raw HTML/CSS Code Editor with live side-by-side preview.
 * ============================================================================
 * js/pages/profile.js — Subdomain Profile Dashboard, Builder & PDF Export
 * ============================================================================
 * Uses /api/websites/<username> and /api/websites/me from script (3).js,
 * while retaining comments, ratings, follows, owner profile editing,
 * Vue plug-and-play + HTML/CSS editing, and PDF export preview.
 */
(function (global) {
  'use strict';

  const { createApp, ref, reactive, computed, onMounted } = Vue;
  const Core = global.DossierCore;

  const PAGE_MM = { A4: [210, 297], Letter: [215.9, 279.4] };

  const app = createApp({
    setup: function () {
      const uname = Core.pathInfo().username;
      const me = ref(Core.getUser());
      const portfolio = ref(null);
      const followers = ref([]);
      const following = ref([]);
      const comments = ref([]);
      const files = ref({});
      const loadError = ref('');
      const actionMsg = ref('');
      const draft = reactive({ text: '', rating: 0 });
      const cMsg = reactive({ text: '', kind: '' });
      const posting = ref(false);

      if (!Core.getToken() || !me.value) {
        Core.goLogin();
      } else if (me.value.verified !== true) {
        window.location.replace(
          Core.sitePath(me.value.username, 'verification') + '?next=' + encodeURIComponent(location.pathname)
        );
      } else if (!uname) {
        loadError.value = 'No profile specified.';
      }

      const isOwner = computed(function () {
        return !!(me.value && portfolio.value && me.value.id === portfolio.value.user_id);
      });

      const isFollowing = computed(function () {
        return !!(me.value && followers.value.some(function (f) { return f.id === me.value.id; }));
      });

      const rated = computed(function () {
        return comments.value.filter(function (c) {
          return c.rating && portfolio.value && c.user_id !== portfolio.value.user_id;
        });
      });

      const average = computed(function () {
        return rated.value.length
          ? (rated.value.reduce(function (a, c) { return a + c.rating; }, 0) / rated.value.length).toFixed(1)
          : '';
      });

      const age = computed(function () {
        return portfolio.value ? Core.ageFrom(portfolio.value.birthday) : '';
      });

      const birthdayText = computed(function () {
        return portfolio.value ? Core.formatBirthday(portfolio.value.birthday) : '';
      });

      const previewDoc = computed(function () {
        return Core.siteDoc(files.value, uname);
      });

      function routeError(e) {
        if (e.status === 401) {
          Core.clearSession();
          Core.goLogin();
          return;
        }
        if (e.code === 'EMAIL_NOT_VERIFIED') {
          window.location.replace(Core.sitePath(me.value.username, 'verification'));
          return;
        }
        loadError.value = e.status === 404 ? 'No site named "' + uname + '" exists yet.' : e.message;
      }

      async function load() {
        try {
          const d = await Core.api('/api/websites/' + encodeURIComponent(uname));
          portfolio.value = d.portfolio;

          const uid = d.portfolio.user_id;
          const pid = d.portfolio.id;
          const owner = me.value.id === uid;

          const r = await Promise.all([
            Core.api('/api/follows/followers/' + uid),
            Core.api('/api/follows/following/' + uid),
            Core.api('/api/comments/' + pid)
          ]);

          followers.value = r[0].followers || [];
          following.value = r[1].following || [];
          comments.value = r[2].comments || [];

          if (owner) {
            const data = await Core.api('/api/websites/me');
            files.value = {
              'index.html': (data.website && data.website.html_content) || '',
              'style.css': (data.website && data.website.css_content) || ''
            };
          } else {
            files.value = {
              'index.html': (d.website && d.website.published_html) || '',
              'style.css': (d.website && d.website.published_css) || ''
            };
          }
        } catch (e) {
          routeError(e);
        }
      }

      onMounted(function () {
        if (Core.getToken() && me.value && me.value.verified === true && uname) {
          load();
        }
      });

      async function toggleFollow() {
        actionMsg.value = '';
        try {
          await Core.api('/api/follows/' + portfolio.value.user_id, {
            method: isFollowing.value ? 'DELETE' : 'POST'
          });
          followers.value = (await Core.api('/api/follows/followers/' + portfolio.value.user_id)).followers || [];
        } catch (e) {
          actionMsg.value = e.message;
        }
      }

      async function postComment() {
        if (!draft.text.trim()) {
          cMsg.text = 'Write a comment first.';
          cMsg.kind = 'err';
          return;
        }
        if (!draft.rating) {
          cMsg.text = 'Choose a rating from 1 to 5.';
          cMsg.kind = 'err';
          return;
        }
        posting.value = true;
        cMsg.text = '';
        try {
          await Core.api('/api/comments/' + portfolio.value.id, {
            method: 'POST',
            body: { commentText: draft.text.trim(), rating: Number(draft.rating) }
          });
          comments.value = (await Core.api('/api/comments/' + portfolio.value.id)).comments || [];
          draft.text = '';
          draft.rating = 0;
        } catch (e) {
          cMsg.text = e.message;
          cMsg.kind = 'err';
        } finally {
          posting.value = false;
        }
      }

      async function removeComment(c) {
        try {
          await Core.api('/api/comments/' + c.id, { method: 'DELETE' });
          comments.value = comments.value.filter(function (x) { return x.id !== c.id; });
        } catch (e) {
          cMsg.text = e.message;
          cMsg.kind = 'err';
        }
      }

      async function share() {
        const url = location.origin + Core.sitePath(uname);
        try {
          await navigator.clipboard.writeText(url);
          actionMsg.value = 'Link copied: ' + url;
        } catch (e) {
          actionMsg.value = 'Copy this link: ' + url;
        }
      }

      const editing = ref(false);
      const form = reactive({
        title: '',
        bio: '',
        linkedinUrl: '',
        realName: '',
        birthday: '',
        occupation: '',
        hobbies: ''
      });
      const formMsg = reactive({ text: '', kind: '' });

      function startEdit() {
        const p = portfolio.value;
        Object.assign(form, {
          title: p.title || '',
          bio: p.bio || '',
          linkedinUrl: p.linkedin_url || '',
          realName: p.real_name || '',
          birthday: p.birthday || '',
          occupation: p.occupation || '',
          hobbies: p.hobbies || ''
        });
        formMsg.text = '';
        editing.value = true;
      }

      async function saveProfile() {
        formMsg.text = 'Saving...';
        formMsg.kind = '';
        try {
          const d = await Core.api('/api/portfolios/me', {
            method: 'PUT',
            body: Object.assign({}, form)
          });
          Object.assign(portfolio.value, d.portfolio);
          editing.value = false;
        } catch (e) {
          formMsg.text = e.message;
          formMsg.kind = 'err';
        }
      }

      const editor = reactive({
        open: false,
        tab: 'builder',
        drafts: { 'index.html': '', 'style.css': '' },
        saved: { 'index.html': '', 'style.css': '' },
        saving: false,
        text: '',
        kind: ''
      });

      const builder = reactive({
        themeBg: '#ffffff',
        themeText: '#142030',
        themeAccent: '#2F4BD8',
        heading: '',
        subtitle: '',
        blocks: []
      });

      function addBlock(type) {
        if (type === 'text') builder.blocks.push({ type: 'text', heading: 'About Me', body: 'Write your story here...' });
        if (type === 'image') builder.blocks.push({ type: 'image', url: 'https://placehold.co/600x300', caption: 'Featured work' });
        if (type === 'link') builder.blocks.push({ type: 'link', label: 'Visit Link', url: 'https://example.com' });
        if (type === 'quote') builder.blocks.push({ type: 'quote', text: 'Create without limits.' });
      }

      function removeBlock(idx) {
        builder.blocks.splice(idx, 1);
      }

      function applyBuilderToCode() {
        let html = `<header class="hero">\n  <h1>${Core.esc(builder.heading || uname + "'s Website")}</h1>\n`;
        if (builder.subtitle) html += `  <p class="sub">${Core.esc(builder.subtitle)}</p>\n`;
        html += `</header>\n<main>\n`;
        builder.blocks.forEach(function (b) {
          if (b.type === 'text') {
            html += `  <section>\n    <h2>${Core.esc(b.heading)}</h2>\n    <p>${Core.esc(b.body)}</p>\n  </section>\n`;
          } else if (b.type === 'image') {
            const safeImg = Core.safeHref(b.url);
            if (safeImg) {
              html += `  <figure>\n    <img src="${Core.esc(safeImg)}" alt="${Core.esc(b.caption)}">\n    <figcaption>${Core.esc(b.caption)}</figcaption>\n  </figure>\n`;
            }
          } else if (b.type === 'link') {
            const safeLink = Core.safeHref(b.url);
            if (safeLink) {
              html += `  <p><a class="cta" href="${Core.esc(safeLink)}">${Core.esc(b.label)}</a></p>\n`;
            }
          } else if (b.type === 'quote') {
            html += `  <blockquote>${Core.esc(b.text)}</blockquote>\n`;
          }
        });
        html += `</main>\n`;

        const css =
          `body { background: ${builder.themeBg}; color: ${builder.themeText}; font-family: system-ui, sans-serif; max-width: 720px; margin: 40px auto; padding: 0 20px; }\n` +
          `h1, h2 { color: ${builder.themeAccent}; }\n` +
          `.cta { display: inline-block; background: ${builder.themeAccent}; color: #fff; padding: 10px 16px; border-radius: 4px; text-decoration: none; }\n`;

        editor.drafts['index.html'] = html;
        editor.drafts['style.css'] = css;
        editor.text = 'Applied visual blocks to index.html & style.css.';
        editor.kind = 'ok';
      }

      const editorDoc = computed(function () {
        return Core.siteDoc(editor.drafts, uname);
      });

      function isDirty(name) {
        return editor.drafts[name] !== editor.saved[name];
      }

      function openEditor() {
        const f = files.value;
        const idx = f['index.html'] || Core.defaultIndex(uname);
        const css = f['style.css'] || Core.DEFAULT_CSS;
        editor.drafts = { 'index.html': idx, 'style.css': css };
        editor.saved = { 'index.html': f['index.html'] || '', 'style.css': f['style.css'] || '' };
        if (!builder.heading) builder.heading = (portfolio.value && portfolio.value.title) || uname + "'s Website";
        editor.tab = 'builder';
        editor.text = '';
        editor.open = true;
        exp.open = false;
      }

      function closeEditor() {
        if ((isDirty('index.html') || isDirty('style.css')) && !window.confirm('You have unsaved changes. Close anyway?')) {
          return;
        }
        editor.open = false;
      }

      async function saveFiles(names) {
        editor.saving = true;
        editor.text = 'Saving...';
        editor.kind = '';
        try {
          for (const n of names) {
            await Core.api('/api/sitefiles/me/' + n, {
              method: 'PUT',
              body: { content: editor.drafts[n] }
            });
            editor.saved[n] = editor.drafts[n];
            files.value = Object.assign({}, files.value, { [n]: editor.drafts[n] });
          }
          editor.text = 'Saved.';
          editor.kind = 'ok';
        } catch (e) {
          editor.text = e.message;
          editor.kind = 'err';
        } finally {
          editor.saving = false;
        }
      }

      const exp = reactive({ open: false, size: 'A4', orient: 'portrait', margin: 15 });

      const sheet = computed(function () {
        const mm = PAGE_MM[exp.size] || PAGE_MM.A4;
        let w = mm[0], h = mm[1];
        if (exp.orient === 'landscape') {
          const t = w; w = h; h = t;
        }
        const pxW = Math.round((w * 96) / 25.4);
        const pxH = Math.round((h * 96) / 25.4);
        const scale = Math.min(1, Math.max(220, Math.min(620, window.innerWidth - 80)) / pxW);
        return { pxW, pxH, scale, boxW: Math.round(pxW * scale), boxH: Math.round(pxH * scale) };
      });

      const exportPreviewDoc = computed(function () {
        return Core.siteDoc(
          files.value,
          uname,
          'html{box-sizing:border-box;padding:' + exp.margin + 'mm}body{margin:0}'
        );
      });

      function openExport() {
        exp.open = true;
        editor.open = false;
      }

      function doExport() {
        Core.printHtml(
          Core.siteDoc(files.value, uname, '@page{size:' + exp.size + ' ' + exp.orient + ';margin:' + exp.margin + 'mm}')
        );
      }

      return {
        uname, me, portfolio, followers, following, comments, loadError, actionMsg,
        draft, cMsg, posting, isOwner, isFollowing, rated, average, age, birthdayText, previewDoc,
        toggleFollow, postComment, removeComment, share,
        editing, form, formMsg, startEdit, saveProfile,
        editor, builder, addBlock, removeBlock, applyBuilderToCode,
        editorDoc, isDirty, openEditor, closeEditor, saveFiles,
        exp, sheet, exportPreviewDoc, openExport, doExport,
        sitePath: Core.sitePath, safeHref: Core.safeHref, stars: Core.stars, formatDate: Core.formatDate
      };
    }
  });

  app.component('site-header', global.DossierHeader);
  app.mount('#app');
})(window);
