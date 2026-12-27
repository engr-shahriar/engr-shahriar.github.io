/* Editor parts shared by all three sites: sign-in settings, and domain & SSL steps. */
(function () {
  'use strict';
  const { SITE, SIGNIN_RULES, SIGNIN_ORIGINAL, esc } = window.PF;
  const $ = (s) => document.querySelector(s);
  let app; // { D(), ME(), api(), toast() } from admin.js

  /* ================= Sign-in settings (data/signin.json) =================
     Kept apart from the site content on purpose. The sign-in helper only ever writes content.json and pictures,
     so people who sign in with Google cannot change these, whatever their role. */
  const SIGNIN_FIELDS = [
    { key: 'githubClientId', label: 'GitHub Client ID', hint: 'From GitHub → Settings → Developer settings → OAuth Apps. In Cloudflare, <code>GH_CLIENT_ID</code> and <code>GH_CLIENT_SECRET</code> must belong to the same app.' },
    { key: 'googleClientId', label: 'Google Client ID', hint: 'From Google Cloud → Credentials. Ends with <code>.apps.googleusercontent.com</code>. In Cloudflare, <code>GOOGLE_CLIENT_ID</code> must be the same.' },
    { key: 'helper', label: 'Cloudflare worker address', hint: 'e.g. <code>https://name.account.workers.dev</code>' }
  ];
  function signInPanel() {
    const me = app.ME(), can = me && me.provider === 'github' && me.role === 'admin';
    return `<div class="field wide" id="x-signin">
      ${can ? '' : '<p class="x-note">To change these, sign in with GitHub. For safety, Google accounts can only view them.</p>'}
      ${SIGNIN_FIELDS.map(f => `<div class="field" style="margin-bottom:.9rem"><label for="x-${f.key}">${esc(f.label)}</label><input type="text" id="x-${f.key}" value="${esc(SITE[f.key])}" autocomplete="off" spellcheck="false"${can ? '' : ' readonly'}><p class="hint">${f.hint}</p></div>`).join('')}
      <p class="hint" style="margin-bottom:.8rem"><b>Change Cloudflare first, then this page.</b> These are saved with their own button, not with 🚀 Publish, and only after the worker passes a test. Never type a client <b>secret</b> here: this page's settings are public.</p>
      <div class="row">
        ${can ? '<button type="button" class="btn primary small" data-x="signin-save">Test and save</button>' : ''}
        <button type="button" class="btn small" data-x="signin-test">Test only</button>
        ${can ? '<button type="button" class="btn small ghost" data-x="signin-reset">Fill in the original values</button>' : ''}
      </div>
      <p id="x-signin-msg" class="hint" role="status"></p></div>`;
  }
  const typed = () => { const v = {}; SIGNIN_FIELDS.forEach(f => { v[f.key] = $('#x-' + f.key).value.trim().replace(f.key === 'helper' ? /\/+$/ : /$^/, ''); }); return v; };
  async function testSignIn(v) {
    for (const f of SIGNIN_FIELDS) if (!SIGNIN_RULES[f.key].test(v[f.key])) throw new Error(`“${f.label}” does not look right. Please check it for missing characters or spaces.`);
    let r, j;
    try { r = await fetch(`${v.helper}/sites/${SITE.id}/content`, { cache: 'no-store' }); j = await r.json(); }
    catch (e) { throw new Error('The worker did not answer. Check its address, and that ALLOWED_ORIGINS in Cloudflare includes ' + location.origin + '.'); }
    if (r.status !== 401) throw new Error('That worker does not know this site. It needs the code from worker/worker.js.');
    j = await fetch(v.helper, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: 'test' }) }).then(x => x.json()).catch(() => ({}));
    // GitHub complains about our made-up code only when the worker's own ID and secret are right.
    if (!/code passed/i.test(j.error || '')) throw new Error('The worker answers, but GitHub refuses its GH_CLIENT_ID or GH_CLIENT_SECRET. Check both in Cloudflare.');
  }
  async function signInAction(save) {
    const msg = $('#x-signin-msg'), v = typed();
    msg.className = 'hint'; msg.textContent = 'Testing…';
    try {
      await testSignIn(v);
      if (save) {
        msg.textContent = 'Saving…';
        const path = '/contents/data/signin.json';
        const old = await app.api('GET', `${path}?ref=${encodeURIComponent(SITE.branch)}&t=${Date.now()}`).catch(() => null);
        await app.api('PUT', path, { message: 'Update sign-in settings from editor', branch: SITE.branch, content: btoa(JSON.stringify(v, null, 2) + '\n'), ...(old && old.sha ? { sha: old.sha } : {}) });
        Object.assign(SITE, v);
      }
      msg.textContent = (save ? '✅ Saved. The sign-in page uses these in about a minute. ' : '✅ The worker answers and its GitHub settings are right. ')
        + 'The two IDs themselves can only be proved by signing in, so try both buttons in a private window.';
    } catch (e) { msg.className = 'hint err-t'; msg.textContent = '❌ ' + (save ? 'Not saved. ' : '') + e.message; }
  }

  /* ================= Domain & SSL ================= */
  const HOSTS = [
    { value: 'github', label: 'GitHub Pages (where it is now)' }, { value: 'nginx', label: 'My own Linux server, Nginx' }, { value: 'apache', label: 'My own Linux server, Apache' },
    { value: 'pfsense', label: 'Behind pfSense with HAProxy' }, { value: 'cpanel', label: 'Web hosting with cPanel' }
  ];
  const ownServer = (h) => h.host === 'nginx' || h.host === 'apache';
  const DOMAIN = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
  const clean = (d) => String(d || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const hosting = () => { const h = (app.D() || {}).hosting || {}; return { host: h.host || 'github', cert: h.cert === 'own' ? 'own' : 'free', www: h.www === true, d: clean(h.domain) }; };
  const cmd = (t) => `<div class="x-code"><button type="button" class="btn small" data-x="copy">Copy</button><pre>${esc(t)}</pre></div>`;
  const li = (title, body) => `<li><b>${title}</b>${body}</li>`;
  const p = (t) => `<p>${t}</p>`;

  function serverSteps(h) {
    const { d } = h, names = h.www ? [d, 'www.' + d] : [d], dir = '/var/www/' + d, ng = h.host === 'nginx', own = h.cert === 'own';
    const conf = ng
      ? `server {\n    listen 80;\n    listen [::]:80;\n${own ? '    listen 443 ssl;\n    listen [::]:443 ssl;\n' : ''}    server_name ${names.join(' ')};\n${own ? `    ssl_certificate     /etc/ssl/${d}/fullchain.pem;\n    ssl_certificate_key /etc/ssl/${d}/private.key;\n    if ($scheme = http) { return 301 https://$host$request_uri; }\n` : ''}    root ${dir};\n    index index.html;\n    error_page 404 /404.html;\n    location ~ /\\.git { deny all; }\n}`
      : `<VirtualHost *:80>\n    ServerName ${d}\n${h.www ? `    ServerAlias www.${d}\n` : ''}${own ? `    Redirect permanent / https://${d}/\n` : `    DocumentRoot ${dir}\n    ErrorDocument 404 /404.html\n    RedirectMatch 404 /\\.git\n`}</VirtualHost>${own ? `\n<VirtualHost *:443>\n    ServerName ${d}\n${h.www ? `    ServerAlias www.${d}\n` : ''}    DocumentRoot ${dir}\n    ErrorDocument 404 /404.html\n    RedirectMatch 404 /\\.git\n    SSLEngine on\n    SSLCertificateFile    /etc/ssl/${d}/fullchain.pem\n    SSLCertificateKeyFile /etc/ssl/${d}/private.key\n</VirtualHost>` : ''}`;
    const file = ng ? `/etc/nginx/sites-available/${d}` : `/etc/apache2/sites-available/${d}.conf`;
    const write = `sudo tee ${file} > /dev/null <<'EOF'\n${conf}\nEOF\n` + (ng ? `sudo ln -sf ${file} /etc/nginx/sites-enabled/\nsudo nginx -t && sudo systemctl reload nginx` : `sudo a2enmod ssl\nsudo a2ensite ${d}\nsudo apache2ctl configtest && sudo systemctl restart apache2`);
    const pkg = ng ? 'nginx' : 'apache2';
    const s = [
      li('Point the domain at your server', p(`At your DNS provider, make an <b>A record</b> for ${names.map(n => `<code>${esc(n)}</code>`).join(' and ')} with your server's public IP. Ports 80 and 443 must reach the server.`)),
      li('Put the site on the server', p('For Ubuntu or Debian. The last line fetches your published changes every 2 minutes, so 🚀 Publish keeps working as it does now.')
        + cmd(`sudo apt update && sudo apt install -y git ${pkg}${own ? '' : ` certbot python3-certbot-${ng ? 'nginx' : 'apache'}`}\nsudo git clone --branch ${SITE.branch} https://github.com/${SITE.owner}/${SITE.repo}.git ${dir}\necho '*/2 * * * * root git -C ${dir} pull -q --ff-only' | sudo tee /etc/cron.d/site-${d.replace(/\./g, '-')}`))
    ];
    if (own) s.push(
      li('Ask for the certificate', p('This makes a private key and a request (CSR) on your server. Send only the <b>request.csr</b> text to the company selling the certificate.')
        + cmd(`sudo mkdir -p /etc/ssl/${d}\nsudo openssl req -new -newkey rsa:2048 -nodes -keyout /etc/ssl/${d}/private.key -out /etc/ssl/${d}/request.csr -subj "/CN=${d}" -addext "subjectAltName=${names.map(n => 'DNS:' + n).join(',')}"\nsudo chmod 600 /etc/ssl/${d}/private.key\nsudo cat /etc/ssl/${d}/request.csr`)),
      li('Save the certificate they send you', p(`Put your certificate first and their intermediate (CA bundle) after it, in one file: <code>/etc/ssl/${esc(d)}/fullchain.pem</code>. Leave the private key where it is.`) + cmd(`sudo nano /etc/ssl/${d}/fullchain.pem`)),
      li('Turn on the site with SSL', cmd(write) + p('Bought certificates do not renew themselves. Set a reminder before the expiry date.')));
    else s.push(
      li('Turn on the site', cmd(write.replace('sudo a2enmod ssl\n', ''))),
      li('Get the free SSL certificate', p('Let\'s Encrypt asks for your email, then installs the certificate and sends visitors to https. It renews by itself. The second line checks that.')
        + cmd(`sudo certbot --${pkg === 'nginx' ? 'nginx' : 'apache'} --redirect ${names.map(n => '-d ' + n).join(' ')}\nsudo certbot renew --dry-run`)));
    return s;
  }
  function steps() {
    const h = hosting(), { d } = h;
    if (!d) return '<p class="hint">Type the domain above to see your steps.</p>';
    if (!DOMAIN.test(d)) return '<p class="hint err-t">That does not look like a domain. Type it like <b>example.com</b> or <b>me.example.com</b>.</p>';
    const D = esc(d); let s;
    if (h.host === 'github') s = [
      li('Point the domain at GitHub', p(`At your DNS provider: for a name like <code>me.example.com</code>, make a <b>CNAME</b> record to <code>${esc(SITE.owner)}.github.io</code>. For a bare domain like <code>example.com</code>, make four <b>A records</b>: 185.199.108.153, 185.199.109.153, 185.199.110.153 and 185.199.111.153. If you use Cloudflare, set them to “DNS only” (grey cloud) until the certificate is ready.`)),
      li('Tell GitHub', p(`Open <a href="https://github.com/${esc(SITE.owner)}/${esc(SITE.repo)}/settings/pages" target="_blank" rel="noopener">this site's Pages settings</a>, type <code>${D}</code> under <b>Custom domain</b> and save.`)),
      li('Turn on SSL', p('GitHub gets a free certificate and renews it for you. When it is ready (up to a day), tick <b>Enforce HTTPS</b> on the same page.'))];
    else if (h.host === 'cpanel') s = [
      li('Point the domain at your hosting', p(`Use the nameservers or IP address your hosting company gives you, and add <code>${D}</code> in cPanel → <b>Domains</b>.`)),
      li('Put the site there', p(`cPanel → <b>Git Version Control</b> → Create, with this address and branch <code>${esc(SITE.branch)}</code>. The folder must be the domain's document root.`) + cmd(`https://github.com/${SITE.owner}/${SITE.repo}.git`) + p('To bring published changes over by itself, add a job under <b>Cron Jobs</b> that runs <code>git -C /home/USER/FOLDER pull -q --ff-only</code> every few minutes, with your own user and folder names.')),
      li('Turn on SSL', h.cert === 'own' ? p('cPanel → <b>SSL/TLS</b> → generate a CSR, send it to the certificate company, then paste the certificate they return under <b>Manage SSL sites</b>.') : p('cPanel → <b>SSL/TLS Status</b> → tick the domain → <b>Run AutoSSL</b>. It is free and renews by itself. Then turn on <b>Force HTTPS Redirect</b> under Domains.'))];
    else if (h.host === 'pfsense') s = [
      li('Point the domain at your public IP', p(`Make an <b>A record</b> for <code>${D}</code>${h.www ? ` and <code>www.${D}</code>` : ''}. With a changing IP, use pfSense → Services → Dynamic DNS.`)),
      li('Run the site on the inside server', p('Choose “My own Linux server, Nginx” above, follow only its steps for putting the site on the server and turning it on, then come back here. pfSense handles the certificate, so skip the SSL step there.')),
      li('Get the certificate on pfSense', h.cert === 'own' ? p('System → <b>Certificates</b> → Add → create a signing request, send it to the certificate company, then complete it with the certificate they return.') : p(`Services → <b>ACME</b> → Certificates → Add. Domain SAN list: <code>${D}</code>${h.www ? ` and <code>www.${D}</code>` : ''}. If your DNS is at Cloudflare, use the method <b>DNS-Cloudflare</b> with an API token, so no port needs opening. Press Issue, and tick <b>Cron entry</b> under General settings so that it renews.`)),
      li('Use it in HAProxy', p(`Backend: your server's inside IP and port 80. Frontend: WAN address, port 443, <b>SSL Offloading</b> ticked, with this certificate and an access rule “Host matches <code>${D}</code>”. Add a second frontend on port 80 that redirects to https.`))];
    else s = serverSteps(h);
    s.push(li('Keep the editor working on the new address', `<ul>
      <li><b>Cloudflare:</b> set <code>ALLOWED_ORIGINS</code> on the worker to <code>https://engr-shahriar.github.io,https://${D}</code>. Keep any other address that is already in it.</li>
      <li><b>Google sign-in:</b> add <code>https://${D}</code> to Authorized JavaScript origins in Google Cloud.</li>
      <li><b>GitHub sign-in:</b> a GitHub app accepts one address only. For a new domain, make another OAuth app with the callback <code>https://${D}/</code> and its own worker, then enter both under 🔐 Editor access. Google and access-token sign-in work without this.</li></ul>`));
    return `<ol class="x-steps">${s.join('')}</ol>`;
  }
  async function checkSsl() {
    const h = hosting(), out = $('#x-ssl-msg'); out.className = 'hint';
    if (!DOMAIN.test(h.d)) { out.className = 'hint err-t'; out.textContent = 'Type the domain first.'; return; }
    out.textContent = 'Checking…';
    try {
      await fetch(`https://${h.d}/?ssl-check=${Date.now()}`, { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(12000) });
      out.textContent = `✅ https://${h.d} opens with a certificate that your browser trusts.`;
    } catch (e) { out.className = 'hint err-t'; out.textContent = `❌ https://${h.d} did not open securely. Either the domain does not reach the server yet, or the certificate is missing, expired or for another name.`; }
  }
  const SSL_SECTION = {
    id: 'hosting', icon: '🔒', label: 'Domain & SSL', adminOnly: true,
    desc: 'For using your own domain, or moving this site to another server. Choose where it will run and follow the steps written for it.',
    panels: [
      { title: 'Where this site will run', path: ['hosting'], help: 'Saved for this site only. Nothing here changes a server by itself: a web page cannot install a certificate, so the steps below do it.', fields: [
        { key: 'domain', label: 'Domain', type: 'text', hint: 'e.g. example.com' },
        { key: 'host', label: 'Server', type: 'select', rerender: true, options: HOSTS, def: 'github' },
        { key: 'cert', label: 'SSL certificate', type: 'select', rerender: true, def: 'free', options: [{ value: 'free', label: 'Free, renews by itself' }, { value: 'own', label: 'One I buy from a company' }], showIf: (i) => (i.host || 'github') !== 'github' },
        { key: 'www', label: 'Also use www.', type: 'toggle', rerender: true, showIf: (i) => ownServer(i) || i.host === 'pfsense' }
      ] },
      { title: 'Your steps', path: ['hosting'], fields: [{ type: 'html', render: () => `<div class="field wide"><p class="x-note">🔑 A certificate's <b>private key</b> must stay on the server. Never upload it here or to GitHub: everything in this site's repository is public.</p><div id="x-steps">${steps()}</div></div>` }] },
      { title: 'Check SSL', path: ['hosting'], fields: [{ type: 'html', render: () => '<div class="field wide"><button type="button" class="btn small" data-x="ssl">Check this domain now</button><p id="x-ssl-msg" class="hint" role="status"></p></div>' }] }
    ]
  };

  document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.path === '["hosting","domain"]') $('#x-steps').innerHTML = steps(); });
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-x]'); if (!b) return;
    const x = b.dataset.x;
    if (x === 'copy') { try { await navigator.clipboard.writeText(b.nextElementSibling.textContent); app.toast('Copied.', 'ok'); } catch (err) { app.toast('Could not copy. Select the text and copy it.', 'warn'); } return; }
    if (x === 'signin-reset') { SIGNIN_FIELDS.forEach(f => { $('#x-' + f.key).value = SIGNIN_ORIGINAL[f.key]; }); $('#x-signin-msg').textContent = 'Press “Test and save” to use them.'; return; }
    b.disabled = true;
    try { if (x === 'ssl') await checkSsl(); else await signInAction(x === 'signin-save'); } finally { b.disabled = false; }
  });

  /* ================= YouTube videos ================= */
  const videoStatus = (v) => {
    if (!String(v || '').trim()) return '';
    const yt = PF.youtube(v);
    if (!yt) return '<p class="yt-bad">⚠ This is not a link to a YouTube video, so visitors will not see it. Open the video on YouTube, press Share, and copy the link.</p>';
    return `<div class="yt-ok"><img src="https://i.ytimg.com/vi/${yt.id}/mqdefault.jpg" alt=""><span>✓ YouTube link recognised${yt.start ? `, starts at ${yt.start} seconds` : ''}. If the picture here is blank or grey, check that the video is not private or deleted.</span></div>`;
  };
  const youtubeField = (P, v, label, hint) => `<div class="field wide">${label}<input type="text" data-yt data-path="${P}" value="${PF.esc(v || '')}" placeholder="https://youtu.be/…">${hint}<div class="yt-status">${videoStatus(v)}</div></div>`;
  document.addEventListener('input', e => {
    if (e.target.dataset.yt === undefined) return;
    const box = e.target.closest('.field').querySelector('.yt-status'), html = videoStatus(e.target.value);
    if (box.dataset.now !== html) { box.dataset.now = html; box.innerHTML = html; }
  });
  const newVideo = () => ({ url: '', title: '', size: 'medium', shape: 'wide', align: 'center', autoplay: false, visible: true });
  const VIDEO_FIELDS = [
    { key: 'url', label: 'YouTube link', type: 'youtube', hint: 'Public and <b>unlisted</b> videos work. Private videos do not play for visitors.' },
    { key: 'size', label: 'Size on the page', type: 'select', rerender: true, def: 'medium', options: [{ value: 'small', label: 'Small (360 px wide)' }, { value: 'medium', label: 'Medium (560 px wide)' }, { value: 'large', label: 'Large (800 px wide)' }, { value: 'full', label: 'Full width of the page' }, { value: 'custom', label: 'My own width…' }], hint: 'Shrinks to fit on phones. Visitors can always open it full screen.' },
    { key: 'width', label: 'Width in pixels', type: 'number', min: 200, max: 1920, showIf: (i) => i.size === 'custom', hint: 'From 200 to 1920. The height follows the shape.' },
    { key: 'shape', label: 'Shape', type: 'select', def: 'wide', options: [{ value: 'wide', label: 'Wide 16:9 (normal video)' }, { value: 'tall', label: 'Tall 9:16 (Shorts)' }, { value: 'classic', label: 'Classic 4:3' }, { value: 'square', label: 'Square 1:1' }] },
    { key: 'align', label: 'Position', type: 'select', def: 'center', options: [{ value: 'left', label: 'Left' }, { value: 'center', label: 'Centre' }, { value: 'right', label: 'Right' }] },
    { key: 'title', label: 'Caption under the video (optional)', type: 'text' },
    { key: 'autoplay', label: 'Autoplay', type: 'toggle', hint: 'On: the video starts by itself when the visitor reaches it. Browsers only allow this <b>without sound</b>, so visitors turn the sound on in the player. Off: visitors press play and hear the sound.' }
  ];
  const videoLabel = (v) => v.title || v.url || 'New video';

  window.PFExtras = { newVideo, VIDEO_FIELDS, videoLabel, youtubeField,
    init: (a) => { app = a; }, SSL_SECTION,
    SIGNIN_PANEL: { title: 'Sign-in settings', path: ['access'], fields: [{ type: 'html', render: () => signInPanel() }] }
  };
})();
