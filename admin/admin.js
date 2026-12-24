/* Hidden admin panel: edit every part of the site without code.
   Changes are kept as a draft in this browser, previewed live, and
   published to GitHub (which then updates GitHub Pages) in one click. */
(function () {
  'use strict';
  const { esc, slugify, FONTS, SOCIAL_NETWORKS, DRAFT_KEY } = window.PF;
  const $ = (s, el = document) => el.querySelector(s);
  const GH_KEY = 'portfolio-admin-github';
  const BUILT_IN_PAGES = [
    { value: 'home', label: 'Home' }, { value: 'about', label: 'About' }, { value: 'skills', label: 'Skills' },
    { value: 'experience', label: 'Experience' }, { value: 'services', label: 'Services' },
    { value: 'portfolio', label: 'Portfolio' }, { value: 'testimonials', label: 'Testimonials' }, { value: 'contact', label: 'Contact' }
  ];
  const EMOJIS = ['💻', '📱', '🎨', '⚙️', '🗄️', '🚀', '🛒', '🔌', '🛠️', '📈', '🔒', '☁️', '🤖', '✍️', '📷', '🎯', '💡', '⚡', '🌐', '📦', '🧩', '🎓', '💼', '⭐'];

  let D = null;            // the draft content being edited
  let publishedJSON = '';  // content as last loaded/published, to detect changes
  let current = 'start';   // current section
  const open = new Set();  // list items that are expanded

  /* ================= SCHEMA: describes every editable field ================= */
  const img = (ratio, w, h, extra) => ({ type: 'image', ratio, w, h, ...extra });
  const btnGroup = (label) => ({ key: label === 'Main button' ? 'primaryButton' : 'secondaryButton', label, type: 'group', fields: [
    { key: 'label', label: 'Button text', type: 'text' },
    { key: 'link', label: 'Button link', type: 'text', hint: 'A page like <b>#/contact</b>, or a full web address like https://…' }
  ] });
  const titleFields = [
    { key: 'title', label: 'Page title', type: 'text' },
    { key: 'subtitle', label: 'Short line under the title', type: 'text' }
  ];

  const SECTIONS = [
    { id: 'start', group: 'Getting started', icon: '👋', label: 'Start here', custom: renderStart },
    {
      id: 'home', group: 'Pages', icon: '🏠', label: 'Home page',
      desc: 'The first thing visitors see. Choose which short sections appear on it, in what order.',
      panels: [
        { title: 'Top banner (hero)', path: ['home', 'hero'], fields: [
          { key: 'badge', label: 'Small badge text', type: 'text', hint: 'e.g. “Available for new projects”. Leave empty to hide.' },
          { key: 'greeting', label: 'Greeting', type: 'text' },
          { key: 'title', label: 'Big headline (usually your name)', type: 'text' },
          { key: 'subtitle', label: 'Introduction sentence', type: 'textarea', wide: true },
          { key: 'image', label: 'Your photo', ...img('1:1', 800, 800, { hint: 'A square, well-lit headshot works best.' }), wide: true },
          btnGroup('Main button'), btnGroup('Second button')
        ] },
        { title: 'Numbers row', path: ['home'], fields: [
          { key: 'stats', label: '', type: 'list', addLabel: 'Add a number', itemLabel: (i) => [i.value, i.label].filter(Boolean).join(' '), newItem: () => ({ value: '10+', label: 'New stat' }), fields: [
            { key: 'value', label: 'Number', type: 'text', hint: 'e.g. 8+ or 100%' },
            { key: 'label', label: 'Label', type: 'text' }
          ] }
        ] },
        { title: 'Sections shown on the home page', path: ['home'], help: 'Drag order with ↑ ↓. Switch off any section you want to hide. “How many” limits the items shown (0 = all).', fields: [
          { key: 'sections', label: '', type: 'list', addLabel: 'Add a section', noDelete: false,
            itemLabel: (i) => i.title || sectionName(i.key), isHidden: (i) => i.visible === false,
            newItem: () => ({ key: 'about', title: '', visible: true, limit: 3 }), fields: [
              { key: 'key', label: 'Which section', type: 'select', options: homeSectionOptions, rerender: true },
              { key: 'title', label: 'Heading on the home page', type: 'text' },
              { key: 'limit', label: 'How many items to show', type: 'number', min: 0, max: 50 },
              { key: 'visible', label: 'Show this section', type: 'toggle', rerender: true }
            ] }
        ] }
      ]
    },
    {
      id: 'about', group: 'Pages', icon: '🙂', label: 'About',
      panels: [
        { title: 'Page heading', path: ['about'], fields: titleFields },
        { title: 'About content', path: ['about'], fields: [
          { key: 'image', label: 'Photo', ...img('4:5', 1000, 1250, { hint: 'A portrait (taller than wide) photo.' }), wide: true },
          { key: 'summary', label: 'Short summary', type: 'textarea', hint: 'Shown on the home page and at the top of the About page.' },
          { key: 'body', label: 'Full story', type: 'markdown', hint: 'Only shown on the About page.' },
          { key: 'facts', label: 'Quick facts', type: 'list', addLabel: 'Add a fact', itemLabel: (i) => `${i.label || ''}: ${i.value || ''}`, newItem: () => ({ label: 'Label', value: 'Value' }), fields: [
            { key: 'label', label: 'Label', type: 'text' }, { key: 'value', label: 'Value', type: 'text' }
          ] }
        ] }
      ]
    },
    {
      id: 'skills', group: 'Pages', icon: '🧠', label: 'Skills',
      panels: [
        { title: 'Page heading', path: ['skills'], fields: titleFields },
        { title: 'Skill groups', path: ['skills'], fields: [
          { key: 'groups', label: '', type: 'list', addLabel: 'Add a skill group', itemLabel: (i) => `${i.icon || ''} ${i.name || 'Untitled group'}`, newItem: () => ({ name: 'New group', icon: '⭐', items: [] }), fields: [
            { key: 'name', label: 'Group name', type: 'text' },
            { key: 'icon', label: 'Icon', type: 'emoji' },
            { key: 'items', label: 'Skills', type: 'list', addLabel: 'Add a skill', itemLabel: (i) => `${i.name || 'Skill'}${i.level ? ' — ' + i.level + '%' : ''}`, newItem: () => ({ name: 'New skill', level: 80 }), fields: [
              { key: 'name', label: 'Skill', type: 'text' },
              { key: 'level', label: 'Level (0–100)', type: 'range', min: 0, max: 100, hint: 'Set to 0 to hide the bar.' }
            ] }
          ] }
        ] },
        { title: 'Tools', path: ['skills'], fields: [
          { key: 'tools', label: 'Tools you use', type: 'tags', hint: 'Separate with commas, e.g. Git, Figma, VS Code. Shown only on the Skills page.' }
        ] }
      ]
    },
    {
      id: 'experience', group: 'Pages', icon: '💼', label: 'Experience',
      panels: [
        { title: 'Page heading', path: ['experience'], fields: titleFields },
        { title: 'Jobs', path: ['experience'], help: 'Put your most recent job first.', fields: [
          { key: 'items', label: '', type: 'list', addLabel: 'Add a job', itemLabel: (i) => `${i.role || 'Role'} · ${i.company || ''}`, newItem: () => ({ role: 'New role', company: 'Company', location: '', start: '', end: 'Present', logo: '', description: '', tags: [] }), fields: [
            { key: 'role', label: 'Job title', type: 'text' }, { key: 'company', label: 'Company', type: 'text' },
            { key: 'location', label: 'Location', type: 'text' },
            { key: 'start', label: 'Start (e.g. 2021 or Jan 2021)', type: 'text' }, { key: 'end', label: 'End (or “Present”)', type: 'text' },
            { key: 'logo', label: 'Company logo (optional)', ...img('1:1', 200, 200, { contain: true }), wide: true },
            { key: 'description', label: 'What you did', type: 'markdown', wide: true },
            { key: 'tags', label: 'Technologies', type: 'tags', wide: true }
          ] }
        ] },
        { title: 'Education', path: ['experience'], fields: [
          { key: 'educationTitle', label: 'Heading', type: 'text' },
          { key: 'education', label: '', type: 'list', addLabel: 'Add education', itemLabel: (i) => `${i.degree || 'Degree'} · ${i.school || ''}`, newItem: () => ({ degree: 'Degree', school: 'School', start: '', end: '', description: '' }), fields: [
            { key: 'degree', label: 'Degree / course', type: 'text' }, { key: 'school', label: 'School', type: 'text' },
            { key: 'start', label: 'Start', type: 'text' }, { key: 'end', label: 'End', type: 'text' },
            { key: 'description', label: 'Notes (optional)', type: 'markdown', wide: true }
          ] }
        ] }
      ]
    },
    {
      id: 'services', group: 'Pages', icon: '🧰', label: 'Services',
      panels: [
        { title: 'Page heading', path: ['services'], fields: titleFields },
        { title: 'Services', path: ['services'], fields: [
          { key: 'items', label: '', type: 'list', addLabel: 'Add a service', itemLabel: (i) => `${i.icon || ''} ${i.title || 'Service'}`, newItem: () => ({ icon: '✨', title: 'New service', description: '', price: '' }), fields: [
            { key: 'icon', label: 'Icon', type: 'emoji' }, { key: 'title', label: 'Service name', type: 'text' },
            { key: 'description', label: 'Description', type: 'textarea', wide: true },
            { key: 'price', label: 'Price (optional)', type: 'text', hint: 'e.g. “From $500”. Leave empty to hide.' }
          ] }
        ] }
      ]
    },
    {
      id: 'portfolio', group: 'Pages', icon: '🖼️', label: 'Portfolio',
      panels: [
        { title: 'Page heading', path: ['portfolio'], fields: titleFields },
        { title: 'Projects', path: ['portfolio'], help: 'Turn on “Featured” for the projects you want on the home page.', fields: [
          { key: 'items', label: '', type: 'list', addLabel: 'Add a project', itemLabel: (i) => `${i.featured ? '⭐ ' : ''}${i.title || 'Project'}`, newItem: () => ({ title: 'New project', category: '', image: '', summary: '', description: '', tags: [], liveUrl: '', codeUrl: '', featured: false, gallery: [] }), fields: [
            { key: 'title', label: 'Project name', type: 'text' },
            { key: 'category', label: 'Category', type: 'text', hint: 'Used for the filter buttons, e.g. Web App, Website.' },
            { key: 'image', label: 'Cover image', ...img('3:2', 1200, 800, { hint: 'A screenshot or mockup of the project.' }), wide: true },
            { key: 'summary', label: 'One-line summary', type: 'text', wide: true },
            { key: 'description', label: 'Full description', type: 'markdown', wide: true },
            { key: 'tags', label: 'Technologies', type: 'tags' },
            { key: 'featured', label: 'Featured on home page', type: 'toggle', rerender: true },
            { key: 'liveUrl', label: 'Live site link', type: 'url' }, { key: 'codeUrl', label: 'Source code link', type: 'url' },
            { key: 'gallery', label: 'Extra images (optional)', type: 'list', wide: true, addLabel: 'Add an image', itemLabel: (i, n) => `Image ${n + 1}`, newItem: () => ({ src: '' }), fields: [
              { key: 'src', label: 'Image', ...img('3:2', 1200, 800) }
            ] }
          ] }
        ] }
      ]
    },
    {
      id: 'testimonials', group: 'Pages', icon: '💬', label: 'Testimonials',
      desc: 'Quotes from clients. They appear on the home page (turn the section on or off under Home page).',
      panels: [
        { title: 'Testimonials', path: ['testimonials'], fields: [
          { key: 'title', label: 'Heading', type: 'text' },
          { key: 'items', label: '', type: 'list', addLabel: 'Add a testimonial', itemLabel: (i) => i.name || 'Testimonial', newItem: () => ({ quote: '', name: 'Name', role: '', photo: '' }), fields: [
            { key: 'quote', label: 'Quote', type: 'textarea', wide: true },
            { key: 'name', label: 'Name', type: 'text' }, { key: 'role', label: 'Role / company', type: 'text' },
            { key: 'photo', label: 'Photo (optional)', ...img('1:1', 200, 200), wide: true }
          ] }
        ] }
      ]
    },
    {
      id: 'contact', group: 'Pages', icon: '✉️', label: 'Contact',
      panels: [
        { title: 'Page heading', path: ['contact'], fields: titleFields },
        { title: 'Your details', path: ['contact'], fields: [
          { key: 'email', label: 'Email', type: 'email' }, { key: 'phone', label: 'Phone', type: 'text' },
          { key: 'location', label: 'Location', type: 'text' }, { key: 'availability', label: 'Response time note', type: 'text' }
        ] },
        { title: 'Contact form', path: ['contact'], fields: [
          { key: 'showForm', label: 'Show the contact form', type: 'toggle' },
          { key: 'formEndpoint', label: 'Form service address (optional)', type: 'url', wide: true, hint: 'GitHub Pages cannot send email by itself. Create a free form at <b>formspree.io</b> and paste its address here (looks like https://formspree.io/f/abcxyz). If empty, the form opens the visitor\u2019s email app instead.' }
        ] }
      ]
    },
    {
      id: 'pages', group: 'Pages', icon: '📄', label: 'Extra pages',
      desc: 'Create any new page (e.g. Blog, Certificates, Now). After creating one, press “Add to menu” so visitors can find it.',
      panels: [
        { title: 'Your extra pages', path: [], fields: [
          { key: 'pages', label: '', type: 'list', addLabel: 'Create a new page', itemLabel: (i) => i.title || 'Untitled page', newItem: () => ({ title: 'New page', slug: '', subtitle: '', image: '', summary: '', body: '' }), fields: [
            { key: 'title', label: 'Page title', type: 'text' },
            { key: 'slug', label: 'Web address name', type: 'text', hint: 'Letters, numbers and dashes. Leave empty to create it from the title.', format: slugify },
            { key: 'subtitle', label: 'Short line under the title', type: 'text', wide: true },
            { key: 'image', label: 'Wide banner image (optional)', ...img('21:9', 2100, 900), wide: true },
            { key: 'body', label: 'Page content', type: 'markdown', wide: true },
            { key: 'summary', label: 'Short teaser (optional)', type: 'textarea', wide: true, hint: 'Used if you show this page as a section on the home page.' },
            { key: '_menu', type: 'action', label: '➕ Add to menu', run: addPageToMenu },
            { key: '_home', type: 'action', label: '🏠 Show on home page', run: addPageToHome }
          ] }
        ] }
      ]
    },
    {
      id: 'nav', group: 'Site', icon: '🧭', label: 'Menu & links',
      desc: 'The links in the top menu. Reorder with ↑ ↓, hide with the switch, or add links to other websites.',
      panels: [
        { title: 'Menu items', path: [], fields: [
          { key: 'nav', label: '', type: 'list', addLabel: 'Add a menu link', itemLabel: (i) => i.label || 'Link', isHidden: (i) => i.visible === false, newItem: () => ({ label: 'New link', type: 'link', target: 'https://', visible: true, newTab: true }), fields: [
            { key: 'label', label: 'Text in menu', type: 'text' },
            { key: 'type', label: 'Link goes to', type: 'select', rerender: true, options: [{ value: 'page', label: 'A built-in page' }, { value: 'custom', label: 'One of my extra pages' }, { value: 'link', label: 'Another website / file' }] },
            { key: 'target', label: 'Page', type: 'select', options: BUILT_IN_PAGES, showIf: (i) => i.type === 'page' },
            { key: 'target', label: 'Extra page', type: 'select', options: () => (D.pages || []).map(p => ({ value: p.slug, label: p.title })), showIf: (i) => i.type === 'custom', hint: 'Create pages under “Extra pages” first.' },
            { key: 'target', label: 'Web address', type: 'url', showIf: (i) => i.type === 'link' },
            { key: 'newTab', label: 'Open in a new tab', type: 'toggle', showIf: (i) => i.type === 'link' },
            { key: 'visible', label: 'Show in menu', type: 'toggle', rerender: true }
          ] }
        ] }
      ]
    },
    {
      id: 'site', group: 'Site', icon: '🎨', label: 'Look & identity',
      desc: 'Your name, logo, colours and fonts. These apply to every page.',
      panels: [
        { title: 'Identity', path: ['site'], fields: [
          { key: 'name', label: 'Your name', type: 'text' }, { key: 'role', label: 'Your job title', type: 'text' },
          { key: 'logoText', label: 'Logo text', type: 'text', hint: 'Shown when no logo image is uploaded.' },
          { key: 'resumeUrl', label: 'CV / résumé', type: 'file', accept: '.pdf', hint: 'Upload a PDF or paste a link. Adds a “Download CV” button on About.' },
          { key: 'logo', label: 'Logo image (optional)', ...img('free', 400, 100, { contain: true, hint: 'A wide PNG or SVG with a transparent background. Shown 40px tall.' }), wide: true },
          { key: 'favicon', label: 'Browser tab icon', ...img('1:1', 512, 512, { contain: true, hint: 'A simple square icon.' }), wide: true },
          { key: 'metaDescription', label: 'Description for Google', type: 'textarea', wide: true, hint: 'One or two sentences shown in search results.' },
          { key: 'footerText', label: 'Footer text', type: 'text', wide: true }
        ] },
        { title: 'Colours & style', path: ['site', 'theme'], fields: [
          { key: 'primary', label: 'Main colour', type: 'color' }, { key: 'accent', label: 'Accent colour', type: 'color' },
          { key: 'mode', label: 'Default look', type: 'select', options: [{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }, { value: 'auto', label: 'Follow visitor\u2019s device' }], hint: 'Visitors can still switch with the sun/moon button.' },
          { key: 'rounded', label: 'Corners', type: 'select', options: [{ value: 'none', label: 'Square' }, { value: 'medium', label: 'Slightly rounded' }, { value: 'large', label: 'Rounded' }] },
          { key: 'font', label: 'Text font', type: 'select', options: FONTS },
          { key: 'headingFont', label: 'Heading font', type: 'select', options: FONTS }
        ] },
        { title: 'Social links', path: ['site'], fields: [
          { key: 'social', label: '', type: 'list', addLabel: 'Add a social link', itemLabel: (i) => `${i.network || ''} ${i.url ? '· ' + i.url : ''}`, newItem: () => ({ network: 'website', url: 'https://' }), fields: [
            { key: 'network', label: 'Network', type: 'select', options: SOCIAL_NETWORKS },
            { key: 'url', label: 'Link', type: 'text', hint: 'For email use mailto:you@example.com' }
          ] }
        ] }
      ]
    }
  ];

  function sectionName(k) {
    if (k && k.startsWith('page:')) { const p = (D.pages || []).find(x => x.slug === k.slice(5)); return p ? 'Page: ' + p.title : 'Page'; }
    const f = BUILT_IN_PAGES.find(p => p.value === k); return f ? f.label : k;
  }
  function homeSectionOptions() {
    return BUILT_IN_PAGES.filter(p => p.value !== 'home').map(p => ({ value: p.value, label: p.label }))
      .concat((D.pages || []).map(p => ({ value: 'page:' + p.slug, label: 'Extra page: ' + p.title })));
  }
  function ensureSlug(p) { if (!p.slug) p.slug = slugify(p.title); }
  function addPageToMenu(p) {
    ensureSlug(p);
    if ((D.nav || []).some(n => n.type === 'custom' && n.target === p.slug)) return toast('This page is already in the menu.');
    D.nav.push({ label: p.title, type: 'custom', target: p.slug, visible: true });
    changed(true); toast('Added “' + p.title + '” to the menu. Reorder it under Menu & links.', 'ok');
  }
  function addPageToHome(p) {
    ensureSlug(p);
    if ((D.home.sections || []).some(s => s.key === 'page:' + p.slug)) return toast('This page is already on the home page.');
    D.home.sections.push({ key: 'page:' + p.slug, title: p.title, visible: true, limit: 0 });
    changed(true); toast('Added to the home page. Reorder it under Home page.', 'ok');
  }

  /* ================= Helpers ================= */
  const getAt = (o, p) => p.reduce((a, k) => (a == null ? a : a[k]), o);
  function setAt(o, p, v) {
    let cur = o;
    for (let i = 0; i < p.length - 1; i++) {
      if (cur[p[i]] == null || typeof cur[p[i]] !== 'object') cur[p[i]] = typeof p[i + 1] === 'number' ? [] : {};
      cur = cur[p[i]];
    }
    cur[p[p.length - 1]] = v;
  }
  const pkey = (p) => p.join('.');
  const pattr = (p) => esc(JSON.stringify(p));
  function toast(msg, kind = '', ms = 4500) {
    const t = document.createElement('div'); t.className = 'toast ' + kind; t.innerHTML = msg;
    $('#toasts').appendChild(t); setTimeout(() => t.remove(), ms);
  }
  const gh = () => { try { return JSON.parse(localStorage.getItem(GH_KEY)) || {}; } catch (e) { return {}; } };
  const connected = () => { const g = gh(); return !!(g.owner && g.repo && g.token); };

  /* ================= Draft saving ================= */
  let saveTimer;
  function changed(rerender) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveDraft, 300);
    updateStatus();
    if (rerender) renderSection();
  }
  function saveDraft() {
    try {
      const s = JSON.stringify(D);
      if (s === publishedJSON) localStorage.removeItem(DRAFT_KEY);
      else localStorage.setItem(DRAFT_KEY, s);
    } catch (e) {
      toast('Your browser\u2019s draft storage is full (usually because of many new images). Please <b>Publish</b> now to save them.', 'err', 9000);
    }
  }
  const isDirty = () => JSON.stringify(D) !== publishedJSON;

  function updateStatus() {
    const dirty = isDirty();
    const g = gh();
    $('#status').innerHTML = [
      connected() ? `<span class="pill ok">● Connected to ${esc(g.owner)}/${esc(g.repo)}</span>` : `<span class="pill off">○ Not connected</span>`,
      dirty ? `<span class="pill warn">Unpublished changes</span>` : `<span>Everything is published</span>`
    ].join('');
    $('#btn-publish').classList.toggle('pulse', dirty);
  }

  /* ================= Rendering ================= */
  function renderTabs() {
    let html = '', grp = '';
    for (const s of SECTIONS) {
      if (s.group !== grp) { grp = s.group; html += `<div class="tab-group">${esc(grp)}</div>`; }
      html += `<button data-tab="${s.id}" class="${s.id === current ? 'active' : ''}"><span>${s.icon}</span>${esc(s.label)}</button>`;
    }
    $('#tabs').innerHTML = html;
  }

  function renderSection() {
    const s = SECTIONS.find(x => x.id === current) || SECTIONS[0];
    const y = window.scrollY;
    let html = `<div class="sec-title"><h1>${s.icon} ${esc(s.label)}</h1></div>${s.desc ? `<p class="sec-desc">${esc(s.desc)}</p>` : '<div style="height:1rem"></div>'}`;
    if (s.custom) html += s.custom();
    else for (const p of s.panels) {
      html += `<div class="panel">${p.title ? `<h2>${esc(p.title)}</h2>` : ''}${p.help ? `<p class="hint" style="margin:-.6rem 0 1rem">${esc(p.help)}</p>` : ''}<div class="fields-grid">${p.fields.map(f => field(f, p.path)).join('')}</div></div>`;
    }
    $('#content').innerHTML = html;
    window.scrollTo(0, y);
  }

  function field(f, base, item) {
    if (f.showIf && !f.showIf(item || getAt(D, base) || {})) return '';
    const path = f.key ? base.concat(f.key) : base;
    const v = f.key ? getAt(D, path) : undefined;
    const wide = f.wide || ['list', 'markdown', 'group', 'image'].includes(f.type) ? ' wide' : '';
    const label = f.label ? `<label>${esc(f.label)}</label>` : '';
    const hint = f.hint ? `<p class="hint">${f.hint}</p>` : '';
    const P = pattr(path);
    const opt = (o) => typeof o === 'string' ? { value: o, label: o } : o;
    switch (f.type) {
      case 'text': case 'url': case 'email':
        return `<div class="field${wide}">${label}<input type="${f.type === 'url' ? 'url' : f.type === 'email' ? 'email' : 'text'}" data-path="${P}" value="${esc(v || '')}"${f.format ? ' data-format="slug"' : ''}>${hint}</div>`;
      case 'textarea':
        return `<div class="field${wide}">${label}<textarea data-path="${P}" rows="3">${esc(v || '')}</textarea>${hint}</div>`;
      case 'markdown':
        return `<div class="field${wide}">${label}
          <div class="md-bar" data-md="${P}">
            <button type="button" data-ins="**|**" title="Bold">B</button><button type="button" data-ins="*|*" title="Italic"><i>I</i></button>
            <button type="button" data-ins="\n## |" title="Heading">H</button><button type="button" data-ins="\n- |" title="Bullet list">• List</button>
            <button type="button" data-ins="[|](https://)" title="Link">🔗 Link</button>
          </div>
          <textarea class="md" data-path="${P}">${esc(v || '')}</textarea>
          <p class="hint">Tips: leave an empty line between paragraphs. <b>**bold**</b>, <b>*italic*</b>, <b>## Heading</b>, <b>- list item</b>, <b>[text](link)</b>.${f.hint ? ' ' + f.hint : ''}</p></div>`;
      case 'number':
        return `<div class="field${wide}">${label}<input type="number" data-kind="number" data-path="${P}" value="${esc(v ?? '')}" min="${f.min ?? ''}" max="${f.max ?? ''}">${hint}</div>`;
      case 'range':
        return `<div class="field${wide}">${label}<div class="row"><input type="range" style="flex:1" data-kind="number" data-path="${P}" value="${+v || 0}" min="${f.min}" max="${f.max}" oninput="this.nextElementSibling.textContent=this.value"><b style="width:3ch">${+v || 0}</b></div>${hint}</div>`;
      case 'color':
        return `<div class="field${wide}">${label}<div class="color-row"><input type="color" data-path="${P}" value="${esc(v || '#6366f1')}"><input type="text" data-path="${P}" value="${esc(v || '')}" maxlength="7"></div>${hint}</div>`;
      case 'select': {
        const opts = (typeof f.options === 'function' ? f.options() : f.options).map(opt);
        const has = opts.some(o => o.value === v);
        return `<div class="field${wide}">${label}<select data-path="${P}"${f.rerender ? ' data-rerender="1"' : ''}>${!has ? `<option value="${esc(v || '')}" selected>${esc(v || '— choose —')}</option>` : ''}${opts.map(o => `<option value="${esc(o.value)}"${o.value === v ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select>${hint}</div>`;
      }
      case 'toggle':
        return `<div class="field${wide}"><label class="switch"><input type="checkbox" data-kind="bool" data-path="${P}"${v !== false && v != null ? ' checked' : ''}${f.rerender ? ' data-rerender="1"' : ''}> ${esc(f.label)}</label>${hint}</div>`;
      case 'tags':
        return `<div class="field${wide}">${label}<input type="text" data-kind="tags" data-path="${P}" value="${esc((v || []).join(', '))}" placeholder="One, Two, Three">${hint}</div>`;
      case 'emoji':
        return `<div class="field${wide}">${label}<div class="emoji-input"><input type="text" data-path="${P}" value="${esc(v || '')}" maxlength="8"><span class="hint">Type or pick one:</span></div>
          <div class="emoji-row">${EMOJIS.map(e => `<button type="button" data-emoji="${e}" data-target="${P}">${e}</button>`).join('')}</div></div>`;
      case 'image': return imageField(f, path, v, label, wide);
      case 'file':
        return `<div class="field${wide}">${label}<div class="row"><input type="text" style="flex:1" data-path="${P}" value="${esc(/^data:/.test(v || '') ? '(new file, will upload when you publish)' : v || '')}">
          <label class="btn small">Upload<input type="file" hidden accept="${esc(f.accept || '*/*')}" data-file="${P}"></label>
          ${v ? `<button type="button" class="btn small ghost" data-clear="${P}">Remove</button>` : ''}</div>${hint}</div>`;
      case 'group':
        return `<div class="field wide"><fieldset class="group"><legend>${esc(f.label)}</legend><div class="fields-grid">${f.fields.map(sf => field(sf, path)).join('')}</div></fieldset></div>`;
      case 'list': return listField(f, path, v || [], label);
      case 'action':
        return `<div class="field"><button type="button" class="btn small" data-action="${pattr(base)}" data-act="${esc(f.key)}">${esc(f.label)}</button></div>`;
      default: return '';
    }
  }

  function ratioText(f) {
    if (f.ratio === 'free') return `about ${f.w} × ${f.h} px`;
    const [a, b] = f.ratio.split(':').map(Number);
    const shape = a === b ? 'square' : a > b ? 'landscape' : 'portrait';
    return `${f.w} × ${f.h} px · ${f.ratio} ${shape}`;
  }
  function imageField(f, path, v, label, wide) {
    const P = pattr(path);
    const ar = f.ratio === 'free' ? '4/1' : f.ratio.replace(':', '/');
    const pending = /^data:/.test(v || '');
    return `<div class="field${wide}">${label}
      <div class="img-field" data-drop="${P}" data-spec="${esc(JSON.stringify({ ratio: f.ratio, w: f.w, h: f.h }))}">
        <div class="img-thumb${f.contain ? ' contain' : ''}" style="aspect-ratio:${ar}">${v ? `<img src="${esc(previewSrc(v))}" alt="">` : 'No image'}</div>
        <div class="img-side">
          <span class="size-tip">📐 Best size: <b>${ratioText(f)}</b></span>
          <div class="row">
            <label class="btn small primary">${v ? 'Replace image' : 'Upload image'}<input type="file" accept="image/*" hidden data-image="${P}"></label>
            ${v ? `<button type="button" class="btn small ghost" data-clear="${P}">Remove</button>` : ''}
          </div>
          <p class="hint">JPG, PNG, WebP or SVG. Or drag a picture here. Large photos are resized and compressed for you.${f.hint ? ' ' + f.hint : ''}</p>
          ${pending ? '<span class="pending">● New image, will upload when you publish</span>' : `<input type="text" data-path="${P}" value="${esc(v || '')}" placeholder="…or paste an image web address">`}
        </div>
      </div></div>`;
  }
  const previewSrc = (v) => (/^(data:|https?:|\/)/.test(v) ? v : '../' + v);

  function listField(f, path, arr, label) {
    const items = arr.map((it, i) => {
      const ip = path.concat(i), k = pkey(ip), isOpen = open.has(k);
      const ttl = String(f.itemLabel ? f.itemLabel(it, i) : `Item ${i + 1}`).trim();
      return `<div class="item${isOpen ? ' open' : ''}">
        <div class="item-head" data-toggle="${esc(k)}">
          <span class="num">${i + 1}</span><span class="ttl${ttl ? '' : ' dim'}">${titleHTML(f, it, ttl)}</span>
          <span class="item-tools">
            <button type="button" title="Move up" data-move="-1" data-list="${pattr(path)}" data-i="${i}"${i === 0 ? ' disabled' : ''}>↑</button>
            <button type="button" title="Move down" data-move="1" data-list="${pattr(path)}" data-i="${i}"${i === arr.length - 1 ? ' disabled' : ''}>↓</button>
            <button type="button" title="Duplicate" data-dup="1" data-list="${pattr(path)}" data-i="${i}">⧉</button>
            <button type="button" title="Delete" class="del" data-del="1" data-list="${pattr(path)}" data-i="${i}">🗑</button>
          </span>
          <span class="chev">▸</span>
        </div>
        <div class="item-body">${isOpen ? `<div class="fields-grid">${f.fields.map(sf => field(sf, ip, it)).join('')}</div>` : ''}</div>
      </div>`;
    }).join('');
    return `<div class="field wide">${label}<div class="list">${items || '<p class="hint">Nothing here yet.</p>'}</div>
      <button type="button" class="add-btn" data-add="${pattr(path)}" data-schema="${esc(schemaId(f))}">＋ ${esc(f.addLabel || 'Add')}</button></div>`;
  }

  const titleHTML = (f, it, ttl) => (ttl ? esc(ttl) : 'Untitled') + (f.isHidden && f.isHidden(it) ? ' <span class="hidden-badge">hidden</span>' : '');

  // keep a registry so list "add" buttons can find their schema
  const schemaReg = new Map(); let schemaN = 0;
  function schemaId(f) { if (!f._id) { f._id = 's' + (++schemaN); schemaReg.set(f._id, f); } return f._id; }
  function findAction(base, key) {
    // find the action field in any list schema that matches key
    for (const f of schemaReg.values()) { const a = (f.fields || []).find(x => x.key === key && x.type === 'action'); if (a) return a; }
  }

  function renderStart() {
    const c = connected();
    return `
      <div class="panel"><h2>How editing works</h2>
        <div class="steps">
          <div class="step"><div><b>Connect to GitHub (one time)</b><p>Click <b>⚙️ Connection &amp; backup</b> at the bottom left and enter your GitHub details. ${c ? '✅ You are connected.' : 'Not connected yet.'} The guide file <b>SETUP-GUIDE.md</b> explains exactly how.</p></div></div>
          <div class="step"><div><b>Edit any section</b><p>Pick a section on the left. Change text, upload images, add or remove items. Your work is saved automatically in this browser as a draft.</p></div></div>
          <div class="step"><div><b>Preview</b><p>Click <b>👁 Preview</b> to open your site with your changes. It updates live while you keep editing.</p></div></div>
          <div class="step"><div><b>Publish</b><p>Click <b>🚀 Publish</b>. Your live site updates in about a minute.</p></div></div>
        </div>
      </div>
      <div class="panel"><h2>Image sizes at a glance</h2>
        <p class="hint" style="margin-bottom:.8rem">Each image box also shows its best size. Bigger photos are fine: they are cropped and shrunk automatically.</p>
        <table style="width:100%;border-collapse:collapse;font-size:.9rem">
          ${[['Home photo', '800 × 800', 'Square 1:1'], ['About photo', '1000 × 1250', 'Portrait 4:5'], ['Project cover & gallery', '1200 × 800', 'Landscape 3:2'], ['Extra page banner', '2100 × 900', 'Wide 21:9'], ['Company logo / testimonial photo', '200 × 200', 'Square 1:1'], ['Site logo', '400 × 100', 'Wide, transparent PNG/SVG'], ['Browser tab icon', '512 × 512', 'Square 1:1']]
            .map(r => `<tr style="border-top:1px solid var(--line)"><td style="padding:.5rem 0">${r[0]}</td><td><b>${r[1]}</b> px</td><td class="hint">${r[2]}</td></tr>`).join('')}
        </table>
      </div>
      <div class="panel"><h2>Keep this page private</h2>
        <p class="hint">This editor is not linked from your site. Only someone with your GitHub access token can publish changes, so even if someone finds this page they cannot change your site.</p>
      </div>`;
  }

  /* ================= Events ================= */
  const content = $('#content');
  function readInput(el) {
    const path = JSON.parse(el.dataset.path);
    let val = el.value;
    if (el.dataset.kind === 'number') val = val === '' ? 0 : +val;
    else if (el.dataset.kind === 'bool') val = el.checked;
    else if (el.dataset.kind === 'tags') val = val.split(',').map(s => s.trim()).filter(Boolean);
    setAt(D, path, val);
    // keep twin inputs (colour picker + text) in sync
    if (el.type === 'color' || (el.previousElementSibling && el.previousElementSibling.type === 'color')) {
      const twin = el.type === 'color' ? el.nextElementSibling : el.previousElementSibling;
      if (twin && twin !== document.activeElement && /^#[0-9a-f]{6}$/i.test(val)) twin.value = val;
    }
    // live-update the list item title
    const item = el.closest('.item');
    if (item) {
      const t = item.querySelector(':scope > .item-head .ttl');
      const listEl = item.parentElement.closest('.field');
      const btn = listEl && listEl.querySelector(':scope > .add-btn');
      const f = btn && schemaReg.get(btn.dataset.schema);
      if (t && f && f.itemLabel) {
        const ip = JSON.parse(btn.dataset.add); const idx = Array.from(item.parentElement.children).indexOf(item);
        const it = getAt(D, ip)[idx]; const ttl = String(f.itemLabel(it, idx)).trim();
        t.innerHTML = titleHTML(f, it, ttl); t.classList.toggle('dim', !ttl);
      }
    }
    return el.dataset.rerender === '1';
  }
  content.addEventListener('input', e => {
    const el = e.target;
    if (!el.dataset.path || el.type === 'checkbox' || el.tagName === 'SELECT') return;
    readInput(el); changed(false);
  });
  content.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.image) return handleImage(el.files[0], JSON.parse(el.dataset.image), specOf(el));
    if (el.dataset.file) return handleFile(el.files[0], JSON.parse(el.dataset.file));
    if (!el.dataset.path) return;
    if (el.dataset.format === 'slug') { el.value = slugify(el.value); }
    const rr = readInput(el); changed(rr);
  });
  content.addEventListener('click', e => {
    const t = e.target.closest('button, [data-toggle]');
    if (!t) return;
    const d = t.dataset;
    if (d.toggle && !e.target.closest('.item-tools')) {
      open.has(d.toggle) ? open.delete(d.toggle) : open.add(d.toggle);
      renderSection(); return;
    }
    if (d.add) {
      const path = JSON.parse(d.add), f = schemaReg.get(d.schema);
      let arr = getAt(D, path); if (!Array.isArray(arr)) { arr = []; setAt(D, path, arr); }
      arr.push(f.newItem ? f.newItem() : {});
      open.add(pkey(path.concat(arr.length - 1)));
      changed(true); return;
    }
    if (d.list) {
      const path = JSON.parse(d.list), arr = getAt(D, path), i = +d.i;
      if (d.move) {
        const j = i + +d.move; if (j < 0 || j >= arr.length) return;
        [arr[i], arr[j]] = [arr[j], arr[i]];
        const a = pkey(path.concat(i)), b = pkey(path.concat(j)); const ao = open.has(a), bo = open.has(b);
        ao ? open.add(b) : open.delete(b); bo ? open.add(a) : open.delete(a);
      } else if (d.dup) {
        arr.splice(i + 1, 0, JSON.parse(JSON.stringify(arr[i])));
      } else if (d.del) {
        if (!confirm('Delete this item? You can undo by clicking “Discard unpublished changes” before publishing.')) return;
        arr.splice(i, 1); open.clear();
      }
      changed(true); return;
    }
    if (d.clear) { setAt(D, JSON.parse(d.clear), ''); changed(true); return; }
    if (d.emoji) { setAt(D, JSON.parse(d.target), d.emoji); changed(true); return; }
    if (d.action) {
      const base = JSON.parse(d.action), a = findAction(base, d.act);
      if (a) a.run(getAt(D, base)); return;
    }
    if (d.ins !== undefined) {
      const ta = t.parentElement.nextElementSibling; const [pre, post] = d.ins.split('|');
      const s = ta.selectionStart, en = ta.selectionEnd, sel = ta.value.slice(s, en);
      ta.value = ta.value.slice(0, s) + pre + sel + post + ta.value.slice(en);
      ta.focus(); ta.selectionStart = ta.selectionEnd = s + pre.length + sel.length;
      readInput(ta); changed(false);
    }
  });
  // drag & drop images
  content.addEventListener('dragover', e => { const z = e.target.closest('[data-drop]'); if (z) { e.preventDefault(); z.classList.add('drag'); } });
  content.addEventListener('dragleave', e => { const z = e.target.closest('[data-drop]'); if (z) z.classList.remove('drag'); });
  content.addEventListener('drop', e => {
    const z = e.target.closest('[data-drop]'); if (!z) return;
    e.preventDefault(); z.classList.remove('drag');
    const f = e.dataTransfer.files[0]; if (f) handleImage(f, JSON.parse(z.dataset.drop), JSON.parse(z.dataset.spec));
  });
  const specOf = (el) => JSON.parse(el.closest('[data-spec]').dataset.spec);

  /* ================= Images ================= */
  const readAsDataURL = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not read this image')); i.src = src; });

  async function handleImage(file, path, spec) {
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast('Please choose an image file.', 'err');
    try {
      const raw = await readAsDataURL(file);
      if (/svg|gif/.test(file.type)) { // keep vector logos and animations as they are
        if (file.size > 1.5e6) return toast('That file is over 1.5 MB. Please use a smaller one.', 'err');
        setAt(D, path, raw); changed(true); toast('Image added. It will upload when you publish.', 'ok'); return;
      }
      const im = await loadImg(raw);
      let crop = { x: 0, y: 0, w: im.naturalWidth, h: im.naturalHeight };
      if (spec.ratio !== 'free') {
        const [a, b] = spec.ratio.split(':').map(Number);
        const target = a / b, have = im.naturalWidth / im.naturalHeight;
        if (Math.abs(have - target) / target > 0.02) {
          crop = await cropDialog(im, target, spec);
          if (!crop) return;
        }
      }
      const out = resize(im, crop, spec);
      if (im.naturalWidth < spec.w * 0.6 || im.naturalHeight < spec.h * 0.6)
        toast(`Heads up: this image is small (${im.naturalWidth} × ${im.naturalHeight}). It may look blurry. Best size is ${spec.w} × ${spec.h}.`, 'warn', 8000);
      setAt(D, path, out.url); changed(true);
      toast(`Image ready (${out.w} × ${out.h}, ${Math.round(out.kb)} KB). It will upload when you publish.`, 'ok');
    } catch (err) { toast(err.message || 'Could not use that image.', 'err'); }
  }

  function resize(im, crop, spec) {
    const maxW = spec.ratio === 'free' ? Math.max(spec.w * 2, 800) : spec.w;
    const scale = Math.min(1, maxW / crop.w);
    const w = Math.round(crop.w * scale), h = Math.round(crop.h * scale);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(im, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h);
    let url = c.toDataURL('image/webp', 0.85);
    if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/jpeg', 0.85);
    return { url, w, h, kb: url.length * 0.75 / 1024 };
  }

  function cropDialog(im, ratio, spec) {
    return new Promise(resolve => {
      const dlg = $('#dlg-crop'), cv = $('#crop-canvas'), ctx = cv.getContext('2d');
      const W = im.naturalWidth, H = im.naturalHeight;
      const maxW = Math.min(760, window.innerWidth - 80), maxH = Math.min(460, window.innerHeight - 300);
      const s = Math.min(maxW / W, maxH / H, 1);
      cv.width = Math.round(W * s); cv.height = Math.round(H * s);
      let cw, ch; if (W / H > ratio) { ch = H; cw = H * ratio; } else { cw = W; ch = W / ratio; }
      let cx = (W - cw) / 2, cy = (H - ch) / 2;
      $('#crop-info').innerHTML = `Your image is <b>${W} × ${H}</b>. This spot looks best at <b>${spec.w} × ${spec.h}</b> (${spec.ratio}), so part of it needs to be trimmed.`;
      const draw = () => {
        ctx.drawImage(im, 0, 0, cv.width, cv.height);
        ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.drawImage(im, cx, cy, cw, ch, cx * s, cy * s, cw * s, ch * s);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(cx * s + 1, cy * s + 1, cw * s - 2, ch * s - 2);
      };
      draw();
      let drag = null;
      const pos = (e) => { const r = cv.getBoundingClientRect(); const k = cv.width / r.width; return { x: (e.clientX - r.left) * k / s, y: (e.clientY - r.top) * k / s }; };
      cv.onpointerdown = (e) => { drag = { p: pos(e), cx, cy }; cv.setPointerCapture(e.pointerId); };
      cv.onpointermove = (e) => { if (!drag) return; const p = pos(e); cx = Math.max(0, Math.min(W - cw, drag.cx + p.x - drag.p.x)); cy = Math.max(0, Math.min(H - ch, drag.cy + p.y - drag.p.y)); draw(); };
      cv.onpointerup = () => { drag = null; };
      const done = (v) => { dlg.close(); resolve(v); };
      $('#crop-ok').onclick = () => done({ x: cx, y: cy, w: cw, h: ch });
      $('#crop-whole').onclick = () => done({ x: 0, y: 0, w: W, h: H });
      $('#crop-cancel').onclick = () => done(null);
      dlg.oncancel = () => resolve(null);
      dlg.showModal();
    });
  }

  async function handleFile(file, path) {
    if (!file) return;
    if (file.size > 3e6) return toast('Please use a file smaller than 3 MB.', 'err');
    setAt(D, path, await readAsDataURL(file)); changed(true);
    toast('File added. It will upload when you publish.', 'ok');
  }

  /* ================= GitHub publishing ================= */
  async function api(method, url, body) {
    const g = gh();
    const r = await fetch(`https://api.github.com/repos/${g.owner}/${g.repo}${url}`, {
      method, headers: { Authorization: 'Bearer ' + g.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
    if (!r.ok) {
      let msg = r.status + ''; try { msg = (await r.json()).message || msg; } catch (e) { }
      if (r.status === 401) msg = 'Your access token is wrong or expired.';
      if (r.status === 404) msg = 'Repository or branch not found, or the token has no access to it.';
      if (r.status === 403) msg = 'The token is not allowed to change this repository. Give it “Contents: Read and write” permission.';
      throw new Error(msg);
    }
    return r.status === 204 ? null : r.json();
  }

  const EXT = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/svg+xml': 'svg', 'image/gif': 'gif', 'application/pdf': 'pdf' };
  function collectUploads(obj, path = [], out = []) {
    if (typeof obj === 'string') { const m = obj.match(/^data:([\w/+.-]+);base64,(.*)$/s); if (m) out.push({ path, mime: m[1], b64: m[2] }); }
    else if (obj && typeof obj === 'object') for (const k of Object.keys(obj)) collectUploads(obj[k], path.concat(Array.isArray(obj) ? +k : k), out);
    return out;
  }

  async function publish() {
    if (!connected()) { toast('Connect to GitHub first (⚙️ Connection & backup).', 'warn'); openSettings(); return; }
    if (!isDirty()) return toast('Nothing new to publish.');
    // tidy: page slugs
    (D.pages || []).forEach(ensureSlug);
    const btn = $('#btn-publish'); btn.disabled = true; btn.textContent = '⏳ Publishing…';
    try {
      const g = gh(), branch = g.branch || 'main';
      const ref = await api('GET', `/git/ref/heads/${encodeURIComponent(branch)}`);
      const head = await api('GET', `/git/commits/${ref.object.sha}`);
      const out = JSON.parse(JSON.stringify(D));
      const ups = collectUploads(out), tree = [], stamp = Date.now().toString(36);
      for (let n = 0; n < ups.length; n++) {
        const u = ups[n];
        btn.textContent = `⏳ Uploading ${n + 1}/${ups.length}…`;
        const name = `assets/uploads/${slugify(u.path.filter(p => typeof p === 'string').join('-'))}-${stamp}${n}.${EXT[u.mime] || 'bin'}`;
        const blob = await api('POST', '/git/blobs', { content: u.b64, encoding: 'base64' });
        tree.push({ path: name, mode: '100644', type: 'blob', sha: blob.sha });
        setAt(out, u.path, name);
      }
      btn.textContent = '⏳ Saving…';
      const json = JSON.stringify(out, null, 2) + '\n';
      const cblob = await api('POST', '/git/blobs', { content: json, encoding: 'utf-8' });
      tree.push({ path: 'data/content.json', mode: '100644', type: 'blob', sha: cblob.sha });
      const newTree = await api('POST', '/git/trees', { base_tree: head.tree.sha, tree });
      const commit = await api('POST', '/git/commits', { message: 'Update site content from editor', tree: newTree.sha, parents: [ref.object.sha] });
      await api('PATCH', `/git/refs/heads/${encodeURIComponent(branch)}`, { sha: commit.sha });
      D = out; publishedJSON = JSON.stringify(D); localStorage.removeItem(DRAFT_KEY);
      updateStatus(); renderSection(); setBanner('');
      toast('🎉 Published! Your live site will show the changes in about a minute.', 'ok', 8000);
    } catch (err) {
      toast('Publishing failed: ' + esc(err.message) + ' Your changes are still saved here.', 'err', 10000);
    } finally { btn.disabled = false; btn.textContent = '🚀 Publish'; }
  }

  async function fetchLive() {
    if (connected()) {
      const g = gh();
      try {
        const r = await fetch(`https://api.github.com/repos/${g.owner}/${g.repo}/contents/data/content.json?ref=${encodeURIComponent(g.branch || 'main')}`, {
          headers: { Authorization: 'Bearer ' + g.token, Accept: 'application/vnd.github.raw+json' }, cache: 'no-store'
        });
        if (r.ok) return r.json();
      } catch (e) { /* fall back to the site copy */ }
    }
    const r = await fetch('../data/content.json?v=' + Date.now(), { cache: 'no-store' });
    return r.json();
  }

  /* ================= Settings dialog ================= */
  function guessRepo() {
    const h = location.hostname.match(/^([^.]+)\.github\.io$/i);
    if (!h) return {};
    const seg = location.pathname.split('/').filter(Boolean);
    const repo = seg.length > 1 ? seg[0] : `${h[1]}.github.io`;
    return { owner: h[1], repo };
  }
  function openSettings() {
    const g = { branch: 'main', ...guessRepo(), ...gh() }, f = $('#settings-form');
    ['owner', 'repo', 'branch', 'token'].forEach(k => { f.elements[k].value = g[k] || ''; });
    $('#test-result').textContent = '';
    $('#dlg-settings').showModal();
  }
  $('#btn-settings').onclick = openSettings;
  $('#btn-test').onclick = async () => {
    const f = $('#settings-form'), v = {};
    ['owner', 'repo', 'branch', 'token'].forEach(k => { v[k] = f.elements[k].value.trim(); });
    v.branch = v.branch || 'main';
    localStorage.setItem(GH_KEY, JSON.stringify(v));
    const res = $('#test-result'); res.textContent = 'Checking…';
    try {
      const repo = await api('GET', '');
      if (repo.permissions && !repo.permissions.push) throw new Error('This token can read but not change the repository.');
      await api('GET', `/git/ref/heads/${encodeURIComponent(v.branch)}`);
      res.innerHTML = '✅ <b>Connected!</b> You can publish now.';
      updateStatus();
      if (!isDirty()) { D = await fetchLive(); publishedJSON = JSON.stringify(D); renderSection(); }
    } catch (err) { res.innerHTML = '❌ ' + esc(err.message); updateStatus(); }
  };
  $('#btn-disconnect').onclick = () => { localStorage.removeItem(GH_KEY); $('#settings-form').elements.token.value = ''; $('#test-result').textContent = 'Disconnected. Your token was removed from this browser.'; updateStatus(); };
  $('#btn-export').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(D, null, 2)], { type: 'application/json' }));
    a.download = 'content-backup-' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
  };
  $('#file-import').onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data.site || !data.home) throw new Error();
      D = data; changed(true); toast('Backup restored as a draft. Publish to make it live.', 'ok');
    } catch (err) { toast('That file is not a valid backup.', 'err'); }
    e.target.value = '';
  };
  $('#btn-discard').onclick = async () => {
    if (!confirm('Throw away all changes that are not published yet?')) return;
    localStorage.removeItem(DRAFT_KEY); D = await fetchLive(); publishedJSON = JSON.stringify(D);
    open.clear(); renderSection(); updateStatus(); setBanner(''); toast('Changes discarded.');
  };

  /* ================= Top bar ================= */
  $('#btn-preview').onclick = () => { saveDraft(); window.open('../?preview=1#/', 'portfolio-preview'); };
  $('#btn-publish').onclick = publish;
  $('#btn-menu').onclick = () => $('#side').classList.toggle('open');
  $('#tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-tab]'); if (!b) return;
    current = b.dataset.tab; open.clear(); renderTabs(); renderSection(); window.scrollTo(0, 0);
    $('#side').classList.remove('open'); location.hash = current;
  });
  window.addEventListener('beforeunload', saveDraft);
  function setBanner(html, kind) { const b = $('#banner'); b.hidden = !html; b.innerHTML = html; b.className = 'banner ' + (kind || ''); }

  /* ================= Start ================= */
  (async function init() {
    try {
      const live = await fetchLive();
      publishedJSON = JSON.stringify(live);
      const draft = localStorage.getItem(DRAFT_KEY);
      D = draft ? JSON.parse(draft) : live;
      D.home = D.home || { sections: [] }; D.nav = D.nav || []; D.pages = D.pages || [];
      if (draft && draft !== publishedJSON) setBanner('You have unpublished changes from last time. Click <b>🚀 Publish</b> when you are ready, or discard them under ⚙️ Connection &amp; backup.');
      if (!connected()) setBanner((draft ? $('#banner').innerHTML + '<br>' : '') + 'Not connected to GitHub yet: you can edit and preview, but you need to connect before publishing.', 'info');
    } catch (e) {
      $('#content').innerHTML = '<div class="panel"><h2>Could not load your site content</h2><p class="hint">Make sure data/content.json exists.</p></div>'; return;
    }
    const h = location.hash.slice(1); if (SECTIONS.some(s => s.id === h)) current = h;
    renderTabs(); renderSection(); updateStatus();
  })();
})();
