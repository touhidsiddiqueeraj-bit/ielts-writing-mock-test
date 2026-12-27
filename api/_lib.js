/* Shared server logic: config storage (Upstash Redis or a local file in dev), sessions, answer sheets, EmailJS. */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  BUILT_IN_READING_TESTS,
  cloneReadingTests,
  validateReadingTest,
  sanitizeReadingPaper,
  countReadingQuestions
} from './_reading.js';

const KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
const PUBLIC_KEY = process.env.EMAILJS_PUBLIC_KEY || 'zDzcOcUFuULnIrFU9';
const PRIVATE_KEY = process.env.EMAILJS_PRIVATE_KEY || '';
const LOCAL_DIR = path.join(process.cwd(), '.data');
export const DEFAULT_SLUG = 'default';
const ADMIN_TTL = 7 * 24 * 60 * 60;

const DEFAULT_TASK_1 =
  'The chart below shows the number of international students enrolled at a university in Australia between 2005 and 2020.\n\n' +
  'Summarise the information by selecting and reporting the main features, and make comparisons where relevant.\n\n' +
  'Write at least 150 words.';

const DEFAULT_TASK_2 =
  'Some people believe that universities should only offer courses that lead directly to employment. Others think universities should teach subjects for their own value.\n\n' +
  'Discuss both views and give your own opinion.\n\n' +
  'Write at least 250 words.';

export const hash = (text) => crypto.createHash('sha256').update(String(text)).digest('hex');

const newId = () => crypto.randomBytes(6).toString('hex');
const text = (value, max) => String(value ?? '').trim().slice(0, max);
const clamp = (value, min, max, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};

/* Site slugs travel in student links (?site=...) and Redis keys, so keep them boring. */
export const siteSlug = (value) => String(value ?? '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40);
const slugFromName = (value) => String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);

