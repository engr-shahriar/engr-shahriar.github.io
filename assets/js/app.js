/* Public portfolio site. All text and images come from data/content.json,
   which is edited through the hidden admin panel at /admin/. */
(function () {
  'use strict';
  const { esc, safeUrl, md, slugify, icon } = window.PF;
  const $ = (s, el = document) => el.querySelector(s);
  let C = null; // site content

  const BUILT_IN = ['home', 'about', 'skills', 'experience', 'services', 'portfolio', 'testimonials', 'contact'];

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
    const radius = { none: '4px', medium: '12px', large: '20px' }[t.rounded] || '20px';
    root.style.setProperty('--radius', radius);
    const body = t.font || 'Inter', head = t.headingFont || body;
    root.style.setProperty('--font', `"${body}", system-ui, sans-serif`);
    root.style.setProperty('--font-head', `"${head}", system-ui, sans-serif`);
    const fams = [...new Set([body, head])].map(f => 'family=' + f.replace(/ /g, '+') + ':wght@400;500;600;700;800').join('&');
    $('#font-link').href = 'https://fonts.googleapis.com/css2?' + fams + '&display=swap';

    const saved = localStorage.getItem('pf-theme');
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
    return item.target === 'home' ? '#/' : '#/' + item.target;
  }
  function linkAttrs(href, newTab) {
    const ext = /^https?:/i.test(href) || newTab;
    return `href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}`;
  }
  const btn = (b, cls) => b && b.label ? `<a class="btn ${cls}" ${linkAttrs(safeUrl(b.link) || '#/')}>${esc(b.label)}${cls === 'btn-primary' ? icon('arrow') : ''}</a>` : '';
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
      localStorage.setItem('pf-theme', next);
    };
    $('#burger').onclick = () => {
      const open = document.body.classList.toggle('menu-open');
      $('#burger').setAttribute('aria-expanded', open);
      $('#burger').innerHTML = icon(open ? 'close' : 'menu');
    };
    $('#nav').addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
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
  const head = (title, subtitle, more) => `
    <div class="sec-head reveal">
      <div><h2>${esc(title)}</h2>${subtitle ? `<p class="muted">${esc(subtitle)}</p>` : ''}</div>
      ${more ? `<a class="link-more" href="${more}">View all ${icon('arrow')}</a>` : ''}
    </div>`;
  const lim = (arr, n) => (n && n > 0 ? (arr || []).slice(0, n) : (arr || []));

  const blocks = {
    about(brief, opt) {
      const a = C.about || {};
      return `
        <section class="section"><div class="container">
          ${brief ? head(opt.title || a.title) : ''}
          <div class="about-grid">
            <div class="about-media reveal">${img(a.image, C.site.name, 'ratio-4x5')}</div>
            <div class="about-text reveal">
              <p class="lead">${esc(a.summary || '')}</p>
              ${brief ? '' : `<div class="prose">${md(a.body)}</div>`}
              ${(a.facts || []).length ? `<dl class="facts">${a.facts.map(f => `<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join('')}</dl>` : ''}
              <div class="btn-row">
                ${brief ? `<a class="btn btn-primary" href="#/about">More about me ${icon('arrow')}</a>` : `<a class="btn btn-primary" href="#/contact">Get in touch ${icon('arrow')}</a>`}
                ${C.site.resumeUrl ? `<a class="btn btn-ghost" ${linkAttrs(safeUrl(C.site.resumeUrl), true)}>${icon('download')} Download CV</a>` : ''}
              </div>
            </div>
          </div>
        </div></section>`;
    },
    skills(brief, opt) {
      const s = C.skills || {};
      const groups = lim(s.groups, brief ? opt.limit : 0);
      return `
        <section class="section"><div class="container">
          ${brief ? head(opt.title || s.title, '', '#/skills') : ''}
          <div class="grid grid-3">
            ${groups.map(g => `
              <div class="card reveal">
                <div class="card-icon">${esc(g.icon || '★')}</div>
                <h3>${esc(g.name)}</h3>
                <ul class="bars">${(g.items || []).map(i => `
                  <li><div class="bar-label"><span>${esc(i.name)}</span>${i.level ? `<span class="muted">${+i.level}%</span>` : ''}</div>
                  ${i.level ? `<div class="bar"><span style="--w:${Math.max(0, Math.min(100, +i.level))}%"></span></div>` : ''}</li>`).join('')}
                </ul>
              </div>`).join('')}
          </div>
          ${!brief && (s.tools || []).length ? `<h3 class="sub-title reveal">Tools I use</h3><div class="chips reveal">${s.tools.map(t => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : ''}
        </div></section>`;
    },
    experience(brief, opt) {
      const x = C.experience || {};
      const items = lim(x.items, brief ? opt.limit : 0);
      const timeline = (arr, edu) => `<ol class="timeline">${arr.map(e => `
        <li class="reveal">
          <div class="tl-dot"></div>
          <div class="card tl-card">
            <div class="tl-top">
              ${e.logo ? img(e.logo, e.company || e.school, 'tl-logo') : ''}
              <div><h3>${esc(edu ? e.degree : e.role)}</h3>
              <p class="muted">${esc(edu ? e.school : [e.company, e.location].filter(Boolean).join(' · '))}</p></div>
              <span class="period">${esc([e.start, e.end].filter(Boolean).join(' – '))}</span>
            </div>
            ${e.description ? `<div class="prose small">${md(e.description)}</div>` : ''}
            ${(e.tags || []).length ? `<div class="chips">${e.tags.map(t => `<span class="chip sm">${esc(t)}</span>`).join('')}</div>` : ''}
          </div>
        </li>`).join('')}</ol>`;
      return `
        <section class="section"><div class="container">
          ${brief ? head(opt.title || x.title, '', '#/experience') : ''}
          ${timeline(items)}
          ${!brief && (x.education || []).length ? `<h2 class="sub-title reveal">${esc(x.educationTitle || 'Education')}</h2>${timeline(x.education, true)}` : ''}
        </div></section>`;
    },
    services(brief, opt) {
      const s = C.services || {};
      const items = lim(s.items, brief ? opt.limit : 0);
      return `
        <section class="section"><div class="container">
          ${brief ? head(opt.title || s.title, '', '#/services') : ''}
          <div class="grid grid-3">${items.map(i => `
            <div class="card service reveal">
              <div class="card-icon">${/^(assets\/|https?:|data:image)/.test(i.icon || '') ? img(i.icon, '') : esc(i.icon || '✦')}</div>
              <h3>${esc(i.title)}</h3>
              <p class="muted">${esc(i.description)}</p>
              ${i.price ? `<p class="price">${esc(i.price)}</p>` : ''}
            </div>`).join('')}
          </div>
        </div></section>`;
    },
    portfolio(brief, opt) {
      const p = C.portfolio || {};
      let items = (p.items || []).map((it, i) => ({ ...it, _i: i }));
      if (brief) {
        const feat = items.filter(i => i.featured);
        items = lim(feat.length ? feat : items, opt.limit);
      }
      const cats = [...new Set((p.items || []).map(i => i.category).filter(Boolean))];
      return `
        <section class="section"><div class="container">
          ${brief ? head(opt.title || p.title, '', '#/portfolio') : ''}
          ${!brief && cats.length > 1 ? `<div class="filters reveal" id="filters"><button class="chip active" data-f="*">All</button>${cats.map(c => `<button class="chip" data-f="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
          <div class="grid grid-3" id="works">${items.map(w => `
            <a class="work reveal" href="#/work/${w._i}-${slugify(w.title)}" data-cat="${esc(w.category || '')}">
              <div class="work-media">${img(w.image, w.title, 'ratio-3x2')}</div>
              <div class="work-body">
                ${w.category ? `<span class="eyebrow">${esc(w.category)}</span>` : ''}
                <h3>${esc(w.title)}</h3>
                <p class="muted">${esc(w.summary || '')}</p>
              </div>
            </a>`).join('')}
          </div>
        </div></section>`;
    },
    testimonials(brief, opt) {
      const t = C.testimonials || {};
      const items = lim(t.items, brief ? opt.limit : 0);
      if (!items.length) return '';
      return `
        <section class="section"><div class="container">
          ${head(opt.title || t.title)}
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
        </div></section>`;
    },
    contact(brief, opt) {
      const c = C.contact || {};
      if (brief) {
        return `
          <section class="section"><div class="container">
            <div class="cta reveal">
              <h2>${esc(opt.title || c.title)}</h2>
              <p>${esc(c.subtitle || '')}</p>
              <div class="btn-row center"><a class="btn btn-light" href="#/contact">Contact me ${icon('arrow')}</a>${c.email ? `<a class="btn btn-outline-light" href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ''}</div>
            </div>
          </div></section>`;
      }
      const info = [
        c.email && ['email', 'Email', `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`],
        c.phone && ['phone', 'Phone', `<a href="tel:${esc(c.phone.replace(/[^+\d]/g, ''))}">${esc(c.phone)}</a>`],
        c.location && ['pin', 'Location', esc(c.location)],
        c.availability && ['clock', 'Response time', esc(c.availability)]
      ].filter(Boolean);
      return `
        <section class="section"><div class="container">
          <div class="contact-grid">
            <div class="reveal">
              ${info.map(([ic, l, v]) => `<div class="info-row"><span class="info-ico">${icon(ic)}</span><div><span class="muted">${l}</span><div>${v}</div></div></div>`).join('')}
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
        </div></section>`;
    }
  };

  /* ---------- Pages ---------- */
  const pageHero = (title, subtitle, image) => `
    <section class="page-hero"><div class="container">
      <h1 class="reveal">${esc(title)}</h1>
      ${subtitle ? `<p class="muted lead reveal">${esc(subtitle)}</p>` : ''}
      ${image ? `<div class="page-hero-img reveal">${img(image, title, 'ratio-21x9')}</div>` : ''}
    </div></section>`;

  function homePage() {
    const h = (C.home && C.home.hero) || {};
    const stats = (C.home && C.home.stats) || [];
    let html = `
      <section class="hero"><div class="container hero-grid">
        <div class="hero-text">
          ${h.badge ? `<span class="badge reveal"><i></i>${esc(h.badge)}</span>` : ''}
          <p class="greeting reveal">${esc(h.greeting || '')}</p>
          <h1 class="reveal"><span class="grad">${esc(h.title || C.site.name)}</span></h1>
          <p class="role reveal">${esc(C.site.role || '')}</p>
          <p class="lead muted reveal">${esc(h.subtitle || '')}</p>
          <div class="btn-row reveal">${btn(h.primaryButton, 'btn-primary')}${btn(h.secondaryButton, 'btn-ghost')}</div>
          <div class="socials reveal">${socialLinks()}</div>
        </div>
        ${h.image ? `<div class="hero-media reveal"><div class="blob"></div>${img(h.image, C.site.name, 'ratio-1x1')}</div>` : ''}
      </div>
      ${stats.length ? `<div class="container"><div class="stats reveal">${stats.map(s => `<div><strong>${esc(s.value)}</strong><span class="muted">${esc(s.label)}</span></div>`).join('')}</div></div>` : ''}
      </section>`;
    for (const sec of (C.home.sections || [])) {
      if (sec.visible === false) continue;
      if (blocks[sec.key]) html += blocks[sec.key](true, sec);
      else if (sec.key && sec.key.startsWith('page:')) {
        const p = (C.pages || []).find(pg => pg.slug === sec.key.slice(5));
        if (p) html += `<section class="section"><div class="container">${head(sec.title || p.title, p.subtitle, '#/p/' + p.slug)}<div class="prose reveal">${md(p.summary || p.body)}</div></div></section>`;
      }
    }
    return html;
  }

  function fullPage(key) {
    const d = C[key] || {};
    return pageHero(d.title || key, d.subtitle) + blocks[key](false, {});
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
          ${w.liveUrl ? `<a class="btn btn-primary" ${linkAttrs(safeUrl(w.liveUrl), true)}>${icon('external')} Live site</a>` : ''}
          ${w.codeUrl ? `<a class="btn btn-ghost" ${linkAttrs(safeUrl(w.codeUrl), true)}>${icon('code')} Source code</a>` : ''}
        </div>
      </div></section>
      <section class="section pt0"><div class="container narrow">
        <div class="work-hero reveal">${img(w.image, w.title, 'ratio-3x2')}</div>
        ${(w.gallery || []).length ? `<div class="gallery">${w.gallery.map(g => img(g && g.src !== undefined ? g.src : g, w.title, 'ratio-3x2 reveal')).join('')}</div>` : ''}
        <div class="prose reveal">${md(w.description)}</div>
        ${(w.tags || []).length ? `<div class="chips reveal">${w.tags.map(t => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : ''}
      </div></section>`;
  }

  function customPage(slug) {
    const p = (C.pages || []).find(pg => pg.slug === slug);
    if (!p) return notFound();
    return pageHero(p.title, p.subtitle, p.image) + `<section class="section pt0"><div class="container narrow"><div class="prose reveal">${md(p.body)}</div></div></section>`;
  }

  const notFound = () => `<section class="page-hero"><div class="container"><h1>Page not found</h1><p class="muted">That page doesn't exist.</p><a class="btn btn-primary" href="#/">Go home</a></div></section>`;

  /* ---------- Router ---------- */
  function route() {
    const path = (location.hash || '#/').slice(1).replace(/^\/?/, '/');
    const parts = path.split('/').filter(Boolean);
    let html;
    if (!parts.length || parts[0] === 'home') html = homePage();
    else if (parts[0] === 'work') html = workPage(parseInt(parts[1], 10));
    else if (parts[0] === 'p') html = customPage(decodeURIComponent(parts[1] || ''));
    else if (BUILT_IN.includes(parts[0]) && blocks[parts[0]]) html = fullPage(parts[0]);
    else html = notFound();

    const main = $('#main');
    main.innerHTML = html;
    window.scrollTo(0, 0);
    // highlight active nav item
    const cur = '#/' + (parts[0] && parts[0] !== 'home' ? (parts[0] === 'work' ? 'portfolio' : parts.slice(0, parts[0] === 'p' ? 2 : 1).join('/')) : '');
    document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('active', a.dataset.route === cur));
    bindPage();
    reveal();
  }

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
        try { C = JSON.parse(e.newValue); const y = scrollY; applyTheme(); renderHeader(); renderFooter(); route(); scrollTo(0, y); } catch (err) { /* ignore */ }
      });
    }
  }).catch(err => {
    $('#main').innerHTML = `<section class="page-hero"><div class="container"><h1>Oops</h1><p class="muted">${esc(err.message)}</p></div></section>`;
  });
})();
