/*
 * Sign-in & notification helper for the portfolio site (Cloudflare Worker).
 *
 * Routes
 *   POST /            {code}  -> GitHub OAuth code exchange (used by "Sign in with GitHub")
 *   GET  /content     Google-signed-in editors read the latest content.json
 *   POST /publish     Google-signed-in editors publish (checked against the allowed list again here)
 *   POST /cv-download Visitor downloaded the CV/résumé -> email to you with IP, device, location
 *
 * Settings (Worker → Settings → Variables and Secrets)
 *   GH_CLIENT_ID, GH_CLIENT_SECRET   GitHub OAuth app (for "Sign in with GitHub")
 *   GOOGLE_CLIENT_ID                 Google OAuth client ID (same as in the editor)
 *   GH_WRITE_TOKEN   (secret)        Fine-grained GitHub token: this repo only, Contents read & write
 *   REPO_OWNER, REPO_NAME, REPO_BRANCH   e.g. engr-shahriar / engr-shahriar.github.io / claude1
 *   RESEND_API_KEY   (secret)        From resend.com (free) – sends the download emails
 *   NOTIFY_EMAIL                     Where download emails go (your email)
 *   MAIL_FROM        (optional)      Default: Portfolio <onboarding@resend.dev>
 *   ALLOWED_ORIGINS  (optional)      Comma separated. Default below.
 */
const DEFAULT_ORIGINS = ['https://engr-shahriar.github.io', 'https://engr.shahriar.pro', 'http://localhost:8000'];

export default {
  async fetch(request, env) {
    const allowed = env.ALLOWED_ORIGINS ? env.ALLOWED_ORIGINS.split(',').map(s => s.trim()) : DEFAULT_ORIGINS;
    const origin = request.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : allowed[0],
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Vary': 'Origin'
    };
    const json = (data, status = 200) => Response.json(data, { status, headers: cors });
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    const path = new URL(request.url).pathname.replace(/\/+$/, '') || '/';
    try {
      if (path === '/cv-download' && request.method === 'POST') return json(await cvDownload(request, env));
      if (path === '/content' && request.method === 'GET') {
        await googleUser(request, env);
        const { content } = await readContent(env);
        return json(content);
      }
      if (path === '/publish' && request.method === 'POST') return json(await publish(request, env));
      if ((path === '/' || path === '/oauth') && request.method === 'POST') return json(await githubExchange(request, env));
      return json({ error: 'Not found' }, 404);
    } catch (e) {
      return json({ ok: false, error: e.message || 'Something went wrong' }, e.status || 400);
    }
  }
};

const fail = (msg, status = 400) => { const e = new Error(msg); e.status = status; throw e; };

/* ---------- GitHub sign-in (code -> token) ---------- */
async function githubExchange(request, env) {
  const { code } = await request.json();
  if (!code) fail('Missing code');
  const r = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ client_id: env.GH_CLIENT_ID, client_secret: env.GH_CLIENT_SECRET, code })
  });
  const t = await r.json();
  if (!t.access_token) return { error: t.error_description || t.error || 'Sign-in failed' };
  const u = await (await fetch('https://api.github.com/user', { headers: { Authorization: 'Bearer ' + t.access_token, 'User-Agent': 'portfolio-helper' } })).json();
  return { access_token: t.access_token, login: u.login };
}

/* ---------- Google sign-in check ---------- */
async function googleUser(request, env) {
  const token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) fail('Please sign in', 401);
  const info = await (await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token))).json();
  if (info.error || info.error_description) fail('Google sign-in is not valid. Please sign in again.', 401);
  if (info.aud !== env.GOOGLE_CLIENT_ID) fail('This sign-in was made for another app.', 401);
  if (String(info.email_verified) !== 'true') fail('Google email not verified.', 401);
  if (Number(info.exp) * 1000 < Date.now()) fail('Google sign-in expired. Please sign in again.', 401);
  return info.email.toLowerCase();
}

/* ---------- GitHub repository helpers ---------- */
const gh = (env, method, url, body) => fetch(`https://api.github.com/repos/${env.REPO_OWNER}/${env.REPO_NAME}${url}`, {
  method, headers: { Authorization: 'Bearer ' + env.GH_WRITE_TOKEN, Accept: 'application/vnd.github+json', 'User-Agent': 'portfolio-helper', ...(body ? { 'Content-Type': 'application/json' } : {}) },
  body: body ? JSON.stringify(body) : undefined
}).then(async r => { if (!r.ok) fail('GitHub: ' + ((await r.json().catch(() => ({}))).message || r.status), 502); return r.json(); });

async function readContent(env) {
  const r = await fetch(`https://api.github.com/repos/${env.REPO_OWNER}/${env.REPO_NAME}/contents/data/content.json?ref=${encodeURIComponent(env.REPO_BRANCH || 'main')}`, {
    headers: { Authorization: 'Bearer ' + env.GH_WRITE_TOKEN, Accept: 'application/vnd.github.raw+json', 'User-Agent': 'portfolio-helper' }
  });
  if (!r.ok) fail('Could not read content.json from GitHub (' + r.status + ')', 502);
  return { content: await r.json() };
}

