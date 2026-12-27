/* Public portfolio site. All text and images come from data/content.json,
   which is edited through the hidden admin panel at /admin/. */
(function () {
  'use strict';
  const { esc, safeUrl, md, slugify, icon } = window.PF;
  const $ = (s, el = document) => el.querySelector(s);
  let C = null; // site content

  const BUILT_IN = ['home', 'about', 'skills', 'experience', 'education', 'services', 'portfolio', 'testimonials', 'contact'];

  /* ---------- Loading ---------- */
  async function load() {
    const params = new URLSearchParams(location.search);
    if (params.has('preview')) {
      try {
        const d = localStorage.getItem(window.PF.DRAFT_KEY);
        if (d) { document.documentElement.classList.add('is-preview'); return JSON.parse(d); }
      } catch (e) { /* fall through */ }
    }
    const res = await fetch('data/content.json?v=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) throw new Error('Could not load content (' + res.status + ')');
    return res.json();
  }

  /* ---------- Theme ---------- */
  function applyTheme() {
    const t = (C.site && C.site.theme) || {};
    const root = document.documentElement;
    root.style.setProperty('--primary', t.primary || '#6366f1');
    root.style.setProperty('--accent', t.accent || '#22d3ee');
    root.dataset.preset = t.preset || 'aurora';
    root.dataset.layout = window.PF.LAYOUTS[t.layout] ? t.layout : 'standard';
    root.dataset.hero = window.PF.HEROES[t.hero] ? t.hero : 'split';
    const radius = { none: '4px', medium: '12px', large: '20px' }[t.rounded] || '20px';
    root.style.setProperty('--radius', radius);
    const body = t.font || 'Inter', head = t.headingFont || body;
    root.style.setProperty('--font', `"${body}", system-ui, sans-serif`);
    root.style.setProperty('--font-head', `"${head}", system-ui, sans-serif`);
    const fams = [...new Set([body, head])].map(f => 'family=' + f.replace(/ /g, '+') + ':wght@400;500;600;700;800').join('&');
    $('#font-link').href = 'https://fonts.googleapis.com/css2?' + fams + '&display=swap';

    const saved = localStorage.getItem(window.PF.key('pf-theme'));
    let mode = saved || t.mode || 'dark';
    if (mode === 'auto') mode = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    root.dataset.theme = mode;

    document.title = [C.site.name, C.site.role].filter(Boolean).join(' · ');
    const meta = document.querySelector('meta[name="description"]');
    if (meta && C.site.metaDescription) meta.content = C.site.metaDescription;
    if (C.site.favicon) $('#favicon').href = C.site.favicon;
  }

  /* ---------- Links ---------- */
  function navHref(item) {
    if (item.type === 'link') return safeUrl(item.target);
    if (item.type === 'custom') return '#/p/' + item.target;
    if (item.target === 'home') return '#/';
    // Menu links jump to the section on the home page (like a one-page site) unless set otherwise.
    const sec = homeSectionFor(item.target);
    if ((C.site.navMode || 'scroll') === 'scroll' && sec) return '#/home/' + sec;
    return '#/' + item.target;
  }
  function homeSectionFor(key) {
    const list = ((C.home && C.home.sections) || []).filter(s => s.visible !== false);
    if (list.some(s => s.key === key)) return key;
    if (key === 'education' && list.some(s => s.key === 'experience')) return 'experience'; // education sits inside Experience on the home page
    return '';
  }
  function linkAttrs(href, newTab) {
    const ext = /^https?:/i.test(href) || newTab;
    return `href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}`;
  }
  const btn = (b, cls) => b && b.label ? `<a class="btn ${cls}" ${linkAttrs(safeUrl(b.link) || '#/')}>${esc(b.label)}${cls === 'btn-primary' ? icon('arrow') : ''}</a>` : '';
  // Photo frame picked in the editor. “From the theme” (or nothing) leaves the theme's own frame.
  const hasFrame = (f) => !!f && f !== 'auto' && Object.hasOwn(window.PF.FRAMES, f);
  const framed = (f) => hasFrame(f) ? ' framed' : '';
  const frameAttr = (f, glow) => hasFrame(f) ? ` data-frame="${f}"${glow === false ? ' data-glow="off"' : ''}` : '';
  const img = (src, alt, cls = '') => src ? `<img class="${cls}" src="${esc(safeUrl(src))}" alt="${esc(alt || '')}" loading="lazy">` : '';

  /* ---------- Header & footer ---------- */
  function renderHeader() {
    const s = C.site;
    const logo = s.logo ? `<img src="${esc(safeUrl(s.logo))}" alt="${esc(s.logoText || s.name)}">` : `<span class="logo-mark">${esc((s.logoText || s.name || '?').charAt(0))}</span><span>${esc(s.logoText || s.name)}</span>`;
    const items = (C.nav || []).filter(n => n.visible !== false);
    $('#header').innerHTML = `
      <div class="container nav-wrap">
        <a href="#/" class="logo" aria-label="Home">${logo}</a>
        <nav class="nav" id="nav" aria-label="Main">
          ${items.map(n => `<a ${linkAttrs(navHref(n), n.newTab)} data-route="${esc(navHref(n))}">${esc(n.label)}</a>`).join('')}
        </nav>
        <div class="nav-actions">
          <button class="icon-btn" id="theme-toggle" aria-label="Toggle light/dark mode">${icon('sun', 'i-sun')}${icon('moon', 'i-moon')}</button>
          <button class="icon-btn burger" id="burger" aria-label="Open menu" aria-expanded="false">${icon('menu')}</button>
        </div>
      </div>`;
    $('#theme-toggle').onclick = () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      localStorage.setItem(window.PF.key('pf-theme'), next);
    };
    $('#burger').onclick = () => {
      const open = document.body.classList.toggle('menu-open');
      $('#burger').setAttribute('aria-expanded', open);
      $('#burger').innerHTML = icon(open ? 'close' : 'menu');
    };
    $('#nav').addEventListener('click', e => {
      const a = e.target.closest('a'); if (!a) return;
      closeMenu();
      if (a.getAttribute('href') === location.hash && showingHome) { e.preventDefault(); scrollToSection(location.hash.split('/')[2]); }
    });
  }
  function closeMenu() {
    document.body.classList.remove('menu-open');
    const b = $('#burger'); if (b) { b.setAttribute('aria-expanded', 'false'); b.innerHTML = icon('menu'); }
  }
  const socialLinks = () => (C.site.social || []).filter(s => s.url).map(s =>
    `<a class="social" ${linkAttrs(safeUrl(s.url))} aria-label="${esc(s.network)}" title="${esc(s.network)}">${icon(s.network)}</a>`).join('');

  function renderFooter() {
    const s = C.site;
    $('#footer').innerHTML = `
      <div class="container footer-wrap">
        <div><a href="#/" class="logo small">${esc(s.logoText || s.name)}</a><p class="muted">${esc(s.footerText || '')}</p></div>
        <div class="socials">${socialLinks()}</div>
      </div>
      <div class="container copyright muted">© ${new Date().getFullYear()} ${esc(s.name)}. All rights reserved.</div>`;
  }

  /* ---------- Section blocks (used on both home and full pages) ---------- */
  // Home shows only items with "Show on home" switched on (home !== false), up to the limit.
  const onHome = (arr, n) => {
    const list = (arr || []).map((it, i) => ({ ...it, _i: i })).filter(it => it.home !== false && it.featured !== false);
    return n && n > 0 ? list.slice(0, n) : list;
  };
  const all = (arr) => (arr || []).map((it, i) => ({ ...it, _i: i }));
  const head = (title, subtitle) => `
    <div class="sec-head reveal"><div><h2>${esc(title)}</h2>${subtitle ? `<p class="muted">${esc(subtitle)}</p>` : ''}</div></div>`;
  // Buttons under a home section (editable). Default: one "More details" button to the full page.
  const secButtons = (opt, page) => {
    const list = Array.isArray(opt.buttons) ? opt.buttons : [{ label: 'More details', link: '#/' + page }];
    const html = list.filter(b => b && b.label).map((b, i) => `<a class="btn ${i ? 'btn-ghost' : 'btn-primary'}" ${linkAttrs(safeUrl(b.link) || '#/' + page)}>${esc(b.label)} ${icon('arrow')}</a>`).join('');
    return html ? `<div class="btn-row center sec-btns reveal">${html}</div>` : '';
  };
  const moreLink = (href, label = 'More details') => `<a class="link-more" href="${href}">${esc(label)} ${icon('arrow')}</a>`;
  const wrap = (inner) => `<section class="section"><div class="container">${inner}</div></section>`;
  const briefOf = (it, ...keys) => { for (const k of keys) if (it[k]) return it[k]; return ''; };
  const stripMd = (s) => String(s || '').replace(/^[-*#>\s]+/gm, '').replace(/\*\*|__|\*|`/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\n+/g, ' ').trim();
  const cut = (s, n = 180) => { s = stripMd(s); return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s; };

  const blocks = {
    about(brief, opt) {
      const a = C.about || {};
      return wrap(`
          ${brief ? head(opt.title || a.title, opt.subtitle) : ''}
          <div class="about-grid">
            <div class="about-media reveal${framed(a.frame)}"${frameAttr(a.frame)}>${img(a.image, C.site.name, 'ratio-4x5')}</div>
            <div class="about-text reveal">
              <p class="lead">${esc(a.summary || '')}</p>
              ${brief ? '' : `<div class="prose">${md(a.body)}</div>`}
              ${(a.facts || []).length ? `<dl class="facts">${a.facts.map(f => `<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join('')}</dl>` : ''}
              <div class="btn-row">
                ${brief ? (Array.isArray(opt.buttons) ? opt.buttons : [{ label: 'More details', link: '#/about' }]).filter(b => b.label).map((b, i) => `<a class="btn ${i ? 'btn-ghost' : 'btn-primary'}" ${linkAttrs(safeUrl(b.link))}>${esc(b.label)} ${icon('arrow')}</a>`).join('') : `<a class="btn btn-primary" href="#/contact">Get in touch ${icon('arrow')}</a>`}
                ${cvButton('about')}
              </div>
            </div>
          </div>`);
    },
    skills(brief, opt) {
      const s = C.skills || {};
      let groups = (s.groups || []).map(g => ({ ...g, items: brief ? (g.items || []).filter(i => i.home !== false) : (g.items || []) })).filter(g => !brief || g.items.length);
      if (brief && opt.limit > 0) groups = groups.slice(0, opt.limit);
      return wrap(`
          ${brief ? head(opt.title || s.title, opt.subtitle) : ''}
          <div class="grid grid-3">
            ${groups.map(g => `
              <div class="card reveal">
                <div class="card-top"><div class="card-icon">${esc(g.icon || '★')}</div><div><h3>${esc(g.name)}</h3>${g.years ? `<span class="muted small-t">${esc(g.years)}</span>` : ''}</div></div>
                <ul class="bars">${g.items.map(i => `
                  <li><div class="bar-label"><span>${esc(i.name)}</span>${i.level ? `<span class="muted">${+i.level}%</span>` : ''}</div>
                  ${i.level ? `<div class="bar"><span style="--w:${Math.max(0, Math.min(100, +i.level))}%"></span></div>` : ''}</li>`).join('')}
                </ul>
              </div>`).join('')}
          </div>
          ${!brief && (s.tools || []).length ? `<h3 class="sub-title reveal">Tools I use</h3><div class="chips reveal">${s.tools.map(t => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : ''}
          ${brief ? secButtons(opt, 'skills') : ''}`);
    },
    experience(brief, opt) {
      const x = C.experience || {};
      const items = brief ? onHome(x.items, opt.limit) : all(x.items);
      const edu = brief ? onHome((C.education || {}).items) : [];
      return wrap(`
          ${brief ? head(opt.title || x.title, opt.subtitle) : ''}
          <ol class="timeline">${items.map(e => `
            <li class="reveal" id="item-${e._i}">
              <div class="tl-dot"></div>
              <div class="card tl-card">
                <div class="tl-top">
                  ${e.logo ? img(e.logo, e.company, 'tl-logo') : ''}
                  <div><h3>${esc(e.role)}</h3><p class="muted">${esc([e.company, e.location].filter(Boolean).join(' · '))}</p></div>
                  <span class="period">${esc([e.start, e.end].filter(Boolean).join(' – '))}</span>
                </div>
                ${brief
                  ? `<p class="muted small-t mt">${esc(cut(briefOf(e, 'brief', 'keyRole', 'description')))}</p><div class="card-foot">${moreLink('#/experience/' + e._i)}</div>`
                  : `${e.keyRole ? `<p class="key-role">${esc(e.keyRole)}</p>` : ''}${e.description ? `<div class="prose small">${md(e.description)}</div>` : ''}`}
                ${(e.tags || []).length ? `<div class="chips">${e.tags.map(t => `<span class="chip sm">${esc(t)}</span>`).join('')}</div>` : ''}
              </div>
            </li>`).join('')}</ol>
          ${edu.length ? `<h3 class="sub-title reveal">${esc((C.education || {}).title || 'Education')}</h3><div class="grid grid-3">${edu.map(e => eduCard(e, true)).join('')}</div>` : ''}
          ${brief ? secButtons(opt, 'experience') : ''}`);
    },
    education(brief, opt) {
      const x = C.education || {};
      const items = brief ? onHome(x.items, opt.limit) : all(x.items);
      return wrap(`${brief ? head(opt.title || x.title, opt.subtitle) : ''}<div class="grid grid-3">${items.map(e => eduCard(e, brief)).join('')}</div>${brief ? secButtons(opt, 'education') : ''}`);
    },
    services(brief, opt) {
      const s = C.services || {};
      const items = brief ? onHome(s.items, opt.limit) : all(s.items);
      const ico = (i) => /^(assets\/|https?:|data:image)/.test(i.icon || '') ? img(i.icon, '') : esc(i.icon || '✦');
      return wrap(`
          ${brief ? head(opt.title || s.title, opt.subtitle) : ''}
          <div class="grid grid-3">${items.map(i => `
            <div class="card service reveal" id="item-${i._i}">
              <div class="card-icon">${ico(i)}</div>
              <h3>${esc(i.title)}</h3>
              ${brief
                ? `<p class="muted">${esc(cut(briefOf(i, 'brief', 'description'), 140))}</p><div class="card-foot">${moreLink('#/services/' + i._i, 'View more')}</div>`
                : `${i.brief && !i.description ? `<p class="muted">${esc(i.brief)}</p>` : ''}<div class="prose small checks">${md(i.description || '')}</div>`}
              ${i.price ? `<p class="price">${esc(i.price)}</p>` : ''}
            </div>`).join('')}
          </div>
          ${brief ? secButtons(opt, 'services') : ''}`);
    },
    portfolio(brief, opt) {
      const p = C.portfolio || {};
      const items = brief ? onHome(p.items, opt.limit) : all(p.items);
      const cats = [...new Set((p.items || []).map(i => i.category).filter(Boolean))];
      return wrap(`
          ${brief ? head(opt.title || p.title, opt.subtitle) : ''}
          ${!brief && cats.length > 1 ? `<div class="filters reveal" id="filters"><button class="chip active" data-f="*">All</button>${cats.map(c => `<button class="chip" data-f="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
          <div class="grid grid-3" id="works">${items.map(w => `
            <a class="work reveal" href="#/work/${w._i}-${slugify(w.title)}" data-cat="${esc(w.category || '')}">
              <div class="work-media">${w.image ? img(w.image, w.title, 'ratio-3x2') : `<div class="ratio-3x2 work-ph">${esc((w.title || '?').charAt(0))}</div>`}</div>
              <div class="work-body">
                ${w.category ? `<span class="eyebrow">${esc(w.category)}</span>` : ''}
                <h3>${esc(w.title)}</h3>
                <p class="muted">${esc(w.summary || '')}</p>
                <span class="link-more">More details ${icon('arrow')}</span>
              </div>
            </a>`).join('')}
          </div>
          ${brief ? secButtons(opt, 'portfolio') : ''}`);
    },
    testimonials(brief, opt) {
      const t = C.testimonials || {};
      const items = brief ? onHome(t.items, opt.limit) : all(t.items);
      if (!items.length) return '';
      return wrap(`
          ${head(opt.title || t.title, opt.subtitle || t.subtitle)}
          <div class="grid grid-3">${items.map(q => `
            <figure class="card quote reveal">
              ${icon('quote', 'q-ico')}
              <blockquote>${esc(q.quote)}</blockquote>
              <figcaption>
                ${q.photo ? img(q.photo, q.name, 'avatar') : `<span class="avatar ph">${esc((q.name || '?').charAt(0))}</span>`}
                <div><strong>${esc(q.name)}</strong><span class="muted">${esc(q.role || '')}</span></div>
              </figcaption>
            </figure>`).join('')}
          </div>
          ${brief && Array.isArray(opt.buttons) ? secButtons(opt, 'home') : ''}`);
    },
    cta(brief, opt) {
      const c = C.cta || {};
      if (!c.title) return '';
      return wrap(`
            <div class="cta cta-split reveal">
              <div>
                <h2>${esc(opt.title || c.title)}</h2>
                ${c.subtitle ? `<p>${esc(c.subtitle)}</p>` : ''}
                ${c.button && c.button.label ? `<div class="btn-row"><a class="btn btn-light" ${linkAttrs(safeUrl(c.button.link) || '#/contact')}>${esc(c.button.label)} ${icon('arrow')}</a></div>` : ''}
              </div>
              ${c.image ? `<div class="cta-img">${img(c.image, '')}</div>` : ''}
            </div>`);
    },
    contact(brief, opt) {
      const c = C.contact || {};
      let info = (c.items && c.items.length ? c.items : [
        c.email && { icon: 'email', label: 'Email', value: c.email, link: 'mailto:' + c.email },
        c.phone && { icon: 'phone', label: 'Phone', value: c.phone, link: 'tel:' + c.phone.replace(/[^+\d]/g, '') },
        c.location && { icon: 'pin', label: 'Location', value: c.location }
      ].filter(Boolean)).map((x, i) => ({ ...x, _i: i }));
      if (brief) info = info.filter(x => x.home !== false);
      if (c.availability) info.push({ icon: 'clock', label: 'Response time', value: c.availability });
      return wrap(`
          ${brief ? head(opt.title || c.title, opt.subtitle || c.subtitle) : ''}
          <div class="contact-grid">
            <div class="reveal">
              ${info.map(x => `<div class="info-row"><span class="info-ico">${icon(x.icon || 'website')}</span><div><span class="muted">${esc(x.label)}</span><div>${x.link ? `<a ${linkAttrs(safeUrl(x.link))}>${esc(x.value)}</a>` : esc(x.value)}</div></div></div>`).join('')}
              <div class="socials">${socialLinks()}</div>
            </div>
            ${c.showForm !== false ? `
            <form class="card form reveal" id="contact-form">
              <div class="row2">
                <label>Your name<input name="name" required autocomplete="name"></label>
                <label>Your email<input name="email" type="email" required autocomplete="email"></label>
              </div>
              <label>Subject<input name="subject"></label>
              <label>Message<textarea name="message" rows="6" required></textarea></label>
              <button class="btn btn-primary" type="submit">${icon('send')} Send message</button>
              <p class="form-status" id="form-status" role="status"></p>
            </form>` : ''}
          </div>
          ${brief && Array.isArray(opt.buttons) && opt.buttons.length ? secButtons(opt, 'contact') : ''}`);
    }
  };
  function eduCard(e, brief) {
    return `<div class="card edu reveal" id="item-${e._i}">
      <div class="tl-top">${e.logo ? img(e.logo, e.school, 'tl-logo') : ''}<div><h3>${esc(e.degree)}</h3><p class="muted">${esc(e.school)}</p></div></div>
      <p class="period inline">${esc([e.year, e.duration].filter(Boolean).join(' · '))}</p>
      ${e.dept ? `<p class="key-role">${esc(e.dept)}</p>` : ''}
      ${brief ? `<div class="card-foot">${moreLink('#/education/' + e._i)}</div>` : (e.description ? `<div class="prose small">${md(e.description)}</div>` : '')}
    </div>`;
  }

  /* ---------- Pages ---------- */
  const pageHero = (title, subtitle, image) => `
    <section class="page-hero"><div class="container">
      <h1 class="reveal">${esc(title)}</h1>
      ${subtitle ? `<p class="muted lead reveal">${esc(subtitle)}</p>` : ''}
      ${image ? `<div class="page-hero-img reveal">${img(image, title, 'ratio-21x9')}</div>` : ''}
    </div></section>`;

  // Videos added to a page in the editor, above or below its content.
  const videosAt = (list, place) => list && list.length ? window.PF.videosHTML(list.filter(v => (v.place === 'top') === (place === 'top'))) : '';
  const videoSection = (list, place) => { const v = videosAt(list, place); return v ? `<section class="section pt0"><div class="container reveal">${v}</div></section>` : ''; };

  function homePage() {
    const h = (C.home && C.home.hero) || {};
    const stats = (C.home && C.home.stats) || [];
    const roles = (h.typedRoles || []).filter(Boolean);
    let html = `
      <section class="hero${h.image ? ' has-img' : ''}" id="sec-home">${h.image ? `<div class="hero-bg" style="background-image:url('${esc(safeUrl(h.image).replace(/['()\\\s]/g, c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')))}')"></div>` : ''}<div class="container hero-grid">
        <div class="hero-text">
          ${h.badge ? `<span class="badge reveal"><i></i>${esc(h.badge)}</span>` : ''}
          <p class="greeting reveal">${esc(h.greeting || '')}</p>
          <h1 class="reveal"><span class="grad">${esc(h.title || C.site.name)}</span></h1>
          <p class="role reveal">${roles.length ? `${esc(h.typedPrefix || '')} <span class="typed" data-roles="${esc(JSON.stringify(roles))}">${esc(roles[0])}</span>` : esc(C.site.role || '')}</p>
          <p class="lead muted reveal">${esc(h.subtitle || '')}</p>
          <div class="btn-row reveal">${btn(h.primaryButton, 'btn-primary')}${btn(h.secondaryButton, 'btn-ghost')}${cvButton('hero')}</div>
          <div class="socials reveal">${socialLinks()}</div>
        </div>
        ${h.image ? `<div class="hero-media reveal${framed(h.frame)}"${frameAttr(h.frame, h.frameGlow)}><div class="blob"></div>${img(h.image, C.site.name, 'ratio-1x1')}</div>` : ''}
      </div>
      ${stats.length ? `<div class="container"><div class="stats reveal">${stats.map(s => `<div><strong>${esc(s.value)}</strong><span class="muted">${esc(s.label)}</span></div>`).join('')}</div></div>` : ''}
      </section>`;
    for (const [n, sec] of (C.home.sections || []).entries()) {
      if (sec.visible === false) continue;
      if (sec.key === 'video') {
        const v = (sec.videos || []).length ? window.PF.videosHTML(sec.videos) : '';
        if (v) html += `<div class="home-sec" id="sec-video-${n}" data-sec="video">${wrap(`${sec.title || sec.subtitle ? head(sec.title, sec.subtitle) : ''}<div class="reveal">${v}</div>${(sec.buttons || []).length ? secButtons(sec, 'home') : ''}`)}</div>`;
        continue;
      }
      if (blocks[sec.key]) html += `<div class="home-sec" id="sec-${esc(sec.key)}" data-sec="${esc(sec.key)}">${blocks[sec.key](true, sec)}</div>`;
      else if (sec.key && sec.key.startsWith('page:')) {
        const p = (C.pages || []).find(pg => pg.slug === sec.key.slice(5));
        if (p) html += wrap(`${head(sec.title || p.title, sec.subtitle || p.subtitle)}<div class="prose reveal">${md(p.summary || p.body)}</div>${secButtons(sec, 'p/' + p.slug)}`);
      }
    }
    return html;
  }

  function fullPage(key) {
    const d = C[key] || {};
    return pageHero(d.title || key, d.subtitle) + videoSection(d.videos, 'top') + blocks[key](false, {}) + videoSection(d.videos);
  }

  function workPage(idx) {
    const w = (C.portfolio.items || [])[idx];
    if (!w) return notFound();
    return `
      <section class="page-hero"><div class="container narrow">
        <a class="back reveal" href="#/portfolio">${icon('back')} All projects</a>
        ${w.category ? `<span class="eyebrow reveal">${esc(w.category)}</span>` : ''}
        <h1 class="reveal">${esc(w.title)}</h1>
        <p class="lead muted reveal">${esc(w.summary || '')}</p>
        <div class="btn-row reveal">
          ${w.liveUrl ? `<a class="btn btn-primary" ${linkAttrs(safeUrl(w.liveUrl), true)}>${icon('external')} Visit</a>` : ''}
          ${w.codeUrl ? `<a class="btn btn-ghost" ${linkAttrs(safeUrl(w.codeUrl), true)}>${icon('code')} Source code</a>` : ''}
        </div>
      </div></section>
      <section class="section pt0"><div class="container narrow">
        ${videosAt(w.videos, 'top')}
        ${w.image ? `<div class="work-hero reveal">${img(w.image, w.title, 'ratio-3x2')}</div>` : ''}
        ${(w.gallery || []).length ? `<div class="gallery">${w.gallery.map(g => img(g && g.src !== undefined ? g.src : g, w.title, 'ratio-3x2 reveal')).join('')}</div>` : ''}
        <div class="prose reveal">${md(w.description)}</div>
        ${(w.tags || []).length ? `<div class="chips reveal">${w.tags.map(t => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : ''}
        ${videosAt(w.videos)}
      </div></section>`;
  }

  function customPage(slug) {
    const p = (C.pages || []).find(pg => pg.slug === slug);
    if (!p) return notFound();
    return pageHero(p.title, p.subtitle, p.image) + `<section class="section pt0"><div class="container narrow">${videosAt(p.videos, 'top')}<div class="prose reveal">${md(p.body)}</div>${videosAt(p.videos)}</div></section>`;
  }

  const notFound = () => `<section class="page-hero"><div class="container"><h1>Page not found</h1><p class="muted">That page doesn't exist.</p><a class="btn btn-primary" href="#/">Go home</a></div></section>`;

  /* ---------- Router ---------- */
  let showingHome = false;
  function route() {
    const path = (location.hash || '#/').slice(1).replace(/^\/?/, '/');
    const parts = path.split('/').filter(Boolean);
    const isHome = !parts.length || parts[0] === 'home';
    closeMenu();
    // Jumping between sections of the home page: just scroll, no reload.
    if (isHome && showingHome) { scrollToSection(parts[1]); return; }
    let html;
    if (isHome) html = homePage();
    else if (parts[0] === 'work') html = workPage(parseInt(parts[1], 10));
    else if (parts[0] === 'p') html = customPage(decodeURIComponent(parts[1] || ''));
    else if (BUILT_IN.includes(parts[0]) && blocks[parts[0]]) html = fullPage(parts[0]);
    else html = notFound();

    const main = $('#main');
    main.innerHTML = html;
    window.scrollTo(0, 0);
    showingHome = isHome;
    document.documentElement.classList.toggle('on-home', isHome);
    if (!isHome) { const d = document.getElementById('fp-dots'); if (d) d.remove(); }
    // highlight active nav item
    const cur = '#/' + (parts[0] && parts[0] !== 'home' ? (parts[0] === 'work' ? 'portfolio' : parts.slice(0, parts[0] === 'p' ? 2 : 1).join('/')) : '');
    document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('active', a.dataset.route === cur));
    bindPage();
    if (main.querySelector('.video')) window.PF.startVideos(main);
    reveal();
    typed();
    if (isHome) { spy(); if (parts[1]) setTimeout(() => scrollToSection(parts[1]), 60); return; }
    if (parts[1] && parts[0] !== 'work' && parts[0] !== 'p') {
      const el = document.getElementById('item-' + parseInt(parts[1], 10));
      if (el) { el.classList.add('in', 'flash'); setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150); }
    }
  }

  function scrollToSection(key) {
    const el = document.getElementById('sec-' + (key || 'home'));
    if (!el) return;
    el.querySelectorAll('.reveal').forEach(e => e.classList.add('in'));
    const side = document.documentElement.dataset.layout === 'sidebar' && innerWidth > 900;
    const y = key ? el.getBoundingClientRect().top + scrollY - (side ? 0 : $('#header').offsetHeight) : 0;
    window.scrollTo({ top: y, behavior: 'smooth' });
  }
  // Highlight the menu item of the home section currently on screen.
  let spyIO;
  function spy() {
    if (spyIO) spyIO.disconnect();
    if (!('IntersectionObserver' in window)) return;
    const links = [...document.querySelectorAll('#nav a')];
    const secs = [...document.querySelectorAll('#sec-home, .home-sec')];
    // Full-page layout: little dots on the right to jump between screens.
    let dots = document.getElementById('fp-dots'); if (dots) dots.remove(); dots = null;
    if (document.documentElement.dataset.layout === 'fullpage' && secs.length > 1) {
      const name = (k) => { if (k === 'home') return 'Top'; if (k.startsWith('video-')) return C.home.sections[+k.slice(6)].title || 'Video'; const n = (C.nav || []).find(x => x.target === k); return n ? n.label : k.replace(/^page:/, ''); };
      dots = document.createElement('nav'); dots.id = 'fp-dots'; dots.setAttribute('aria-label', 'Sections');
      dots.innerHTML = secs.map(el => { const k = el.id.slice(4); return `<button type="button" data-k="${esc(k)}" title="${esc(name(k))}" aria-label="${esc(name(k))}"></button>`; }).join('');
      dots.onclick = e => { const b = e.target.closest('button'); if (b) scrollToSection(b.dataset.k === 'home' ? '' : b.dataset.k); };
      document.body.appendChild(dots);
    }
    const mark = (key) => {
      links.forEach(a => a.classList.toggle('active', a.dataset.route === (key === 'home' ? '#/' : '#/home/' + key)));
      if (dots) dots.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === key));
    };
    spyIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) mark(e.target.id.slice(4)); }), { rootMargin: '-45% 0px -50% 0px' });
    secs.forEach(el => spyIO.observe(el));
  }

  let typeTimer;
  function typed() {
    clearTimeout(typeTimer);
    const el = document.querySelector('.typed'); if (!el) return;
    const roles = JSON.parse(el.dataset.roles || '[]');
    if (roles.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let r = 0, n = roles[0].length, del = true;
    const step = () => {
      if (!document.body.contains(el)) return;
      const word = roles[r];
      n += del ? -1 : 1; el.textContent = word.slice(0, n);
      let wait = del ? 35 : 75;
      if (!del && n === word.length) { del = true; wait = 1800; }
      else if (del && n === 0) { del = false; r = (r + 1) % roles.length; wait = 300; }
      typeTimer = setTimeout(step, wait);
    };
    typeTimer = setTimeout(step, 1800);
  }

  /* ---------- CV / résumé download (asks for name + email, then notifies the site owner) ---------- */
  const cvCfg = () => window.PF.cvConfig(C);
  function cvChoices() {
    const c = cvCfg(), out = [];
    if (c.source !== 'file') {
      if (c.resume.enabled) out.push({ value: 'resume', label: c.resume.label });
      if (c.cv.enabled) out.push({ value: 'cv', label: c.cv.label });
    }
    if (c.source !== 'generated' && C.site.resumeUrl) out.push({ value: 'file', label: 'PDF version' });
    return out;
  }
  function cvButton(where) {
    const c = cvCfg();
    if (!c.enabled || !cvChoices().length) return '';
    if ((where === 'hero' && c.showInHero === false) || (where === 'about' && c.showInAbout === false)) return '';
    return `<button type="button" class="btn btn-ghost" data-cv>${icon('download')} ${esc(c.buttonLabel || 'Download CV')}</button>`;
  }
  function openCvDialog() {
    const c = cvCfg(), choices = cvChoices();
    let dlg = document.getElementById('cv-dlg');
    if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'cv-dlg'; dlg.className = 'cv-dlg'; document.body.appendChild(dlg); }
    let saved = {}; try { saved = JSON.parse(localStorage.getItem(window.PF.key('pf-visitor'))) || {}; } catch (e) { }
    const tpls = window.PF.CV_TEMPLATES;
    dlg.innerHTML = `<form method="dialog" class="cv-form" id="cv-form">
      <button type="button" class="cv-x" aria-label="Close" data-close>${icon('close')}</button>
      <h2>${esc(c.buttonLabel || 'Download CV')}</h2>
      <fieldset class="cv-docs">${choices.map((o, i) => `<label class="cv-opt"><input type="radio" name="doc" value="${o.value}"${i === 0 ? ' checked' : ''}><span>${esc(o.label)}</span></label>`).join('')}</fieldset>
      ${c.visitorChoice && c.source !== 'file' ? `<label class="cv-field" id="cv-tpl-wrap">Design<select name="tpl"><option value="">Recommended</option>${Object.entries(tpls).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label>` : ''}
      ${c.requireDetails !== false ? `
      <label class="cv-field">Your name *<input name="name" required autocomplete="name" value="${esc(saved.name || '')}"></label>
      <label class="cv-field">Your email *<input name="email" type="email" required autocomplete="email" value="${esc(saved.email || '')}"></label>
      <label class="cv-field">Company / purpose (optional)<input name="company" value="${esc(saved.company || '')}"></label>
      ${c.notice ? `<p class="cv-notice">${esc(c.notice)}</p>` : ''}` : ''}
      <button class="btn btn-primary" type="submit">${icon('download')} Download</button>
    </form>`;
    const form = dlg.querySelector('form');
    dlg.querySelector('[data-close]').onclick = () => dlg.close();
    const tw = dlg.querySelector('#cv-tpl-wrap');
    const syncTpl = () => { if (tw) tw.hidden = form.doc && form.querySelector('[name=doc]:checked').value === 'file'; };
    form.addEventListener('change', syncTpl); syncTpl();
    form.onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(form), doc = f.get('doc') || 'resume';
      const visitor = { name: (f.get('name') || '').trim(), email: (f.get('email') || '').trim(), company: (f.get('company') || '').trim() };
      try { localStorage.setItem(window.PF.key('pf-visitor'), JSON.stringify(visitor)); } catch (err) { }
      const url = doc === 'file' ? safeUrl(C.site.resumeUrl) : `cv.html?doc=${doc}${f.get('tpl') ? '&tpl=' + f.get('tpl') : ''}&auto=1`;
      notifyDownload({ ...visitor, document: doc === 'file' ? 'PDF file' : (doc === 'cv' ? 'Full CV' : 'Résumé'), design: f.get('tpl') || 'recommended' });
      window.open(url, '_blank', 'noopener');
      dlg.close();
    };
    dlg.showModal();
  }
  function deviceInfo() {
    const n = navigator, s = screen;
    return {
      userAgent: n.userAgent, platform: (n.userAgentData && n.userAgentData.platform) || n.platform || '',
      mobile: (n.userAgentData && n.userAgentData.mobile) || /Mobi|Android|iPhone/i.test(n.userAgent),
      language: n.language, languages: (n.languages || []).join(', '),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, localTime: new Date().toString(),
      screen: `${s.width}×${s.height} @${window.devicePixelRatio || 1}x`, viewport: `${innerWidth}×${innerHeight}`,
      touch: 'ontouchstart' in window, cpuCores: n.hardwareConcurrency || '', memoryGB: n.deviceMemory || '',
      page: location.href, referrer: document.referrer || '(direct)'
    };
  }
  async function notifyDownload(v) {
    if (cvCfg().requireDetails === false && !v.email) v.name = v.name || 'Anonymous visitor';
    const payload = { ...v, site: C.site.name, device: deviceInfo() };
    await window.PF.loadSignIn('');
    const { helper, cvDownload } = window.PF.SITE;
    if (helper) {
      try {
        const r = await fetch(helper + cvDownload, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        if (r.ok) { const j = await r.json().catch(() => ({})); if (j.ok) return; }
      } catch (e) { /* fall back below */ }
    }
    // Fallback: email through the contact form service (no IP / location in this case).
    const ep = C.contact && C.contact.formEndpoint;
    if (!ep) return;
    const fd = new FormData();
    fd.append('_subject', `${v.document} downloaded by ${v.name || 'a visitor'}`);
    fd.append('name', v.name); fd.append('email', v.email); fd.append('company', v.company || '');
    fd.append('document', v.document); fd.append('design', v.design);
    Object.entries(payload.device).forEach(([k, val]) => fd.append('device_' + k, String(val)));
    fd.append('_template', 'table'); fd.append('_captcha', 'false');
    try { await fetch(ep, { method: 'POST', body: fd, keepalive: true, headers: { Accept: 'application/json' } }); } catch (e) { }
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-cv]')) openCvDialog(); });

  function bindPage() {
    const f = $('#filters');
    if (f) f.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      f.querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b));
      document.querySelectorAll('#works .work').forEach(w => { w.hidden = b.dataset.f !== '*' && w.dataset.cat !== b.dataset.f; });
    });
    const form = $('#contact-form');
    if (form) form.addEventListener('submit', async e => {
      e.preventDefault();
      const c = C.contact || {}, st = $('#form-status'), data = new FormData(form);
      if (c.formEndpoint) {
        st.textContent = 'Sending…'; st.className = 'form-status';
        try {
          const r = await fetch(c.formEndpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
          if (!r.ok) throw new Error();
          form.reset(); st.textContent = 'Thanks! Your message was sent.'; st.className = 'form-status ok';
        } catch (err) { st.textContent = 'Sorry, something went wrong. Please email me directly.'; st.className = 'form-status err'; }
      } else {
        const body = `${data.get('message')}\n\n${data.get('name')} <${data.get('email')}>`;
        location.href = `mailto:${c.email}?subject=${encodeURIComponent(data.get('subject') || 'Hello from your website')}&body=${encodeURIComponent(body)}`;
        st.textContent = 'Opening your email app…'; st.className = 'form-status ok';
      }
    });
  }

  let io;
  function reveal() {
    const els = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) { els.forEach(e => e.classList.add('in')); return; }
    if (io) io.disconnect();
    io = new IntersectionObserver(entries => entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -40px 0px' });
    els.forEach(e => io.observe(e));
  }

  window.addEventListener('scroll', () => $('#header').classList.toggle('scrolled', scrollY > 10), { passive: true });

  load().then(data => {
    C = data;
    C.home = C.home || { sections: [] };
    applyTheme(); renderHeader(); renderFooter(); route();
    window.addEventListener('hashchange', route);
    // In preview mode, refresh instantly when the admin panel saves a change.
    if (document.documentElement.classList.contains('is-preview')) {
      window.addEventListener('storage', e => {
        if (e.key !== window.PF.DRAFT_KEY || !e.newValue) return;
        try { C = JSON.parse(e.newValue); const y = scrollY; showingHome = false; applyTheme(); renderHeader(); renderFooter(); route(); scrollTo(0, y); } catch (err) { /* ignore */ }
      });
    }
  }).catch(err => {
    $('#main').innerHTML = `<section class="page-hero"><div class="container"><h1>Oops</h1><p class="muted">${esc(err.message)}</p></div></section>`;
  });
})();
