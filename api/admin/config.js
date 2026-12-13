import { loadConfig, adminConfig, adminFromToken, readBody } from '../_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { token = '' } = readBody(req);
  try {
    const account = await adminFromToken(token);
    if (!account) return res.status(401).json({ error: 'Please sign in again.' });
    res.status(200).json({ config: adminConfig(await loadConfig(account.slug), account) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
