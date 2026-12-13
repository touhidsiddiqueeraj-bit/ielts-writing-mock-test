import { loadConfig, readSession, updateSession, sendSubmissionEmail, saveAnswerSheet, recordSubmission, readBody, DEFAULT_SLUG } from './_lib.js';

const GRACE_MS = 10 * 60 * 1000;
const words = (t) => (t && String(t).trim() ? String(t).trim().split(/\s+/).length : 0);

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
    if (typeof answers[1] !== 'string' || typeof answers[2] !== 'string' ||
        answers[1].length > 60000 || answers[2].length > 60000) {
      return res.status(400).json({ error: 'The submitted answers are not valid.' });
    }
    if (typeof pdfBase64 !== 'string' || pdfBase64.length > 3_500_000) {
      return res.status(413).json({ error: 'The answer PDF is too large to email.' });
    }

    const slug = session.slug || DEFAULT_SLUG;
    const config = await loadConfig(slug);

    // The PDF is stored first: the admin inbox reads it there, and EmailJS attachments are paid-only.
    const host = req.headers['x-forwarded-host'] || req.headers.host || '';
    const proto = /^(localhost|127\.0\.0\.1)/.test(host) ? 'http' : 'https';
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
      emailed: mail.ok,
      reason: mail.ok ? null : mail.reason,
      pdfUrl: pdfUrl || null
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
