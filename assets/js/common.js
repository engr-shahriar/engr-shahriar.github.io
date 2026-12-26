/* Shared helpers used by both the public site and the admin panel. */
(function (global) {
  'use strict';

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  // Only allow safe link targets (blocks javascript: and similar).
  const safeUrl = (u) => {
    u = String(u || '').trim();
    if (!u) return '';
    if (/^(https?:|mailto:|tel:|#|\/|\.\/|\.\.\/|assets\/|data:image\/)/i.test(u)) return u;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return '';
    return u;
  };

  function inline(text) {
    let s = esc(text);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, src) => `<img src="${esc(safeUrl(src.replace(/&amp;/g, '&')))}" alt="${alt}" loading="lazy">`);
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, href) => {
      const h = safeUrl(href.replace(/&amp;/g, '&'));
      const ext = /^https?:/i.test(h);
      return `<a href="${esc(h)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`;
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    return s;
  }

  // Small, safe Markdown renderer: headings, lists, quotes, paragraphs, bold, italic, links, images.
  function md(src) {
    const lines = String(src || '').replace(/\r/g, '').split('\n');
    let html = '', para = [], list = null;
    const flushPara = () => { if (para.length) { html += `<p>${inline(para.join(' '))}</p>`; para = []; } };
    const flushList = () => { if (list) { html += `<${list.type}>${list.items.map(i => `<li>${inline(i)}</li>`).join('')}</${list.type}>`; list = null; } };
    for (const raw of lines) {
      const line = raw.trim();
      let m;
      if (!line) { flushPara(); flushList(); continue; }
      if ((m = line.match(/^(#{1,4})\s+(.*)$/))) { flushPara(); flushList(); const n = Math.min(m[1].length + 1, 5); html += `<h${n}>${inline(m[2])}</h${n}>`; continue; }
      if ((m = line.match(/^[-*]\s+(.*)$/))) { flushPara(); if (!list || list.type !== 'ul') { flushList(); list = { type: 'ul', items: [] }; } list.items.push(m[1]); continue; }
      if ((m = line.match(/^\d+[.)]\s+(.*)$/))) { flushPara(); if (!list || list.type !== 'ol') { flushList(); list = { type: 'ol', items: [] }; } list.items.push(m[1]); continue; }
      if ((m = line.match(/^>\s?(.*)$/))) { flushPara(); flushList(); html += `<blockquote>${inline(m[1])}</blockquote>`; continue; }
      if (/^(-{3,}|\*{3,})$/.test(line)) { flushPara(); flushList(); html += '<hr>'; continue; }
      flushList(); para.push(line);
    }
    flushPara(); flushList();
    return html;
  }

  const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'item';

  const ICON_PATHS = {
    github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>',
    linkedin: '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/>',
    x: '<path d="M4 4l16 16M20 4L4 20"/>',
    twitter: '<path d="M4 4l16 16M20 4L4 20"/>',
    facebook: '<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
    instagram: '<rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><path d="M17.5 6.5h.01"/>',
    youtube: '<path d="M2.5 17a24 24 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.6 49.6 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24 24 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.6 49.6 0 0 1-16.2 0A2 2 0 0 1 2.5 17"/><path d="m10 15 5-3-5-3z"/>',
    email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    website: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    dribbble: '<circle cx="12" cy="12" r="10"/><path d="M19.13 5.09C15.22 9.14 10 10.44 2.25 10.94M21.75 12.84c-6.62-1.41-12.14 1-16.38 6.32M8.56 2.75c4.37 6 6 9.42 8 17.72"/>',
    behance: '<path d="M3 6h6a3 3 0 0 1 0 6H3zM3 12h7a3 3 0 0 1 0 6H3zM15 7h6M14 14h8a4 4 0 1 0-1.2 2.8"/>',
    whatsapp: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    telegram: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    close: '<path d="M18 6 6 18M6 6l12 12"/>',
    arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    external: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    quote: '<path d="M3 21c3 0 7-1 7-8V5c0-1.25-.76-2.02-2-2H4c-1.25 0-2 .75-2 1.97V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .01-1 1.03V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.76-2.02-2-2h-4c-1.25 0-2 .75-2 1.97V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z"/>'
  };
  const icon = (name, cls) => `<svg class="ico ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ICON_PATHS.website}</svg>`;

  const SOCIAL_NETWORKS = ['github', 'linkedin', 'x', 'facebook', 'instagram', 'youtube', 'dribbble', 'behance', 'whatsapp', 'telegram', 'email', 'website'];

  const FONTS = ['Inter', 'Poppins', 'Manrope', 'Space Grotesk', 'DM Sans', 'Outfit', 'Plus Jakarta Sans', 'Sora', 'IBM Plex Sans', 'Source Sans 3', 'JetBrains Mono', 'Playfair Display', 'Lora', 'Cormorant Garamond'];

  // Complete looks for the whole site. Picking one in the editor fills in its colours and fonts (still editable).
  const PRESETS = {
    aurora:    { label: 'Aurora (glowing gradients)', primary: '#6366f1', accent: '#22d3ee', mode: 'dark', font: 'Inter', headingFont: 'Space Grotesk', rounded: 'large' },
    minimal:   { label: 'Minimal (clean & flat)', primary: '#111827', accent: '#6b7280', mode: 'light', font: 'Inter', headingFont: 'Inter', rounded: 'medium' },
    corporate: { label: 'Corporate (trusted blue)', primary: '#1d4ed8', accent: '#0ea5e9', mode: 'light', font: 'IBM Plex Sans', headingFont: 'IBM Plex Sans', rounded: 'medium' },
    terminal:  { label: 'Terminal (engineer console)', primary: '#22c55e', accent: '#a3e635', mode: 'dark', font: 'IBM Plex Sans', headingFont: 'JetBrains Mono', rounded: 'none' },
    glass:     { label: 'Glass (frosted panels)', primary: '#8b5cf6', accent: '#06b6d4', mode: 'dark', font: 'Plus Jakarta Sans', headingFont: 'Sora', rounded: 'large' },
    bold:      { label: 'Bold (outlined & punchy)', primary: '#111111', accent: '#facc15', mode: 'light', font: 'DM Sans', headingFont: 'Space Grotesk', rounded: 'medium' },
    elegant:   { label: 'Elegant (serif headings)', primary: '#7c2d12', accent: '#b45309', mode: 'light', font: 'Source Sans 3', headingFont: 'Cormorant Garamond', rounded: 'medium' }
  };

  /* ---------- CV & résumé settings (defaults used until set in the editor) ---------- */
  const CV_SECTIONS = {
    summary: 'Profile summary', stats: 'Key numbers', skills: 'Skills', experience: 'Experience', projects: 'Selected projects',
    education: 'Education & training', services: 'What I offer', strengths: 'Strengths', details: 'Personal details'
  };
  const CV_TEMPLATES = {
    modern: 'Modern (two columns with sidebar)',
    ats: 'ATS-friendly (plain, one column)',
    executive: 'Executive (elegant serif)',
    technical: 'Technical (compact, skill bars)',
    site: 'Website look (your site colours)'
  };
  const sec = (key, limit, detail, visible = true) => ({ key, visible, title: '', limit, detail });
  const CV_DEFAULTS = {
    enabled: true,
    buttonLabel: 'Download CV / Résumé',
    showInHero: true,
    showInAbout: true,
    source: 'generated',          // generated | file | both
    visitorChoice: true,          // visitors may pick the design
    requireDetails: true,         // ask name + email before download
    notice: 'To send you this file, your name and email, plus basic technical details (IP address, device and approximate location), are shared with me so I know who downloaded it. Nothing is sold or shared with anyone else.',
    headline: '',
    photo: true,
    resume: { enabled: true, label: 'Résumé (1–2 pages, concise)', template: 'modern',
      sections: [sec('summary', 0, 'brief'), sec('skills', 0, 'brief'), sec('experience', 4, 'brief'), sec('projects', 3, 'brief'), sec('education', 3, 'brief'), sec('details', 0, 'brief')] },
    cv: { enabled: true, label: 'Full CV (complete history)', template: 'executive',
      sections: [sec('summary', 0, 'full'), sec('stats', 0, 'full'), sec('experience', 0, 'full'), sec('skills', 0, 'full'), sec('projects', 0, 'full'), sec('education', 0, 'full'), sec('services', 0, 'full'), sec('strengths', 0, 'full'), sec('details', 0, 'full')] }
  };
  function cvConfig(C) {
    const c = JSON.parse(JSON.stringify(CV_DEFAULTS));
    const u = (C && C.cv) || {};
    Object.keys(u).forEach(k => { if (k !== 'resume' && k !== 'cv') c[k] = u[k]; });
    ['resume', 'cv'].forEach(d => { if (u[d]) c[d] = { ...c[d], ...u[d] }; });
    return c;
  }

  global.PF = { esc, safeUrl, md, inline, slugify, icon, SOCIAL_NETWORKS, FONTS, PRESETS, CV_SECTIONS, CV_TEMPLATES, CV_DEFAULTS, cvConfig, DRAFT_KEY: 'portfolio-admin-draft' };
})(window);
