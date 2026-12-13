/* Admin console: batches, question bank, student roster, submissions inbox and email settings. */
(() => {
  'use strict';

  const TOKEN_KEY = 'ielts.admin.token';
  const TAB_KEY = 'ielts.admin.tab';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let cfg = null;
  let token = sessionStorage.getItem(TOKEN_KEY) || '';
  let model = { batches: [], bank: { task1: [], task2: [] }, students: [] };
  let msgTimer = null;

  const uid = () => Math.random().toString(36).slice(2, 10);

  async function api(path, body) {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    let data = {};
    try { data = await res.json(); } catch { /* non-JSON */ }
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function message(text, bad = false) {
    const el = $('admin-msg');
    el.textContent = text;
    el.className = bad ? 'bad' : '';
    el.hidden = false;
    clearTimeout(msgTimer);
    msgTimer = setTimeout(() => { el.hidden = true; }, 6000);
  }

  function showAuthError(id, text) {
    const el = $(id);
    el.textContent = text;
    el.hidden = false;
  }

  function toLocal(ms) {
    if (!ms) return '';
    const d = new Date(ms);
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function fromLocal(value) {
    const t = value ? new Date(value).getTime() : 0;
    return Number.isFinite(t) && t > 0 ? t : null;
  }

  // ---------- sections ----------
  const tabs = $('admin-tabs');
  function showTab(name) {
    if (!tabs.querySelector(`button[data-panel="${name}"]`)) name = 'inbox';
    for (const button of tabs.querySelectorAll('button')) {
      button.classList.toggle('active', button.dataset.panel === name);
    }
    for (const panel of document.querySelectorAll('.admin-panel')) {
      panel.hidden = panel.dataset.panel !== name;
    }
    sessionStorage.setItem(TAB_KEY, name);
    history.replaceState(null, '', `#${name}`);
  }
  tabs.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-panel]');
    if (button) showTab(button.dataset.panel);
  });
  showTab(location.hash.slice(1) || sessionStorage.getItem(TAB_KEY) || 'inbox');

  // ---------- auth ----------
  function showLogin() {
    $('admin-panel').hidden = true;
    $('admin-login').hidden = false;
    $('admin-email').focus();
  }

  function switchAuth(signup) {
    $('signin-view').hidden = signup;
    $('signup-view').hidden = !signup;
    (signup ? $('su-site') : $('admin-email')).focus();
  }

  $('show-signup').addEventListener('click', (e) => { e.preventDefault(); switchAuth(true); });
  $('show-login').addEventListener('click', (e) => { e.preventDefault(); switchAuth(false); });

  (async () => {
    if (!token) return showLogin();
    try {
      showPanel((await api('/api/admin/config', { token })).config);
    } catch {
      sessionStorage.removeItem(TOKEN_KEY);
      token = '';
      showLogin();
    }
  })();

  async function signIn(path, body) {
    const data = await api(path, body);
    token = data.token;
    sessionStorage.setItem(TOKEN_KEY, token);
    showPanel(data.config);
  }

  $('admin-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('admin-err').hidden = true;
    const button = $('admin-form').querySelector('button');
    button.disabled = true;
    try {
      await signIn('/api/admin/login', { email: $('admin-email').value.trim(), password: $('admin-pass').value });
      $('admin-pass').value = '';
    } catch (err) {
      showAuthError('admin-err', err.message);
      $('admin-pass').value = '';
      $('admin-pass').focus();
    } finally {
      button.disabled = false;
    }
  });

  $('signup-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('signup-err').hidden = true;
    const button = $('signup-form').querySelector('button');
    button.disabled = true;
    try {
      await signIn('/api/admin/signup', {
        name: $('su-name').value.trim(),
        siteName: $('su-site').value.trim(),
        email: $('su-email').value.trim(),
        password: $('su-pass').value
      });
      $('su-pass').value = '';
      showTab('students');
      message('Account created. Add your first student.');
    } catch (err) {
      showAuthError('signup-err', err.message);
    } finally {
      button.disabled = false;
    }
  });

  $('sign-out').addEventListener('click', async () => {
    try { await api('/api/admin/logout', { token }); } catch { /* token expires anyway */ }
    sessionStorage.removeItem(TOKEN_KEY);
    location.reload();
  });

  // ---------- panel ----------
  function showPanel(config) {
    cfg = config;
    model = {
      batches: (config.batches || []).map((b) => ({ ...b })),
      bank: {
        task1: (config.questionBank?.task1 || []).map((q) => ({ ...q })),
        task2: (config.questionBank?.task2 || []).map((q) => ({ ...q }))
      },
      students: (config.students || []).map((s) => ({ ...s }))
    };

    $('admin-login').hidden = true;
    $('admin-panel').hidden = false;
    $('admin-site').textContent = cfg.siteName || cfg.testTitle || '';
    $('f-title').value = cfg.testTitle || '';
    $('f-site').value = cfg.siteName || '';
    $('admin-who').value = cfg.adminEmail || '';

    const link = new URL('index.html', location.href);
    link.search = '';
    if (cfg.slug && cfg.slug !== 'default') link.searchParams.set('site', cfg.slug);
    $('site-link').value = link.href;
    $('student-link').href = link.href;

    $('f-evaluator').value = cfg.evaluatorEmail || '';
    $('f-evaluator-name').value = cfg.evaluatorName || '';
    $('f-ejs-service').value = cfg.emailServiceId || '';
    $('f-ejs-template').value = cfg.emailTemplateId || '';
    $('f-ejs-public').value = '';
    $('f-ejs-private').value = '';
    $('f-admin-pass').value = '';
    $('public-key-state').textContent = cfg.publicKeySet
      ? 'A public key is set. Paste a new one to replace it.'
      : 'No public key set yet.';
    $('private-key-state').textContent = cfg.privateKeySet
      ? 'A private key is set. Leave the field blank to keep it.'
      : 'No private key set yet — paste the key from EmailJS → Account → API keys.';
    $('admin-state').textContent = cfg.storage === 'none' ? 'No database' : 'Loaded from server';
    $('storage-warning').hidden = cfg.storage !== 'none';
    $('storage-warning').textContent = cfg.storage === 'none'
      ? 'No database is connected. Saving will fail until the server storage settings are added.'
      : '';

    $('email-state').textContent = cfg.emailReady
      ? 'Email is ready. Each submission is also sent to the evaluator address above.'
      : `Email is optional. Missing: ${(cfg.emailMissing || []).join(', ') || 'configuration'}.`;
    $('email-state').style.color = cfg.emailReady ? '#1a7f37' : '#6b7280';

    renderInbox();
    renderBank();
    renderStudents();
    renderBatches();
  }

  // ---------- inbox ----------
  function renderInbox() {
    const box = $('inbox-list');
    const items = cfg.inbox || [];
    if (!items.length) {
      box.innerHTML = '<p class="empty">No submissions yet. They appear here as candidates submit.</p>';
      return;
    }
    box.innerHTML = items.map((e) => `
      <div class="inbox-row">
        <div class="inbox-main">
          <b>${esc(e.name)}</b> <span class="muted">· ${esc(e.studentId || '')}</span>
          <div class="inbox-meta">
            ${esc(e.batchName || '—')} · ${new Date(e.submittedAt).toLocaleString()} ·
            Task 1 ${e.task1Words || 0} words · Task 2 ${e.task2Words || 0} words
          </div>
        </div>
        <div class="inbox-side">
          <span class="tag ${e.emailed ? 'on' : ''}">${e.emailed ? 'emailed' : 'inbox only'}</span>
          <a class="btn ghost" href="/api/file?id=${encodeURIComponent(e.id)}" target="_blank" rel="noopener">Open PDF</a>
        </div>
      </div>`).join('');
  }

  // ---------- batches ----------
  function batchSelect(selected) {
    return model.batches.map((b) =>
      `<option value="${esc(b.id)}"${b.id === selected ? ' selected' : ''}>${esc(b.name || 'Batch')}</option>`
    ).join('');
  }

  function questionSelect(kind, selected) {
    return (model.bank[kind] || []).map((q) =>
      `<option value="${esc(q.id)}"${q.id === selected ? ' selected' : ''}>${esc(q.title || 'Untitled')}</option>`
    ).join('');
  }

  function renderBatches() {
    const body = $('batches-body');
    body.innerHTML = '';
    if (!model.batches.length) {
      body.innerHTML = '<tr><td colspan="7" class="empty">No batches yet.</td></tr>';
      return;
    }
    model.batches.forEach((b, i) => {
      const tr = document.createElement('tr');
      tr.dataset.i = i;
      tr.innerHTML = `
        <td><input data-b="name" value="${esc(b.name)}" maxlength="60"></td>
        <td><input type="datetime-local" data-b="openAt" value="${toLocal(b.openAt)}"></td>
        <td><input type="datetime-local" data-b="closeAt" value="${toLocal(b.closeAt)}"></td>
        <td class="narrow"><input type="number" min="1" max="180" data-b="durationMinutes" value="${b.durationMinutes || 60}"></td>
        <td><select data-b="task1Id">${questionSelect('task1', b.task1Id)}</select></td>
        <td><select data-b="task2Id">${questionSelect('task2', b.task2Id)}</select></td>
        <td class="row-actions"><button class="mini" type="button" data-del-batch="${i}">Remove</button></td>`;
      body.appendChild(tr);
    });
  }

  $('batches-body').addEventListener('input', (e) => {
    const tr = e.target.closest('tr');
    const field = e.target.dataset.b;
    if (!tr || !field) return;
    const batch = model.batches[Number(tr.dataset.i)];
    if (!batch) return;
    if (field === 'openAt' || field === 'closeAt') batch[field] = fromLocal(e.target.value);
    else if (field === 'durationMinutes') batch[field] = Number(e.target.value) || 60;
    else batch[field] = e.target.value;
  });

  $('batches-body').addEventListener('click', (e) => {
    const idx = e.target.dataset.delBatch;
    if (idx === undefined) return;
    if (model.batches.length === 1) return message('Keep at least one batch.', true);
    model.batches.splice(Number(idx), 1);
    renderBatches();
    renderStudents();
  });

  $('add-batch').addEventListener('click', () => {
    model.batches.push({
      id: uid(),
      name: `Batch ${model.batches.length + 1}`,
      openAt: null,
      closeAt: null,
      durationMinutes: 60,
      task1Id: model.bank.task1[0]?.id || '',
      task2Id: model.bank.task2[0]?.id || ''
    });
    renderBatches();
    renderStudents();
  });

  // ---------- question bank ----------
  function renderBank() {
    for (const kind of ['task1', 'task2']) {
      const box = $(`bank-${kind}`);
      box.innerHTML = '';
      if (!model.bank[kind].length) {
        box.innerHTML = '<p class="empty">No questions saved yet.</p>';
        continue;
      }
      model.bank[kind].forEach((q, i) => {
        const card = document.createElement('div');
        card.className = 'q-card';
        card.dataset.kind = kind;
        card.dataset.i = i;
        card.innerHTML = `
          <div class="q-line">
            <input data-q="title" value="${esc(q.title)}" maxlength="120" placeholder="Short label">
            <button class="mini" type="button" data-del-q="${kind}:${i}">Remove</button>
          </div>
          <textarea data-q="prompt" placeholder="Question text">${esc(q.prompt)}</textarea>
          ${kind === 'task1' ? `
            <label class="hint" style="display:block;margin-top:8px">Chart image (optional)</label>
            <input type="file" accept="image/png,image/jpeg" data-img="${i}">
            <img class="thumb" ${q.image ? `src="${q.image}"` : 'hidden'} alt="">
            <button class="btn ghost" type="button" data-del-img="${i}" style="margin-top:8px" ${q.image ? '' : 'hidden'}>Remove image</button>
          ` : ''}`;
        box.appendChild(card);
      });
    }
  }

  $('bank-task1').addEventListener('input', (e) => onBankInput('task1', e));
  $('bank-task2').addEventListener('input', (e) => onBankInput('task2', e));

  function onBankInput(kind, e) {
    const card = e.target.closest('.q-card');
    const field = e.target.dataset.q;
    if (!card || !field) return;
    const q = model.bank[kind][Number(card.dataset.i)];
    if (q) q[field] = e.target.value;
  }

  function onBankClick(kind, e) {
    const del = e.target.dataset.delQ;
    if (del) {
      const idx = Number(del.split(':')[1]);
      model.bank[kind].splice(idx, 1);
      const fallback = model.bank[kind][0]?.id || '';
      model.batches.forEach((b) => {
        if (kind === 'task1' && !model.bank.task1.some((q) => q.id === b.task1Id)) b.task1Id = fallback;
        if (kind === 'task2' && !model.bank.task2.some((q) => q.id === b.task2Id)) b.task2Id = fallback;
      });
      renderBank();
      renderBatches();
      return;
    }
    const delImg = e.target.dataset.delImg;
    if (delImg !== undefined) {
      model.bank[kind][Number(delImg)].image = '';
      renderBank();
    }
  }

  $('bank-task1').addEventListener('click', (e) => onBankClick('task1', e));
  $('bank-task2').addEventListener('click', (e) => onBankClick('task2', e));

  $('bank-task1').addEventListener('change', async (e) => {
    if (e.target.dataset.img === undefined) return;
    const card = e.target.closest('.q-card');
    const file = e.target.files[0];
    if (!card || !file) return;
    const q = model.bank.task1[Number(card.dataset.i)];
    try {
      const dataUrl = await shrink(file);
      if (dataUrl.length > 500000) throw new Error('too large');
      q.image = dataUrl;
      renderBank();
      message('Image ready — save to apply it.');
    } catch {
      message('That image could not be prepared. Try a smaller PNG or JPEG.', true);
      e.target.value = '';
    }
  });

  $('add-task1').addEventListener('click', () => {
    model.bank.task1.push({ id: uid(), title: '', prompt: '', image: '' });
    renderBank();
  });

  $('add-task2').addEventListener('click', () => {
    model.bank.task2.push({ id: uid(), title: '', prompt: '' });
    renderBank();
  });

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

  // ---------- students ----------
  function renderStudents() {
    const body = $('students-body');
    body.innerHTML = '';
    if (!model.students.length) {
      body.innerHTML = '<tr><td colspan="6" class="empty">No students yet. Add one below.</td></tr>';
      return;
    }
    model.students.forEach((s, i) => {
      const tr = document.createElement('tr');
      tr.dataset.i = i;
      tr.innerHTML = `
        <td><input data-s="id" value="${esc(s.id)}" maxlength="40" placeholder="e.g. 2026-014"></td>
        <td><input data-s="name" value="${esc(s.name)}" maxlength="60"></td>
        <td><input data-s="number" value="${esc(s.number || '')}" maxlength="30"></td>
        <td><select data-s="batchId">${batchSelect(s.batchId)}</select></td>
        <td><input type="password" data-s="password" autocomplete="new-password"
             placeholder="${s.hasPassword ? 'Set — leave blank to keep' : 'Required'}"></td>
        <td class="row-actions"><button class="mini" type="button" data-del-student="${i}">Remove</button></td>`;
      body.appendChild(tr);
    });
  }

  $('students-body').addEventListener('input', (e) => {
    const tr = e.target.closest('tr');
    const field = e.target.dataset.s;
    if (!tr || !field) return;
    const student = model.students[Number(tr.dataset.i)];
    if (student) student[field] = e.target.value;
  });

  $('students-body').addEventListener('click', (e) => {
    const idx = e.target.dataset.delStudent;
    if (idx === undefined) return;
    model.students.splice(Number(idx), 1);
    renderStudents();
  });

  $('add-student').addEventListener('click', () => {
    if (!model.batches.length) return message('Add a batch first.', true);
    model.students.push({
      id: '',
      name: '',
      number: '',
      batchId: model.batches[0].id,
      password: '',
      hasPassword: false
    });
    renderStudents();
    const rows = $('students-body').querySelectorAll('tr');
    rows[rows.length - 1]?.querySelector('input')?.focus();
  });

  // ---------- save ----------
  $('copy-link').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('site-link').value);
      message('Student link copied.');
    } catch {
      $('site-link').select();
    }
  });

  $('save').addEventListener('click', async () => {
    const button = $('save');
    button.disabled = true;
    try {
      const students = model.students.map((s) => ({
        id: String(s.id || '').trim(),
        name: s.name,
        number: s.number,
        batchId: s.batchId,
        ...(s.password ? { password: s.password } : {})
      }));

      const patch = {
        token,
        testTitle: $('f-title').value,
        siteName: $('f-site').value,
        evaluatorEmail: $('f-evaluator').value,
        evaluatorName: $('f-evaluator-name').value,
        emailServiceId: $('f-ejs-service').value,
        emailTemplateId: $('f-ejs-template').value,
        questionBank: model.bank,
        batches: model.batches,
        students
      };
      if ($('f-ejs-public').value) patch.emailPublicKey = $('f-ejs-public').value;
      if ($('f-ejs-private').value) patch.emailPrivateKey = $('f-ejs-private').value;
      if ($('f-admin-pass').value) patch.adminPassword = $('f-admin-pass').value;

      const next = await api('/api/admin/save', patch);
      showPanel(next.config);
      $('admin-state').textContent = 'Saved';
      message('Settings saved — candidates see them on their next sign-in.');
    } catch (err) {
      message(err.message, true);
    } finally {
      button.disabled = false;
    }
  });
})();
