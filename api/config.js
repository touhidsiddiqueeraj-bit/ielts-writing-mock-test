import { loadConfig, publicConfig, siteSlug, DEFAULT_SLUG } from './_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  try {
    let site = '';
    try { site = new URL(req.url, 'http://localhost').searchParams.get('site') || ''; } catch { /* use default */ }
    res.status(200).json(publicConfig(await loadConfig(siteSlug(site) || DEFAULT_SLUG)));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
