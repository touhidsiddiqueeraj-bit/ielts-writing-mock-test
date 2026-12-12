import { loadConfig, saveConfig, adminConfig, isAdmin, readBody } from '../_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { password = '', ...patch } = readBody(req);
  try {
    const current = await loadConfig();
    if (!isAdmin(password, current)) return res.status(401).json({ error: 'Incorrect password.' });
    const saved = await saveConfig(patch);
    res.status(200).json(adminConfig(saved));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}
