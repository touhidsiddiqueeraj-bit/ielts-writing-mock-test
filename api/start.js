import { loadConfig, readSession, updateSession, batchFor, readBody } from './_lib.js';

/* Called after the intro video: issues the real deadline, so watching the video costs no test time. */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { sessionId } = readBody(req);

  try {
    const session = await readSession(sessionId);
    if (!session) {
      return res.status(404).json({ error: 'This test session is no longer valid. Sign in again.' });
    }
    if (session.submitted) return res.status(409).json({ error: 'This test has already been submitted.' });

    if (session.started && session.deadline) {
      return res.status(200).json({ now: Date.now(), deadline: session.deadline, startedAt: session.startedAt });
    }

    const config = await loadConfig(session.slug);
    const batch = batchFor(config, session.batchId);
    const now = Date.now();
    if (batch.openAt && now < batch.openAt) {
      return res.status(409).json({ error: 'The test portal has not opened yet.', opensAt: batch.openAt, batch: batch.name });
    }
    if (batch.closeAt && now > batch.closeAt) {
      return res.status(409).json({ error: 'The test window for your batch has closed.', closedAt: batch.closeAt, batch: batch.name });
    }

    const minutes = Number(batch.durationMinutes) || 60;
    const deadline = Math.min(now + minutes * 60000, batch.closeAt || Number.POSITIVE_INFINITY);
    session.started = true;
    session.startedAt = now;
    session.deadline = deadline;
    await updateSession(sessionId, session);

    res.status(200).json({ now, deadline, startedAt: session.startedAt });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
