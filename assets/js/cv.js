/* Builds a printable CV or résumé from the site's content (data/content.json).
   cv.html?doc=resume|cv&tpl=modern|ats|executive|technical|site[&auto=1][&preview=1] */
(function () {
  'use strict';
  const { esc, md, safeUrl, icon, cvConfig, CV_SECTIONS, CV_TEMPLATES, DRAFT_KEY } = window.PF;
  const $ = (s) => document.querySelector(s);
  const q = new URLSearchParams(location.search);
  let C, cfg, docKey, tpl;

  async function load() {
    if (q.has('preview')) {
      try { const d = localStorage.getItem(DRAFT_KEY); if (d) return JSON.parse(d); } catch (e) { }
    }
    const r = await fetch('data/content.json?v=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('Could not load content');
    return r.json();
  }

  const FONTS = {
    modern: ['Inter', 'Inter'], ats: [null, null], executive: ['Source Sans 3', 'Cormorant Garamond'],
    technical: ['IBM Plex Sans', 'JetBrains Mono'], site: null
  };
  const asset = (p) => p ? (/^(https?:|data:|\/)/.test(p) ? p : p) : '';
  const lines = (s) => String(s || '').split('\n').map(x => x.replace(/^[-*]\s*/, '').trim()).filter(Boolean);
  const cut = (s, n) => { s = String(s || '').replace(/[#*_`>]/g, '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s; };
  const onHome = (arr) => (arr || []).filter(i => i.home !== false);
  const take = (arr, n) => (n > 0 ? arr.slice(0, n) : arr);

  /* ---------- Person & contact ---------- */
  function person() {
    const facts = (C.about && C.about.facts) || [];
    const contacts = ((C.contact && C.contact.items) || []).filter(c => c.value);
    if (!contacts.length && C.contact) {
      if (C.contact.email) contacts.push({ icon: 'email', value: C.contact.email, link: 'mailto:' + C.contact.email });
      if (C.contact.phone) contacts.push({ icon: 'phone', value: C.contact.phone });
    }
    const loc = facts.find(f => /location|address|city/i.test(f.label));
    if (loc && !contacts.some(c => c.icon === 'pin')) contacts.push({ icon: 'pin', value: loc.value });
    const site = location.origin + location.pathname.replace(/cv\.html$/, '');
    return {
      name: C.site.name, headline: cfg.headline || C.site.role || '',
      photo: cfg.photo ? asset((C.home && C.home.hero && C.home.hero.image) || '') : '',
      contacts, site: site.replace(/^https?:\/\//, '').replace(/\/$/, ''), siteUrl: site
    };
  }
  const contactList = (p, withIcons) => p.contacts.map(c => `<li>${withIcons ? icon(c.icon || 'website') : ''}<span>${c.link ? `<a href="${esc(safeUrl(c.link))}">${esc(c.value)}</a>` : esc(c.value)}</span></li>`).join('')
    + `<li>${withIcons ? icon('website') : ''}<span><a href="${esc(p.siteUrl)}">${esc(p.site)}</a></span></li>`;

  /* ---------- Sections ---------- */
  const R = {
    summary(s) {
      const a = C.about || {};
      return s.detail === 'full' ? `<div class="prose">${a.summary && a.body && !a.body.includes(a.summary.slice(0, 40)) ? `<p>${esc(a.summary)}</p>` : ''}${md(a.body || a.summary)}</div>` : `<p>${esc(a.summary || cut(a.body, 600))}</p>`;
    },
    stats() {
      const st = (C.home && C.home.stats) || [];
      return st.length ? `<ul class="stats">${st.map(x => `<li><b>${esc(x.value)}</b><span>${esc(x.label)}</span></li>`).join('')}</ul>` : '';
    },
    skills(s, ctx) {
      const groups = ((C.skills && C.skills.groups) || []).map(g => ({ ...g, items: s.detail === 'full' ? (g.items || []) : onHome(g.items) })).filter(g => g.items.length);
      if (!groups.length) return '';
      const bars = s.detail === 'full' && (tpl === 'technical' || ctx === 'aside');
      return groups.map(g => `<div class="skill-group"><h4>${esc(g.name)}${g.years ? ` <small>${esc(g.years)}</small>` : ''}</h4>${bars
        ? `<ul class="bars">${g.items.map(i => `<li><span>${esc(i.name)}</span>${i.level ? `<i style="--w:${Math.min(100, +i.level)}%"></i>` : ''}</li>`).join('')}</ul>`
        : `<p class="skill-list">${g.items.map(i => esc(i.name)).join(' · ')}</p>`}</div>`).join('')
        + ((s.detail === 'full' && (C.skills.tools || []).length) ? `<div class="skill-group"><h4>Tools</h4><p class="skill-list">${C.skills.tools.map(esc).join(' · ')}</p></div>` : '');
    },
    experience(s) {
      const items = take((C.experience && C.experience.items) || [], s.limit);
      return items.map(e => `<article class="entry">
        <header><div><h3>${esc(e.role)}</h3><p class="org">${esc([e.company, e.location].filter(Boolean).join(' · '))}</p></div><span class="when">${esc([e.start, e.end].filter(Boolean).join(' – '))}</span></header>
        ${s.detail === 'full'
          ? `${e.keyRole ? `<p class="lead">${esc(e.keyRole)}</p>` : ''}${e.description ? `<div class="prose">${md(e.description)}</div>` : ''}`
          : (() => { const b = lines(e.brief || e.keyRole || e.description).slice(0, 3); return b.length > 1 ? `<ul>${b.map(x => `<li>${esc(cut(x, 220))}</li>`).join('')}</ul>` : `<p>${esc(cut(b[0] || '', 260))}</p>`; })()}
        ${(e.tags || []).length ? `<p class="tags">${e.tags.map(esc).join(' · ')}</p>` : ''}
      </article>`).join('');
    },
    projects(s) {
      let items = (C.portfolio && C.portfolio.items) || [];
      if (s.detail !== 'full') items = onHome(items);
      return take(items, s.limit).map(w => `<article class="entry">
        <header><div><h3>${esc(w.title)}${w.category ? ` <small>· ${esc(w.category)}</small>` : ''}</h3></div>${w.liveUrl ? `<a class="when" href="${esc(safeUrl(w.liveUrl))}">${esc(w.liveUrl.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a>` : ''}</header>
        ${s.detail === 'full' && w.description ? `<div class="prose">${md(w.description)}</div>` : `<p>${esc(w.summary || cut(w.description, 220))}</p>`}
        ${(w.tags || []).length ? `<p class="tags">${w.tags.map(esc).join(' · ')}</p>` : ''}
      </article>`).join('');
    },
    education(s) {
      let items = (C.education && C.education.items) || [];
      if (s.detail !== 'full') { const h = onHome(items); if (h.length) items = h; }
      return take(items, s.limit).map(e => `<article class="entry compact">
        <header><div><h3>${esc(e.degree)}</h3><p class="org">${esc([e.school, e.dept].filter(Boolean).join(' · '))}</p></div><span class="when">${esc(e.duration || e.year || '')}</span></header>
        ${s.detail === 'full' && e.description ? `<div class="prose">${md(e.description)}</div>` : ''}
      </article>`).join('');
    },
    services(s) {
      const items = take((C.services && C.services.items) || [], s.limit);
      return `<ul class="two-col">${items.map(i => `<li><b>${esc(i.title)}</b>${i.brief ? ` — ${esc(cut(i.brief, s.detail === 'full' ? 220 : 110))}` : ''}</li>`).join('')}</ul>`;
    },
    strengths(s) {
      const items = take(onHome((C.testimonials && C.testimonials.items) || []), s.limit);
      return items.map(t => `<blockquote><p>“${esc(t.quote)}”</p><cite>${esc([t.name, t.role].filter(Boolean).join(', '))}</cite></blockquote>`).join('');
    },
    details() {
      const f = ((C.about && C.about.facts) || []).filter(x => !/location|address|phone|email/i.test(x.label));
      return f.length ? `<dl class="facts">${f.map(x => `<div><dt>${esc(x.label)}</dt><dd>${esc(x.value)}</dd></div>`).join('')}</dl>` : '';
    }
  };
  const block = (s, ctx) => {
    const body = R[s.key] ? R[s.key](s, ctx) : '';
    return body ? `<section class="blk blk-${s.key}"><h2>${esc(s.title || CV_SECTIONS[s.key] || s.key)}</h2>${body}</section>` : '';
  };

  /* ---------- Templates ---------- */
  function render() {
    const d = cfg[docKey], p = person();
    const secs = (d.sections || []).filter(s => s.visible !== false && R[s.key]);
    const docName = docKey === 'cv' ? 'Curriculum Vitae' : 'Résumé';
    document.title = `${p.name} - ${docKey === 'cv' ? 'CV' : 'Resume'}`;
    const sheet = $('#sheet');
    sheet.className = `sheet tpl-${tpl} doc-${docKey}`;
    document.documentElement.className = 'root-' + tpl;
    const head = (withPhoto) => `<header class="top">
        ${withPhoto && p.photo ? `<img class="photo" src="${esc(p.photo)}" alt="">` : ''}
        <div class="id"><h1>${esc(p.name)}</h1><p class="headline">${esc(p.headline)}</p>${tpl !== 'modern' ? `<ul class="contacts">${contactList(p, tpl !== 'ats')}</ul>` : ''}</div>
        ${tpl === 'executive' || tpl === 'site' ? `<span class="doc-name">${docName}</span>` : ''}
      </header>`;
    let html;
    if (tpl === 'modern') {
      const side = ['skills', 'details', 'stats'];
      html = `<div class="cols"><aside>
          ${p.photo ? `<img class="photo" src="${esc(p.photo)}" alt="">` : ''}
          <section class="blk"><h2>Contact</h2><ul class="contacts">${contactList(p, true)}</ul></section>
          ${secs.filter(s => side.includes(s.key)).map(s => block(s, 'aside')).join('')}
        </aside><div class="main">${head(false)}${secs.filter(s => !side.includes(s.key)).map(s => block(s)).join('')}</div></div>`;
    } else {
      html = head(tpl !== 'ats') + `<div class="body">${secs.map(s => block(s)).join('')}</div>`;
    }
    sheet.innerHTML = html + `<footer class="foot">${esc(docName)} of ${esc(p.name)} · generated ${new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })} · ${esc(p.site)}</footer>`;
    applyFonts(); toolbar();
  }

  function applyFonts() {
    const t = (C.site && C.site.theme) || {};
    const root = document.documentElement;
    root.style.setProperty('--c1', t.primary || '#1d4ed8');
    root.style.setProperty('--c2', t.accent || '#0ea5e9');
    let f = FONTS[tpl];
    if (tpl === 'site') f = [t.font || 'Inter', t.headingFont || t.font || 'Inter'];
    if (f && f[0]) {
      const fams = [...new Set(f)].map(x => 'family=' + x.replace(/ /g, '+') + ':ital,wght@0,400;0,500;0,600;0,700;1,400').join('&');
      $('#font-link').href = 'https://fonts.googleapis.com/css2?' + fams + '&display=swap';
      root.style.setProperty('--f-body', `"${f[0]}", system-ui, sans-serif`);
      root.style.setProperty('--f-head', `"${f[1]}", "${f[0]}", Georgia, serif`);
    } else {
      $('#font-link').removeAttribute('href');
      root.style.setProperty('--f-body', 'Arial, Helvetica, sans-serif');
      root.style.setProperty('--f-head', 'Arial, Helvetica, sans-serif');
    }
  }

  function toolbar() {
    const both = cfg.resume.enabled && cfg.cv.enabled;
    const canPick = cfg.visitorChoice || q.has('preview');
    $('#toolbar').innerHTML = `
      <a href="./" class="tb-back">← Website</a>
      ${both ? `<div class="seg">${['resume', 'cv'].map(k => `<button data-doc="${k}" class="${k === docKey ? 'on' : ''}">${k === 'cv' ? 'Full CV' : 'Résumé'}</button>`).join('')}</div>` : ''}
      ${canPick ? `<label>Design <select id="tpl">${Object.entries(CV_TEMPLATES).map(([k, v]) => `<option value="${k}"${k === tpl ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></label>` : ''}
      <button class="tb-dl" id="dl">${icon('download')} Download PDF</button>`;
    $('#dl').onclick = printNow;
    const sel = $('#tpl'); if (sel) sel.onchange = () => { tpl = sel.value; update(); };
    document.querySelectorAll('[data-doc]').forEach(b => b.onclick = () => { docKey = b.dataset.doc; if (!canPick) tpl = cfg[docKey].template; update(); });
  }
  function update() {
    q.set('doc', docKey); q.set('tpl', tpl); q.delete('auto');
    history.replaceState(null, '', '?' + q.toString());
    render();
  }
  async function printNow() {
    $('#hint').hidden = false;
    try { await document.fonts.ready; } catch (e) { }
    await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
    window.print();
  }

  load().then(data => {
    C = data; cfg = cvConfig(C);
    docKey = q.get('doc') === 'cv' ? 'cv' : 'resume';
    if (!cfg[docKey].enabled) docKey = docKey === 'cv' ? 'resume' : 'cv';
    const want = q.get('tpl');
    tpl = (want && CV_TEMPLATES[want] && (cfg.visitorChoice || q.has('preview'))) ? want : cfg[docKey].template;
    if (!CV_TEMPLATES[tpl]) tpl = 'modern';
    render();
    if (q.get('auto') === '1') setTimeout(printNow, 700);
  }).catch(err => { $('#sheet').innerHTML = `<p style="padding:2rem">${esc(err.message)}</p>`; });
})();
