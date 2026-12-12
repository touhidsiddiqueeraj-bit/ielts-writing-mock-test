import { loadConfig, publicConfig } from './_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  try {
    res.status(200).json(publicConfig(await loadConfig()));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
