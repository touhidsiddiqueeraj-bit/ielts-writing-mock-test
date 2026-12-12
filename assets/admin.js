/* Admin console: config lives on the server, saved with the admin password. */
(() => {
  'use strict';

  const AUTH = 'ielts.admin';
  const $ = (id) => document.getElementById(id);

  let cfg = null;
  let password = sessionStorage.getItem(AUTH) || '';
  let image = null; // null = unchanged, string = new value ('' clears)
  let msgTimer = null;

  async function api(path, body) {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    let data = {};
    try { data = await res.json(); } catch { /* non-JSON */ }
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  function message(text, bad = false) {
    const el = $('admin-msg');
    el.textContent = text;
    el.className = bad ? 'bad' : '';
    el.hidden = false;
    clearTimeout(msgTimer);
    msgTimer = setTimeout(() => { el.hidden = true; }, 5000);
  }

  function showLoginError(text) {
    const el = $('admin-err');
    el.textContent = text;
    el.hidden = false;
  }

  // ---------- boot ----------
  (async () => {
    if (!password) {
      $('admin-login').hidden = false;
      $('admin-pass').focus();
      return;
    }
    try {
      showPanel(await api('/api/admin/config', { password }));
    } catch {
      sessionStorage.removeItem(AUTH);
      password = '';
      $('admin-login').hidden = false;
      $('admin-pass').focus();
    }
  })();

  $('admin-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('admin-err').hidden = true;
    const button = $('admin-form').querySelector('button');
    button.disabled = true;
    try {
      const config = await api('/api/admin/config', { password: $('admin-pass').value });
      password = $('admin-pass').value;
      sessionStorage.setItem(AUTH, password);
      $('admin-pass').value = '';
      showPanel(config);
    } catch (err) {
      showLoginError(err.message);
      $('admin-pass').value = '';
      $('admin-pass').focus();
    } finally {
      button.disabled = false;
    }
  });

  $('sign-out').addEventListener('click', () => {
    sessionStorage.removeItem(AUTH);
    location.reload();
  });

  function showPanel(config) {
    cfg = config;
    $('admin-login').hidden = true;
    $('admin-panel').hidden = false;
    $('f-title').value = cfg.testTitle || '';
    $('f-duration').value = cfg.durationMinutes || 60;
    $('f-task1').value = cfg.task1 || '';
    $('f-task2').value = cfg.task2 || '';
    $('f-evaluator').value = cfg.evaluatorEmail || '';
    $('f-evaluator-name').value = cfg.evaluatorName || '';
    $('f-ejs-service').value = cfg.emailServiceId || '';
    $('f-ejs-template').value = cfg.emailTemplateId || '';
    $('f-ejs-private').value = '';
    $('private-key-state').textContent = cfg.privateKeySet
      ? 'A private key is set. Leave the field blank to keep it.'
      : 'No private key set yet — paste the key from EmailJS → Account → API keys.';
    $('admin-state').textContent = cfg.storage === 'none' ? 'No database' : 'Loaded from server';
    $('storage-warning').hidden = cfg.storage !== 'none';
    $('storage-warning').textContent = cfg.storage === 'none'
      ? 'No database is connected. Saving will fail: open Vercel → Storage → Create → Upstash for Redis and connect it to this project, then redeploy.'
      : '';
    refreshStates();
    setPreview(cfg.task1Image || '');
  }

  function refreshStates() {
    $('student-pass-state').textContent = cfg.passwordSet
      ? 'A student password is currently set.'
      : 'No student password set — candidates cannot start the test.';
    $('email-state').textContent = cfg.emailReady
      ? 'Email is ready. Submissions are sent to the evaluator address above.'
      : `Email is not ready yet. Missing: ${(cfg.emailMissing || []).join(', ') || 'configuration'}.`;
    $('email-state').style.color = cfg.emailReady ? '#1a7f37' : '#b42318';
  }

  function setPreview(src) {
    const img = $('f-image-preview');
    if (src) { img.src = src; img.hidden = false; }
    else { img.removeAttribute('src'); img.hidden = true; }
  }

  // ---------- image ----------
  async function shrink(file) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1100 / bitmap.width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas.toDataURL('image/jpeg', 0.85);
  }

  $('f-image').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const dataUrl = await shrink(file);
      if (dataUrl.length > 500000) throw new Error('still too large');
      image = dataUrl;
      setPreview(image);
      message('Image ready — save to apply it.');
    } catch {
      message('That image could not be prepared. Try a smaller PNG or JPEG.', true);
      e.target.value = '';
    }
  });

  $('clear-image').addEventListener('click', () => {
    image = '';
    $('f-image').value = '';
    setPreview('');
  });

  // ---------- save ----------
  $('save').addEventListener('click', async () => {
    const button = $('save');
    button.disabled = true;
    try {
      const patch = {
        password,
        testTitle: $('f-title').value,
        durationMinutes: $('f-duration').value,
        task1: $('f-task1').value,
        task2: $('f-task2').value,
        evaluatorEmail: $('f-evaluator').value,
        evaluatorName: $('f-evaluator-name').value,
        emailServiceId: $('f-ejs-service').value,
        emailTemplateId: $('f-ejs-template').value
      };
      if (image !== null) patch.task1Image = image;
      if ($('f-ejs-private').value) patch.emailPrivateKey = $('f-ejs-private').value;
      if ($('f-student-pass').value) patch.studentPassword = $('f-student-pass').value;
      if ($('f-admin-pass').value) patch.adminPassword = $('f-admin-pass').value;

      const next = await api('/api/admin/save', patch);
      if (patch.adminPassword) {
        password = patch.adminPassword;
        sessionStorage.setItem(AUTH, password);
      }
      image = null;
      $('f-student-pass').value = '';
      $('f-admin-pass').value = '';
      $('f-ejs-private').value = '';
      showPanel(next);
      $('admin-state').textContent = 'Saved';
      message('Settings saved — candidates see them on their next login.');
    } catch (err) {
      message(err.message, true);
    } finally {
      button.disabled = false;
    }
  });
})();
