/* Admin console: writes settings to localStorage and exports a test pack for data/test.json. */
(() => {
  'use strict';

  const KEY = 'ielts.settings';
  const AUTH = 'ielts.admin';
  const $ = (id) => document.getElementById(id);

  let cfg = {};
  let image = null;       // undefined = unchanged, string = new value ('' clears)
  let msgTimer = null;

  async function sha256(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function loadConfig() {
    const merged = JSON.parse(JSON.stringify(window.IELTS.defaults));
    try {
      const res = await fetch('data/test.json', { cache: 'no-store' });
      if (res.ok) Object.assign(merged, await res.json());
    } catch { /* no published pack */ }
    try { Object.assign(merged, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* ignore */ }
    return merged;
  }

  const message = (text, bad = false) => {
    const el = $('admin-msg');
    el.textContent = text;
    el.className = bad ? 'bad' : '';
    el.hidden = false;
    clearTimeout(msgTimer);
    msgTimer = setTimeout(() => { el.hidden = true; }, 4000);
  };

  (async () => {
    cfg = await loadConfig();
    if (sessionStorage.getItem(AUTH) === '1') showPanel();
    else $('admin-login').hidden = false;
  })();

  $('admin-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('admin-err');
    err.hidden = true;
    const hash = await sha256($('admin-pass').value);
    if (hash !== cfg.adminPasswordHash) {
      err.textContent = 'Incorrect password.';
      err.hidden = false;
      $('admin-pass').value = '';
      return;
    }
    sessionStorage.setItem(AUTH, '1');
    showPanel();
  });

  $('sign-out').addEventListener('click', () => {
    sessionStorage.removeItem(AUTH);
    location.reload();
  });

  function showPanel() {
    $('admin-login').hidden = true;
    $('admin-panel').hidden = false;
    $('f-title').value = cfg.testTitle || '';
    $('f-duration').value = cfg.durationMinutes || 60;
    $('f-task1').value = cfg.task1 || '';
    $('f-task2').value = cfg.task2 || '';
    $('f-evaluator').value = cfg.evaluatorEmail || '';
    $('f-evaluator-name').value = cfg.evaluatorName || '';
    $('f-ejs-key').value = (cfg.email && cfg.email.publicKey) || '';
    $('f-ejs-service').value = (cfg.email && cfg.email.serviceId) || '';
    $('f-ejs-template').value = (cfg.email && cfg.email.templateId) || '';
    $('student-pass-state').textContent = cfg.studentPasswordHash
      ? 'A student password is currently set.'
      : 'No student password set — candidates cannot start the test.';
    setPreview(cfg.task1Image || '');
    $('admin-state').textContent = localStorage.getItem(KEY) ? 'Saved in this browser' : 'Using published pack';
  }

  function setPreview(src) {
    const img = $('f-image-preview');
    if (src) { img.src = src; img.hidden = false; }
    else { img.removeAttribute('src'); img.hidden = true; }
  }

  $('f-image').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      message('Image is larger than 1 MB — choose a smaller file.', true);
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => { image = String(reader.result); setPreview(image); };
    reader.readAsDataURL(file);
  });

  $('clear-image').addEventListener('click', () => {
    image = '';
    $('f-image').value = '';
    setPreview('');
  });

  async function doSave() {
    const duration = Math.max(1, Math.min(180, parseInt($('f-duration').value, 10) || 60));
    const next = {
      testTitle: $('f-title').value.trim() || 'IELTS Academic Writing — Mock Test',
      durationMinutes: duration,
      task1: $('f-task1').value.trim(),
      task2: $('f-task2').value.trim(),
      task1Image: image === null ? cfg.task1Image || '' : image,
      evaluatorEmail: $('f-evaluator').value.trim(),
      evaluatorName: $('f-evaluator-name').value.trim(),
      email: {
        publicKey: $('f-ejs-key').value.trim(),
        serviceId: $('f-ejs-service').value.trim(),
        templateId: $('f-ejs-template').value.trim()
      },
      studentPasswordHash: cfg.studentPasswordHash || '',
      adminPasswordHash: cfg.adminPasswordHash || ''
    };

    const studentPass = $('f-student-pass').value;
    const adminPass = $('f-admin-pass').value;
    if (studentPass) next.studentPasswordHash = await sha256(studentPass);
    if (adminPass) next.adminPasswordHash = await sha256(adminPass);

    cfg = next;
    image = null;
    localStorage.setItem(KEY, JSON.stringify(cfg));
    $('f-student-pass').value = '';
    $('f-admin-pass').value = '';
    $('f-duration').value = duration;
    $('student-pass-state').textContent = cfg.studentPasswordHash
      ? 'A student password is currently set.'
      : 'No student password set — candidates cannot start the test.';
    $('admin-state').textContent = 'Saved in this browser';
    message('Settings saved.');
  }

  $('save').addEventListener('click', doSave);

  $('export').addEventListener('click', async () => {
    await doSave();
    const pack = { ...cfg };
    delete pack.adminPasswordHash;
    const blob = new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'test.json';
    a.click();
    URL.revokeObjectURL(a.href);
    message('Test pack downloaded — commit it as data/test.json.');
  });

  $('import').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const pack = JSON.parse(await file.text());
      if (!pack || typeof pack !== 'object' || Array.isArray(pack)) throw new Error('not an object');
      const next = { ...cfg, ...pack };
      if (!next.adminPasswordHash) next.adminPasswordHash = cfg.adminPasswordHash;
      localStorage.setItem(KEY, JSON.stringify(next));
      cfg = next;
      showPanel();
      message('Test pack imported.');
    } catch {
      message('That file is not a valid test pack.', true);
    }
    e.target.value = '';
  });

  $('reset').addEventListener('click', () => {
    if (!confirm('Remove the settings saved in this browser and use the published test pack?')) return;
    localStorage.removeItem(KEY);
    location.reload();
  });
})();
