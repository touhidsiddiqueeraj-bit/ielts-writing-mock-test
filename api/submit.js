import {
  loadConfig,
  readSession,
  updateSession,
  readingTestFor,
  sendSubmissionEmail,
  sendReadingSubmissionEmail,
  saveAnswerSheet,
  saveReadingReport,
  recordSubmission,
  readBody,
  DEFAULT_SLUG
} from './_lib.js';
import { gradeReadingTest } from './_reading.js';

const GRACE_MS = 10 * 60 * 1000;
const words = (t) => (t && String(t).trim() ? String(t).trim().split(/\s+/).length : 0);

function cleanReadingAnswers(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const entries = Object.entries(raw);
  if (entries.length > 100) return null;
  const out = {};
  for (const [key, value] of entries) {
    if (!/^\d{1,3}$/.test(key)) continue;
    out[key] = String(value ?? '').slice(0, 200);
  }
  return out;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { sessionId, answers = {}, pdfBase64 = '', pdfName = 'answers.pdf' } = readBody(req);

  try {
    const session = await readSession(sessionId);
    if (!session) {
      return res.status(404).json({ error: 'This test session is no longer valid. Your answers are still on this device.' });
    }
    if (session.submitted) {
      return res.status(409).json({ error: 'This test has already been submitted.' });
    }
    if (!session.started || !session.deadline) {
      return res.status(409).json({ error: 'This test has not been started yet.' });
    }
    if (Date.now() > session.deadline + GRACE_MS) {
      return res.status(410).json({ error: 'The time limit for this test has passed.' });
    }

    const slug = session.slug || DEFAULT_SLUG;
    const config = await loadConfig(slug);
    const host = req.headers['x-forwarded-host'] || req.headers.host || '';
    const proto = /^(localhost|127\.0\.0\.1)/.test(host) ? 'http' : 'https';

    // ---------- Reading auto-grading submission ----------
    if (session.testType === 'reading') {
      const cleaned = cleanReadingAnswers(answers);
      if (!cleaned) {
        return res.status(400).json({ error: 'The submitted reading answers are not valid.' });
      }
      const test = session.readingTestKey || readingTestFor(config, session.readingTestId);
      if (!test) {
        return res.status(500).json({ error: 'Could not find the answer key for this reading test.' });
      }

      const graded = gradeReadingTest(test, cleaned);
      const submittedAt = Date.now();
      const report = {
        name: session.name,
        studentId: session.studentId,
        number: session.number || '',
        batchName: session.paper?.batchName || '',
        submittedAt,
        ...graded
      };

      let reportId = '';
      let reportUrl = '';
      try {
        reportId = await saveReadingReport(report);
        reportUrl = `${proto}://${host}/api/report?id=${reportId}`;
      } catch { /* email still carries the score breakdown */ }

      const mail = await sendReadingSubmissionEmail(config, session, report, reportUrl);

      if (!reportId && !mail.ok) {
        return res.status(502).json({ error: 'Your answers could not be stored. Please tell the exam supervisor.', reason: mail.reason });
      }

      session.submitted = true;
      session.submittedAt = submittedAt;
      await updateSession(sessionId, session);

      if (reportId) {
        try {
          await recordSubmission(config, slug, {
            id: reportId,
            testType: 'reading',
            name: session.name,
            studentId: session.studentId,
            number: session.number || '',
            batchName: session.paper?.batchName || '',
            testTitle: graded.testTitle,
            submittedAt,
            score: graded.score,
            total: graded.total,
            band: graded.band,
            passages: graded.passages.map((p) => ({ label: p.label, score: p.score, total: p.total })),
            emailed: mail.ok
          });
        } catch { /* the report link still works even if the inbox entry fails */ }
      }

      return res.status(200).json({
        delivered: true,
        testType: 'reading',
        emailed: mail.ok,
        reason: mail.ok ? null : mail.reason,
        reportUrl: reportUrl || null,
        ...(config.showReadingScore
          ? { result: { score: graded.score, total: graded.total, band: graded.band, passages: graded.passages } }
          : {})
      });
    }

    // ---------- Writing submission ----------
    if (typeof answers[1] !== 'string' || typeof answers[2] !== 'string' ||
        answers[1].length > 60000 || answers[2].length > 60000) {
      return res.status(400).json({ error: 'The submitted answers are not valid.' });
    }
    if (typeof pdfBase64 !== 'string' || pdfBase64.length > 3_500_000) {
      return res.status(413).json({ error: 'The answer PDF is too large to email.' });
    }

    // The PDF is stored first: the admin inbox reads it there, and EmailJS attachments are paid-only.
    let sheetId = '';
    let pdfUrl = '';
    try {
      sheetId = await saveAnswerSheet(pdfBase64, pdfName);
      pdfUrl = `${proto}://${host}/api/file?id=${sheetId}`;
    } catch { /* the email still carries both answers */ }

    const mail = await sendSubmissionEmail(config, session, answers, {
      name: String(pdfName || 'answers.pdf').slice(0, 120),
      url: pdfUrl
    });

    // Nothing was stored and nothing was sent: keep the session open so the candidate can hand in a copy.
    if (!sheetId && !mail.ok) {
      return res.status(502).json({ error: 'Your answers could not be stored. Please tell the exam supervisor.', reason: mail.reason });
    }

    session.submitted = true;
    session.submittedAt = Date.now();
    await updateSession(sessionId, session);

    if (sheetId) {
      try {
        await recordSubmission(config, slug, {
          id: sheetId,
          testType: 'writing',
          name: session.name,
          studentId: session.studentId,
          number: session.number || '',
          batchName: session.paper?.batchName || '',
          submittedAt: session.submittedAt,
          task1Words: words(answers[1]),
          task2Words: words(answers[2]),
          emailed: mail.ok
        });
      } catch { /* the sheet link still works even if the inbox entry fails */ }
    }

    res.status(200).json({
      delivered: true,
      testType: 'writing',
      emailed: mail.ok,
      reason: mail.ok ? null : mail.reason,
      pdfUrl: pdfUrl || null
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
