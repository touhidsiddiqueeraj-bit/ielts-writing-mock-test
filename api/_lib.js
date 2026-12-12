/* Shared server logic: config storage (Upstash Redis or a local file in dev), sessions, EmailJS. */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
const PUBLIC_KEY = process.env.EMAILJS_PUBLIC_KEY || 'zDzcOcUFuULnIrFU9';
const PRIVATE_KEY = process.env.EMAILJS_PRIVATE_KEY || '';
const LOCAL_DIR = path.join(process.cwd(), '.data');

const DEFAULT_TASK_1 =
  'The chart below shows the number of international students enrolled at a university in Australia between 2005 and 2020.\n\n' +
  'Summarise the information by selecting and reporting the main features, and make comparisons where relevant.\n\n' +
  'Write at least 150 words.';

const DEFAULT_TASK_2 =
  'Some people believe that universities should only offer courses that lead directly to employment. Others think universities should teach subjects for their own value.\n\n' +
  'Discuss both views and give your own opinion.\n\n' +
  'Write at least 250 words.';

export const hash = (text) => crypto.createHash('sha256').update(String(text)).digest('hex');

function defaults() {
  return {
    testTitle: 'IELTS Academic Writing — Mock Test',
    durationMinutes: 60,
    task1: DEFAULT_TASK_1,
    task2: DEFAULT_TASK_2,
    task1Image: '',
    evaluatorEmail: '',
    evaluatorName: '',
    emailServiceId: process.env.EMAILJS_SERVICE_ID || '',
    emailTemplateId: process.env.EMAILJS_TEMPLATE_ID || '',
    studentPasswordHash: hash(process.env.STUDENT_PASSWORD || 'ielts2026'),
    adminPasswordHash: hash(process.env.ADMIN_PASSWORD || 'admin123')
  };
}

// ---------- storage ----------
const memorySessions = new Map();
const useKv = Boolean(KV_URL && KV_TOKEN);

async function kv(command) {
  const res = await fetch(KV_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${KV_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command)
  });
  if (!res.ok) throw new Error(`Database request failed (${res.status})`);
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.result;
}

export async function loadConfig() {
  let stored = null;
  if (useKv) {
    const raw = await kv(['GET', 'config']);
    if (raw) stored = JSON.parse(raw);
  } else {
    try {
      stored = JSON.parse(fs.readFileSync(path.join(LOCAL_DIR, 'config.json'), 'utf8'));
    } catch { /* first run */ }
  }
  const merged = { ...defaults(), ...(stored || {}) };
  // An empty saved value must not shadow the server default (e.g. EMAILJS_SERVICE_ID).
  if (!merged.emailServiceId) merged.emailServiceId = process.env.EMAILJS_SERVICE_ID || 'ielts';
  if (!merged.emailTemplateId) merged.emailTemplateId = process.env.EMAILJS_TEMPLATE_ID || '';
  return merged;
}

async function persistConfig(config) {
  const json = JSON.stringify(config);
  if (useKv) {
    await kv(['SET', 'config', json]);
    return;
  }
  if (process.env.VERCEL) {
    throw new Error('No database is connected. Add an Upstash Redis store to this Vercel project, then try again.');
  }
  fs.mkdirSync(LOCAL_DIR, { recursive: true });
  fs.writeFileSync(path.join(LOCAL_DIR, 'config.json'), json);
}

export async function saveConfig(patch) {
  const current = await loadConfig();
  const next = { ...current };

  const text = (value, max) => String(value ?? '').trim().slice(0, max);
  if (patch.testTitle !== undefined) next.testTitle = text(patch.testTitle, 120) || current.testTitle;
  if (patch.task1 !== undefined) next.task1 = text(patch.task1, 20000);
  if (patch.task2 !== undefined) next.task2 = text(patch.task2, 20000);
  if (patch.evaluatorEmail !== undefined) next.evaluatorEmail = text(patch.evaluatorEmail, 200);
  if (patch.evaluatorName !== undefined) next.evaluatorName = text(patch.evaluatorName, 100);
  if (patch.emailServiceId !== undefined) next.emailServiceId = text(patch.emailServiceId, 100);
  if (patch.emailTemplateId !== undefined) next.emailTemplateId = text(patch.emailTemplateId, 100);
  if (patch.emailPrivateKey) next.emailPrivateKey = text(patch.emailPrivateKey, 200);
  if (patch.task1Image !== undefined) {
    const image = String(patch.task1Image || '');
    if (image && (!image.startsWith('data:image/') || image.length > 500000)) {
      throw new Error('The chart image is too large or not an image. Use a file under 400 KB.');
    }
    next.task1Image = image;
  }
  if (patch.durationMinutes !== undefined) {
    const minutes = Number(patch.durationMinutes);
    next.durationMinutes = Number.isFinite(minutes) ? Math.min(180, Math.max(1, Math.round(minutes))) : current.durationMinutes;
  }
  if (patch.studentPassword) next.studentPasswordHash = hash(patch.studentPassword);
  if (patch.adminPassword) next.adminPasswordHash = hash(patch.adminPassword);

  await persistConfig(next);
  return next;
}

