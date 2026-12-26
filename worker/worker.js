/*
 * Sign-in & notification helper for all three sites (Cloudflare Worker).
 *
 * Every site has its own allowed list, kept in that site's data/content.json.
 * This helper reads that list from GitHub on every request, so being allowed on
 * one site gives no access to the others.
 *
 * Routes (<site> is one of the names in SITES below)
 *   POST /                          {code} -> GitHub OAuth code exchange ("Sign in with GitHub")
 *   GET  /sites/<site>/content      Google-signed-in editors of that site read its latest content.json
 *   POST /sites/<site>/publish      Google-signed-in editors of that site publish to it
 *   POST /sites/<site>/cv-download  Visitor downloaded the CV/résumé -> email to that site's owner
 *   /content, /publish, /cv-download  Older addresses, same as the main portfolio's
 *
 * Settings (Worker → Settings → Variables and Secrets)
 *   GH_CLIENT_ID, GH_CLIENT_SECRET   GitHub OAuth app (for "Sign in with GitHub")
 *   GOOGLE_CLIENT_ID                 Google OAuth client ID (same as in each site's assets/js/common.js)
 *   GH_WRITE_TOKEN   (secret)        Fine-grained GitHub token: the three repositories below, Contents read & write
 *   RESEND_API_KEY   (secret)        From resend.com (free) – sends the download emails
 *   NOTIFY_EMAIL                     Where the main portfolio's download emails go
 *   NOTIFY_EMAIL_MANNAN (optional)   Where Shahriar Mannan's download emails go
 *   MAIL_FROM        (optional)      Default: Portfolio <onboarding@resend.dev>
 *   ALLOWED_ORIGINS  (optional)      Comma separated. Default below.
 */
const MAIN = 'engr-shahriar.github.io';
// `sections` lists what each tick box in the editor covers, when it isn't simply the part with the same name.
const PORTFOLIO_SECTIONS = { cv: ['cv', 'site.resumeUrl'], nav: ['nav', 'site.navMode'] };
const SITES = {
  [MAIN]: { owner: 'engr-shahriar', repo: 'engr-shahriar.github.io', branch: 'claude1', notify: 'NOTIFY_EMAIL', sections: PORTFOLIO_SECTIONS },
  ShahriarMannan: { owner: 'engr-shahriar', repo: 'ShahriarMannan', branch: 'main', notify: 'NOTIFY_EMAIL_MANNAN', sections: PORTFOLIO_SECTIONS },
  shahriars: { owner: 'engr-shahriar', repo: 'shahriars', branch: 'main', sections: { page: ['blocks'], people: ['people'], look: ['site'] } }
};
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
      const m = path.match(/^(?:\/sites\/([^/]+))?\/(content|publish|cv-download)$/);
      if (m) {
        const id = m[1] || MAIN;
        if (!Object.hasOwn(SITES, id)) fail('Unknown site', 404);
        const site = SITES[id], route = request.method + ' ' + m[2];
        if (route === 'GET content') return json((await allowedPerson(request, env, site)).current);
        if (route === 'POST publish') return json(await publish(request, env, site));
        if (route === 'POST cv-download' && site.notify) return json(await cvDownload(request, env, site));
        return json({ error: 'Not found' }, 404);
      }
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

// The person must be on the allowed list of this very site, as it is on GitHub right now.
async function allowedPerson(request, env, site) {
  const email = await googleUser(request, env);
  const current = await readContent(env, site);
  const users = (current.access && current.access.users) || [];
  const me = users.find(u => u.provider === 'google' && String(u.login || '').trim().toLowerCase() === email);
  if (!me) fail(email + ' is not allowed to edit this site.', 403);
  return { me, current };
}

/* ---------- GitHub repository helpers ---------- */
const gh = (env, site, method, url, body) => fetch(`https://api.github.com/repos/${site.owner}/${site.repo}${url}`, {
  method, headers: { Authorization: 'Bearer ' + env.GH_WRITE_TOKEN, Accept: 'application/vnd.github+json', 'User-Agent': 'portfolio-helper', ...(body ? { 'Content-Type': 'application/json' } : {}) },
  body: body ? JSON.stringify(body) : undefined
}).then(async r => { if (!r.ok) fail('GitHub: ' + ((await r.json().catch(() => ({}))).message || r.status), 502); return r.json(); });

async function readContent(env, site) {
  const r = await fetch(`https://api.github.com/repos/${site.owner}/${site.repo}/contents/data/content.json?ref=${encodeURIComponent(site.branch)}`, {
    headers: { Authorization: 'Bearer ' + env.GH_WRITE_TOKEN, Accept: 'application/vnd.github.raw+json', 'User-Agent': 'portfolio-helper' }
  });
  if (!r.ok) fail(`The sign-in helper could not open the ${site.repo} repository (${r.status}). Check its GH_WRITE_TOKEN.`, 502);
  return r.json();
}

