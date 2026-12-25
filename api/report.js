/* Serves an auto-checked Reading report (printable HTML by default, or JSON for the admin console). */
import { readReadingReport } from './_lib.js';
import { renderReadingReportHtml } from './_reading.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, max-age=3600');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  let id = '';
  let format = '';
  try {
    const url = new URL(req.url, 'http://localhost');
    id = url.searchParams.get('id') || '';
    format = url.searchParams.get('format') || '';
  } catch { /* fall through to 404 */ }

  const report = await readReadingReport(id);
  if (!report) return res.status(404).json({ error: 'This reading report link is invalid or has expired.' });

  if (format === 'json') {
    return res.status(200).json({ report });
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.status(200).end(renderReadingReportHtml(report));
}