function defaults() {
  const task1 = { id: 'task1-default', title: 'International students 2005–2020', prompt: DEFAULT_TASK_1, image: '' };
  const task2 = { id: 'task2-default', title: 'University courses and employment', prompt: DEFAULT_TASK_2 };
  const reading = cloneReadingTests(BUILT_IN_READING_TESTS);
  return {
    testTitle: 'IELTS Academic — Mock Test',
    siteName: '',
    evaluatorEmail: '',
    evaluatorName: '',
    emailServiceId: '',
    emailTemplateId: '',
    emailPublicKey: '',
    showReadingScore: false,
    adminPasswordHash: '',
    inbox: [],
    questionBank: { task1: [task1], task2: [task2], reading },
    batches: [{
      id: 'batch-default',
      name: 'Default batch',
      testType: 'writing',
      openAt: null,
      closeAt: null,
      durationMinutes: 60,
      task1Id: task1.id,
      task2Id: task2.id,
      readingTestId: reading[0]?.id || ''
    }],
    students: []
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

/* Generic JSON keys shared by tenants, admin accounts and admin tokens.
   The plain "config" key is the pre-multi-tenant store and stays readable in dev. */
function localPath(key) {
  if (key === 'config') return path.join(LOCAL_DIR, 'config.json');
  return path.join(LOCAL_DIR, 'kv', `${key.replace(/[^\w.-]/g, '_')}.json`);
}

async function readJson(key) {
  if (useKv) {
    const raw = await kv(['GET', key]);
    return raw ? JSON.parse(raw) : null;
  }
  try { return JSON.parse(fs.readFileSync(localPath(key), 'utf8')); } catch { return null; }
}

async function writeJson(key, value, ttlSeconds) {
  const json = JSON.stringify(value);
  if (useKv) {
    await kv(ttlSeconds ? ['SET', key, json, 'EX', ttlSeconds] : ['SET', key, json]);
    return;
  }
  if (process.env.VERCEL) {
    throw new Error('No database is connected. Add an Upstash Redis store to this Vercel project, then try again.');
  }
  const file = localPath(key);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, json);
}

async function removeJson(key) {
  if (useKv) await kv(['DEL', key]);
  else fs.rmSync(localPath(key), { force: true });
}

/* Older saves kept a single paper. Fold it into the question bank and one batch. */
function migrateStored(stored) {
  if (!stored) return null;
  const next = { ...stored };
  if (!next.questionBank && (next.task1 || next.task2)) {
    const task1 = { id: 'task1-default', title: 'Task 1', prompt: next.task1 || DEFAULT_TASK_1, image: next.task1Image || '' };
    const task2 = { id: 'task2-default', title: 'Task 2', prompt: next.task2 || DEFAULT_TASK_2 };
    next.questionBank = { task1: [task1], task2: [task2] };
    if (!Array.isArray(next.batches) || !next.batches.length) {
      next.batches = [{
        id: 'batch-default',
        name: 'Default batch',
        openAt: null,
        closeAt: null,
        durationMinutes: clamp(next.durationMinutes, 1, 180, 60),
        task1Id: task1.id,
        task2Id: task2.id
      }];
    }
  }
  delete next.task1;
  delete next.task2;
  delete next.task1Image;
  delete next.durationMinutes;
  return next;
}

function normalize(config) {
  const bank = config.questionBank || {};
  const base = defaults();
  const reading = Array.isArray(bank.reading) && bank.reading.length ? bank.reading : base.questionBank.reading;
  const fallbackReadingId = reading[0]?.id || '';
  const rawBatches = Array.isArray(config.batches) && config.batches.length ? config.batches : base.batches;
  return {
    ...config,
    siteName: String(config.siteName || ''),
    showReadingScore: Boolean(config.showReadingScore),
    inbox: Array.isArray(config.inbox) ? config.inbox.slice(0, 500) : [],
    questionBank: {
      task1: Array.isArray(bank.task1) ? bank.task1 : base.questionBank.task1,
      task2: Array.isArray(bank.task2) ? bank.task2 : base.questionBank.task2,
      reading
    },
    batches: rawBatches.map((b) => ({
      ...b,
      testType: b.testType === 'reading' ? 'reading' : 'writing',
      readingTestId: b.readingTestId || fallbackReadingId
    })),
    students: Array.isArray(config.students) ? config.students : []
  };
}

export async function loadConfig(slug = DEFAULT_SLUG) {
  const site = siteSlug(slug) || DEFAULT_SLUG;
  let stored = await readJson(`config:${site}`);
  // Before tenant sites existed everything lived under the single "config" key.
  // It is copied to config:default by the first save, not on a read.
  if (!stored && site === DEFAULT_SLUG) stored = await readJson('config');
  const merged = { ...defaults(), ...migrateStored(stored) };
  merged.slug = site;
  // Server-level EmailJS settings belong to the original single-site install only.
  if (site === DEFAULT_SLUG) {
    if (!merged.emailServiceId) merged.emailServiceId = process.env.EMAILJS_SERVICE_ID || 'ielts';
    if (!merged.emailTemplateId) merged.emailTemplateId = process.env.EMAILJS_TEMPLATE_ID || '';
  }
  return normalize(merged);
}

export async function persistConfig(config, slug = DEFAULT_SLUG) {
  const site = siteSlug(slug) || DEFAULT_SLUG;
  const { slug: _slug, ...clean } = config;
  await writeJson(`config:${site}`, clean);
  // Keep the pre-tenant key in step so the older Vercel deployment still reads current data.
  if (site === DEFAULT_SLUG) await writeJson('config', clean);
}

function cleanQuestion(q, kind) {
  const prompt = text(q.prompt, 20000);
  if (!prompt) throw new Error('Every saved question needs its text.');
  const next = { id: text(q.id, 40) || newId(), title: text(q.title, 120) || 'Untitled', prompt };
  if (kind === 'task1') {
    const image = String(q.image || '');
    if (image && (!image.startsWith('data:image/') || image.length > 500000)) {
      throw new Error('A chart image is too large or not an image. Use a file under 400 KB.');
    }
    next.image = image;
  }
  return next;
}

function cleanBatches(batches, bank) {
  if (!Array.isArray(batches) || !batches.length) throw new Error('Keep at least one batch.');
  const task1Ids = new Set(bank.task1.map((q) => q.id));
  const task2Ids = new Set(bank.task2.map((q) => q.id));
  const readingIds = new Set((bank.reading || []).map((q) => q.id));
  return batches.slice(0, 50).map((b) => {
    const openAt = b.openAt ? Number(b.openAt) : null;
    const closeAt = b.closeAt ? Number(b.closeAt) : null;
    if (openAt && closeAt && closeAt <= openAt) throw new Error('A batch closes before it opens.');
    const testType = b.testType === 'reading' ? 'reading' : 'writing';
    const readingId = text(b.readingTestId, 40);
    return {
      id: text(b.id, 40) || newId(),
      name: text(b.name, 60) || 'Batch',
      testType,
      openAt,
      closeAt,
      durationMinutes: clamp(b.durationMinutes, 1, 180, 60),
      task1Id: task1Ids.has(text(b.task1Id, 40)) ? text(b.task1Id, 40) : bank.task1[0]?.id || '',
      task2Id: task2Ids.has(text(b.task2Id, 40)) ? text(b.task2Id, 40) : bank.task2[0]?.id || '',
      readingTestId: readingIds.has(readingId) ? readingId : bank.reading?.[0]?.id || ''
    };
  });
}

function cleanStudents(students, batches, current) {
  if (!Array.isArray(students)) return [];
  const seen = new Set();
  const batchIds = new Set(batches.map((b) => b.id));
  return students.slice(0, 1000).map((s) => {
    const id = text(s.id, 40);
    if (!id) throw new Error('Every student needs an ID.');
    if (seen.has(id.toLowerCase())) throw new Error(`Duplicate student ID: ${id}`);
    seen.add(id.toLowerCase());
    const prev = (current.students || []).find((p) => p.id.toLowerCase() === id.toLowerCase());
    const passwordHash = s.password ? hash(s.password) : prev?.passwordHash || '';
    if (!passwordHash) throw new Error(`Student ${id} needs a password.`);
    return {
      id,
      name: text(s.name, 60) || id,
      number: text(s.number, 30),
      batchId: batchIds.has(text(s.batchId, 40)) ? text(s.batchId, 40) : batches[0].id,
      passwordHash,
      createdAt: prev?.createdAt || Date.now()
    };
  });
}

export async function saveConfig(patch, slug = DEFAULT_SLUG) {
  const current = await loadConfig(slug);
  const next = { ...current };

  if (patch.testTitle !== undefined) next.testTitle = text(patch.testTitle, 120) || current.testTitle;
  if (patch.siteName !== undefined) next.siteName = text(patch.siteName, 80) || current.siteName;
  if (patch.evaluatorEmail !== undefined) next.evaluatorEmail = text(patch.evaluatorEmail, 200);
  if (patch.evaluatorName !== undefined) next.evaluatorName = text(patch.evaluatorName, 100);
  if (patch.emailServiceId !== undefined) next.emailServiceId = text(patch.emailServiceId, 100);
  if (patch.emailTemplateId !== undefined) next.emailTemplateId = text(patch.emailTemplateId, 100);
  if (patch.emailPublicKey) next.emailPublicKey = text(patch.emailPublicKey, 120);
  if (patch.emailPrivateKey) next.emailPrivateKey = text(patch.emailPrivateKey, 200);
  if (patch.showReadingScore !== undefined) next.showReadingScore = Boolean(patch.showReadingScore);
  if (patch.questionBank !== undefined) {
    const bank = patch.questionBank || {};
    const readingRaw = Array.isArray(bank.reading) ? bank.reading : current.questionBank.reading;
    const seenReadingIds = new Set();
    const reading = readingRaw.slice(0, 25).map((t) => {
      const clean = validateReadingTest(t, newId());
      if (seenReadingIds.has(clean.id)) clean.id = newId();
      seenReadingIds.add(clean.id);
      return clean;
    });
    next.questionBank = {
      task1: (Array.isArray(bank.task1) ? bank.task1 : []).slice(0, 100).map((q) => cleanQuestion(q, 'task1')),
      task2: (Array.isArray(bank.task2) ? bank.task2 : []).slice(0, 100).map((q) => cleanQuestion(q, 'task2')),
      reading
    };
    if (!next.questionBank.task1.length || !next.questionBank.task2.length) {
      throw new Error('Keep at least one Task 1 and one Task 2 question.');
    }
    if (!next.questionBank.reading.length) {
      throw new Error('Keep at least one Reading test in the question bank.');
    }
  }
  if (patch.batches !== undefined) next.batches = cleanBatches(patch.batches, next.questionBank);
  if (patch.students !== undefined) next.students = cleanStudents(patch.students, next.batches, current);
  if (patch.adminPassword) next.adminPasswordHash = hash(patch.adminPassword);

  await persistConfig(next, slug);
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

// ---------- batches, students, papers ----------
export function findStudent(config, id) {
  const key = String(id || '').trim().toLowerCase();
  return (config.students || []).find((s) => s.id.toLowerCase() === key) || null;
}

export function batchFor(config, batchId) {
  return (config.batches || []).find((b) => b.id === batchId) || config.batches[0];
}

export function readingTestFor(config, readingTestId) {
  const list = config.questionBank?.reading || [];
  return list.find((t) => t.id === readingTestId) || list[0] || null;
}

export function paperFor(config, batch) {
  if (batch.testType === 'reading') {
    const test = readingTestFor(config, batch.readingTestId);
    return {
      testType: 'reading',
      batchName: batch.name,
      testTitle: config.testTitle,
      durationMinutes: batch.durationMinutes,
      readingTestId: test?.id || '',
      readingTitle: test?.title || 'IELTS Academic Reading',
      readingSource: test?.source || '',
      questionCount: countReadingQuestions(test),
      readingPaper: test ? sanitizeReadingPaper(test) : null
    };
  }
  const task1 = config.questionBank.task1.find((q) => q.id === batch.task1Id) || config.questionBank.task1[0];
  const task2 = config.questionBank.task2.find((q) => q.id === batch.task2Id) || config.questionBank.task2[0];
  return {
    testType: 'writing',
    batchName: batch.name,
    testTitle: config.testTitle,
    durationMinutes: batch.durationMinutes,
    task1: task1?.prompt || '',
    task1Image: task1?.image || '',
    task2: task2?.prompt || '',
    task1Title: task1?.title || '',
    task2Title: task2?.title || ''
  };
}

// ---------- answer sheets & reading reports ----------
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

export async function saveReadingReport(report) {
  const id = crypto.randomBytes(16).toString('hex');
  const doc = JSON.stringify({ ...report, id });
  if (useKv) {
    await kv(['SET', `report:${id}`, doc, 'EX', 60 * 60 * 24 * 30]);
  } else {
    fs.mkdirSync(path.join(LOCAL_DIR, 'reports'), { recursive: true });
    fs.writeFileSync(path.join(LOCAL_DIR, 'reports', `${id}.json`), doc);
  }
  return id;
}

export async function readReadingReport(id) {
  if (!/^[a-f0-9]{32}$/.test(String(id || ''))) return null;
  if (useKv) {
    const raw = await kv(['GET', `report:${id}`]);
    return raw ? JSON.parse(raw) : null;
  }
  try {
    return JSON.parse(fs.readFileSync(path.join(LOCAL_DIR, 'reports', `${id}.json`), 'utf8'));
  } catch {
    return null;
  }
}

// ---------- views ----------
export function publicConfig(config) {
  const batches = config.batches || [];
  return {
    testTitle: config.testTitle,
    siteName: config.siteName || '',
    hasWriting: batches.some((b) => b.testType !== 'reading'),
    hasReading: batches.some((b) => b.testType === 'reading'),
    portal: portalSummary(config),
    emailReady: emailReady(config)
  };
}

/* Enough for the login screen to say whether a window is open, without naming students. */
function portalSummary(config) {
  const now = Date.now();
  const relevant = (config.batches || []).map((b) => ({
    name: b.name,
    openAt: b.openAt || null,
    closeAt: b.closeAt || null
  }));
  const openNow = relevant.some((b) => (!b.openAt || now >= b.openAt) && (!b.closeAt || now <= b.closeAt));
  const nextOpen = relevant
    .filter((b) => b.openAt && now < b.openAt)
    .sort((a, b) => a.openAt - b.openAt)[0] || null;
  return { openNow, nextOpenAt: nextOpen ? nextOpen.openAt : null };
}

const effectivePrivateKey = (config) => config.emailPrivateKey || (config.slug === DEFAULT_SLUG ? PRIVATE_KEY : '');
const effectivePublicKey = (config) => config.emailPublicKey || (config.slug === DEFAULT_SLUG ? PUBLIC_KEY : '');

export function adminConfig(config, meta = {}) {
  const { adminPasswordHash, emailPrivateKey, ...rest } = config;
  const status = emailStatus(config);
  const currentIds = new Set((config.questionBank?.reading || []).map((t) => t.id));
  const missingBuiltInReading = BUILT_IN_READING_TESTS.filter((t) => !currentIds.has(t.id)).length;
  return {
    ...rest,
    slug: meta.slug || DEFAULT_SLUG,
    adminEmail: meta.email || '',
    adminName: meta.name || '',
    publicKeySet: Boolean(effectivePublicKey(config)),
    students: config.students.map(({ passwordHash, ...s }) => ({ ...s, hasPassword: Boolean(passwordHash) })),
    privateKeySet: Boolean(effectivePrivateKey(config)),
    emailReady: status.ready,
    emailMissing: status.missing,
    missingBuiltInReading,
    storage: useKv ? 'redis' : process.env.VERCEL ? 'none' : 'file'
  };
}

export function readBody(req) {
  if (!req.body) return {};
  if (typeof req.body !== 'string') return req.body;
  try { return JSON.parse(req.body); } catch { return {}; }
}

// ---------- admin accounts ----------
const cleanEmail = (value) => String(value ?? '').trim().toLowerCase().slice(0, 200);
const validEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

function setAccountPassword(account, password) {
  account.salt = crypto.randomBytes(16).toString('hex');
  account.hash = crypto.scryptSync(String(password), account.salt, 32).toString('hex');
  return account;
}

function passwordMatches(password, account) {
  if (!account?.salt || !account?.hash) return false;
  const digest = crypto.scryptSync(String(password), account.salt, 32);
  const stored = Buffer.from(account.hash, 'hex');
  return digest.length === stored.length && crypto.timingSafeEqual(digest, stored);
}

async function freeSlug(siteName) {
  const base = slugFromName(siteName) || 'test-site';
  let slug = base;
  for (let n = 2; await readJson(`tenant:${slug}`); n++) slug = `${base}-${n}`;
  return slug;
}

/* A new site starts from the small built-in template: no students, no copied charts. */
export async function createTenant({ siteName, name, email, password }) {
  const site = text(siteName, 80) || 'My test centre';
  const adminEmail = cleanEmail(email);
  const adminName = text(name, 60) || site;
  if (!validEmail(adminEmail)) throw new Error('Enter a valid email address.');
  if (String(password || '').length < 8) throw new Error('Use a password of at least 8 characters.');
  if (await readJson(`admin:${adminEmail}`)) throw new Error('An account with that email already exists. Sign in instead.');

  const slug = await freeSlug(site);
  const config = defaults();
  config.siteName = site;
  config.testTitle = site;

  await persistConfig(config, slug);
  await writeJson(`tenant:${slug}`, { slug, name: site, email: adminEmail, createdAt: Date.now() });

  const account = setAccountPassword({ email: adminEmail, name: adminName, slug, createdAt: Date.now() }, password);
  await writeJson(`admin:${adminEmail}`, account);
  return account;
}

export async function loginAdmin(email, password) {
  const account = await readJson(`admin:${cleanEmail(email)}`);
  return account && passwordMatches(password, account) ? account : null;
}

/* The first administrator predates accounts: adopt the stored password on first email login. */
export async function adoptLegacyAdmin(email, password) {
  const config = await loadConfig(DEFAULT_SLUG);
  const legacyEmail = cleanEmail(config.evaluatorEmail);
  const stored = cleanEmail(email);
  if (!legacyEmail || legacyEmail !== stored) return null;
  if (!config.adminPasswordHash || hash(password) !== config.adminPasswordHash) return null;
  if (await readJson(`admin:${stored}`)) return null;
  const account = setAccountPassword({
    email: stored,
    name: config.evaluatorName || 'Administrator',
    slug: DEFAULT_SLUG,
    createdAt: Date.now()
  }, password);
  await writeJson(`admin:${stored}`, account);
  return account;
}

export async function setAdminPassword(account, password) {
  const next = setAccountPassword({ ...account }, String(password));
  await writeJson(`admin:${next.email}`, next);
  return next;
}

export async function adminToken(account) {
  const token = crypto.randomBytes(24).toString('hex');
  await writeJson(`adminsession:${token}`, { email: account.email }, ADMIN_TTL);
  return token;
}

export async function adminFromToken(token) {
  const value = String(token || '');
  if (!/^[a-f0-9]{48}$/.test(value)) return null;
  const rec = await readJson(`adminsession:${value}`);
  if (!rec) return null;
  return readJson(`admin:${rec.email}`);
}

export async function signOutAdmin(token) {
  const value = String(token || '');
  if (/^[a-f0-9]{48}$/.test(value)) await removeJson(`adminsession:${value}`);
}

// ---------- inbox ----------
/* One compact record per submission; the PDF itself stays behind its random link. */
export async function recordSubmission(config, slug, entry) {
  config.inbox = [entry, ...(config.inbox || [])].slice(0, 500);
  await persistConfig(config, slug);
}

// ---------- email ----------
export function emailStatus(config) {
  const missing = [];
  if (!effectivePrivateKey(config)) missing.push('EmailJS private key');
  if (!effectivePublicKey(config)) missing.push('the EmailJS public key');
  if (!config.emailServiceId) missing.push('EmailJS service ID');
  if (!config.emailTemplateId) missing.push('EmailJS template ID');
  return { ready: missing.length === 0, missing };
}

export function emailReady(config) {
  return emailStatus(config).ready;
}

const words = (text) => (text && String(text).trim() ? String(text).trim().split(/\s+/).length : 0);

async function sendEmailJs(config, templateParams) {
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
        user_id: effectivePublicKey(config),
        accessToken: effectivePrivateKey(config),
        template_params: templateParams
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

export async function sendSubmissionEmail(config, session, answers, pdf) {
  const paper = session.paper || {};
  return sendEmailJs(config, {
    to_email: config.evaluatorEmail,
    evaluator_name: config.evaluatorName || '',
    test_type: 'writing',
    candidate_name: session.name,
    candidate_number: session.number || session.studentId || '',
    test_title: paper.testTitle || config.testTitle,
    submitted_at: new Date().toLocaleString('en-GB'),
    batch_name: paper.batchName || '',
    task1_prompt: paper.task1 || '',
    task2_prompt: paper.task2 || '',
    task1_answer: answers[1] || '',
    task2_answer: answers[2] || '',
    task1_words: words(answers[1]),
    task2_words: words(answers[2]),
    pdf_name: pdf.name,
    pdf_url: pdf.url || ''
  });
}

export async function sendReadingSubmissionEmail(config, session, report, reportUrl) {
  const paper = session.paper || {};
  const breakdown = (report.passages || [])
    .map((p) => `${p.label}: ${p.score}/${p.total}`)
    .join(' · ');
  const summaryLines = (report.items || [])
    .map((it) => `Q${it.num}: ${it.studentAnswer || '(blank)'} — ${it.correct ? 'CORRECT' : `WRONG (key: ${it.expected})`}`)
    .join('\n');

  return sendEmailJs(config, {
    to_email: config.evaluatorEmail,
    evaluator_name: config.evaluatorName || '',
    test_type: 'reading',
    candidate_name: session.name,
    candidate_number: session.number || session.studentId || '',
    test_title: report.testTitle || paper.readingTitle || config.testTitle,
    submitted_at: new Date(report.submittedAt || Date.now()).toLocaleString('en-GB'),
    batch_name: paper.batchName || '',
    reading_score: report.score,
    reading_total: report.total,
    reading_band: Number(report.band || 0).toFixed(1),
    reading_breakdown: breakdown,
    report_url: reportUrl || '',
    // Populate existing writing-template variables so older EmailJS templates still show full results.
    pdf_url: reportUrl || '',
    task1_prompt: `Academic Reading Auto-Checked Score: ${report.score}/${report.total} (Estimated Band ${Number(report.band || 0).toFixed(1)})`,
    task1_answer: `${breakdown}\n\n${summaryLines}`,
    task1_words: report.score,
    task2_prompt: '',
    task2_answer: '',
    task2_words: report.total
  });
}