const getAt = (o, path) => path.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
function setAt(o, path, v) {
  const keys = path.split('.'), last = keys.pop();
  for (const k of keys) o = o[k] = o[k] || {};
  if (v === undefined) delete o[last]; else o[last] = v;
}
// Editors: start from what is live and copy over only the parts they are allowed to change.
function keepAllowed(current, next, me, site) {
  const out = JSON.parse(JSON.stringify(current));
  for (const id of me.sections || []) {
    const paths = Object.hasOwn(site.sections, id) ? site.sections[id] : [id];
    for (const p of paths) if (p !== 'access') setAt(out, p, getAt(next, p));
  }
  return out;
}

// All sites share one web address, so an uploaded file must never be able to run code there.
const UPLOAD_NAME = /^assets\/uploads\/[\w\-]+\.(webp|jpg|jpeg|png|gif|svg|pdf)$/i;
function checkUpload(f) {
  if (!f || !UPLOAD_NAME.test(f.path)) fail('This kind of file cannot be uploaded.');
  if (/\.svg$/i.test(f.path)) {
    const text = new TextDecoder().decode(Uint8Array.from(atob(f.base64), c => c.charCodeAt(0)));
    if (/<\s*(?:\w+:)?(script|foreignObject|iframe|animate|set|a|handler)\b|\son\w+\s*=|javascript:|<!ENTITY|\0/i.test(text)) fail('This SVG picture contains code. Please use a PNG or JPG instead.');
  }
}

async function publish(request, env, site) {
  const { me, current } = await allowedPerson(request, env, site);
  const body = await request.json();
  let next;
  try { next = JSON.parse(body.content); } catch (e) { fail('Content is not valid'); }
  if (!next || typeof next !== 'object' || Array.isArray(next)) fail('Content is not valid');
  if (me.role !== 'admin') next = keepAllowed(current, next, me, site);
  if (!((next.access && next.access.users) || []).some(u => u.role === 'admin' && u.login)) fail('At least one admin must stay on the allowed list');
  const files = body.files || [];
  files.forEach(checkUpload);
  const ref = await gh(env, site, 'GET', `/git/ref/heads/${encodeURIComponent(site.branch)}`);
  const head = await gh(env, site, 'GET', `/git/commits/${ref.object.sha}`);
  const tree = [];
  for (const f of files) {
    const b = await gh(env, site, 'POST', '/git/blobs', { content: f.base64, encoding: 'base64' });
    tree.push({ path: f.path, mode: '100644', type: 'blob', sha: b.sha });
  }
  const cb = await gh(env, site, 'POST', '/git/blobs', { content: JSON.stringify(next, null, 2) + '\n', encoding: 'utf-8' });
  tree.push({ path: 'data/content.json', mode: '100644', type: 'blob', sha: cb.sha });
  const t = await gh(env, site, 'POST', '/git/trees', { base_tree: head.tree.sha, tree });
  const c = await gh(env, site, 'POST', '/git/commits', { message: String(body.message || 'Update site content').slice(0, 200), tree: t.sha, parents: [ref.object.sha] });
  await gh(env, site, 'PATCH', `/git/refs/heads/${encodeURIComponent(site.branch)}`, { sha: c.sha });
  return { ok: true, commit: c.sha, content: next };
}

/* ---------- CV download notification ---------- */
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
async function cvDownload(request, env, site) {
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
  const notify = env[site.notify];
  if (!env.RESEND_API_KEY || !notify) return { ok: false, error: 'Email is not set up on the helper' };
  const html = `<h2>${esc(v.document || 'CV')} downloaded by ${esc(name || 'a visitor')}</h2>
    <table cellpadding="6" style="border-collapse:collapse;font:14px Arial">${rows.filter(r => r[1]).map(([k, val]) => `<tr><td style="border-bottom:1px solid #eee;color:#666">${esc(k)}</td><td style="border-bottom:1px solid #eee">${esc(val)}</td></tr>`).join('')}</table>
    ${cf.latitude ? `<p><a href="https://www.google.com/maps?q=${cf.latitude},${cf.longitude}">Approximate location on a map</a></p>` : ''}`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM || 'Portfolio <onboarding@resend.dev>', to: [notify], reply_to: email || undefined,
      subject: `${v.document || 'CV'} downloaded by ${name || 'a visitor'}${cf.country ? ' (' + cf.country + ')' : ''}`, html })
  });
  if (!r.ok) return { ok: false, error: 'Email service: ' + r.status };
  return { ok: true };
}
