import { loadConfig, readSession, batchFor, readBody } from './_lib.js';

/* Used when the page loads with a session saved in the browser: the server decides
   whether that session may still show the exam, the intro, or a closed portal. */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { sessionId } = readBody(req);

  try {
    const session = await readSession(sessionId);
    if (!session) {
      return res.status(404).json({ error: 'This test session is no longer valid. Sign in again.' });
    }
    if (session.submitted) {
      return res.status(410).json({ error: 'This test has already been submitted.' });
    }

    const now = Date.now();
    if (session.started && session.deadline) {
      return res.status(200).json({ now, started: true, deadline: session.deadline, startedAt: session.startedAt });
    }

    const config = await loadConfig(session.slug);
    const batch = batchFor(config, session.batchId);
    if (batch.openAt && now < batch.openAt) {
      return res.status(409).json({ error: 'The test portal has not opened yet.', opensAt: batch.openAt, batch: batch.name });
    }
    if (batch.closeAt && now > batch.closeAt) {
      return res.status(409).json({ error: 'The test window for your batch has closed.', closedAt: batch.closeAt, batch: batch.name });
    }

    res.status(200).json({ now, started: false });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
