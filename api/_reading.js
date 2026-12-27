/* Reading test helpers: validation, answer-key stripping, server-side auto-grading, band lookup and printable report. */
import { BUILT_IN_READING_TESTS } from './_reading-bank.js';

export { BUILT_IN_READING_TESTS };

const VALID_TYPES = new Set(['tfng', 'ynng', 'mcq', 'mcq_multi', 'matching', 'gap_fill', 'short_answer']);

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function cloneReadingTests(list = BUILT_IN_READING_TESTS) {
  return JSON.parse(JSON.stringify(list));
}

export function countReadingQuestions(test) {
  let count = 0;
  for (const p of test?.passages || []) {
    for (const g of p?.groups || []) {
      if (g.type === 'mcq_multi') {
        count += Array.isArray(g.numbers) ? g.numbers.length : Number(g.pick) || 2;
      } else if (Array.isArray(g.items)) {
        count += g.items.length;
      }
    }
  }
  return count;
}

/* Removes all answer keys before sending a paper to a student's browser. */
export function sanitizeReadingPaper(test) {
  const copy = JSON.parse(JSON.stringify(test));
  for (const p of copy.passages || []) {
    for (const g of p.groups || []) {
      delete g.answer;
      delete g.explanation;
      delete g.evidence;
      if (Array.isArray(g.items)) {
        for (const item of g.items) {
          delete item.answer;
          delete item.explanation;
          delete item.evidence;
        }
      }
    }
  }
  return copy;
}