async function publish(request, env) {
  const email = await googleUser(request, env);
  const { content: current } = await readContent(env);
  const users = (current.access && current.access.users) || [];
  const me = users.find(u => u.provider === 'google' && String(u.login || '').toLowerCase() === email);
  if (!me) fail(email + ' is not on the allowed list', 403);
  const body = await request.json();
  let next;
  try { next = JSON.parse(body.content); } catch (e) { fail('Content is not valid'); }
  if (me.role !== 'admin') {
    const may = new Set(me.sections || []);
    const keys = new Set([...Object.keys(current), ...Object.keys(next)]);
    const changed = [...keys].filter(k => JSON.stringify(current[k]) !== JSON.stringify(next[k]));
    const bad = changed.filter(k => !may.has(k) || k === 'access');
    if (bad.length) fail('You may not change: ' + bad.join(', '), 403);
  }
  if (!((next.access && next.access.users) || []).some(u => u.role === 'admin' && u.login)) fail('At least one admin must stay on the allowed list');
  const branch = env.REPO_BRANCH || 'main';
  const ref = await gh(env, 'GET', `/git/ref/heads/${encodeURIComponent(branch)}`);
  const head = await gh(env, 'GET', `/git/commits/${ref.object.sha}`);
  const tree = [];
  for (const f of (body.files || [])) {
    if (!/^assets\/uploads\/[\w.\-]+$/.test(f.path)) fail('Bad file name: ' + f.path);
    const b = await gh(env, 'POST', '/git/blobs', { content: f.base64, encoding: 'base64' });
    tree.push({ path: f.path, mode: '100644', type: 'blob', sha: b.sha });
  }
  const cb = await gh(env, 'POST', '/git/blobs', { content: body.content, encoding: 'utf-8' });
  tree.push({ path: 'data/content.json', mode: '100644', type: 'blob', sha: cb.sha });
  const t = await gh(env, 'POST', '/git/trees', { base_tree: head.tree.sha, tree });
  const c = await gh(env, 'POST', '/git/commits', { message: String(body.message || 'Update site content').slice(0, 200), tree: t.sha, parents: [ref.object.sha] });
  await gh(env, 'PATCH', `/git/refs/heads/${encodeURIComponent(branch)}`, { sha: c.sha });
  return { ok: true, commit: c.sha };
}

/* ---------- CV download notification ---------- */
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
async function cvDownload(request, env) {
  const v = await request.json();
  const clip = (s, n = 300) => String(s || '').slice(0, n);
  const name = clip(v.name, 120), email = clip(v.email, 160);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail('Invalid email');
  const cf = request.cf || {};
  const ip = request.headers.get('CF-Connecting-IP') || '';
  const rows = [
    ['Name', name], ['Email', email], ['Company / purpose', clip(v.company)], ['Document', clip(v.document, 60)], ['Design', clip(v.design, 60)],
    ['IP address', ip], ['Location', [cf.city, cf.region, cf.country].filter(Boolean).join(', ')], ['Postal code', cf.postalCode],
    ['Coordinates', cf.latitude ? `${cf.latitude}, ${cf.longitude}` : ''], ['Network / ISP', cf.asOrganization], ['Time zone (network)', cf.timezone],
    ['Browser', request.headers.get('User-Agent')], ['Time (UTC)', new Date().toISOString()]
  ];
  Object.entries(v.device || {}).forEach(([k, val]) => rows.push(['Device · ' + k, clip(val, 400)]));
  if (!env.RESEND_API_KEY || !env.NOTIFY_EMAIL) return { ok: false, error: 'Email is not set up on the helper' };
  const html = `<h2>${esc(v.document || 'CV')} downloaded by ${esc(name || 'a visitor')}</h2>
    <table cellpadding="6" style="border-collapse:collapse;font:14px Arial">${rows.filter(r => r[1]).map(([k, val]) => `<tr><td style="border-bottom:1px solid #eee;color:#666">${esc(k)}</td><td style="border-bottom:1px solid #eee">${esc(val)}</td></tr>`).join('')}</table>
    ${cf.latitude ? `<p><a href="https://www.google.com/maps?q=${cf.latitude},${cf.longitude}">Approximate location on a map</a></p>` : ''}`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM || 'Portfolio <onboarding@resend.dev>', to: [env.NOTIFY_EMAIL], reply_to: email || undefined,
      subject: `${v.document || 'CV'} downloaded by ${name || 'a visitor'}${cf.country ? ' (' + cf.country + ')' : ''}`, html })
  });
  if (!r.ok) return { ok: false, error: 'Email service: ' + r.status };
  return { ok: true };
}
