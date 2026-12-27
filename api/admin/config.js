import { loadConfig, adminConfig, adminFromToken, readBody } from '../_lib.js';
import { BUILT_IN_READING_TESTS, cloneReadingTests } from '../_reading.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { token = '', includeBuiltInReading = false } = readBody(req);
  try {
    const account = await adminFromToken(token);
    if (!account) return res.status(401).json({ error: 'Please sign in again.' });
    if (includeBuiltInReading) {
      return res.status(200).json({ builtInReading: cloneReadingTests(BUILT_IN_READING_TESTS) });
    }
    res.status(200).json({ config: adminConfig(await loadConfig(account.slug), account) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
