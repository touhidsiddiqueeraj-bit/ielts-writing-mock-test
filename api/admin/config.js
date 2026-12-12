import { loadConfig, adminConfig, isAdmin, readBody } from '../_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { password = '' } = readBody(req);
  try {
    const config = await loadConfig();
    if (!isAdmin(password, config)) return res.status(401).json({ error: 'Incorrect password.' });
    res.status(200).json(adminConfig(config));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