export function validateReadingTest(raw, fallbackId) {
  if (!raw || typeof raw !== 'object') throw new Error('Reading test must be a JSON object.');
  const title = String(raw.title || '').trim().slice(0, 120);
  if (!title) throw new Error('Every reading test needs a title.');
  if (!Array.isArray(raw.passages) || raw.passages.length < 1 || raw.passages.length > 5) {
    throw new Error(`Reading test "${title}" needs between 1 and 5 passages (Academic uses 3).`);
  }

  const seenNums = new Set();
  const passages = raw.passages.map((p, pIdx) => {
    const pTitle = String(p.title || '').trim().slice(0, 180);
    if (!pTitle) throw new Error(`Passage ${pIdx + 1} in "${title}" needs a title.`);
    if (!Array.isArray(p.paragraphs) || !p.paragraphs.length) {
      throw new Error(`Passage ${pIdx + 1} ("${pTitle}") needs at least one paragraph.`);
    }
    if (!Array.isArray(p.groups) || !p.groups.length) {
      throw new Error(`Passage ${pIdx + 1} ("${pTitle}") needs at least one question group.`);
    }

    const paragraphs = p.paragraphs.map((para) => {
      if (typeof para === 'string') return { label: '', text: para.trim() };
      return {
        label: String(para?.label || '').trim().slice(0, 8),
        text: String(para?.text || '').trim()
      };
    }).filter((para) => para.text.length > 0);
    if (!paragraphs.length) throw new Error(`Passage ${pIdx + 1} ("${pTitle}") has no paragraph text.`);

    const groups = p.groups.map((g, gIdx) => {
      const type = String(g?.type || '').trim();
      if (!VALID_TYPES.has(type)) {
        throw new Error(`Passage ${pIdx + 1} group ${gIdx + 1} has invalid type "${type}".`);
      }
      const range = String(g.range || '').trim().slice(0, 20);
      const next = {
        id: String(g.id || `p${pIdx + 1}-g${gIdx + 1}`).trim().slice(0, 40),
        type,
        range,
        title: String(g.title || (range ? `Questions ${range}` : 'Questions')).trim().slice(0, 120),
        instructions: String(g.instructions || '').trim().slice(0, 2000)
      };

      if (g.optionsLabel) next.optionsLabel = String(g.optionsLabel).trim().slice(0, 80);
      if (Array.isArray(g.options)) {
        next.options = g.options.map((o) => ({
          value: String(o?.value ?? '').trim().slice(0, 16),
          text: String(o?.text ?? '').trim().slice(0, 400)
        })).filter((o) => o.value);
      }

      if (type === 'mcq_multi') {
        if (!Array.isArray(g.numbers) || g.numbers.length < 2) {
          throw new Error(`Group "${next.title}" (mcq_multi) needs a numbers array of at least 2 question numbers.`);
        }
        const numbers = g.numbers.map((n) => Number(n));
        for (const n of numbers) {
          if (!Number.isInteger(n) || n < 1 || n > 100) throw new Error(`Invalid question number ${n} in "${next.title}".`);
          if (seenNums.has(n)) throw new Error(`Duplicate question number ${n} in "${title}".`);
          seenNums.add(n);
        }
        if (!Array.isArray(g.answer) || g.answer.length !== numbers.length) {
          throw new Error(`Group "${next.title}" needs ${numbers.length} answer letters.`);
        }
        if (!next.options || next.options.length < 2) {
          throw new Error(`Group "${next.title}" needs an options list.`);
        }
        next.pick = numbers.length;
        next.numbers = numbers;
        next.prompt = String(g.prompt || '').trim().slice(0, 1000);
        next.answer = g.answer.map((a) => String(a).trim().toUpperCase());
        if (g.evidence) next.evidence = String(g.evidence).trim().slice(0, 600);
        return next;
      }

      if (type === 'gap_fill' && Array.isArray(g.blocks)) {
        next.blocks = g.blocks.map((b) => {
          const block = {};
          if (b.heading) block.heading = String(b.heading).trim().slice(0, 160);
          if (Array.isArray(b.lines)) block.lines = b.lines.map((l) => String(l));
          if (b.table && Array.isArray(b.table.headers) && Array.isArray(b.table.rows)) {
            block.table = {
              headers: b.table.headers.map((h) => String(h)),
              rows: b.table.rows.map((row) => Array.isArray(row) ? row.map((c) => String(c)) : [])
            };
          }
          return block;
        });
      }

      if (!Array.isArray(g.items) || !g.items.length) {
        throw new Error(`Group "${next.title}" needs at least one item.`);
      }
      next.items = g.items.map((item) => {
        const num = Number(item?.num);
        if (!Number.isInteger(num) || num < 1 || num > 100) {
          throw new Error(`Invalid question number "${item?.num}" in "${next.title}".`);
        }
        if (seenNums.has(num)) throw new Error(`Duplicate question number ${num} in "${title}".`);
        seenNums.add(num);
        const answer = Array.isArray(item.answer)
          ? item.answer.map((a) => String(a).trim()).filter(Boolean)
          : String(item.answer ?? '').trim();
        if (!answer || (Array.isArray(answer) && !answer.length)) {
          throw new Error(`Question ${num} in "${title}" is missing an answer key.`);
        }
        const out = { num, answer };
        if (item.text !== undefined) out.text = String(item.text).trim().slice(0, 800);
        if (item.evidence) out.evidence = String(item.evidence).trim().slice(0, 600);
        if (Array.isArray(item.options)) {
          out.options = item.options.map((o) => ({
            value: String(o?.value ?? '').trim().slice(0, 16),
            text: String(o?.text ?? '').trim().slice(0, 400)
          })).filter((o) => o.value);
        }
        return out;
      });
      return next;
    });

    const passage = {
      part: Number(p.part) || pIdx + 1,
      label: String(p.label || `Passage ${pIdx + 1}`).trim().slice(0, 40),
      title: pTitle,
      subtitle: String(p.subtitle || '').trim().slice(0, 240),
      paragraphs,
      groups
    };
    if (p.attribution && typeof p.attribution === 'object') {
      const a = p.attribution;
      const rawUrl = String(a.url || '').trim().slice(0, 400);
      const safeUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : '';
      const attr = {
        author: String(a.author || '').trim().slice(0, 160),
        source: String(a.source || '').trim().slice(0, 160),
        date: String(a.date || '').trim().slice(0, 40),
        url: safeUrl,
        license: String(a.license || '').trim().slice(0, 120)
      };
      if (attr.author || attr.source || attr.url || attr.license) {
        passage.attribution = attr;
      }
    }
    return passage;
  });

  return {
    id: String(raw.id || fallbackId || `reading-${Date.now().toString(36)}`).trim().slice(0, 40),
    title,
    source: String(raw.source || '').trim().slice(0, 120),
    passages
  };
}