// ---------- sessions ----------
export async function createSession(session) {
  const id = crypto.randomBytes(16).toString('hex');
  if (useKv) await kv(['SET', `session:${id}`, JSON.stringify(session), 'EX', 86400]);
  else memorySessions.set(id, session);
  return id;
}

export async function readSession(id) {
  if (!/^[a-f0-9]{32}$/.test(String(id || ''))) return null;
  if (useKv) {
    const raw = await kv(['GET', `session:${id}`]);
    return raw ? JSON.parse(raw) : null;
  }
  return memorySessions.get(id) || null;
}

export async function updateSession(id, session) {
  if (useKv) await kv(['SET', `session:${id}`, JSON.stringify(session), 'EX', 86400]);
  else memorySessions.set(id, session);
}

// ---------- answer sheets ----------
/* The emailed link is the only way in, so the id is the capability: 128 random bits. */
export async function saveAnswerSheet(base64, name) {
  const id = crypto.randomBytes(16).toString('hex');
  const doc = JSON.stringify({ name, data: base64 });
  if (useKv) {
    await kv(['SET', `sheet:${id}`, doc, 'EX', 60 * 60 * 24 * 30]);
  } else {
    fs.mkdirSync(path.join(LOCAL_DIR, 'sheets'), { recursive: true });
    fs.writeFileSync(path.join(LOCAL_DIR, 'sheets', `${id}.json`), doc);
  }
  return id;
}

export async function readAnswerSheet(id) {
  if (!/^[a-f0-9]{32}$/.test(String(id || ''))) return null;
  if (useKv) {
    const raw = await kv(['GET', `sheet:${id}`]);
    return raw ? JSON.parse(raw) : null;
  }
  try {
    return JSON.parse(fs.readFileSync(path.join(LOCAL_DIR, 'sheets', `${id}.json`), 'utf8'));
  } catch {
    return null;
  }
}

// ---------- views ----------
export function publicConfig(config) {
  return {
    testTitle: config.testTitle,
    durationMinutes: config.durationMinutes,
    task1: config.task1,
    task2: config.task2,
    task1Image: config.task1Image,
    evaluatorEmail: config.evaluatorEmail,
    evaluatorName: config.evaluatorName,
    passwordSet: Boolean(config.studentPasswordHash),
    emailReady: emailReady(config)
  };
}

const effectivePrivateKey = (config) => config.emailPrivateKey || PRIVATE_KEY;

export function adminConfig(config) {
  const { studentPasswordHash, adminPasswordHash, emailPrivateKey, ...rest } = config;
  const status = emailStatus(config);
  return {
    ...rest,
    privateKeySet: Boolean(effectivePrivateKey(config)),
    passwordSet: Boolean(studentPasswordHash),
    emailReady: status.ready,
    emailMissing: status.missing,
    storage: useKv ? 'redis' : process.env.VERCEL ? 'none' : 'file'
  };
}

export function isAdmin(password, config) {
  return Boolean(password) && hash(password) === config.adminPasswordHash;
}

export function readBody(req) {
  if (!req.body) return {};
  if (typeof req.body !== 'string') return req.body;
  try { return JSON.parse(req.body); } catch { return {}; }
}

// ---------- email ----------
export function emailStatus(config) {
  const missing = [];
  if (!effectivePrivateKey(config)) missing.push('EmailJS private key');
  if (!PUBLIC_KEY) missing.push('the EmailJS public key');
  if (!config.emailServiceId) missing.push('EmailJS service ID');
  if (!config.emailTemplateId) missing.push('EmailJS template ID');
  return { ready: missing.length === 0, missing };
}

export function emailReady(config) {
  return emailStatus(config).ready;
}

const words = (text) => (text && String(text).trim() ? String(text).trim().split(/\s+/).length : 0);

export async function sendSubmissionEmail(config, session, answers, pdf) {
  if (!emailReady(config)) {
    return { ok: false, reason: 'Email delivery is not configured yet (EmailJS service ID, template ID or server key missing).' };
  }
  if (!config.evaluatorEmail) {
    return { ok: false, reason: 'No evaluator email address has been set by the administrator.' };
  }

  let res;
  try {
    res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: config.emailServiceId,
        template_id: config.emailTemplateId,
        user_id: PUBLIC_KEY,
        accessToken: effectivePrivateKey(config),
        template_params: {
          to_email: config.evaluatorEmail,
          evaluator_name: config.evaluatorName || '',
          candidate_name: session.name,
          candidate_number: session.number || '',
          test_title: config.testTitle,
          submitted_at: new Date().toLocaleString('en-GB'),
          task1_prompt: config.task1,
          task2_prompt: config.task2,
          task1_answer: answers[1] || '',
          task2_answer: answers[2] || '',
          task1_words: words(answers[1]),
          task2_words: words(answers[2]),
          pdf_name: pdf.name,
          pdf_url: pdf.url || ''
        }
      })
    });
  } catch {
    return { ok: false, reason: 'Could not reach the email service.' };
  }

  if (!res.ok) {
    const body = (await res.text()).replace(/\s+/g, ' ').slice(0, 260);
    const reason = /API access is disabled/i.test(body)
      ? 'EmailJS API access is disabled. Enable "hybrid API access" in the EmailJS account security settings.'
      : `The email service rejected the message (${body || res.status}).`;
    return { ok: false, reason };
  }
  return { ok: true };
}
