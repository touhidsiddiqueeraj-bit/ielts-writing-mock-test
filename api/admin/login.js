import { loadConfig, adminConfig, loginAdmin, adoptLegacyAdmin, adminToken, readBody } from '../_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { email = '', password = '' } = readBody(req);
  if (!String(email).trim() || !password) return res.status(400).json({ error: 'Enter your email and password.' });

  try {
    const account = await loginAdmin(email, password) || await adoptLegacyAdmin(email, password);
    if (!account) return res.status(401).json({ error: 'Email or password is incorrect.' });
    const token = await adminToken(account);
    res.status(200).json({ token, config: adminConfig(await loadConfig(account.slug), account) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
