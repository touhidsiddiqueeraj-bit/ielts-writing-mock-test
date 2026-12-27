/* Computer-delivered IELTS Academic Reading exam module.
   Called by assets/exam.js whenever a signed-in student's batch has testType === 'reading'. */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  let ctx = null; // { getSession, saveSession, api, hideScreens, showPortal, showLogin, clearSession }
  let ses = null;
  let tick = null;
  let savedTimer = null;
  let submitting = false;
  let starting = false;
  let pendingRange = null; // { pIdx, start, end }
  let splitPct = 50;
  let fontSize = 15;

  const isAnswered = (num) => Boolean(String(ses?.answers?.[num] ?? '').trim());

  function allQuestions() {
    const out = [];
    const passages = ses?.readingPaper?.passages || [];
    passages.forEach((p, partIdx) => {
      (p.groups || []).forEach((g) => {
        if (g.type === 'mcq_multi') {
          (g.numbers || []).forEach((num) => out.push({ num: Number(num), partIdx, group: g }));
        } else {
          (g.items || []).forEach((it) => out.push({ num: Number(it.num), partIdx, group: g }));
        }
      });
    });
    return out.sort((a, b) => a.num - b.num);
  }

  function partQuestions(partIdx) {
    return allQuestions().filter((q) => q.partIdx === partIdx);
  }

  function questionRangeForPart(partIdx) {
    const list = partQuestions(partIdx);
    if (!list.length) return '';
    const first = list[0].num;
    const last = list[list.length - 1].num;
    return first === last ? `${first}` : `${first}–${last}`;
  }

  function flashSaved() {
    const el = $('r-saved');
    if (!el) return;
    el.textContent = 'Saved';
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => { el.textContent = 'Auto-saved'; }, 1200);
  }

  function persist() {
    if (ctx && ses) ctx.saveSession(ses);
  }

  function warnLeave(e) {
    if (!ses || submitting) return;
    e.preventDefault();
    e.returnValue = '';
  }

  // ---------- intro ----------
  function formatDuration(mins) {
    const m = Number(mins) || 60;
    if (m === 60) return '1 hour';
    if (m > 60 && m % 60 === 0) return `${m / 60} hours`;
    if (m > 60) return `${Math.floor(m / 60)} hr ${m % 60} min`;
    return `${m} minutes`;
  }

  function showIntro(session) {
    ses = session;
    ctx.hideScreens();
    $('reading-intro').hidden = false;
    starting = false;
    const pCount = (ses.readingPaper?.passages || []).length || 3;
    const qCount = allQuestions().length || ses.questionCount || 40;
    $('r-intro-title').textContent = 'Academic Reading';
    $('r-intro-pcount').textContent = `${pCount} ${pCount === 1 ? 'passage' : 'passages'}`;
    $('r-intro-qcount').textContent = `${qCount} ${qCount === 1 ? 'question' : 'questions'}`;
    $('r-intro-mins').textContent = formatDuration(ses.durationMinutes || 60);
    $('r-start-btn').disabled = false;
    $('r-start-btn').textContent = 'Start test';
  }

  async function beginTest() {
    if (starting || !ses) return;
    starting = true;
    const btn = $('r-start-btn');
    btn.disabled = true;
    btn.textContent = 'Starting…';
    try {
      const data = await ctx.api('/api/start', { sessionId: ses.sessionId });
      ses.deadline = data.deadline;
      ses.startedAt = data.startedAt;
      ses.offset = data.now - Date.now();
      persist();
      showExam(ses);
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Start test';
      starting = false;
      if (err.status === 404 || err.status === 409) {
        ctx.clearSession();
        ses = null;
        ctx.showPortal({ closedAt: err.data?.closedAt || Date.now(), error: err.message });
      } else {
        ctx.showLogin(err.message);
      }
    }
  }

  // ---------- exam ----------
  function showExam(session) {
    ses = session;
    if (!ses.answers || typeof ses.answers !== 'object') ses.answers = {};
    if (!ses.flags || typeof ses.flags !== 'object') ses.flags = {};
    if (!ses.highlights || typeof ses.highlights !== 'object') ses.highlights = {};
    if (typeof ses.activePart !== 'number') ses.activePart = 0;
    if (typeof ses.fontSize === 'number') fontSize = ses.fontSize;
    if (typeof ses.splitPct === 'number') splitPct = ses.splitPct;
    submitting = false;

    ctx.hideScreens();
    $('reading-exam').hidden = false;
    $('r-top-cand').innerHTML = `<b>${esc(ses.name)}</b>${ses.number || ses.studentId ? ' · ' + esc(ses.number || ses.studentId) : ''}`;
    document.title = `${ses.readingTitle || 'IELTS Reading'} — ${ses.name}`;

    applySplit(splitPct);
    applyFontSize(fontSize);
    renderPart(ses.activePart);
    startTimer();
    window.addEventListener('beforeunload', warnLeave);
  }

  function remaining() {
    return ses.deadline - (Date.now() + (ses.offset || 0));
  }

  function startTimer() {
    clearInterval(tick);
    const render = () => {
      const left = remaining();
      $('r-clock').textContent = mmss(Math.max(0, Math.ceil(left / 1000)));
      $('r-timer').classList.toggle('low', left <= 300000);
      if (left <= 0) {
        clearInterval(tick);
        submitTest({ auto: true });
      }
    };
    render();
    tick = setInterval(render, 500);
  }

  // ---------- splitter & font size ----------
  function applySplit(pct) {
    splitPct = Math.min(75, Math.max(25, pct));
    $('r-passage-pane').style.flex = `0 0 ${splitPct}%`;
    $('r-questions-pane').style.flex = '1 1 0';
  }

  function applyFontSize(px) {
    fontSize = Math.min(22, Math.max(12, px));
    $('r-workspace').style.setProperty('--r-font', `${fontSize}px`);
    if (ses) { ses.fontSize = fontSize; persist(); }
  }

  function setupSplitter() {
    const splitter = $('r-splitter');
    const workspace = $('r-workspace');
    if (!splitter || !workspace) return;
    let dragging = false;

    splitter.addEventListener('pointerdown', (e) => {
      dragging = true;
      splitter.setPointerCapture(e.pointerId);
      document.body.classList.add('r-resizing');
    });
    splitter.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const rect = workspace.getBoundingClientRect();
      if (!rect.width) return;
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      applySplit(pct);
    });
    const stop = () => {
      if (!dragging) return;
      dragging = false;
      document.body.classList.remove('r-resizing');
      if (ses) { ses.splitPct = splitPct; persist(); }
    };
    splitter.addEventListener('pointerup', stop);
    splitter.addEventListener('pointercancel', stop);
    splitter.addEventListener('dblclick', () => {
      applySplit(50);
      if (ses) { ses.splitPct = 50; persist(); }
    });
  }

  // ---------- passage rendering & highlighting ----------
  function mergeRanges(ranges) {
    if (!ranges.length) return [];
    const sorted = ranges.map(([s, e]) => [Math.min(s, e), Math.max(s, e)]).filter(([s, e]) => e > s).sort((a, b) => a[0] - b[0]);
    const merged = [];
    for (const r of sorted) {
      const prev = merged[merged.length - 1];
      if (prev && r[0] <= prev[1]) prev[1] = Math.max(prev[1], r[1]);
      else merged.push([r[0], r[1]]);
    }
    return merged;
  }

  function renderHighlightedText(text, ranges) {
    const clean = mergeRanges(ranges || []);
    if (!clean.length) return esc(text);
    let out = '';
    let pos = 0;
    for (const [s, e] of clean) {
      const start = Math.max(0, Math.min(text.length, s));
      const end = Math.max(start, Math.min(text.length, e));
      if (start > pos) out += esc(text.slice(pos, start));
      if (end > start) out += `<mark class="r-hl" data-hl-start="${start}" data-hl-end="${end}" title="Click to remove highlight">${esc(text.slice(start, end))}</mark>`;
      pos = end;
    }
    if (pos < text.length) out += esc(text.slice(pos));
    return out;
  }

  function renderAttribution(attr) {
    if (!attr || typeof attr !== 'object') return '';
    const bits = [];
    if (attr.author) bits.push(esc(attr.author));
    if (attr.source) {
      const safeUrl = /^https?:\/\//i.test(String(attr.url || '')) ? attr.url : '';
      bits.push(safeUrl
        ? `<a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer">${esc(attr.source)}</a>`
        : esc(attr.source));
    }
    if (attr.date) bits.push(esc(attr.date));
    const meta = bits.join(' · ');
    const lic = attr.license ? `<span class="r-attr-lic">${esc(attr.license)}</span>` : '';
    if (!meta && !lic) return '';
    return `<footer class="r-attribution"><span>Source: ${meta}</span>${lic}</footer>`;
  }

  function renderPassage(partIdx) {
    const p = ses.readingPaper.passages[partIdx];
    const partHl = ses.highlights[partIdx] || {};
    const html = `
      <div class="r-passage-head">
        <div class="r-passage-tag">${esc(p.label || `Passage ${p.part || partIdx + 1}`)}</div>
        <h2>${esc(p.title)}</h2>
        ${p.subtitle ? `<p class="r-passage-sub">${esc(p.subtitle)}</p>` : ''}
      </div>
      <div class="r-passage-text">
        ${(p.paragraphs || []).map((para, i) => `
          <p class="r-para${para.label ? ' labeled' : ''}" data-pidx="${i}">
            ${para.label ? `<span class="r-para-label">${esc(para.label)}</span>` : ''}<span class="r-para-content" data-pidx="${i}">${renderHighlightedText(para.text, partHl[i])}</span>
          </p>`).join('')}
      </div>
      ${renderAttribution(p.attribution)}`;
    $('r-passage-body').innerHTML = html;
  }

  function getSelectionInPassage() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const range = sel.getRangeAt(0);
    const body = $('r-passage-body');
    if (!body.contains(range.commonAncestorContainer)) return null;

    // Support selection within a single paragraph content span.
    const findSpan = (node) => {
      let cur = node.nodeType === 1 ? node : node.parentElement;
      while (cur && cur !== body) {
        if (cur.classList && cur.classList.contains('r-para-content')) return cur;
        cur = cur.parentElement;
      }
      return null;
    };
    const startSpan = findSpan(range.startContainer);
    const endSpan = findSpan(range.endContainer);
    if (!startSpan || startSpan !== endSpan) return null;

    const pIdx = Number(startSpan.dataset.pidx);
    const beforeRange = document.createRange();
    beforeRange.selectNodeContents(startSpan);
    beforeRange.setEnd(range.startContainer, range.startOffset);
    const start = beforeRange.toString().length;

    const endBefore = document.createRange();
    endBefore.selectNodeContents(startSpan);
    endBefore.setEnd(range.endContainer, range.endOffset);
    const end = endBefore.toString().length;
    if (end <= start) return null;
    return { pIdx, start, end, rect: range.getBoundingClientRect() };
  }

  function addHighlight(info) {
    if (!info || !ses) return;
    const partIdx = ses.activePart;
    if (!ses.highlights[partIdx]) ses.highlights[partIdx] = {};
    if (!Array.isArray(ses.highlights[partIdx][info.pIdx])) ses.highlights[partIdx][info.pIdx] = [];
    ses.highlights[partIdx][info.pIdx].push([info.start, info.end]);
    ses.highlights[partIdx][info.pIdx] = mergeRanges(ses.highlights[partIdx][info.pIdx]);
    persist();
    window.getSelection()?.removeAllRanges();
    hidePopover();
    renderPassage(partIdx);
    flashSaved();
  }

  function hidePopover() {
    pendingRange = null;
    const pop = $('r-hl-popover');
    if (pop) pop.hidden = true;
  }

  // ---------- question rendering ----------
  function flagBtn(num) {
    const flagged = Boolean(ses.flags[num]);
    return `<button type="button" class="r-flag-btn${flagged ? ' active' : ''}" data-flag="${num}" title="${flagged ? 'Remove review flag' : 'Flag question for review'}" aria-label="Flag question ${num}">
      ${flagged ? '⚑ Flagged' : '⚐ Flag'}
    </button>`;
  }

  function renderGapLine(line) {
    return esc(line).replace(/\{\{(\d+)\}\}/g, (_, rawNum) => {
      const num = Number(rawNum);
      const val = ses.answers[num] || '';
      const flagged = Boolean(ses.flags[num]);
      return `<span class="r-gap-wrap" data-qnum="${num}">` +
        `<span class="r-qnum-badge r-gap-badge${flagged ? ' flagged' : ''}" data-flag="${num}" title="Click number to flag for review">${num}</span>` +
        `<input type="text" class="r-gap-input" data-q="${num}" value="${esc(val)}" maxlength="120" autocomplete="off" spellcheck="false" aria-label="Question ${num}">` +
      `</span>`;
    });
  }

  function renderGroup(g) {
    const header = `
      <div class="r-group-head">
        <h3>${esc(g.title || `Questions ${g.range}`)}</h3>
        <div class="r-instructions">${esc(g.instructions || '')}</div>
      </div>`;

    let refBox = '';
    if (g.options && (g.type === 'matching')) {
      refBox = `
        <div class="r-ref-box">
          ${g.optionsLabel ? `<div class="r-ref-label">${esc(g.optionsLabel)}</div>` : ''}
          <ul class="r-ref-list">
            ${g.options.map((o) => `<li><b>${esc(o.value)}</b><span>${esc(o.text)}</span></li>`).join('')}
          </ul>
        </div>`;
    }

    if (g.type === 'tfng' || g.type === 'ynng') {
      const choices = g.type === 'tfng' ? ['TRUE', 'FALSE', 'NOT GIVEN'] : ['YES', 'NO', 'NOT GIVEN'];
      return `<div class="r-group">${header}
        ${(g.items || []).map((item) => {
          const val = String(ses.answers[item.num] || '').toUpperCase();
          return `<div class="r-q-item" id="r-q-${item.num}" data-qnum="${item.num}">
            <div class="r-q-row">
              <span class="r-qnum-badge">${item.num}</span>
              <span class="r-q-text">${esc(item.text)}</span>
              ${flagBtn(item.num)}
            </div>
            <div class="r-choice-row">
              ${choices.map((c) => `
                <label class="r-pill${val === c ? ' selected' : ''}">
                  <input type="radio" name="rq-${item.num}" data-q="${item.num}" value="${c}"${val === c ? ' checked' : ''}>
                  <span>${c}</span>
                </label>`).join('')}
            </div>
          </div>`;
        }).join('')}
      </div>`;
    }

    if (g.type === 'mcq') {
      return `<div class="r-group">${header}
        ${(g.items || []).map((item) => {
          const val = String(ses.answers[item.num] || '').toUpperCase();
          const opts = item.options || g.options || [];
          return `<div class="r-q-item" id="r-q-${item.num}" data-qnum="${item.num}">
            <div class="r-q-row">
              <span class="r-qnum-badge">${item.num}</span>
              <span class="r-q-text">${esc(item.text)}</span>
              ${flagBtn(item.num)}
            </div>
            <div class="r-mcq-list">
              ${opts.map((o) => `
                <label class="r-mcq-opt${val === o.value.toUpperCase() ? ' selected' : ''}">
                  <input type="radio" name="rq-${item.num}" data-q="${item.num}" value="${esc(o.value)}"${val === o.value.toUpperCase() ? ' checked' : ''}>
                  <b>${esc(o.value)}</b>
                  <span>${esc(o.text)}</span>
                </label>`).join('')}
            </div>
          </div>`;
        }).join('')}
      </div>`;
    }

    if (g.type === 'mcq_multi') {
      const nums = g.numbers || [];
      const selected = new Set(nums.map((n) => String(ses.answers[n] || '').toUpperCase()).filter(Boolean));
      const pick = nums.length || g.pick || 2;
      return `<div class="r-group">${header}
        <div class="r-q-item" id="r-q-${nums[0]}" data-qnum="${nums[0]}" data-multi="${esc(nums.join(','))}">
          <div class="r-q-row">
            <span class="r-qnum-badge wide">${esc(nums.join('–'))}</span>
            <span class="r-q-text">${esc(g.prompt || '')}</span>
            ${flagBtn(nums[0])}
          </div>
          <div class="r-multi-hint muted small">Selected ${selected.size} of ${pick}</div>
          <div class="r-mcq-list">
            ${(g.options || []).map((o) => {
              const checked = selected.has(o.value.toUpperCase());
              return `
                <label class="r-mcq-opt${checked ? ' selected' : ''}">
                  <input type="checkbox" data-multi-group="${esc(nums.join(','))}" value="${esc(o.value)}"${checked ? ' checked' : ''}>
                  <b>${esc(o.value)}</b>
                  <span>${esc(o.text)}</span>
                </label>`;
            }).join('')}
          </div>
        </div>
      </div>`;
    }

    if (g.type === 'matching') {
      const opts = g.options || [];
      return `<div class="r-group">${header}${refBox}
        ${(g.items || []).map((item) => {
          const val = String(ses.answers[item.num] || '');
          return `<div class="r-q-item r-match-item" id="r-q-${item.num}" data-qnum="${item.num}">
            <div class="r-q-row">
              <span class="r-qnum-badge">${item.num}</span>
              <span class="r-q-text">${esc(item.text)}</span>
              ${flagBtn(item.num)}
            </div>
            <select class="r-match-select" data-q="${item.num}" aria-label="Question ${item.num}">
              <option value="">— Select —</option>
              ${opts.map((o) => `<option value="${esc(o.value)}"${val.toUpperCase() === o.value.toUpperCase() ? ' selected' : ''}>${esc(o.value)} — ${esc(o.text)}</option>`).join('')}
            </select>
          </div>`;
        }).join('')}
      </div>`;
    }

    if (g.type === 'gap_fill') {
      const blocks = g.blocks || [];
      return `<div class="r-group">${header}
        ${blocks.map((b) => `
          <div class="r-gap-block">
            ${b.heading ? `<h4>${esc(b.heading)}</h4>` : ''}
            ${Array.isArray(b.lines) ? b.lines.map((line) => `<p class="r-gap-line">${renderGapLine(line)}</p>`).join('') : ''}
            ${b.table ? `
              <div class="r-table-wrap">
                <table class="r-gap-table">
                  <thead><tr>${b.table.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
                  <tbody>
                    ${b.table.rows.map((row) => `<tr>${row.map((cell) => `<td>${renderGapLine(cell)}</td>`).join('')}</tr>`).join('')}
                  </tbody>
                </table>
              </div>` : ''}
          </div>`).join('')}
      </div>`;
    }

    // short_answer
    return `<div class="r-group">${header}
      ${(g.items || []).map((item) => `
        <div class="r-q-item" id="r-q-${item.num}" data-qnum="${item.num}">
          <div class="r-q-row">
            <span class="r-qnum-badge">${item.num}</span>
            <span class="r-q-text">${esc(item.text)}</span>
            ${flagBtn(item.num)}
          </div>
          <input type="text" class="r-short-input" data-q="${item.num}" value="${esc(ses.answers[item.num] || '')}" maxlength="120" autocomplete="off" spellcheck="false" placeholder="Type your answer">
        </div>`).join('')}
    </div>`;
  }

  function renderQuestions(partIdx) {
    const p = ses.readingPaper.passages[partIdx];
    $('r-questions-body').innerHTML = (p.groups || []).map(renderGroup).join('');
  }

  function renderPart(partIdx, focusNum) {
    const passages = ses.readingPaper?.passages || [];
    if (!passages[partIdx]) partIdx = 0;
    ses.activePart = partIdx;
    const p = passages[partIdx];
    const range = questionRangeForPart(partIdx);
    $('r-part-label').textContent = `Part ${p.part || partIdx + 1}`;
    $('r-part-desc').textContent = range
      ? `Read the text and answer questions ${range}.`
      : 'Read the text and answer the questions.';
    if (focusNum) ses.activeQ = focusNum;
    else if (!partQuestions(partIdx).some((q) => q.num === ses.activeQ)) {
      ses.activeQ = partQuestions(partIdx)[0]?.num || 1;
    }

    persist();
    renderPassage(partIdx);
    renderQuestions(partIdx);
    renderNavigator();
    if (focusNum) scrollToQuestion(focusNum);
    else {
      $('r-passage-body').scrollTop = 0;
      $('r-questions-body').scrollTop = 0;
    }
  }

  function scrollToQuestion(num) {
    const el = document.querySelector(`#r-questions-body [data-qnum="${num}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('r-flash');
    setTimeout(() => el.classList.remove('r-flash'), 900);
    const input = el.querySelector('input[type="text"], select');
    if (input) input.focus({ preventScroll: true });
  }

  function renderNavigator() {
    const passages = ses.readingPaper?.passages || [];
    $('r-part-tabs').innerHTML = passages.map((p, idx) => {
      const qs = partQuestions(idx);
      const answered = qs.filter((q) => isAnswered(q.num)).length;
      const active = idx === ses.activePart;
      return `<button type="button" class="r-part-tab${active ? ' active' : ''}" data-part="${idx}">
        <span>Part ${p.part || idx + 1}</span>
        <small>${answered}/${qs.length}</small>
      </button>`;
    }).join('');

    const currentQs = partQuestions(ses.activePart);
    $('r-q-nav').innerHTML = currentQs.map((q) => {
      const cls = ['r-q-dot'];
      if (isAnswered(q.num)) cls.push('answered');
      if (ses.flags[q.num]) cls.push('flagged');
      if (q.num === ses.activeQ) cls.push('active');
      return `<button type="button" class="${cls.join(' ')}" data-jump="${q.num}" title="Question ${q.num}${ses.flags[q.num] ? ' (flagged)' : ''}">${q.num}</button>`;
    }).join('');
  }

  function jumpToQuestion(num) {
    const target = allQuestions().find((q) => q.num === Number(num));
    if (!target) return;
    ses.activeQ = target.num;
    if (target.partIdx !== ses.activePart) {
      renderPart(target.partIdx, target.num);
    } else {
      renderNavigator();
      scrollToQuestion(target.num);
    }
  }

  function stepQuestion(delta) {
    const list = allQuestions();
    if (!list.length) return;
    const idx = Math.max(0, list.findIndex((q) => q.num === ses.activeQ));
    const nextIdx = Math.min(list.length - 1, Math.max(0, idx + delta));
    jumpToQuestion(list[nextIdx].num);
  }

  // ---------- review ----------
  function buildReview() {
    const passages = ses.readingPaper?.passages || [];
    const total = allQuestions().length;
    const done = allQuestions().filter((q) => isAnswered(q.num)).length;
    const flaggedCount = allQuestions().filter((q) => ses.flags[q.num]).length;

    const summary = `<div class="r-review-summary">
      <span><strong>${done}</strong> of ${total} answered</span>
      <span class="${total - done ? 'warn' : ''}"><strong>${total - done}</strong> unanswered</span>
      ${flaggedCount ? `<span class="flag-sum"><strong>${flaggedCount}</strong> flagged</span>` : ''}
    </div>`;

    const sections = passages.map((p, idx) => {
      const qs = partQuestions(idx);
      return `<div class="review-task">
        <h3>${esc(p.label || `Part ${p.part || idx + 1}`)} — ${esc(p.title)}</h3>
        <div class="r-review-grid">
          ${qs.map((q) => {
            const ans = String(ses.answers[q.num] || '').trim();
            const flagged = Boolean(ses.flags[q.num]);
            return `<button type="button" class="r-review-cell${ans ? ' answered' : ' empty'}${flagged ? ' flagged' : ''}" data-rev-jump="${q.num}">
              <b>${q.num}</b>
              <span>${ans ? esc(ans) : '—'}</span>
            </button>`;
          }).join('')}
        </div>
      </div>`;
    });

    $('r-review-body').innerHTML = summary + sections.join('');
  }

  // ---------- submission ----------
  async function submitTest({ auto }) {
    if (submitting || !ses) return;
    submitting = true;
    clearInterval(tick);
    hidePopover();
    $('r-submit-btn').disabled = true;
    $('r-confirm-submit').disabled = true;
    $('r-clock').textContent = auto ? 'Submitting…' : $('r-clock').textContent;

    const note = $('done-note');
    const scoreBox = $('done-score');
    $('done-name').textContent = ses.name;
    $('done-mark').textContent = '✓';
    $('done-fallback').hidden = true;
    scoreBox.hidden = true;
    $('done-actions').hidden = false;
    note.textContent = auto
      ? 'Time is up — sending your reading answers for automatic checking…'
      : 'Sending your reading answers for automatic checking…';
    ctx.hideScreens();
    $('done').hidden = false;

    let result;
    try {
      result = await ctx.api('/api/submit', {
        sessionId: ses.sessionId,
        answers: ses.answers
      });
    } catch (err) {
      result = { delivered: false, error: err.message };
    }

    if (result.delivered || result.emailed) {
      note.textContent = auto
        ? 'Time was up, so your reading test was submitted automatically and sent to your administrator for checking. Well done.'
        : 'Your reading test has been submitted and sent to your administrator for automatic checking. Well done — you can close this window.';
      if (result.result) {
        const r = result.result;
        scoreBox.innerHTML = `
          <div class="done-score-top">
            <div><span>Score</span><b>${r.score} / ${r.total}</b></div>
            <div><span>Est. Band</span><b>${Number(r.band || 0).toFixed(1)}</b></div>
          </div>
          <div class="done-score-parts">
            ${(r.passages || []).map((p) => `<span>${esc(p.label)}: <b>${p.score}/${p.total}</b></span>`).join('')}
          </div>`;
        scoreBox.hidden = false;
      }
    } else {
      $('done-mark').textContent = '!';
      note.textContent = 'We could not confirm that your reading answers reached the exam supervisor. Please inform your administrator.';
    }

    ctx.clearSession();
    window.removeEventListener('beforeunload', warnLeave);
  }

  // ---------- event wiring ----------
  function init(helpers) {
    ctx = helpers;
    setupSplitter();

    $('r-start-btn').addEventListener('click', beginTest);
    $('r-font-dec').addEventListener('click', () => applyFontSize(fontSize - 1));
    $('r-font-inc').addEventListener('click', () => applyFontSize(fontSize + 1));

    $('r-highlight-btn').addEventListener('click', () => {
      const info = getSelectionInPassage();
      if (info) addHighlight(info);
    });
    $('r-hl-add').addEventListener('click', () => {
      if (pendingRange) addHighlight(pendingRange);
    });
    $('r-clear-hl-btn').addEventListener('click', () => {
      if (!ses) return;
      ses.highlights[ses.activePart] = {};
      persist();
      renderPassage(ses.activePart);
      flashSaved();
    });

    $('r-passage-body').addEventListener('mouseup', () => {
      setTimeout(() => {
        const info = getSelectionInPassage();
        const pop = $('r-hl-popover');
        if (!info) { hidePopover(); return; }
        pendingRange = info;
        pop.style.left = `${Math.max(12, Math.min(window.innerWidth - 110, info.rect.left + info.rect.width / 2 - 42))}px`;
        pop.style.top = `${Math.max(12, info.rect.top - 40)}px`;
        pop.hidden = false;
      }, 10);
    });
    $('r-passage-body').addEventListener('click', (e) => {
      const mark = e.target.closest('mark.r-hl');
      if (!mark) return;
      // Clicking an existing highlight removes it.
      if (window.getSelection() && !window.getSelection().isCollapsed) return;
      const span = mark.closest('.r-para-content');
      if (!span) return;
      const pIdx = Number(span.dataset.pidx);
      const s = Number(mark.dataset.hlStart);
      const end = Number(mark.dataset.hlEnd);
      const list = ses.highlights[ses.activePart]?.[pIdx] || [];
      ses.highlights[ses.activePart][pIdx] = list.filter(([a, b]) => !(a === s && b === end));
      persist();
      renderPassage(ses.activePart);
      flashSaved();
    });
    document.addEventListener('mousedown', (e) => {
      if (!e.target.closest('#r-hl-popover')) {
        if (!e.target.closest('#r-passage-body')) hidePopover();
      }
    });

    // Answer changes in question pane
    $('r-questions-body').addEventListener('input', (e) => {
      const num = e.target.dataset.q;
      if (!num || e.target.type === 'radio' || e.target.type === 'checkbox') return;
      ses.answers[num] = e.target.value;
      ses.activeQ = Number(num);
      persist();
      renderNavigator();
      flashSaved();
    });

    $('r-questions-body').addEventListener('change', (e) => {
      // Multi-select MCQ
      if (e.target.dataset.multiGroup) {
        const nums = e.target.dataset.multiGroup.split(',').map(Number);
        const container = e.target.closest('.r-q-item');
        const boxes = [...container.querySelectorAll(`input[data-multi-group="${e.target.dataset.multiGroup}"]`)];
        const checked = boxes.filter((b) => b.checked).map((b) => b.value.toUpperCase());
        if (checked.length > nums.length) {
          e.target.checked = false;
          const hint = container.querySelector('.r-multi-hint');
          if (hint) hint.textContent = `Maximum ${nums.length} selections — uncheck one first.`;
          return;
        }
        nums.forEach((n, i) => { ses.answers[n] = checked[i] || ''; });
        boxes.forEach((b) => b.closest('.r-mcq-opt')?.classList.toggle('selected', b.checked));
        const hint = container.querySelector('.r-multi-hint');
        if (hint) hint.textContent = `Selected ${checked.length} of ${nums.length}`;
        ses.activeQ = nums[0];
        persist();
        renderNavigator();
        flashSaved();
        return;
      }

      const num = e.target.dataset.q;
      if (!num) return;
      ses.answers[num] = e.target.value;
      ses.activeQ = Number(num);
      if (e.target.type === 'radio') {
        const group = e.target.closest('.r-q-item');
        if (group) {
          group.querySelectorAll('.r-pill, .r-mcq-opt').forEach((lbl) => {
            const inp = lbl.querySelector('input');
            lbl.classList.toggle('selected', Boolean(inp && inp.checked));
          });
        }
      }
      persist();
      renderNavigator();
      flashSaved();
    });

    $('r-questions-body').addEventListener('focusin', (e) => {
      const q = e.target.dataset.q;
      if (q && Number(q) !== ses.activeQ) {
        ses.activeQ = Number(q);
        renderNavigator();
      }
    });

    $('r-questions-body').addEventListener('click', (e) => {
      const flagEl = e.target.closest('[data-flag]');
      if (!flagEl) return;
      const num = Number(flagEl.dataset.flag);
      ses.flags[num] = !ses.flags[num];
      if (flagEl.classList.contains('r-flag-btn')) {
        flagEl.classList.toggle('active', ses.flags[num]);
        flagEl.textContent = ses.flags[num] ? '⚑ Flagged' : '⚐ Flag';
      } else {
        flagEl.classList.toggle('flagged', ses.flags[num]);
      }
      persist();
      renderNavigator();
    });

    // Bottom navigation
    $('r-part-tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-part]');
      if (!btn) return;
      const idx = Number(btn.dataset.part);
      if (idx !== ses.activePart) renderPart(idx);
    });
    $('r-q-nav').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-jump]');
      if (btn) jumpToQuestion(Number(btn.dataset.jump));
    });
    $('r-prev-q').addEventListener('click', () => stepQuestion(-1));
    $('r-next-q').addEventListener('click', () => stepQuestion(1));

    // Review & Submit
    $('r-review-btn').addEventListener('click', () => { buildReview(); $('r-review-dialog').showModal(); });
    $('r-submit-btn').addEventListener('click', () => { buildReview(); $('r-review-dialog').showModal(); });
    $('r-close-review').addEventListener('click', () => $('r-review-dialog').close());
    $('r-cancel-review').addEventListener('click', () => $('r-review-dialog').close());
    $('r-review-body').addEventListener('click', (e) => {
      const cell = e.target.closest('[data-rev-jump]');
      if (!cell) return;
      $('r-review-dialog').close();
      jumpToQuestion(Number(cell.dataset.revJump));
    });
    $('r-confirm-submit').addEventListener('click', () => {
      $('r-review-dialog').close();
      submitTest({ auto: false });
    });
  }

  window.ReadingExam = { init, showIntro, showExam };
})();
