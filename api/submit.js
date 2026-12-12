import { loadConfig, readSession, updateSession, sendSubmissionEmail, readBody } from './_lib.js';

const GRACE_MS = 10 * 60 * 1000;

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

    const config = await loadConfig();
    const mail = await sendSubmissionEmail(config, session, answers, {
      base64: pdfBase64,
      name: String(pdfName || 'answers.pdf').slice(0, 120)
    });

    if (mail.ok) {
      session.submitted = true;
      session.submittedAt = Date.now();
      await updateSession(sessionId, session);
    }

    res.status(200).json({
      emailed: mail.ok,
      reason: mail.ok ? null : mail.reason,
      evaluator: config.evaluatorEmail
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
