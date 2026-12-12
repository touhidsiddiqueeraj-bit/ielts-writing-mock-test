/* Serves a submitted answer sheet PDF to whoever holds the emailed link. */
import { readAnswerSheet } from './_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, max-age=3600');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  let id = '';
  try {
    id = new URL(req.url, 'http://localhost').searchParams.get('id') || '';
  } catch { /* fall through to the 404 below */ }

  const sheet = await readAnswerSheet(id);
  if (!sheet) return res.status(404).json({ error: 'This answer sheet link is invalid or has expired.' });

  const name = String(sheet.name || 'answers.pdf').replace(/[^\w.-]/g, '_');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${name}"`);
  return res.status(200).end(Buffer.from(sheet.data, 'base64'));
}
