import { loadConfig, adminConfig, createTenant, adminToken, readBody } from '../_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { siteName = '', name = '', email = '', password = '' } = readBody(req);
  try {
    const account = await createTenant({ siteName, name, email, password });
    const token = await adminToken(account);
    res.status(201).json({ token, config: adminConfig(await loadConfig(account.slug), account) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}
