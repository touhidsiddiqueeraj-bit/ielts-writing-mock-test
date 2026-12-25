/* Student exam app: rostered login, batch window, intro video, then a server-issued deadline. */
(() => {
  'use strict';

  const SESSION_KEY = 'ielts.session';
  const SITE_KEY = 'ielts.site';
  const $ = (id) => document.getElementById(id);

  const site = ((new URLSearchParams(location.search).get('site') || localStorage.getItem(SITE_KEY) || '')
    .toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40));
  if (site) localStorage.setItem(SITE_KEY, site);
  const siteQuery = site ? `?site=${encodeURIComponent(site)}` : '';

  let cfg = null;
  let ses = null;
  let tick = null;
  let portalTick = null;
  let savedTimer = null;
  let submitting = false;
  let starting = false;
  let lastPdf = null; // { name, url }

  const words = (t) => (t && t.trim() ? t.trim().split(/\s+/).length : 0);
  const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function countdown(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return d ? `${d}d ${pad(h)}:${pad(m)}:${pad(sec)}` : `${pad(h)}:${pad(m)}:${pad(sec)}`;
  }

  async function api(path, body) {
    const res = await fetch(path, body === undefined
      ? { headers: { 'Cache-Control': 'no-store' } }
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    let data = {};
    try { data = await res.json(); } catch { /* non-JSON error page */ }
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  const saveSession = () => localStorage.setItem(SESSION_KEY, JSON.stringify(ses));

  function flashSaved() {
    const el = $('saved');
    el.textContent = 'Answers saved';
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => { el.textContent = 'Answers are saved automatically'; }, 1500);
  }

  function showLoginError(text) {
    const err = $('login-err');
    err.textContent = text;
    err.hidden = false;
  }

  function hideScreens() {
    for (const id of ['login', 'portal', 'intro', 'reading-intro', 'exam', 'reading-exam', 'done']) {
      const el = $(id);
      if (el) el.hidden = true;
    }
  }

  function showLogin(errMsg) {
    hideScreens();
    $('login').hidden = false;
    if (errMsg) showLoginError(errMsg);
    $('cand-id').focus();
  }

  if (window.ReadingExam) {
    window.ReadingExam.init({
      api,
      hideScreens,
      showPortal,
      showLogin,
      saveSession: (next) => { ses = next; saveSession(); },
      clearSession: () => { localStorage.removeItem(SESSION_KEY); ses = null; }
    });
  }

  // ---------- boot ----------
  (async () => {
    $('cand-id').focus();
    try {
      cfg = await api(`/api/config${siteQuery}`);
      const hasW = cfg.hasWriting !== false;
      const hasR = Boolean(cfg.hasReading);
      $('login-heading').textContent = hasR && hasW ? 'Mock test' : hasR ? 'Reading test' : 'Writing test';
      $('login-title').textContent = hasR && hasW
        ? `${cfg.testTitle} · Academic Writing & Reading`
        : hasR
          ? `${cfg.testTitle} · Academic Reading`
          : `${cfg.testTitle} · two writing tasks`;
      const portal = cfg.portal || {};
      $('portal-state').textContent = portal.openNow
        ? 'The portal is open.'
        : portal.nextOpenAt
          ? `Next window: ${new Date(portal.nextOpenAt).toLocaleString()}`
          : 'The portal is currently closed.';
    } catch (err) {
      $('login-title').textContent = 'The test server is not reachable.';
      showLoginError(err.message);
    }

    try { ses = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { ses = null; }
    if (ses && ses.sessionId) {
      // A saved session is not proof: the batch window may have moved since.
      try {
        const state = await api('/api/session', { sessionId: ses.sessionId });
        if (state.started) {
          ses.deadline = state.deadline;
          ses.startedAt = state.startedAt;
          ses.offset = state.now - Date.now();
          saveSession();
          if (ses.testType === 'reading' && window.ReadingExam) window.ReadingExam.showExam(ses);
          else showExam();
        } else {
          if (ses.testType === 'reading' && window.ReadingExam) window.ReadingExam.showIntro(ses);
          else showIntro();
        }
      } catch (err) {
        localStorage.removeItem(SESSION_KEY);
        ses = null;
        if (err.data && (err.data.opensAt || err.data.closedAt)) showPortal(err.data);
        else showLogin();
      }
      return;
    }
  })();

  $('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('cand-id').value.trim();
    const password = $('cand-pass').value;
    const button = $('login-form').querySelector('button');
    const err = $('login-err');
    err.hidden = true;

    if (!id) {
      showLoginError('Enter your student ID.');
      return;
    }

    button.disabled = true;
    button.textContent = 'Checking…';
    try {
      const data = await api('/api/login', { site, id, password });
      const testType = data.testType || data.paper?.testType || 'writing';
      if (testType === 'reading' && window.ReadingExam) {
        ses = {
          sessionId: data.sessionId,
          testType: 'reading',
          offset: data.now - Date.now(),
          deadline: 0,
          studentId: data.student.id,
          name: data.student.name,
          number: data.student.number || '',
          batchName: data.paper.batchName,
          taskTitle: data.paper.testTitle,
          readingTitle: data.paper.readingTitle,
          questionCount: data.paper.questionCount || 40,
          durationMinutes: data.paper.durationMinutes,
          readingPaper: data.paper.readingPaper,
          activePart: 0,
          activeQ: 1,
          answers: {},
          flags: {},
          highlights: {}
        };
        saveSession();
        window.ReadingExam.showIntro(ses);
      } else {
        ses = {
          sessionId: data.sessionId,
          testType: 'writing',
          offset: data.now - Date.now(),
          deadline: 0,
          studentId: data.student.id,
          name: data.student.name,
          number: data.student.number || '',
          batchName: data.paper.batchName,
          taskTitle: data.paper.testTitle,
          durationMinutes: data.paper.durationMinutes,
          task1: data.paper.task1,
          task2: data.paper.task2,
          task1Image: data.paper.task1Image || '',
          task: 1,
          answers: { 1: '', 2: '' }
        };
        saveSession();
        showIntro();
      }
    } catch (e2) {
      if (e2.data && (e2.data.opensAt || e2.data.closedAt)) {
        showPortal(e2.data);
      } else {
        showLoginError(e2.message);
        if (e2.status === 401) {
          $('cand-pass').value = '';
          $('cand-pass').focus();
        }
      }
    } finally {
      button.disabled = false;
      button.textContent = 'Sign in';
    }
  });

  // ---------- portal window ----------
  function showPortal(info = {}) {
    hideScreens();
    $('portal').hidden = false;
    clearInterval(portalTick);

    if (info.closedAt) {
      $('portal-title').textContent = 'The test window has closed';
      $('portal-msg').textContent = info.error || 'Your batch window has ended. Contact your administrator.';
      $('portal-clock').textContent = '';
      return;
    }

    $('portal-title').textContent = 'The portal is not open yet';
    $('portal-msg').textContent = info.error
      ? `${info.error}${info.batch ? ` (${info.batch})` : ''}`
      : 'The test paper appears here when the portal opens.';
    const render = () => {
      const left = (info.opensAt || 0) - Date.now();
      if (left <= 0) {
        clearInterval(portalTick);
        $('portal-clock').textContent = 'Opening now';
        $('portal-msg').textContent = 'Sign in again to start the test.';
        return;
      }
      $('portal-clock').textContent = `Opens in ${countdown(left)}`;
    };
    render();
    portalTick = setInterval(render, 1000);
  }

  $('portal-back').addEventListener('click', () => {
    clearInterval(portalTick);
    showLogin();
  });

  // ---------- intro video ----------
  function showIntro() {
    hideScreens();
    $('intro').hidden = false;
    starting = false;
    const video = $('intro-video');
    video.muted = false;
    video.currentTime = 0;
    $('intro-play').hidden = true;
    $('intro-skip').disabled = false;
    const played = video.play();
    if (played && played.catch) {
      played.catch(() => { $('intro-play').hidden = false; });
    }
  }

  $('intro-play').addEventListener('click', () => {
    $('intro-play').hidden = true;
    $('intro-video').play().catch(() => {});
  });
  $('intro-video').addEventListener('ended', beginTest);
  $('intro-skip').addEventListener('click', beginTest);

  async function beginTest() {
    if (starting || !ses) return;
    starting = true;
    const video = $('intro-video');
    video.pause();
    video.currentTime = 0;
    $('intro-skip').disabled = true;
    try {
      const data = await api('/api/start', { sessionId: ses.sessionId });
      ses.deadline = data.deadline;
      ses.startedAt = data.startedAt;
      ses.offset = data.now - Date.now();
      saveSession();
      $('intro-skip').disabled = false;
      showExam();
    } catch (err) {
      $('intro-skip').disabled = false;
      starting = false;
      if (err.status === 404 || err.status === 409) {
        localStorage.removeItem(SESSION_KEY);
        ses = null;
        showPortal({ closedAt: err.data?.closedAt || Date.now(), error: err.message });
      } else {
        showLoginError(err.message);
        showLogin();
      }
    }
  }

  // ---------- exam ----------
  function showExam() {
    hideScreens();
    $('exam').hidden = false;
    $('top-cand').innerHTML = `<b>${esc(ses.name)}</b>${ses.number || ses.studentId ? ' · ' + esc(ses.number || ses.studentId) : ''}`;
    document.title = `${ses.taskTitle} — ${ses.name}`;
    renderTask(ses.task || 1);
    startTimer();
    window.addEventListener('beforeunload', warnLeave);
  }

  function warnLeave(e) {
    if (!ses || submitting) return;
    e.preventDefault();
    e.returnValue = '';
  }

  function remaining() {
    return ses.deadline - (Date.now() + (ses.offset || 0));
  }

  function startTimer() {
    clearInterval(tick);
    const render = () => {
      const left = remaining();
      $('clock').textContent = mmss(Math.max(0, Math.ceil(left / 1000)));
      $('timer').classList.toggle('low', left <= 300000);
      if (left <= 0) {
        clearInterval(tick);
        submitTest({ auto: true });
      }
    };
    render();
    tick = setInterval(render, 500);
  }

  function renderTask(n) {
    if (ses.answers[ses.task] !== undefined) flushAnswer();
    ses.task = n;
    saveSession();

    $('q-body').innerHTML = esc(n === 1 ? ses.task1 : ses.task2);
    if (n === 1 && ses.task1Image) {
      const img = document.createElement('img');
      img.src = ses.task1Image;
      img.alt = 'Task 1 chart';
      $('q-body').appendChild(img);
    }
    $('task-label').textContent = `Writing Task ${n}${ses.batchName ? ` · ${ses.batchName}` : ''}`;
    $('task-hint').textContent = n === 1
      ? 'You should spend about 20 minutes on this task.'
      : 'You should spend about 40 minutes on this task.';
    $('wc-rec').textContent = n === 1 ? 'Minimum 150 words' : 'Minimum 250 words';
    $('answer').value = ses.answers[n] || '';
    $('answer').focus();
    $('answer').setSelectionRange($('answer').value.length, $('answer').value.length);
    updateCount();
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', Number(t.dataset.task) === n));
  }

  function flushAnswer() {
    ses.answers[ses.task] = $('answer').value;
  }

  function updateCount() {
    const n = ses.task;
    const count = words($('answer').value);
    $('wc-live').textContent = `Words: ${count}`;
    const tab = document.querySelector(`.tab[data-task="${n}"] .done`);
    if (tab) tab.textContent = count ? `· ${count} words` : '';
  }

  $('answer').addEventListener('input', () => {
    if (!ses) return;
    ses.answers[ses.task] = $('answer').value;
    updateCount();
    saveSession();
    flashSaved();
  });

  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const n = Number(btn.dataset.task);
      if (n !== ses.task) renderTask(n);
    });
  });

  $('toggle-q').addEventListener('click', () => {
    const hidden = $('workspace').classList.toggle('q-hidden');
    $('toggle-q').textContent = hidden ? 'Show question' : 'Hide question';
  });

  // ---------- review ----------
  function buildReview() {
    flushAnswer();
    const parts = [1, 2].map((n) => {
      const count = words(ses.answers[n]);
      const min = n === 1 ? 150 : 250;
      const empty = !ses.answers[n].trim();
      return `<div class="review-task">
        <h3>Writing Task ${n}</h3>
        <div class="count ${count < min ? 'warn' : ''}">${count} words · minimum ${min}${count < min ? ' · below the minimum' : ''}</div>
        <pre>${empty ? '(no answer)' : esc(ses.answers[n])}</pre>
      </div>`;
    });
    $('review-body').innerHTML = parts.join('');
  }

  $('review').addEventListener('click', () => { buildReview(); $('review-dialog').showModal(); });
  $('close-review').addEventListener('click', () => $('review-dialog').close());
  $('cancel-review').addEventListener('click', () => $('review-dialog').close());
  $('submit').addEventListener('click', () => { buildReview(); $('review-dialog').showModal(); });
  $('confirm-submit').addEventListener('click', () => {
    $('review-dialog').close();
    submitTest({});
  });

  // ---------- submission ----------
  function lockUI(message) {
    clearInterval(tick);
    $('confirm-submit').disabled = true;
    $('submit').disabled = true;
    $('answer').readOnly = true;
    if (message) $('clock').textContent = message;
  }

  async function submitTest({ auto }) {
    if (submitting || !ses) return;
    submitting = true;
    flushAnswer();
    lockUI(auto ? 'Submitting…' : null);

    const note = $('done-note');
    $('done-name').textContent = ses.name;
    $('done-mark').textContent = '✓';
    $('done-fallback').hidden = true;
    if ($('done-score')) $('done-score').hidden = true;
    $('done-actions').hidden = false;
    note.textContent = auto ? 'Time is up — submitting your answers…' : 'Submitting your answers…';
    hideScreens();
    $('done').hidden = false;

    let pdf;
    try {
      pdf = await buildPdf();
    } catch (err) {
      $('done-mark').textContent = '!';
      note.textContent = 'Your answers could not be prepared for submission. Please tell the exam supervisor.';
      submitting = false;
      window.removeEventListener('beforeunload', warnLeave);
      return;
    }
    lastPdf = pdf;
    $('download-pdf').onclick = downloadPdf;

    let result;
    try {
      result = await api('/api/submit', {
        sessionId: ses.sessionId,
        answers: ses.answers,
        pdfBase64: pdf.base64,
        pdfName: pdf.name
      });
    } catch (err) {
      result = { emailed: false };
    }

    if (result.delivered || result.emailed) {
      note.textContent = auto
        ? 'Time was up, so your answers were submitted automatically. Well done.'
        : 'Your answers have been submitted. Well done — you can close this window.';
    } else {
      // Keep quiet about how submissions travel; only surface this when something went wrong.
      $('done-mark').textContent = '!';
      note.textContent = 'We could not confirm that your answers reached the exam supervisor.';
      $('done-fallback').hidden = false;
    }

    localStorage.removeItem(SESSION_KEY);
    window.removeEventListener('beforeunload', warnLeave);
  }

  function downloadPdf() {
    if (!lastPdf) return;
    const a = document.createElement('a');
    a.href = lastPdf.url;
    a.download = lastPdf.name;
    a.click();
  }

  // ---------- PDF ----------
  async function loadJsPDF() {
    if (window.jspdf) return window.jspdf.jsPDF;
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js';
      s.onload = resolve;
      s.onerror = () => reject(new Error('could not load the PDF library — check the internet connection'));
      document.head.appendChild(s);
    });
    return window.jspdf.jsPDF;
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('task 1 image could not be read'));
      img.src = src;
    });
  }

  // jsPDF stores a PNG at close to its raw size, which turned one chart into a
  // multi-megabyte PDF; a JPEG copy keeps the chart well under a tenth of that.
  function asJpeg(img, maxWidth = 1000, quality = 0.82) {
    const scale = Math.min(1, maxWidth / img.naturalWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', quality);
  }

  async function buildPdf() {
    const JsPDF = await loadJsPDF();
    const doc = new JsPDF({ unit: 'mm', format: 'a4' });
    const M = 16;
    const W = 210 - 2 * M;
    const BOTTOM = 274;
    let y = 0;

    const newPage = () => { doc.addPage(); y = 20; };
    const room = (h) => { if (y + h > BOTTOM) newPage(); };
    const text = (str, { size = 10, style = 'normal', lh = 5, color = 30 } = {}) => {
      doc.setFont('helvetica', style);
      doc.setFontSize(size);
      doc.setTextColor(color);
      for (const line of doc.splitTextToSize(String(str || ''), W)) {
        room(lh);
        doc.text(line, M, y);
        y += lh;
      }
    };

    const started = ses.startedAt || (ses.deadline - ses.durationMinutes * 60000);

    doc.setFillColor(31, 35, 40);
    doc.rect(0, 0, 210, 26, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('IELTS', M, 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text('Writing answer sheet — mock test', M, 19);
    doc.setFontSize(9);
    doc.text(new Date(started).toLocaleDateString(), 194, 19, { align: 'right' });

    y = 36;
    const info = [
      ['Candidate', ses.name],
      ['Student ID', ses.studentId || '—'],
      ['Candidate number', ses.number || '—'],
      ['Test', ses.taskTitle],
      ['Batch', ses.batchName || '—'],
      ['Started', new Date(started).toLocaleString()],
      ['Duration', `${ses.durationMinutes} minutes`]
    ];
    for (const [label, value] of info) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(90);
      doc.text(label, M, y);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(30);
      doc.text(doc.splitTextToSize(value, 140)[0], M + 42, y);
      y += 6;
    }

    for (const n of [1, 2]) {
      const min = n === 1 ? 150 : 250;
      const time = n === 1 ? 20 : 40;
      y += 6;
      room(12);
      doc.setFillColor(238, 240, 243);
      doc.rect(M, y, W, 8, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(30);
      doc.text(`Writing Task ${n}  ·  about ${time} minutes  ·  minimum ${min} words`, M + 3, y + 5.5);
      y += 13;

      text('Question', { size: 8.5, style: 'bold', color: 110, lh: 4.5 });
      text(n === 1 ? ses.task1 : ses.task2, { size: 9.5, style: 'italic', lh: 4.6, color: 60 });

      if (n === 1 && ses.task1Image) {
        try {
          const img = await loadImage(ses.task1Image);
          const w = Math.min(W, 140);
          const h = (w * img.naturalHeight) / img.naturalWidth;
          room(h + 4);
          doc.addImage(asJpeg(img), 'JPEG', M, y, w, h);
          y += h + 4;
        } catch { /* keep going without the image */ }
      }

      y += 2;
      text('Answer', { size: 8.5, style: 'bold', color: 110, lh: 4.5 });
      text(ses.answers[n] || '(no answer)', { size: 11, lh: 5.4 });
      y += 1;
      text(`Word count: ${words(ses.answers[n])}`, { size: 9, color: 110, lh: 5 });
    }

    // examiner assessment sheet
    newPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(30);
    doc.text('Examiner assessment', M, 22);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(110);
    doc.text(`Candidate: ${ses.name} · ${ses.studentId || '—'} · ${ses.batchName || '—'}`, M, 28);
    doc.text('Mock test — this is not an official IELTS result. Circle one band for each criterion.', M, 33);

    const colC = 62;
    const colB = 52;
    const colR = W - colC - colB;
    const tasks = [
      { label: 'Task 1', weight: 'one third of the writing band',
        criteria: ['Task Achievement', 'Coherence and Cohesion', 'Lexical Resource', 'Grammatical Range and Accuracy'] },
      { label: 'Task 2', weight: 'two thirds of the writing band',
        criteria: ['Task Response', 'Coherence and Cohesion', 'Lexical Resource', 'Grammatical Range and Accuracy'] }
    ];

    y = 40;
    for (const task of tasks) {
      room(58);
      doc.setFillColor(31, 35, 40);
      doc.rect(M, y, W, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text(`${task.label} assessment`, M + 3, y + 5.6);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text(task.weight, M + W - 3, y + 5.6, { align: 'right' });
      y += 8;

      doc.setTextColor(90);
      doc.setFontSize(7.5);
      doc.text('Criterion', M + 2, y + 3.6);
      doc.text('Band — circle one', M + colC + 2, y + 3.6);
      doc.text('Examiner comment', M + colC + colB + 2, y + 3.6);
      y += 4.5;

      for (const criterion of task.criteria) {
        room(11);
        doc.setDrawColor(170);
        doc.rect(M, y, colC, 10);
        doc.rect(M + colC, y, colB, 10);
        doc.rect(M + colC + colB, y, colR, 10);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(30);
        doc.text(doc.splitTextToSize(criterion, colC - 5)[0], M + 2, y + 6.4);
        doc.setFontSize(8);
        for (let b = 0; b < 6; b++) {
          doc.text(String(4 + b), M + colC + 6 + b * 7.4, y + 6.4);
        }
        y += 10;
      }
      y += 5;
    }

    // task and overall bands
    room(20);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(90);
    const bandBoxes = [['Task 1 band', 28], ['Task 2 band', 28], ['Overall band', 32]];
    let x = M;
    for (const [label, w] of bandBoxes) {
      doc.text(label, x, y);
      doc.setDrawColor(90);
      doc.rect(x, y + 1.5, w, 9);
      x += w + 14;
    }
    y += 20;

    // evaluation box
    room(60);
    doc.setTextColor(30);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('Evaluation', M, y);
    y += 3;
    const evH = 56;
    doc.setDrawColor(170);
    doc.rect(M, y, W, evH);
    const sections = ['Strengths', 'Areas to improve', 'Next steps'];
    const third = W / 3;
    for (let i = 0; i < sections.length; i++) {
      const sx = M + i * third;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(90);
      doc.text(sections[i], sx + 3, y + 6);
      doc.setDrawColor(225);
      for (let line = 1; line <= 5; line++) {
        const ly = y + 6 + line * 9;
        if (ly < y + evH - 2) doc.line(sx + 3, ly, sx + third - 3, ly);
      }
      if (i) {
        doc.setDrawColor(170);
        doc.line(sx, y, sx, y + evH);
      }
    }
    y += evH + 9;

    // signature
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(90);
    doc.text('Examiner', M, y);
    doc.line(M + 18, y + 1, M + 82, y + 1);
    doc.text('Date', M + 100, y);
    doc.line(M + 113, y + 1, M + 175, y + 1);
    y += 12;
    doc.setTextColor(150);
    doc.setFontSize(8);
    doc.text('Bands follow the public IELTS Writing descriptors; Task 2 carries twice the weight of Task 1.', M, y);

    const pages = doc.getNumberOfPages();
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(130);
      doc.text(`Page ${p} of ${pages}`, 194, 288, { align: 'right' });
      doc.text('IELTS Writing — mock test', M, 288);
    }

    const safeName = (ses.name || 'candidate').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
    const name = `IELTS-Writing-${safeName}-${new Date().toISOString().slice(0, 10)}.pdf`;
    const blob = doc.output('blob');
    return { name, blob, url: URL.createObjectURL(blob), base64: doc.output('datauristring').split(',')[1] };
  }
})();
