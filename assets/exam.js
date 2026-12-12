/* Student exam app. Static site: answers live in localStorage, PDF is built in the browser. */
(() => {
  'use strict';

  const SETTINGS_KEY = 'ielts.settings';
  const SESSION_KEY = 'ielts.session';
  const $ = (id) => document.getElementById(id);

  let cfg = null;
  let ses = null;
  let tick = null;
  let saveTimer = null;
  let savedTimer = null;
  let submitting = false;
  let lastPdf = null; // { name, url }

  const words = (t) => (t && t.trim() ? t.trim().split(/\s+/).length : 0);
  const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  async function sha256(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function loadConfig() {
    const merged = JSON.parse(JSON.stringify(window.IELTS.defaults));
    try {
      const res = await fetch('data/test.json', { cache: 'no-store' });
      if (res.ok) Object.assign(merged, await res.json());
    } catch { /* no published pack: keep defaults */ }
    try {
      const local = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      Object.assign(merged, local);
    } catch { /* ignore corrupted settings */ }
    return merged;
  }

  const saveSession = () => localStorage.setItem(SESSION_KEY, JSON.stringify(ses));

  function flashSaved() {
    const el = $('saved');
    el.textContent = 'Answers saved';
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => { el.textContent = 'Answers are saved automatically'; }, 1500);
  }

  // ---------- boot ----------
  (async () => {
    cfg = await loadConfig();
    $('login-title').textContent = `${cfg.testTitle} · two tasks · ${cfg.durationMinutes} minutes`;
    $('login-duration').textContent = cfg.durationMinutes;

    try { ses = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { ses = null; }
    if (ses) { showExam(); return; }
    $('cand-name').focus();
  })();

  $('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('cand-name').value.trim();
    const number = $('cand-no').value.trim();
    const pass = $('cand-pass').value;
    const err = $('login-err');
    err.hidden = true;

    if (!cfg.studentPasswordHash) {
      err.textContent = 'No test password has been set. Contact the administrator.';
      err.hidden = false;
      return;
    }
    if (!crypto.subtle) {
      err.textContent = 'The password check needs a secure connection. Open the page over https or localhost.';
      err.hidden = false;
      return;
    }
    const hash = await sha256(pass);
    if (hash !== cfg.studentPasswordHash) {
      err.textContent = 'Incorrect password. Check the password given to you by the administrator.';
      err.hidden = false;
      $('cand-pass').value = '';
      $('cand-pass').focus();
      return;
    }

    const now = Date.now();
    ses = {
      name,
      number,
      startedAt: now,
      deadline: now + cfg.durationMinutes * 60000,
      durationMinutes: cfg.durationMinutes,
      testTitle: cfg.testTitle,
      task1: cfg.task1,
      task2: cfg.task2,
      task1Image: cfg.task1Image || '',
      task: 1,
      answers: { 1: '', 2: '' }
    };
    saveSession();
    showExam();
  });

  // ---------- exam ----------
  function showExam() {
    $('login').hidden = true;
    $('done').hidden = true;
    $('exam').hidden = false;
    $('top-cand').innerHTML = `<b>${esc(ses.name)}</b>${ses.number ? ' · ' + esc(ses.number) : ''}`;
    renderTask(ses.task || 1);
    startTimer();
    window.addEventListener('beforeunload', warnLeave);
  }

  function warnLeave(e) {
    if (!ses || submitting) return;
    e.preventDefault();
    e.returnValue = '';
  }

  function startTimer() {
    clearInterval(tick);
    const render = () => {
      const left = ses.deadline - Date.now();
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

  function taskText(n) {
    return n === 1 ? ses.task1 : ses.task2;
  }

  function renderTask(n) {
    if (ses.answers[ses.task] !== undefined) flushAnswer();
    ses.task = n;
    saveSession();

    $('q-body').innerHTML = esc(taskText(n));
    if (n === 1 && ses.task1Image) {
      const img = document.createElement('img');
      img.src = ses.task1Image;
      img.alt = 'Task 1 chart';
      $('q-body').appendChild(img);
    }
    $('task-label').textContent = `Writing Task ${n}`;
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
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { saveSession(); flashSaved(); }, 400);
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

    const statusEl = $('done-status');
    $('done-meta').textContent = `${ses.name}${ses.number ? ' · ' + ses.number : ''} · ${ses.testTitle} · ${new Date().toLocaleString()}`;
    $('exam').hidden = true;
    $('done').hidden = false;
    statusEl.className = 'status';
    statusEl.textContent = auto ? 'Time is up. Generating your answer PDF…' : 'Generating your answer PDF…';

    let pdf;
    try {
      pdf = await buildPdf();
    } catch (err) {
      statusEl.className = 'status bad';
      statusEl.textContent = `Your answers are saved in this browser, but the PDF could not be created (${err.message}).`;
      submitting = false;
      window.removeEventListener('beforeunload', warnLeave);
      return;
    }
    lastPdf = pdf;
    $('download-pdf').onclick = () => downloadPdf();

    const sent = await sendEmail(pdf);
    const evaluator = cfg.evaluatorEmail || 'the address set by the administrator';

    if (sent.ok) {
      statusEl.className = 'status good';
      statusEl.textContent = `Your test has been emailed to ${evaluator} for evaluation. Keep the PDF copy below.`;
    } else if (sent.reason === 'not-configured') {
      statusEl.className = 'status bad';
      statusEl.textContent = `Email delivery is not configured. Download the PDF and send it to ${evaluator} yourself.`;
    } else {
      statusEl.className = 'status bad';
      statusEl.textContent = `The email could not be sent (${sent.reason}). Download the PDF and send it to ${evaluator} yourself.`;
    }

    if (cfg.evaluatorEmail) {
      const mail = $('mailto');
      mail.hidden = false;
      mail.href = `mailto:${encodeURIComponent(cfg.evaluatorEmail)}?subject=${encodeURIComponent(
        `IELTS Writing submission — ${ses.name}`
      )}&body=${encodeURIComponent(`Candidate: ${ses.name}\nNumber: ${ses.number || '—'}\nTest: ${ses.testTitle}\n\nPlease find my writing test PDF attached.`)}`;
    }

    localStorage.removeItem(SESSION_KEY);
    window.removeEventListener('beforeunload', warnLeave);
    downloadPdf();
  }

  function downloadPdf() {
    if (!lastPdf) return;
    const a = document.createElement('a');
    a.href = lastPdf.url;
    a.download = lastPdf.name;
    a.click();
  }

  async function sendEmail(pdf) {
    const e = cfg.email || {};
    if (!e.publicKey || !e.serviceId || !e.templateId || !cfg.evaluatorEmail) {
      return { ok: false, reason: 'not-configured' };
    }
    try {
      const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: e.serviceId,
          template_id: e.templateId,
          user_id: e.publicKey,
          template_params: {
            to_email: cfg.evaluatorEmail,
            evaluator_name: cfg.evaluatorName || '',
            candidate_name: ses.name,
            candidate_number: ses.number || '',
            test_title: ses.testTitle,
            submitted_at: new Date().toLocaleString(),
            task1_prompt: ses.task1,
            task2_prompt: ses.task2,
            task1_answer: ses.answers[1],
            task2_answer: ses.answers[2],
            task1_words: words(ses.answers[1]),
            task2_words: words(ses.answers[2]),
            pdf_name: pdf.name,
            pdf_base64: pdf.base64
          }
        })
      });
      if (!res.ok) {
        const body = await res.text();
        throw new Error(body.replace(/\s+/g, ' ').slice(0, 120) || `HTTP ${res.status}`);
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, reason: err.message };
    }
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
    doc.text(new Date(ses.startedAt).toLocaleDateString(), 194, 19, { align: 'right' });

    y = 36;
    const info = [
      ['Candidate', ses.name],
      ['Candidate number', ses.number || '—'],
      ['Test', ses.testTitle],
      ['Started', new Date(ses.startedAt).toLocaleString()],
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
          doc.addImage(ses.task1Image, ses.task1Image.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG', M, y, w, h);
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
    doc.setFontSize(14);
    doc.setTextColor(30);
    doc.text('Examiner assessment', M, 24);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(110);
    doc.text('Mock test — this is not an official IELTS result.', M, 30);
    y = 40;

    const colW = [64, 20, W - 84];
    const row = (cells, h = 13) => {
      room(h);
      let x = M;
      cells.forEach((cell, i) => {
        doc.rect(x, y, colW[i], h);
        doc.setFontSize(9);
        doc.setTextColor(30);
        doc.text(doc.splitTextToSize(String(cell ?? ''), colW[i] - 4).slice(0, 2), x + 2, y + 5.5);
        x += colW[i];
      });
      y += h;
    };

    doc.setFont('helvetica', 'bold');
    row(['Criterion', 'Band', 'Examiner comments'], 8);
    doc.setFont('helvetica', 'normal');
    for (const c of ['Task Achievement', 'Coherence and Cohesion', 'Lexical Resource', 'Grammatical Range and Accuracy']) {
      row([`Task 1 — ${c}`, '', '']);
    }
    for (const c of ['Task Response', 'Coherence and Cohesion', 'Lexical Resource', 'Grammatical Range and Accuracy']) {
      row([`Task 2 — ${c}`, '', '']);
    }

    y += 10;
    room(30);
    const bands = [['Task 1 band', 30], ['Task 2 band', 30], ['Overall band', 34]];
    let x = M;
    for (const [label, w] of bands) {
      doc.setFontSize(8.5);
      doc.setTextColor(90);
      doc.text(label, x, y);
      doc.rect(x, y + 1.5, w, 9);
      x += w + 8;
    }
    y += 18;

    room(60);
    doc.setFontSize(9);
    doc.setTextColor(90);
    doc.text('Overall comments', M, y);
    y += 2;
    doc.rect(M, y, W, 45);
    y += 55;

    doc.setFontSize(9);
    doc.setTextColor(90);
    doc.text('Examiner', M, y);
    doc.line(M + 18, y + 1, M + 80, y + 1);
    doc.text('Date', M + 100, y);
    doc.line(M + 113, y + 1, M + 175, y + 1);
    y += 14;
    doc.setTextColor(150);
    doc.setFontSize(8);
    doc.text('Marked with the IELTS Writing assessment criteria: TR/TA, CC, LR and GRA. Task 2 carries twice the weight of Task 1.', M, y);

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
