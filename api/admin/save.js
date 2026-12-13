import { saveConfig, adminConfig, adminFromToken, setAdminPassword, readBody } from '../_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { token = '', ...patch } = readBody(req);
  try {
    const account = await adminFromToken(token);
    if (!account) return res.status(401).json({ error: 'Please sign in again.' });
    if (patch.adminPassword !== undefined) {
      if (String(patch.adminPassword).length < 8) throw new Error('Use a password of at least 8 characters.');
      await setAdminPassword(account, patch.adminPassword);
    }
    const saved = await saveConfig(patch, account.slug);
    res.status(200).json({ config: adminConfig(saved, account) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}
