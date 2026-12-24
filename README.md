# Portfolio site

A fast, responsive portfolio that you edit through a hidden no-code editor at `/admin/`. It runs on GitHub Pages for free.

- Pages: Home (a short version of every section), About, Skills, Experience, Services, Portfolio (with project detail pages and filters), Contact, plus any number of extra pages you create.
- Content: `data/content.json` (a file-based database). Images: `assets/uploads/`.
- Editor: `/admin/` (GitHub sign-in, allowed users and roles) saves drafts in the browser, shows a live preview, and publishes to GitHub in one commit.

Start with **SETUP-GUIDE.md**.

## Files

```
index.html            public site (single page, hash routes like #/about)
assets/css/style.css  design (colours and fonts come from content.json)
assets/js/common.js   shared helpers (safe Markdown, icons)
assets/js/app.js      renders every page from content.json
data/content.json     all text, links, settings
assets/uploads/       images and files
admin/                hidden editor (index.html, admin.js, admin.css)
```