// ---------- auto-grading ----------
function normalizeText(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .replace(/^[.,;:!?\s]+|[.,;:!?\s]+$/g, '')
    .trim();
}

function normalizeTFNG(value) {
  const v = normalizeText(value).toUpperCase();
  if (v === 'T') return 'TRUE';
  if (v === 'F') return 'FALSE';
  if (v === 'NG' || v === 'NOTGIVEN' || v === 'NOT-GIVEN') return 'NOT GIVEN';
  return v;
}

function normalizeYNNG(value) {
  const v = normalizeText(value).toUpperCase();
  if (v === 'Y') return 'YES';
  if (v === 'N') return 'NO';
  if (v === 'NG' || v === 'NOTGIVEN' || v === 'NOT-GIVEN') return 'NOT GIVEN';
  return v;
}

function acceptedList(expected) {
  return Array.isArray(expected) ? expected : [expected];
}

function isMatch(type, studentValue, expected) {
  const raw = String(studentValue ?? '').trim();
  if (!raw) return false;
  const list = acceptedList(expected);
  if (type === 'tfng') {
    const s = normalizeTFNG(raw);
    return list.some((e) => normalizeTFNG(e) === s);
  }
  if (type === 'ynng') {
    const s = normalizeYNNG(raw);
    return list.some((e) => normalizeYNNG(e) === s);
  }
  if (type === 'mcq' || type === 'matching') {
    const s = normalizeText(raw);
    return list.some((e) => normalizeText(e) === s);
  }
  // gap_fill / short_answer: case-insensitive, whitespace & edge punctuation normalized
  const s = normalizeText(raw);
  return list.some((e) => normalizeText(e) === s);
}

/* Official IELTS Academic Reading raw-score (out of 40) to band score table. */
export function rawToAcademicBand(score, total = 40) {
  const scaled = total === 40 || !total ? score : Math.round((score / total) * 40);
  if (scaled >= 39) return 9.0;
  if (scaled >= 37) return 8.5;
  if (scaled >= 35) return 8.0;
  if (scaled >= 33) return 7.5;
  if (scaled >= 30) return 7.0;
  if (scaled >= 27) return 6.5;
  if (scaled >= 23) return 6.0;
  if (scaled >= 19) return 5.5;
  if (scaled >= 15) return 5.0;
  if (scaled >= 13) return 4.5;
  if (scaled >= 10) return 4.0;
  if (scaled >= 8) return 3.5;
  if (scaled >= 6) return 3.0;
  if (scaled >= 4) return 2.5;
  if (scaled >= 3) return 2.0;
  if (scaled >= 2) return 1.5;
  if (scaled >= 1) return 1.0;
  return 0.0;
}

