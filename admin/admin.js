/* Hidden admin panel: edit every part of the site without code.
   Changes are kept as a draft in this browser, previewed live, and
   published to GitHub (which then updates GitHub Pages) in one click. */
(function () {
  'use strict';
  const { SITE, SIGNIN_ORIGINAL, loadSignIn, esc, slugify, FONTS, SOCIAL_NETWORKS, DRAFT_KEY, PRESETS, CV_SECTIONS, CV_TEMPLATES, cvConfig, key } = window.PF;
  const $ = (s, el = document) => el.querySelector(s);
  const BUILT_IN_PAGES = [
    { value: 'home', label: 'Home' }, { value: 'about', label: 'About' }, { value: 'skills', label: 'Skills' },
    { value: 'experience', label: 'Experience' }, { value: 'education', label: 'Education' }, { value: 'services', label: 'Services' },
    { value: 'portfolio', label: 'Portfolio' }, { value: 'cta', label: 'Call-to-action banner' }, { value: 'testimonials', label: 'Strengths / testimonials' }, { value: 'contact', label: 'Contact' }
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
  const homeToggle = { key: 'home', label: 'Show on home page', type: 'toggle', rerender: true, defaultOn: true };
  const offHome = (i) => i.home === false;
  const titleFields = [
    { key: 'title', label: 'Page title', type: 'text' },
    { key: 'subtitle', label: 'Short line under the title', type: 'text' }
  ];

  // The same “Videos” list is offered on every page, on every project and on every extra page.
  const { newVideo, VIDEO_FIELDS, videoLabel } = window.PFExtras;
  const videoShown = { key: 'visible', label: 'Show this video', type: 'toggle', rerender: true, defaultOn: true };
  const videoHidden = (v) => v.visible === false;
  const videoList = (label, place) => ({ key: 'videos', label, type: 'list', wide: true, addLabel: 'Add a YouTube video', itemLabel: videoLabel, isHidden: videoHidden, newItem: () => (place ? { ...newVideo(), place: 'bottom' } : newVideo()),
    fields: VIDEO_FIELDS.concat(place ? [{ key: 'place', label: 'Where on the page', type: 'select', def: 'bottom', options: [{ value: 'top', label: 'Above the content' }, { value: 'bottom', label: 'Below the content' }] }] : [], [videoShown]) });
  const videoPanel = (id, name) => ({ title: '🎬 Videos', path: [id], help: `YouTube videos shown on the full ${name} page. For a video on the home page, use Home page → Sections on the home page → Add a video.`, fields: [videoList('', true)] });
  const isVideo = (i) => i.key === 'video', notVideo = (i) => i.key !== 'video';

  const SECTIONS = [
    { id: 'start', group: 'Getting started', icon: '👋', label: 'Start here', custom: renderStart },
    {
      id: 'home', group: 'Pages', icon: '🏠', label: 'Home page',
      desc: 'The first page visitors see: a short version of every section, each with its own buttons. Choose which items appear using the “Show on home page” switch inside each section.',
      panels: [
        { title: 'Top banner (hero)', path: ['home', 'hero'], fields: [
          { key: 'badge', label: 'Small badge text', type: 'text', hint: 'e.g. “Open to new projects”. Leave empty to hide.' },
          { key: 'greeting', label: 'Greeting', type: 'text', hint: 'e.g. Hi!' },
          { key: 'title', label: 'Big headline', type: 'text', hint: 'e.g. I\u2019m Shahriar' },
          { key: 'typedPrefix', label: 'Text before the typing roles', type: 'text', hint: 'e.g. and I\u2019m' },
          { key: 'typedRoles', label: 'Typing roles (one per line)', type: 'lines', wide: true, hint: 'These type out one after another. Leave empty to show your job title instead.' },
          { key: 'subtitle', label: 'Introduction sentence', type: 'textarea', wide: true },
          { key: 'image', label: 'Your photo', ...img('1:1', 800, 800, { hint: 'A square, well-lit headshot works best.' }), wide: true },
          { key: 'frame', label: 'Photo frame', type: 'tiles', options: 'FRAMES', def: 'auto', wide: true, hint: 'The shape around your photo on the home page. “From the theme” changes with the theme you pick. Not used by the “Full-screen” and “Text only” banner styles.' },
          { key: 'frameGlow', label: 'Soft colour glow behind the photo', type: 'toggle', defaultOn: true, showIf: (i) => i.frame && i.frame !== 'auto' },
          btnGroup('Main button'), btnGroup('Second button')
        ] },
        { title: 'Numbers row', path: ['home'], fields: [
          { key: 'stats', label: '', type: 'list', addLabel: 'Add a number', itemLabel: (i) => [i.value, i.label].filter(Boolean).join(' '), newItem: () => ({ value: '10+', label: 'New stat' }), fields: [
            { key: 'value', label: 'Number', type: 'text', hint: 'e.g. 8+ or 100%' },
            { key: 'label', label: 'Label', type: 'text' }
          ] }
        ] },
        { title: 'Sections on the home page', path: ['home'], help: 'Reorder with ↑ ↓. Switch off a section to hide it. Press “Add a video” to place a YouTube video anywhere between them. Each section can have its own buttons, such as “More details” that opens the full page.', fields: [
          { key: 'sections', label: '', type: 'list', kinds: [{ value: 'section', label: 'Add a section' }, { value: 'video', label: 'Add a video' }],
            itemLabel: (i) => (isVideo(i) ? '🎬 Video' + (i.title ? ': ' + i.title : '') : i.title || sectionName(i.key)), isHidden: (i) => i.visible === false,
            newItem: (kind) => kind === 'video' ? { key: 'video', title: '', subtitle: '', visible: true, limit: 0, buttons: [], videos: [newVideo()] } : ({ key: 'about', title: '', subtitle: '', visible: true, limit: 0, buttons: [] }), fields: [
              { key: 'key', label: 'Which section', type: 'select', options: homeSectionOptions, rerender: true },
              { key: 'visible', label: 'Show this section', type: 'toggle', rerender: true, defaultOn: true },
              { key: 'title', label: 'Heading on the home page', type: 'text' },
              { key: 'subtitle', label: 'Line under the heading', type: 'text' },
              { ...videoList('Videos in this section'), showIf: isVideo },
              { key: 'limit', label: 'Max items to show (0 = all switched on)', type: 'number', min: 0, max: 50, showIf: notVideo },
              { key: 'buttons', label: 'Buttons under this section', type: 'list', wide: true, addLabel: 'Add a button', itemLabel: (b) => `${b.label || 'Button'} → ${b.link || ''}`, newItem: () => ({ label: 'More details', link: '#/' }), fields: [
                { key: 'label', label: 'Button text', type: 'text' },
                { key: 'link', label: 'Opens', type: 'linkpick' }
              ] }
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
          { key: 'frame', label: 'Photo frame', type: 'tiles', options: 'FRAMES', def: 'auto', wide: true },
          { key: 'summary', label: 'Short summary (home page)', type: 'textarea', wide: true, hint: 'Shown on the home page and at the top of the About page.' },
          { key: 'body', label: 'Full story (About page)', type: 'markdown' },
          { key: 'facts', label: 'Quick facts', type: 'list', addLabel: 'Add a fact', itemLabel: (i) => `${i.label || ''}: ${i.value || ''}`, newItem: () => ({ label: 'Label', value: 'Value' }), fields: [
            { key: 'label', label: 'Label', type: 'text' }, { key: 'value', label: 'Value', type: 'text' }
          ] }
        ] },
        videoPanel('about', 'About')
      ]
    },
    {
      id: 'skills', group: 'Pages', icon: '🧠', label: 'Skills',
      panels: [
        { title: 'Page heading', path: ['skills'], fields: titleFields },
        { title: 'Skill groups', path: ['skills'], help: 'Switch off “Show on home page” for skills you only want on the Skills page.', fields: [
          { key: 'groups', label: '', type: 'list', addLabel: 'Add a skill group', itemLabel: (i) => `${i.icon || ''} ${i.name || 'Untitled group'}`, newItem: () => ({ name: 'New group', icon: '⭐', years: '', items: [] }), fields: [
            { key: 'name', label: 'Group name', type: 'text' },
            { key: 'years', label: 'Small line (e.g. 10+ years)', type: 'text' },
            { key: 'icon', label: 'Icon', type: 'emoji' },
            { key: 'items', label: 'Skills', type: 'list', addLabel: 'Add a skill', itemLabel: (i) => `${i.name || 'Skill'}${i.level ? ' — ' + i.level + '%' : ''}`, isHidden: offHome, newItem: () => ({ name: 'New skill', level: 80, home: true }), fields: [
              { key: 'name', label: 'Skill', type: 'text' },
              { key: 'level', label: 'Level (0–100)', type: 'range', min: 0, max: 100, hint: 'Set to 0 to hide the bar.' },
              homeToggle
            ] }
          ] }
        ] },
        { title: 'Tools', path: ['skills'], fields: [
          { key: 'tools', label: 'Tools you use', type: 'tags', hint: 'Separate with commas. Shown only on the Skills page.' }
        ] },
        videoPanel('skills', 'Skills')
      ]
    },
    {
      id: 'experience', group: 'Pages', icon: '💼', label: 'Experience',
      panels: [
        { title: 'Page heading', path: ['experience'], fields: titleFields },
        { title: 'Jobs', path: ['experience'], help: 'Most recent first. The short summary shows on the home page with a “More details” link to the full entry.', fields: [
          { key: 'items', label: '', type: 'list', addLabel: 'Add a job', itemLabel: (i) => `${i.role || 'Role'} · ${i.company || ''}`, isHidden: offHome, newItem: () => ({ role: 'New role', company: 'Company', location: '', start: '', end: 'Present', logo: '', keyRole: '', brief: '', description: '', tags: [], home: true }), fields: [
            { key: 'role', label: 'Job title', type: 'text' }, { key: 'company', label: 'Company', type: 'text' },
            { key: 'location', label: 'Location', type: 'text' },
            { key: 'start', label: 'Start (e.g. Feb 2010)', type: 'text' }, { key: 'end', label: 'End (or “Present”)', type: 'text' },
            homeToggle,
            { key: 'brief', label: 'Short summary (home page)', type: 'textarea', wide: true },
            { key: 'keyRole', label: 'Key role (detail page)', type: 'textarea', wide: true },
            { key: 'description', label: 'Full details (detail page)', type: 'markdown', wide: true },
            { key: 'logo', label: 'Company logo (optional)', ...img('1:1', 200, 200, { contain: true }), wide: true },
            { key: 'tags', label: 'Technologies', type: 'tags', wide: true }
          ] }
        ] },
        videoPanel('experience', 'Experience')
      ]
    },
    {
      id: 'education', group: 'Pages', icon: '🎓', label: 'Education',
      panels: [
        { title: 'Page heading', path: ['education'], fields: titleFields },
        { title: 'Degrees, certifications & training', path: ['education'], help: 'Entries switched on for the home page appear under Experience on the home page.', fields: [
          { key: 'items', label: '', type: 'list', addLabel: 'Add education', itemLabel: (i) => `${i.degree || 'Degree'} · ${i.school || ''}`, isHidden: offHome, newItem: () => ({ degree: 'Degree', school: 'School', year: '', duration: '', dept: '', brief: '', description: '', logo: '', home: false }), fields: [
            { key: 'degree', label: 'Degree / course', type: 'text' }, { key: 'school', label: 'School / institute', type: 'text' },
            { key: 'year', label: 'Year', type: 'text' }, { key: 'duration', label: 'Duration (e.g. 2004 - 2008)', type: 'text' },
            { key: 'dept', label: 'Subject / department', type: 'text', wide: true },
            homeToggle,
            { key: 'description', label: 'Details (detail page)', type: 'markdown', wide: true },
            { key: 'logo', label: 'Logo (optional)', ...img('1:1', 200, 200, { contain: true }), wide: true }
          ] }
        ] },
        videoPanel('education', 'Education')
      ]
    },
    {
      id: 'services', group: 'Pages', icon: '🧰', label: 'Services',
      panels: [
        { title: 'Page heading', path: ['services'], fields: titleFields },
        { title: 'Services', path: ['services'], fields: [
          { key: 'items', label: '', type: 'list', addLabel: 'Add a service', itemLabel: (i) => `${i.icon || ''} ${i.title || 'Service'}`, isHidden: offHome, newItem: () => ({ icon: '✨', title: 'New service', brief: '', description: '', price: '', home: true }), fields: [
            { key: 'icon', label: 'Icon', type: 'emoji' }, { key: 'title', label: 'Service name', type: 'text' },
            homeToggle,
            { key: 'brief', label: 'Short summary (home page)', type: 'textarea', wide: true },
            { key: 'description', label: 'Full details (Services page)', type: 'markdown', wide: true, hint: 'A list (- item) shows as ticks.' },
            { key: 'price', label: 'Price (optional)', type: 'text', hint: 'e.g. “From $500”. Leave empty to hide.' }
          ] }
        ] },
        videoPanel('services', 'Services')
      ]
    },
    {
      id: 'portfolio', group: 'Pages', icon: '🖼️', label: 'Portfolio',
      panels: [
        { title: 'Page heading', path: ['portfolio'], fields: titleFields },
        { title: 'Projects', path: ['portfolio'], help: 'Every project gets its own detail page. Switch on “Show on home page” for the ones you want on the home page.', fields: [
          { key: 'items', label: '', type: 'list', addLabel: 'Add a project', itemLabel: (i) => i.title || 'Project', isHidden: offHome, newItem: () => ({ title: 'New project', category: '', image: '', summary: '', description: '', tags: [], liveUrl: '', codeUrl: '', home: true, gallery: [] }), fields: [
            { key: 'title', label: 'Project name', type: 'text' },
            { key: 'category', label: 'Category (optional)', type: 'text', hint: 'Used for the filter buttons, e.g. Web App, Telephony.' },
            homeToggle,
            { key: 'image', label: 'Cover image', ...img('3:2', 1200, 800, { hint: 'A screenshot or photo of the project.' }), wide: true },
            { key: 'summary', label: 'Short summary (home page and cards)', type: 'textarea', wide: true },
            { key: 'description', label: 'Full description (detail page)', type: 'markdown', wide: true },
            { key: 'tags', label: 'Technologies', type: 'tags' },
            { key: 'liveUrl', label: 'Live site link', type: 'url' }, { key: 'codeUrl', label: 'Source code link', type: 'url' },
            { key: 'gallery', label: 'Extra images (optional)', type: 'list', wide: true, addLabel: 'Add an image', itemLabel: (i, n) => `Image ${n + 1}`, newItem: () => ({ src: '' }), fields: [
              { key: 'src', label: 'Image', ...img('3:2', 1200, 800) }
            ] },
            videoList('🎬 Videos on this project’s page (optional)', true)
          ] }
        ] },
        videoPanel('portfolio', 'Portfolio')
      ]
    },
    {
      id: 'cta', group: 'Pages', icon: '📣', label: 'Call-to-action banner',
      desc: 'The coloured banner on the home page that invites visitors to contact you. Turn it on or off under Home page.',
      panels: [
        { title: 'Banner', path: ['cta'], fields: [
          { key: 'title', label: 'Headline', type: 'text', wide: true },
          { key: 'subtitle', label: 'Text', type: 'textarea', wide: true },
          { key: 'image', label: 'Image (optional)', ...img('free', 600, 600, { contain: true, hint: 'A PNG with a transparent background looks best.' }), wide: true },
          { key: 'button', label: 'Button', type: 'group', fields: [
            { key: 'label', label: 'Button text', type: 'text' }, { key: 'link', label: 'Opens', type: 'linkpick' }
          ] }
        ] }
      ]
    },
    {
      id: 'testimonials', group: 'Pages', icon: '💬', label: 'Strengths & testimonials',
      desc: 'Quotes from clients, managers or reviews. They appear on the home page.',
      panels: [
        { title: 'Quotes', path: ['testimonials'], fields: [
          { key: 'title', label: 'Heading', type: 'text' }, { key: 'subtitle', label: 'Line under the heading', type: 'text' },
          { key: 'items', label: '', type: 'list', addLabel: 'Add a quote', itemLabel: (i) => i.name || 'Quote', isHidden: offHome, newItem: () => ({ quote: '', name: 'Name', role: '', photo: '', home: true }), fields: [
            { key: 'quote', label: 'Quote', type: 'textarea', wide: true },
            { key: 'name', label: 'Name / title', type: 'text' }, { key: 'role', label: 'Role / source', type: 'text' },
            homeToggle,
            { key: 'photo', label: 'Photo (optional)', ...img('1:1', 200, 200), wide: true }
          ] }
        ] },
        videoPanel('testimonials', 'Strengths')
      ]
    },
    {
      id: 'contact', group: 'Pages', icon: '✉️', label: 'Contact',
      panels: [
        { title: 'Page heading', path: ['contact'], fields: titleFields.concat([{ key: 'email', label: 'Your email (used by the form)', type: 'email' }]) },
        { title: 'Contact details', path: ['contact'], fields: [
          { key: 'items', label: '', type: 'list', addLabel: 'Add a contact detail', itemLabel: (i) => `${i.label || ''}: ${i.value || ''}`, isHidden: offHome, newItem: () => ({ label: 'Phone', icon: 'phone', value: '', link: '', home: true }), fields: [
            { key: 'label', label: 'Label', type: 'text' }, { key: 'icon', label: 'Icon', type: 'select', options: ['email', 'phone', 'whatsapp', 'telegram', 'linkedin', 'github', 'facebook', 'pin', 'website', 'clock'] },
            { key: 'value', label: 'Text shown', type: 'text' }, { key: 'link', label: 'Link (optional)', type: 'text', hint: 'mailto:you@x.com, tel:+880…, https://wa.me/880…' },
            homeToggle
          ] },
          { key: 'availability', label: 'Response time note (optional)', type: 'text' }
        ] },
        { title: 'Contact form', path: ['contact'], fields: [
          { key: 'showForm', label: 'Show the contact form', type: 'toggle' },
          { key: 'formEndpoint', label: 'Form service address', type: 'url', wide: true, hint: 'GitHub Pages cannot send email itself. <b>https://formsubmit.co/ajax/your@email.com</b> works free (confirm the first email it sends you), or use formspree.io. If empty, the form opens the visitor\u2019s email app.' }
        ] },
        videoPanel('contact', 'Contact')
      ]
    },
    {
      id: 'cv', group: 'Pages', icon: '📑', label: 'CV & résumé',
      desc: 'Visitors can download a CV or résumé made automatically from your site content, in the design you choose. A résumé is short (1–2 pages, your best points for one job); a CV is your complete career history. Before downloading, visitors give their name and email and you get an email.',
      panels: [
        { title: 'Download button', path: ['cv'], fields: [
          { key: 'enabled', label: 'Show the download button', type: 'toggle', defaultOn: true },
          { key: 'buttonLabel', label: 'Button text', type: 'text' },
          { key: 'showInHero', label: 'In the top banner', type: 'toggle', defaultOn: true },
          { key: 'showInAbout', label: 'In About', type: 'toggle', defaultOn: true },
          { key: 'source', label: 'What visitors can download', type: 'select', rerender: true, options: [{ value: 'generated', label: 'CV / résumé made from my site' }, { value: 'file', label: 'Only my uploaded PDF' }, { value: 'both', label: 'Both' }] },
          { key: 'visitorChoice', label: 'Let visitors pick the design', type: 'toggle', defaultOn: true },
          { key: 'headline', label: 'Headline under your name (optional)', type: 'text', wide: true, hint: 'Leave empty to use your job title.' },
          { key: 'photo', label: 'Include my photo', type: 'toggle', defaultOn: true }
        ] },
        { title: 'Who downloaded it', path: ['cv'], help: 'Visitors type their name and email. You get an email with those plus their IP address, device and approximate location (needs the sign-in helper, see SETUP-GUIDE). Without the helper, the email comes through your contact form service, without IP and location.', fields: [
          { key: 'requireDetails', label: 'Ask for name and email first', type: 'toggle', defaultOn: true },
          { key: 'notice', label: 'Privacy note shown on the form', type: 'textarea', wide: true, hint: 'Recommended: many countries (e.g. GDPR in Europe) require telling people what you record.' }
        ] },
        { title: 'Uploaded PDF (optional)', path: ['site'], fields: [
          { key: 'resumeUrl', label: 'Your own CV file', type: 'file', accept: '.pdf', wide: true, hint: 'Used when “What visitors can download” includes your uploaded PDF.' }
        ] },
        { title: 'Résumé', path: ['cv', 'resume'], help: 'Pick the sections, their order (↑ ↓), and how much detail each shows. “Short” uses the short summaries; “Full” uses all details.', fields: [
          { key: 'enabled', label: 'Offer this to visitors', type: 'toggle', defaultOn: true },
          { key: 'label', label: 'Name shown to visitors', type: 'text' },
          { key: 'template', label: 'Design', type: 'select', options: () => Object.entries(CV_TEMPLATES).map(([value, label]) => ({ value, label })) },
          { type: 'linkbtn', label: '👁 Preview Résumé', href: '../cv.html?doc=resume&preview=1' },
          { key: 'sections', label: 'Sections', type: 'list', wide: true, addLabel: 'Add a section', itemLabel: (i) => (i.title || CV_SECTIONS[i.key] || i.key) + (i.detail === 'full' ? ' · full' : ' · short') + (i.limit ? ' · max ' + i.limit : ''), isHidden: (i) => i.visible === false, newItem: () => ({ key: 'skills', title: '', visible: true, limit: 0, detail: 'brief' }), fields: [
            { key: 'key', label: 'Section', type: 'select', options: () => Object.entries(CV_SECTIONS).map(([value, label]) => ({ value, label })) },
            { key: 'title', label: 'Heading (optional)', type: 'text' },
            { key: 'detail', label: 'Detail', type: 'select', options: [{ value: 'brief', label: 'Short' }, { value: 'full', label: 'Full' }] },
            { key: 'limit', label: 'Max items (0 = all)', type: 'number', min: 0, max: 50 },
            { key: 'visible', label: 'Include', type: 'toggle', defaultOn: true, rerender: true }
          ] }
        ] },
        { title: 'Full CV', path: ['cv', 'cv'], help: 'Pick the sections, their order (↑ ↓), and how much detail each shows. “Short” uses the short summaries; “Full” uses all details.', fields: [
          { key: 'enabled', label: 'Offer this to visitors', type: 'toggle', defaultOn: true },
          { key: 'label', label: 'Name shown to visitors', type: 'text' },
          { key: 'template', label: 'Design', type: 'select', options: () => Object.entries(CV_TEMPLATES).map(([value, label]) => ({ value, label })) },
          { type: 'linkbtn', label: '👁 Preview Full CV', href: '../cv.html?doc=cv&preview=1' },
          { key: 'sections', label: 'Sections', type: 'list', wide: true, addLabel: 'Add a section', itemLabel: (i) => (i.title || CV_SECTIONS[i.key] || i.key) + (i.detail === 'full' ? ' · full' : ' · short') + (i.limit ? ' · max ' + i.limit : ''), isHidden: (i) => i.visible === false, newItem: () => ({ key: 'skills', title: '', visible: true, limit: 0, detail: 'brief' }), fields: [
            { key: 'key', label: 'Section', type: 'select', options: () => Object.entries(CV_SECTIONS).map(([value, label]) => ({ value, label })) },
            { key: 'title', label: 'Heading (optional)', type: 'text' },
            { key: 'detail', label: 'Detail', type: 'select', options: [{ value: 'brief', label: 'Short' }, { value: 'full', label: 'Full' }] },
            { key: 'limit', label: 'Max items (0 = all)', type: 'number', min: 0, max: 50 },
            { key: 'visible', label: 'Include', type: 'toggle', defaultOn: true, rerender: true }
          ] }
        ] },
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
            videoList('🎬 Videos on this page (optional)', true),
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
        { title: 'How menu links behave', path: ['site'], fields: [
          { key: 'navMode', label: 'When a visitor clicks a page in the menu', type: 'select', options: [{ value: 'scroll', label: 'Jump to that section on the home page (one-page style)' }, { value: 'page', label: 'Open the full page' }], hint: 'With “Jump”, only the “More details” buttons open the full pages. Pages with no section on the home page always open in full.' }
        ] },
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
      id: 'access', group: 'Site', icon: '🔐', label: 'Editor access', adminOnly: true,
      desc: 'Who may sign in to this site’s editor, with a GitHub or Google account. Anyone not on this list is turned away.',
      panels: [
        { title: 'Allowed people', path: ['access'], help: 'This list is for this site only. Being on it gives no access to the other sites, and each of them has its own list. Google accounts: adding the email address here is all that is needed. GitHub accounts also need “write” access to this site’s repository on GitHub (Settings → Collaborators). Admins can change everything, including this list. Editors only see the sections you tick for them.', fields: [
          { key: 'users', label: '', type: 'list', addLabel: 'Add a person', itemLabel: (i) => `${i.provider === 'google' ? 'Google: ' + (i.login || '…') : 'GitHub: @' + (i.login || '…')} · ${i.role === 'admin' ? 'Admin' : 'Editor'}`, newItem: () => ({ provider: 'google', login: '', role: 'editor', sections: [] }), fields: [
            { key: 'provider', label: 'Signs in with', type: 'select', rerender: true, options: [{ value: 'github', label: 'GitHub account' }, { value: 'google', label: 'Google account' }] },
            { key: 'login', label: 'GitHub username, or full Google email address', type: 'text', hint: 'For Google, type the whole address, e.g. name@gmail.com.' },
            { key: 'role', label: 'Role', type: 'select', rerender: true, options: [{ value: 'admin', label: 'Admin: everything' }, { value: 'editor', label: 'Editor: only ticked sections' }] },
            { key: 'sections', label: 'Sections this editor may change', type: 'checks', wide: true, showIf: (i) => i.role !== 'admin', options: () => SECTIONS.filter(x => x.panels && !x.adminOnly).map(x => ({ value: x.id, label: x.label })) }
          ] }
        ] },
        window.PFExtras.SIGNIN_PANEL
      ]
    },
    { ...window.PFExtras.SSL_SECTION, group: 'Site' },
    {
      id: 'site', group: 'Site', icon: '🎨', label: 'Look & identity',
      desc: 'Your name, logo, colours and fonts. These apply to every page.',
      panels: [
        { title: 'Identity', path: ['site'], fields: [
          { key: 'name', label: 'Your name', type: 'text' }, { key: 'role', label: 'Your job title', type: 'text' },
          { key: 'logoText', label: 'Logo text', type: 'text', hint: 'Shown when no logo image is uploaded.' },
          { key: 'logo', label: 'Logo image (optional)', ...img('free', 400, 100, { contain: true, hint: 'A wide PNG or SVG with a transparent background. Shown 40px tall.' }), wide: true },
          { key: 'favicon', label: 'Browser tab icon', ...img('1:1', 512, 512, { contain: true, hint: 'A simple square icon.' }), wide: true },
          { key: 'metaDescription', label: 'Description for Google', type: 'textarea', wide: true, hint: 'One or two sentences shown in search results.' },
          { key: 'footerText', label: 'Footer text', type: 'text', wide: true }
        ] },
        { title: 'Theme', path: ['site', 'theme'], help: 'A theme changes the whole look of the site. Picking one also sets matching colours and fonts below, which you can still change.', fields: [
          { key: 'preset', label: 'Site theme', type: 'preset', wide: true }
        ] },
        { title: 'Layout', path: ['site', 'theme'], help: 'How the pages are arranged. Works with every theme above. Click 👁 Preview to try them.', fields: [
          { key: 'layout', label: 'Page layout', type: 'tiles', options: 'LAYOUTS', def: 'standard', wide: true },
          { key: 'hero', label: 'Top banner style (home page)', type: 'tiles', options: 'HEROES', def: 'split', wide: true, hint: 'Full-screen uses your home page photo as the background. A wide photo (16:9, at least 1920 × 1080) looks best there.' }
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
    return [{ value: 'video', label: '🎬 Video' }].concat(BUILT_IN_PAGES.filter(p => p.value !== 'home').map(p => ({ value: p.value, label: p.label })))
      .concat((D.pages || []).map(p => ({ value: 'page:' + p.slug, label: 'Extra page: ' + p.title })));
  }
  function linkOptions() {
    return BUILT_IN_PAGES.filter(p => !['cta', 'testimonials'].includes(p.value)).map(p => ({ value: p.value === 'home' ? '#/' : '#/' + p.value, label: 'Page: ' + p.label }))
      .concat((D.pages || []).filter(p => p.slug).map(p => ({ value: '#/p/' + p.slug, label: 'Extra page: ' + p.title })));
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
  const TOKEN_KEY = key('portfolio-admin-token'), GTOKEN_KEY = key('portfolio-admin-google');
  let ME = null; // the signed-in person: { login, role, sections }
  const helperApi = () => SITE.helper + '/sites/' + SITE.id;
  const getToken = () => sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || '';
  const gh = () => ({ owner: SITE.owner, repo: SITE.repo, branch: SITE.branch, token: getToken() });
  const connected = () => !!(ME && (ME.provider === 'google' || getToken()));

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
      ME ? `<span class="pill ok">● ${ME.provider === 'google' ? esc(ME.login) : '@' + esc(ME.login)} · ${esc(g.owner)}/${esc(g.repo)} (${esc(g.branch)})</span>` : `<span class="pill off">○ Not signed in</span>`,
      dirty ? `<span class="pill warn">Unpublished changes</span>` : `<span>Everything is published</span>`
    ].join('');
    $('#btn-publish').classList.toggle('pulse', dirty);
  }

  /* ================= Rendering ================= */
  function renderTabs() {
    let html = '', grp = '';
    for (const s of SECTIONS.filter(allowed)) {
      if (s.group !== grp) { grp = s.group; html += `<div class="tab-group">${esc(grp)}</div>`; }
      html += `<button data-tab="${s.id}" class="${s.id === current ? 'active' : ''}"><span>${s.icon}</span>${esc(s.label)}</button>`;
    }
    $('#tabs').innerHTML = html;
  }

  function allowed(s) {
    if (!ME || ME.role === 'admin') return true;
    if (s.adminOnly) return false;
    return s.id === 'start' || (ME.sections || []).includes(s.id);
  }
  function renderSection() {
    const s = SECTIONS.find(x => x.id === current && allowed(x)) || SECTIONS[0];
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
      case 'youtube': return window.PFExtras.youtubeField(P, v, label, hint);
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
        const cur = v == null && f.def ? f.def : v, has = opts.some(o => o.value === cur);
        return `<div class="field${wide}">${label}<select data-path="${P}"${f.rerender ? ' data-rerender="1"' : ''}>${!has ? `<option value="${esc(v || '')}" selected>${esc(v || '— choose —')}</option>` : ''}${opts.map(o => `<option value="${esc(o.value)}"${o.value === cur ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select>${hint}</div>`;
      }
      case 'toggle':
        return `<div class="field${wide}"><label class="switch"><input type="checkbox" data-kind="bool" data-path="${P}"${v === true || (v == null && f.defaultOn) ? ' checked' : ''}${f.rerender ? ' data-rerender="1"' : ''}> ${esc(f.label)}</label>${hint}</div>`;
      case 'lines':
        return `<div class="field${wide}">${label}<textarea data-kind="lines" data-path="${P}" rows="4">${esc((v || []).join('\n'))}</textarea>${hint}</div>`;
      case 'linkpick': {
        const opts = linkOptions(); const match = opts.some(o => o.value === v);
        return `<div class="field${wide}">${label}<div class="row"><select style="flex:1" data-linkpick="${P}">${opts.map(o => `<option value="${esc(o.value)}"${o.value === v ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}<option value="__custom"${match ? '' : ' selected'}>Other web address…</option></select></div>
          ${match ? '' : `<input type="text" style="margin-top:.4rem" data-path="${P}" value="${esc(v || '')}" placeholder="https://…">`}${hint}</div>`;
      }
      case 'checks': {
        const opts = (typeof f.options === 'function' ? f.options() : f.options); const set = new Set(v || []);
        return `<div class="field${wide}">${label}<div class="checks-row" data-checks="${P}">${opts.map(o => `<label class="switch small"><input type="checkbox" data-check="1" value="${esc(o.value)}"${set.has(o.value) ? ' checked' : ''}> ${esc(o.label)}</label>`).join('')}</div>${hint}</div>`;
      }
      case 'preset': {
        const cur = v || 'aurora';
        return `<div class="field wide"><div class="preset-grid">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" class="preset${k === cur ? ' on' : ''}" data-preset="${k}" data-target="${P}">
          <span class="sw" style="background:${p.mode === 'dark' ? '#0b0d14' : '#f7f8fc'}"><i style="background:${p.primary}"></i><i style="background:${p.accent}"></i><b style="font-family:'${p.headingFont}',sans-serif;color:${p.mode === 'dark' ? '#fff' : '#111'}">Aa</b></span>
          <span>${esc(p.label)}</span></button>`).join('')}</div></div>`;
      }
      case 'tiles': {
        const all = window.PF[f.options], cur = all[v] ? v : f.def;
        return `<div class="field wide">${label}<div class="tile-grid">${Object.entries(all).map(([k, o]) => `<button type="button" class="tile${k === cur ? ' on' : ''}" data-tile="${esc(k)}" data-target="${P}">${o.svg}<span>${esc(o.label)}</span></button>`).join('')}</div>${hint}</div>`;
      }
      case 'linkbtn':
        return `<div class="field"><a class="btn small" href="${esc(f.href)}" target="_blank" data-savefirst>${esc(f.label)}</a></div>`;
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
      case 'html': return f.render();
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
      ${f.kinds ? `<div class="add-row">${f.kinds.map(k => `<button type="button" class="add-btn" data-add="${pattr(path)}" data-kindof="${k.value}" data-schema="${esc(schemaId(f))}">＋ ${esc(k.label)}</button>`).join('')}</div>`
        : `<button type="button" class="add-btn" data-add="${pattr(path)}" data-schema="${esc(schemaId(f))}">＋ ${esc(f.addLabel || 'Add')}</button>`}</div>`;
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
    const g = gh();
    return `
      <div class="panel"><h2>Welcome, ${esc(ME ? (ME.name || (ME.provider === 'google' ? ME.login : '@' + ME.login)) : '')}</h2>
        <div class="steps">
          <div class="step"><div><b>Edit any section</b><p>Pick a section on the left. Change text, upload images, add or remove items. Use <b>Show on home page</b> inside a section to choose what the home page shows. Your work is saved automatically in this browser as a draft.</p></div></div>
          <div class="step"><div><b>Preview</b><p>Click <b>👁 Preview</b> to open your site with your changes. It updates live while you keep editing.</p></div></div>
          <div class="step"><div><b>Publish</b><p>Click <b>🚀 Publish</b>. Changes go to <b>${esc(g.owner)}/${esc(g.repo)}</b>, branch <b>${esc(g.branch)}</b>, and your live site updates in about a minute.</p></div></div>
        </div>
      </div>
      <div class="panel"><h2>Image sizes at a glance</h2>
        <p class="hint" style="margin-bottom:.8rem">Each image box also shows its best size. Bigger photos are fine: they are cropped and shrunk automatically.</p>
        <table style="width:100%;border-collapse:collapse;font-size:.9rem">
          ${[['Home photo', '800 × 800', 'Square 1:1'], ['About photo', '1000 × 1250', 'Portrait 4:5'], ['Project cover & gallery', '1200 × 800', 'Landscape 3:2'], ['Extra page banner', '2100 × 900', 'Wide 21:9'], ['Banner image', '600 × 600', 'Transparent PNG'], ['Company logo / testimonial photo', '200 × 200', 'Square 1:1'], ['Site logo', '400 × 100', 'Wide, transparent PNG/SVG'], ['Browser tab icon', '512 × 512', 'Square 1:1']]
            .map(r => `<tr style="border-top:1px solid var(--line)"><td style="padding:.5rem 0">${r[0]}</td><td><b>${r[1]}</b> px</td><td class="hint">${r[2]}</td></tr>`).join('')}
        </table>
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
    else if (el.dataset.kind === 'lines') val = val.split('\n').map(s => s.trim()).filter(Boolean);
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
      const btn = listEl && listEl.querySelector(':scope > .add-btn, :scope > .add-row > .add-btn');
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
    if (el.dataset.check) { const box = el.closest('[data-checks]'); setAt(D, JSON.parse(box.dataset.checks), [...box.querySelectorAll('input:checked')].map(x => x.value)); changed(false); return; }
    if (el.dataset.linkpick) { if (el.value !== '__custom') setAt(D, JSON.parse(el.dataset.linkpick), el.value); else setAt(D, JSON.parse(el.dataset.linkpick), 'https://'); changed(true); return; }
    if (!el.dataset.path) return;
    if (el.dataset.format === 'slug') { el.value = slugify(el.value); }
    const rr = readInput(el); changed(rr);
  });
  content.addEventListener('click', e => {
    if (e.target.closest('[data-savefirst]')) { saveDraft(); return; }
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
      arr.push(f.newItem ? f.newItem(d.kindof) : {});
      open.add(pkey(path.concat(arr.length - 1)));
      if (d.kindof === 'video') open.add(pkey(path.concat(arr.length - 1, 'videos', 0)));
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
    if (d.preset) {
      const p = PRESETS[d.preset], path = JSON.parse(d.target), base = path.slice(0, -1);
      setAt(D, path, d.preset);
      ['primary', 'accent', 'mode', 'font', 'headingFont', 'rounded'].forEach(k => setAt(D, base.concat(k), p[k]));
      changed(true); toast('Theme applied. Click 👁 Preview to see it.', 'ok'); return;
    }
    if (d.tile) { setAt(D, JSON.parse(d.target), d.tile); changed(true); toast('Changed. Click 👁 Preview to see it.', 'ok'); return; }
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
    if (!((D.access && D.access.users) || []).some(u => u.role === 'admin' && u.login)) return toast('Keep at least one admin under 🔐 Editor access, or nobody could sign in afterwards.', 'err', 8000);
    // tidy: page slugs
    (D.pages || []).forEach(ensureSlug);
    const btn = $('#btn-publish'); btn.disabled = true; btn.textContent = '⏳ Publishing…';
    if (ME.provider === 'google') { try { await publishViaWorker(btn); } finally { btn.disabled = false; btn.textContent = '🚀 Publish'; } return; }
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

  async function publishViaWorker(btn) {
    if (ME.exp * 1000 < Date.now() + 30000) { toast('Your Google sign-in expired (they last one hour). Your changes are saved here: sign out, sign in again, then Publish.', 'warn', 10000); return; }
    try {
      const out = JSON.parse(JSON.stringify(D)), stamp = Date.now().toString(36), files = [];
      collectUploads(out).forEach((u, n) => {
        const name = `assets/uploads/${slugify(u.path.filter(p => typeof p === 'string').join('-'))}-${stamp}${n}.${EXT[u.mime] || 'bin'}`;
        files.push({ path: name, base64: u.b64 }); setAt(out, u.path, name);
      });
      btn.textContent = '⏳ Saving…';
      const r = await fetch(helperApi() + '/publish', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + ME.idToken },
        body: JSON.stringify({ content: JSON.stringify(out, null, 2) + '\n', files, message: 'Update site content from editor (' + ME.login + ')' }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || ('helper answered ' + r.status));
      D = normalize(j.content); publishedJSON = JSON.stringify(D); localStorage.removeItem(DRAFT_KEY);
      updateStatus(); renderSection(); setBanner('');
      toast('🎉 Published! Your live site will show the changes in about a minute.', 'ok', 8000);
    } catch (err) {
      toast('Publishing failed: ' + esc(err.message) + '. Your changes are still saved here.', 'err', 10000);
    }
  }

  async function fetchLive() {
    if (ME && ME.provider === 'google') return googleContent(ME.idToken);
    if (connected() && ME.provider !== 'google') {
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
  function openSettings() {
    $('#site-store').textContent = `${SITE.owner}/${SITE.repo} (${SITE.branch})`;
    $('#test-result').innerHTML = ME ? `Signed in as <b>${ME.provider === 'google' ? '' : '@'}${esc(ME.login)}</b> (${ME.role === 'admin' ? 'admin' : 'editor'}).` : '';
    $('#dlg-settings').showModal();
  }
  $('#btn-settings').onclick = openSettings;
  $('#btn-test').onclick = async () => {
    const res = $('#test-result'); res.textContent = 'Checking…';
    try {
      if (ME.provider === 'google') { await googleContent(ME.idToken); res.innerHTML = '✅ <b>Connected.</b> You can publish.'; return; }
      const repo = await api('GET', '');
      if (!repo.permissions || !repo.permissions.push) throw new Error('Your account can read but not change this repository.');
      await api('GET', `/git/ref/heads/${encodeURIComponent(gh().branch)}`);
      res.innerHTML = '✅ <b>Repository and branch found.</b> You can publish.';
    } catch (err) { res.innerHTML = '❌ ' + esc(err.message); }
    updateStatus();
  };
  $('#btn-disconnect').onclick = signOut;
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
    let live; try { live = normalize(await fetchLive()); } catch (e) { return toast(e.message, 'err', 9000); }
    localStorage.removeItem(DRAFT_KEY); D = live; publishedJSON = JSON.stringify(D);
    open.clear(); renderSection(); updateStatus(); setBanner(''); toast('Changes discarded.');
  };

  /* ================= Top bar ================= */
  $('#btn-preview').onclick = () => { saveDraft(); window.open('../?preview=1#/', key('portfolio-preview')); };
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
  /* ================= Sign-in ================= */
  const say = (msg, kind) => { const m = $('#login-msg'); m.innerHTML = msg; m.className = 'hint ' + (kind || ''); };
  function normalize(c) {
    c.home = c.home || { sections: [] }; c.nav = c.nav || []; c.pages = c.pages || [];
    c.access = c.access || { users: [] };
    c.cv = cvConfig(c);
    c.site = c.site || {}; c.site.theme = c.site.theme || {}; c.site.theme.preset = c.site.theme.preset || 'aurora';
    return c;
  }
  async function loadContent() {
    const live = normalize(await fetchLive());
    publishedJSON = JSON.stringify(live);
    const draft = localStorage.getItem(DRAFT_KEY);
    D = draft ? normalize(JSON.parse(draft)) : JSON.parse(JSON.stringify(live));
    return { draft };
  }
  async function signIn(token, remember) {
    say('Checking your account…');
    const r = await fetch('https://api.github.com/user', { headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error(r.status === 401 ? 'That sign-in is not valid or has expired.' : 'GitHub did not answer (' + r.status + ').');
    const login = (await r.json()).login;
    (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
    ME = { login, provider: 'github', role: 'editor', sections: [] }; // no rights until the checks below pass
    let me, repo;
    try {
      repo = await api('GET', '').catch(() => null);
      const canWrite = !!(repo && repo.permissions && repo.permissions.push);
      const users = ((await fetchLive()).access || {}).users || []; // this site's own list, as it is live now
      me = users.find(u => u.provider !== 'google' && (u.login || '').trim().toLowerCase() === login.toLowerCase());
      if (!users.length && canWrite) me = { login, role: 'admin', sections: [], firstRun: true };
      if (!me) throw new Error(`Sorry, <b>@${esc(login)}</b> is not allowed to edit this site.`);
      if (!canWrite) throw new Error(`<b>@${esc(login)}</b> is on this site’s list, but has no write access to its repository (${esc(SITE.owner)}/${esc(SITE.repo)}). An admin can add it on GitHub under Settings → Collaborators. If you used an access token, it must include this repository.`);
    } catch (e) {
      ME = null; sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY);
      throw e;
    }
    ME = { login, provider: 'github', role: me.role === 'admin' ? 'admin' : 'editor', sections: me.sections || [] };
    const { draft } = await loadContent();
    if (me.firstRun) { D.access.users = [{ login, role: 'admin', sections: [] }]; changed(false); toast('You were added as the first admin. Publish to save the allowed list.', 'ok', 8000); }
    enterApp(draft);
  }
  function jwtPayload(t) { try { return JSON.parse(decodeURIComponent(escape(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return {}; } }
  // Reads this site's content through the sign-in helper, which first checks the person against this site's own list.
  async function googleContent(idToken) {
    let r;
    try { r = await fetch(helperApi() + '/content', { headers: { Authorization: 'Bearer ' + idToken }, cache: 'no-store' }); }
    catch (e) { throw new Error('Could not reach the sign-in helper.'); }
    const j = await r.json().catch(() => ({}));
    if (r.status === 404) throw new Error('Google sign-in is not ready yet: the sign-in helper needs its update (SETUP-GUIDE, “Sign-in helper”).');
    if (!r.ok) throw new Error(esc(j.error || 'The sign-in helper answered ' + r.status + '.'));
    return j;
  }
  async function googleSignIn(idToken) {
    say('Checking your account…');
    const p = jwtPayload(idToken);
    if (!p.email || !p.email_verified) throw new Error('Google did not confirm this email address.');
    if (p.exp * 1000 < Date.now()) throw new Error('Your Google sign-in expired. Please sign in again.');
    const users = ((await googleContent(idToken)).access || {}).users || [];
    const me = users.find(u => u.provider === 'google' && (u.login || '').trim().toLowerCase() === p.email.toLowerCase());
    if (!me) throw new Error(`Sorry, <b>${esc(p.email)}</b> is not allowed to edit this site.`);
    sessionStorage.setItem(GTOKEN_KEY, idToken);
    ME = { login: p.email, name: p.name, provider: 'google', idToken, exp: p.exp, role: me.role === 'admin' ? 'admin' : 'editor', sections: me.sections || [] };
    const { draft } = await loadContent();
    enterApp(draft);
  }
  function setupGoogle() {
    const box = $('#gbtn');
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => {
      google.accounts.id.initialize({ client_id: SITE.googleClientId, callback: async (resp) => { try { await googleSignIn(resp.credential); } catch (e) { say('❌ ' + e.message, 'err-t'); } } });
      google.accounts.id.renderButton(box, { theme: 'outline', size: 'large', text: 'signin_with', width: 340 });
    };
    s.onerror = () => { box.innerHTML = '<p class="hint">Google sign-in could not load.</p>'; };
    document.head.appendChild(s);
  }
  function signOut() {
    sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(GTOKEN_KEY); ME = null;
    try { window.google && google.accounts.id.disableAutoSelect(); } catch (e) { }
    location.replace(location.pathname);
  }
  function enterApp(draft) {
    $('#login').hidden = true; $('.app').hidden = false;
    setBanner('');
    if (draft && draft !== publishedJSON) setBanner('You have unpublished changes from last time. Click <b>🚀 Publish</b> when you are ready, or discard them under ⚙️ Connection &amp; backup.');
    const h = location.hash.slice(1); if (SECTIONS.some(s => s.id === h)) current = h;
    renderTabs(); renderSection(); updateStatus();
  }
  $('#btn-tok').onclick = async () => {
    const t = $('#tok').value.trim(); if (!t) return say('Paste your access token first.', 'err-t');
    try { await signIn(t, $('#remember').checked); } catch (e) { say('❌ ' + e.message, 'err-t'); }
  };
  $('#btn-gh-login').onclick = () => {
    const st = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));
    sessionStorage.setItem('pf-oauth-state', st); sessionStorage.setItem('pf-remember', $('#remember').checked ? '1' : '');
    location.href = 'https://github.com/login/oauth/authorize?' + new URLSearchParams({ client_id: SITE.githubClientId, scope: 'public_repo', state: st, redirect_uri: location.origin + location.pathname });
  };
  $('#btn-signout').onclick = signOut;
  // Way back in when the saved sign-in settings are wrong: use the originals from the code for this visit.
  const ORIGINAL_KEY = 'pf-original-signin:' + SITE.id;
  $('#btn-original').onclick = () => { sessionStorage.setItem(ORIGINAL_KEY, '1'); location.replace(location.pathname); };
  window.PFExtras.init({ D: () => D, ME: () => ME, api, toast });

  (async function init() {
    try { await loadContent(); }
    catch (e) { say('Could not load your site content. Make sure data/content.json exists.', 'err-t'); $('#login').hidden = false; return; }
    if (sessionStorage.getItem(ORIGINAL_KEY)) $('#original').hidden = true;
    else { await loadSignIn('../'); $('#original').hidden = Object.keys(SIGNIN_ORIGINAL).every(k => SITE[k] === SIGNIN_ORIGINAL[k]); }
    $('#login').hidden = false;
    setupGoogle();
    const gt = sessionStorage.getItem(GTOKEN_KEY);
    if (gt) { try { await googleSignIn(gt); return; } catch (e) { sessionStorage.removeItem(GTOKEN_KEY); } }
    const q = new URLSearchParams(location.search);
    if (q.get('code')) { // coming back from "Sign in with GitHub"
      history.replaceState({}, '', location.pathname + location.hash);
      if (q.get('state') !== sessionStorage.getItem('pf-oauth-state')) return say('Sign-in check failed. Please try again.', 'err-t');
      say('Signing in…');
      try {
        const r = await fetch(SITE.helper, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: q.get('code') }) });
        const j = await r.json();
        if (!j.access_token) throw new Error(esc(j.error_description || j.error || 'GitHub sign-in failed.'));
        await signIn(j.access_token, !!sessionStorage.getItem('pf-remember'));
      } catch (e) { say('❌ ' + (e.message || 'Could not reach the sign-in helper.'), 'err-t'); }
      return;
    }
    const t = getToken();
    if (t) { try { await signIn(t, !!localStorage.getItem(TOKEN_KEY)); } catch (e) { say('Please sign in again.'); } }
  })();
})();
