import { loadConfig, hash, createSession, readBody } from './_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { name, number = '', password = '' } = readBody(req);
  const candidate = String(name || '').trim().slice(0, 60);
  if (!candidate) return res.status(400).json({ error: 'Enter your full name.' });

  try {
    const config = await loadConfig();
    if (!config.studentPasswordHash) {
      return res.status(403).json({ error: 'No test password has been set. Contact the administrator.' });
    }
    if (hash(password) !== config.studentPasswordHash) {
      return res.status(401).json({ error: 'Incorrect password. Check the password given to you by the administrator.' });
    }

    const now = Date.now();
    const deadline = now + config.durationMinutes * 60000;
    const sessionId = await createSession({
      name: candidate,
      number: String(number || '').trim().slice(0, 30),
      startedAt: now,
      deadline,
      submitted: false
    });

    res.status(200).json({
      sessionId,
      now,
      deadline,
      paper: {
        testTitle: config.testTitle,
        durationMinutes: config.durationMinutes,
        task1: config.task1,
        task2: config.task2,
        task1Image: config.task1Image,
        evaluatorEmail: config.evaluatorEmail
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