export function gradeReadingTest(test, rawAnswers = {}) {
  const answers = rawAnswers && typeof rawAnswers === 'object' ? rawAnswers : {};
  const items = [];
  const passages = [];
  let totalScore = 0;
  let totalQuestions = 0;

  for (const p of test.passages || []) {
    let pScore = 0;
    let pTotal = 0;

    for (const g of p.groups || []) {
      if (g.type === 'mcq_multi') {
        const expectedSet = new Set((g.answer || []).map((a) => String(a).trim().toUpperCase()));
        const expectedSorted = [...expectedSet].sort();
        const studentPicks = [];
        for (const num of g.numbers || []) {
          const val = String(answers[num] ?? answers[String(num)] ?? '').trim().toUpperCase();
          if (val) studentPicks.push(val);
        }
        // Standard IELTS rule: order does not matter, duplicates only count once.
        const uniqueStudent = [...new Set(studentPicks)];
        const matched = uniqueStudent.filter((c) => expectedSet.has(c));
        const unmatchedExpected = expectedSorted.filter((c) => !uniqueStudent.includes(c));
        const unmatchedStudent = uniqueStudent.filter((c) => !expectedSet.has(c));

        let mIdx = 0;
        let eIdx = 0;
        let uIdx = 0;
        for (const num of g.numbers || []) {
          let studentAns = '';
          let expAns = '';
          let correct = false;
          if (mIdx < matched.length) {
            studentAns = matched[mIdx];
            expAns = matched[mIdx];
            correct = true;
            mIdx++;
          } else {
            studentAns = unmatchedStudent[uIdx++] || '';
            expAns = unmatchedExpected[eIdx++] || expectedSorted.join(' / ');
            correct = false;
          }
          pTotal++;
          totalQuestions++;
          if (correct) { pScore++; totalScore++; }
          items.push({
            num,
            part: p.part,
            type: g.type,
            prompt: g.prompt || g.title,
            studentAnswer: studentAns,
            expected: expectedSorted.join(', '),
            correct,
            ...(g.evidence ? { evidence: g.evidence } : {})
          });
        }
        continue;
      }

      for (const item of g.items || []) {
        const studentAnswer = String(answers[item.num] ?? answers[String(item.num)] ?? '').trim();
        const correct = isMatch(g.type, studentAnswer, item.answer);
        const expected = acceptedList(item.answer).join(' / ');
        pTotal++;
        totalQuestions++;
        if (correct) { pScore++; totalScore++; }
        items.push({
          num: item.num,
          part: p.part,
          type: g.type,
          prompt: item.text || `${g.title} — Question ${item.num}`,
          studentAnswer,
          expected,
          correct,
          ...(item.evidence ? { evidence: item.evidence } : {})
        });
      }
    }

    passages.push({
      part: p.part,
      label: p.label || `Passage ${p.part}`,
      title: p.title,
      score: pScore,
      total: pTotal
    });
  }

  items.sort((a, b) => a.num - b.num);
  const band = rawToAcademicBand(totalScore, totalQuestions);

  return {
    testTitle: test.title,
    score: totalScore,
    total: totalQuestions,
    band,
    percent: totalQuestions ? Math.round((totalScore / totalQuestions) * 100) : 0,
    passages,
    items
  };
}

