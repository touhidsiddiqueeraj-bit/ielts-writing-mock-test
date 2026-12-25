/* Netlify entry point: one function serves every /api/* route with the same handlers
   the local dev server and Vercel use. */
const routes = {
  config: () => import('../../api/config.js'),
  login: () => import('../../api/login.js'),
  session: () => import('../../api/session.js'),
  start: () => import('../../api/start.js'),
  submit: () => import('../../api/submit.js'),
  file: () => import('../../api/file.js'),
  report: () => import('../../api/report.js'),
  'admin/config': () => import('../../api/admin/config.js'),
  'admin/save': () => import('../../api/admin/save.js'),
  'admin/login': () => import('../../api/admin/login.js'),
  'admin/signup': () => import('../../api/admin/signup.js'),
  'admin/logout': () => import('../../api/admin/logout.js')
};

export const config = { path: '/api/*' };

const json = (status, data) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });

export default async function api(request) {
  const url = new URL(request.url);
  const name = url.pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');
  const load = routes[name];
  if (!load) return json(404, { error: 'Not found' });

  const headers = {};
  for (const [key, value] of request.headers) headers[key.toLowerCase()] = value;
  if (!headers.host) headers.host = url.host;

  // The handlers expect Vercel's req/res pair, where the body arrives as a string.
  const req = { method: request.method, url: request.url, headers, body: await request.text() };

  const out = new Headers();
  let status = 200;
  const res = {
    result: null,
    setHeader(key, value) { out.set(key, String(value)); return res; },
    status(code) { status = code; return res; },
    json(data) {
      out.set('Content-Type', 'application/json; charset=utf-8');
      res.result = new Response(JSON.stringify(data), { status, headers: out });
      return res.result;
    },
    end(data) {
      res.result = new Response(data ?? '', { status, headers: out });
      return res.result;
    }
  };

  try {
    const returned = await (await load()).default(req, res);
    return returned instanceof Response ? returned : res.result || new Response('', { status, headers: out });
  } catch (err) {
    return json(500, { error: err.message });
  }
}
