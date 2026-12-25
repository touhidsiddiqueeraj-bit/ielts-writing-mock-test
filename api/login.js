import { loadConfig, hash, findStudent, batchFor, paperFor, readingTestFor, createSession, readBody, siteSlug, DEFAULT_SLUG } from './_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { id = '', password = '', site = '' } = readBody(req);
  const studentId = String(id || '').trim().slice(0, 40);
  if (!studentId) return res.status(400).json({ error: 'Enter your student ID.' });
  const slug = siteSlug(site) || DEFAULT_SLUG;

  try {
    const config = await loadConfig(slug);
    if (!config.students.length) {
      return res.status(403).json({ error: 'No students have been registered yet. Ask the administrator.' });
    }

    const student = findStudent(config, studentId);
    // Same message for an unknown ID and a wrong password: the roster is not public.
    if (!student || hash(password) !== student.passwordHash) {
      return res.status(401).json({ error: 'Student ID or password is incorrect.' });
    }

    const batch = batchFor(config, student.batchId);
    const now = Date.now();

    if (batch.openAt && now < batch.openAt) {
      return res.status(409).json({ error: 'The test portal has not opened yet.', opensAt: batch.openAt, batch: batch.name });
    }
    if (batch.closeAt && now > batch.closeAt) {
      return res.status(409).json({ error: 'The test window for your batch has closed.', closedAt: batch.closeAt, batch: batch.name });
    }

    const paper = paperFor(config, batch);
    const sessionData = {
      slug,
      testType: paper.testType,
      studentId: student.id,
      name: student.name,
      number: student.number,
      batchId: batch.id,
      paper,
      createdAt: now,
      started: false,
      submitted: false
    };
    if (paper.testType === 'reading') {
      const fullTest = readingTestFor(config, batch.readingTestId);
      if (!fullTest) {
        return res.status(500).json({ error: 'No reading test is configured for this batch. Contact the administrator.' });
      }
      // Keep the answer-bearing snapshot strictly server-side so edits mid-exam don't affect grading.
      sessionData.readingTestId = fullTest.id;
      sessionData.readingTestKey = JSON.parse(JSON.stringify(fullTest));
    }
    const sessionId = await createSession(sessionData);

    res.status(200).json({
      sessionId,
      now,
      testType: paper.testType,
      student: { id: student.id, name: student.name, number: student.number || '' },
      batch: { name: batch.name, closeAt: batch.closeAt || null },
      paper
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