export function renderReadingReportHtml(report) {
  const breakdown = (report.passages || [])
    .map((p) => `<div class="p-box"><span>${esc(p.label)}</span><b>${p.score} / ${p.total}</b><small>${esc(p.title)}</small></div>`)
    .join('');

  const rows = (report.items || [])
    .map((it) => `
      <tr class="${it.correct ? 'ok' : 'bad'}">
        <td class="num">${it.num}</td>
        <td>P${it.part}</td>
        <td>${esc(it.prompt || '')}${it.evidence ? `<div class="ev">Evidence: “${esc(it.evidence)}”</div>` : ''}</td>
        <td class="ans">${it.studentAnswer ? esc(it.studentAnswer) : '<span class="muted">(blank)</span>'}</td>
        <td class="ans">${esc(it.expected)}</td>
        <td class="mark">${it.correct ? '✓ Correct' : '✗ Wrong'}</td>
      </tr>`)
    .join('');

  const submittedAt = report.submittedAt ? new Date(report.submittedAt).toLocaleString('en-GB') : '';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Reading Report — ${esc(report.name)}</title>
<style>
  :root { --ink:#1f2328; --muted:#6b7280; --line:#d0d5dd; --bg:#f3f4f6; --header:#23272d; --green:#1a7f37; --red:#b42318; }
  * { box-sizing: border-box; }
  body { margin:0; font:14px/1.5 Arial,"Helvetica Neue",Helvetica,sans-serif; color:var(--ink); background:var(--bg); }
  .wrap { max-width:960px; margin:24px auto; background:#fff; border:1px solid var(--line); border-radius:4px; overflow:hidden; box-shadow:0 8px 24px rgba(15,25,40,.08); }
  .head { background:var(--header); color:#fff; padding:20px 26px; display:flex; justify-content:space-between; align-items:center; gap:16px; }
  .head h1 { margin:0; font-size:20px; }
  .head small { opacity:.75; display:block; font-size:12px; margin-top:3px; }
  .print-btn { background:#0b56a4; color:#fff; border:0; border-radius:3px; padding:8px 14px; cursor:pointer; font:inherit; font-size:13px; }
  .meta { padding:18px 26px; display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:10px 20px; border-bottom:1px solid var(--line); background:#fafbfc; }
  .meta div span { display:block; font-size:11px; text-transform:uppercase; letter-spacing:.06em; color:var(--muted); }
  .summary { padding:20px 26px; display:flex; flex-wrap:wrap; gap:14px; border-bottom:1px solid var(--line); align-items:stretch; }
  .score-card { background:#15181c; color:#fff; border-radius:4px; padding:14px 20px; min-width:160px; }
  .score-card span { display:block; font-size:11px; text-transform:uppercase; letter-spacing:.07em; opacity:.7; }
  .score-card b { font-size:28px; display:block; line-height:1.15; margin-top:4px; }
  .band-card { background:#0b56a4; }
  .p-box { flex:1; min-width:150px; border:1px solid var(--line); border-radius:4px; padding:12px 14px; }
  .p-box span { display:block; font-size:11px; text-transform:uppercase; color:var(--muted); }
  .p-box b { display:block; font-size:20px; margin:2px 0; }
  .p-box small { display:block; color:var(--muted); font-size:11.5px; }
  table { width:100%; border-collapse:collapse; font-size:13px; }
  th { text-align:left; font-size:11px; text-transform:uppercase; letter-spacing:.05em; color:var(--muted); padding:10px 12px; border-bottom:1px solid var(--line); background:#fafbfc; }
  td { padding:8px 12px; border-bottom:1px solid #eef0f3; vertical-align:top; }
  tr.bad td { background:#fff8f7; }
  td.num { font-weight:700; width:40px; text-align:center; }
  td.ans { font-family:inherit; min-width:110px; }
  td.mark { white-space:nowrap; font-weight:700; }
  tr.ok td.mark { color:var(--green); }
  tr.bad td.mark { color:var(--red); }
  .muted { color:var(--muted); }
  .ev { margin-top:4px; font-size:11.5px; color:#475467; font-style:italic; }
  .foot { padding:14px 26px; font-size:12px; color:var(--muted); background:#fafbfc; }
  @media print { body { background:#fff; } .wrap { margin:0; border:0; box-shadow:none; } .print-btn { display:none; } }
</style>
</head>
<body>
<div class="wrap">
  <div class="head">
    <div>
      <h1>IELTS Academic Reading — Auto-Checked Report</h1>
      <small>${esc(report.testTitle || 'Reading Test')}</small>
    </div>
    <button class="print-btn" onclick="window.print()">Print / Save PDF</button>
  </div>
  <div class="meta">
    <div><span>Candidate</span><b>${esc(report.name)}</b></div>
    <div><span>Student ID</span><b>${esc(report.studentId || '—')}</b></div>
    <div><span>Candidate No.</span><b>${esc(report.number || '—')}</b></div>
    <div><span>Batch</span><b>${esc(report.batchName || '—')}</b></div>
    <div><span>Submitted</span><b>${esc(submittedAt)}</b></div>
  </div>
  <div class="summary">
    <div class="score-card"><span>Raw score</span><b>${report.score} / ${report.total}</b></div>
    <div class="score-card band-card"><span>Est. Band</span><b>${Number(report.band || 0).toFixed(1)}</b></div>
    ${breakdown}
  </div>
  <table>
    <thead>
      <tr><th>#</th><th>Part</th><th>Question</th><th>Candidate answer</th><th>Answer key</th><th>Result</th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="foot">Mock test — not an official IELTS result. Band conversion follows the public IELTS Academic Reading raw-score scale.</div>
</div>
</body>
</html>`;
}
