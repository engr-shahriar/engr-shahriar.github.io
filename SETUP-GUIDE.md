# Your portfolio site: setup and editing guide

This guide is written for non-developers. You only need a free GitHub account.

## How it works (in plain words)

- Your whole site's text, links and settings live in **one file**: `data/content.json`. Think of it as a tiny database stored in a file.
- Your images live in the folder `assets/uploads/`.
- GitHub Pages shows these files as a website, for free.
- The hidden **editor** at `yoursite/admin/` lets you change everything with forms and buttons. When you press **Publish**, the editor saves the changes into your GitHub repository, and GitHub Pages updates your live site about a minute later.

Why not SQLite? GitHub Pages can only show files; it cannot run a database program. A JSON file does the same job here, can be edited from the browser, and every change is kept in GitHub's history, so you can always go back.

## 1. Put the site on GitHub Pages (one time, about 10 minutes)

1. Sign in at github.com and click **New repository** (the **+** at the top right).
2. Name it `YOURUSERNAME.github.io` (replace with your real username). This gives you the address `https://YOURUSERNAME.github.io`. Any other name also works; the address then becomes `https://YOURUSERNAME.github.io/REPO-NAME/`.
3. Choose **Public**, then click **Create repository**.
4. On the new repository page, click **uploading an existing file**. Drag in **everything inside** the `portfolio-site` folder (including the `admin`, `assets` and `data` folders and the `.nojekyll` file), then click **Commit changes**.
   - Tip: on a Mac, `.nojekyll` is hidden. Press Cmd+Shift+. in Finder to show it. It isn't essential, but it's good to include.
5. Go to **Settings → Pages**. Under **Build and deployment**, set **Source** to *Deploy from a branch*, **Branch** to `main` and folder `/ (root)`, then **Save**.
6. After 1 to 2 minutes, your site is live at the address from step 2.

## 2. Signing in to the editor

The editor at `https://engr-shahriar.github.io/admin/` shows a sign-in screen. Only GitHub or Google accounts on the **allowed list** get in. Everyone else sees "Sorry, you are not allowed". You manage the list under **🔐 Editor access**:

- **Admin:** can change everything, including the allowed list.
- **Editor:** sees only the sections you tick for them (for example, only Strengths).
- Each person also needs **write access** to the repository on GitHub (repository → Settings → Collaborators) to publish.

There are two ways to sign in.

**A. "Sign in with GitHub" button (easiest every day).** This uses the GitHub OAuth app and Cloudflare worker from your earlier site. Their details are already filled in under 🔐 Editor access. One-time fix: on GitHub open **Settings → Developer settings → OAuth Apps →** your app, and set **Authorization callback URL** to your editor address, `https://engr-shahriar.github.io/admin/`. If your worker only accepts requests from your old site address, add the new one there too.

**B. Access token (always works).**
1. On GitHub: profile picture → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
2. **Repository access**: *Only select repositories* → your site's repository.
3. **Permissions → Repository permissions → Contents**: **Read and write**.
4. Generate, copy it (starts with `github_pat_`), and paste it under "Use an access token instead" on the sign-in screen.

**C. "Sign in with Google".** Add a person under 🔐 Editor access → Allowed people, choose **Google**, and type their Gmail (or Google Workspace) address. They click the Google button and are in. Google people don't need a GitHub account: their Publish goes through your worker, which checks the allowed list again before saving. This needs the one-time worker setup in section 5. A Google sign-in lasts one hour, then they click the button again.

Turn off "Keep me signed in" on shared computers, and use **⎋ Sign out** when you're done.

### How safe is this?

GitHub Pages only serves public files, so no page there can be truly password-locked. The editor's code can be seen by anyone, but that doesn't matter: **saving goes through GitHub, and GitHub only accepts changes from accounts with write access to your repository.** The sign-in screen and allowed list keep everyone else out of the editor. Even someone who tampered with the page in their browser could not change your live site. The editor role is a convenience for trusted helpers. Anyone you give write access to the repository could technically change any file.

## 3. Where Publish saves

Under **🔐 Editor access → Where your site is stored**: username `engr-shahriar`, repository `engr-shahriar.github.io`, branch `claude1`. **The branch must be the one chosen in GitHub Settings → Pages.** If you later move the site to `main`, change it here too.

## 4. Everyday editing

1. Open the editor and pick a section on the left (Home page, About, Skills, and so on).
2. Change the text, add items with **＋ Add**, reorder with **↑ ↓**, duplicate with **⧉**, delete with **🗑**.
3. Changes are saved automatically **in your browser** as a draft. Nothing is public yet.
4. Click **👁 Preview** to see the site with your changes. Keep the preview tab open: it updates as you type.
5. Click **🚀 Publish** to make it live. Wait about a minute, then refresh your site.

## Images

Every image box shows its best size. You can upload any photo. If its shape doesn't match, a window lets you drag to choose the part to keep. Big photos are shrunk and compressed automatically.

| Where | Best size (pixels) | Shape |
|---|---|---|
| Home photo | 800 × 800 | Square 1:1 |
| About photo | 1000 × 1250 | Portrait 4:5 |
| Project cover and gallery | 1200 × 800 | Landscape 3:2 |
| Extra page banner | 2100 × 900 | Wide 21:9 |
| Company logo, testimonial photo | 200 × 200 | Square 1:1 |
| Site logo | 400 × 100 | Wide, transparent PNG or SVG |
| Browser tab icon | 512 × 512 | Square 1:1 |

New images upload when you press **Publish**.

## Home page: short versions with buttons

The home page shows a short version of every section. Inside each section, the **Show on home page** switch on an item decides whether it appears there, and the **Short summary** is what the home page shows. Each home card has a **More details** link that opens the full entry on its own page. Under **Home page → Sections on the home page** you can reorder sections, hide them, and add, rename or remove the buttons under each one (for example "Experience details" and "Education details").

## Adding new pages and links

- **New page:** go to **Extra pages** → **Create a new page**, write the content, then press **➕ Add to menu**. Press **🏠 Show on home page** if you also want a short version on the home page.
- **Link to another website** (e.g. your blog or a PDF): **Menu & links** → **Add a menu link** → *Link goes to: Another website / file*.
- **Hide a page** without deleting it: switch off **Show in menu** (Menu & links) or **Show this section** (Home page).
- **Change what the home page shows:** **Home page** → *Sections shown on the home page*. Reorder, hide, rename, and set how many items each shows.

## Contact form

GitHub Pages cannot send emails by itself. Two options:

- **Easiest (no setup):** leave *Form service address* empty. The form opens the visitor's email app with the message filled in.
- **Better:** create a free form at formspree.io, copy its address (looks like `https://formspree.io/f/abcxyz`) and paste it into **Contact → Form service address**. Messages then arrive in your inbox directly.

## Colours, fonts and look

**Look & identity** sets your name, logo, colours, fonts, corner style, default dark or light mode, and social links.

**Theme** (top of Look & identity) changes the whole site's style in one click: Aurora, Minimal, Corporate, Terminal, Glass, Bold, Elegant, Neon, Midnight gold, Ocean, Sunset, Paper, Pastel and Forest. Picking one also fills in matching colours and fonts, which you can still change. Click 👁 Preview to see it, then Publish.

**Layout** (just below) works with any theme:
- **Page layout:** Standard (menu on top), Wide (uses the full screen width), Centered (a narrow, focused column), Full-page slides (each home section fills the screen and snaps into place, with dots on the right to jump between them) and Side menu (the menu sits in a panel on the left; on phones it goes back to the top).
- **Top banner style:** Split (text beside your photo), Centered (photo above the text), Full-screen photo background (your home photo fills the screen behind the text; use a wide 16:9 photo, at least 1920 × 1080), Card (the banner in a framed panel) and Text only (a big headline, no photo).

## CV and résumé

Open **📑 CV & résumé** in the editor.

- **Résumé** = 1–2 pages, focused on recent and relevant work, short bullet points. Best for job applications.
- **CV** = full history: every role with details, education, projects, services and more. Best for academic, government, senior or international roles.

Choose what visitors can get: a **generated** CV/résumé made live from your site's information (always up to date), your **uploaded file** (PDF), or **both**. For each of résumé and CV you can pick the design, tick which sections appear, drag them into your order (↑ ↓ arrows), and set how many items show. Designs: **Modern** (two columns with a coloured sidebar), **ATS-friendly** (plain one column that job-portal robots read well), **Executive** (classic, serif), **Technical** (skill bars, engineer style) and **Like my website** (uses your site's colours). Use the **Preview résumé / Preview CV** buttons to check. Visitors can also pick a design if you allow it.

The visitor clicks **Download CV / Résumé**, types their name and email, and their browser saves a PDF. You get an email saying who downloaded it, with their IP address, approximate location (city, country, network), device, browser, screen and time. This needs the worker setup below. Without it, the notice is sent through your contact form service (FormSubmit) instead, with the device details but without IP and location.

The short privacy line under the form is editable. Keep it: collecting a name, email and IP address is personal data under privacy laws like GDPR, and telling visitors is the honest and legal way to do it.

## 5. Your helper worker (Google sign-in and download emails)

Your Cloudflare worker is a tiny free server. It already handles "Sign in with GitHub". The new version also checks Google sign-ins, saves for Google editors, and emails you on downloads. Do this once:

1. **Replace the worker code.** dash.cloudflare.com → Workers & Pages → your worker (`ancient-bird-5316`) → **Edit code** → delete everything → paste the whole of `worker/worker.js` from this site → **Deploy**.
2. **Add settings.** Worker → **Settings → Variables and Secrets → Add**. Use type *Secret* for the ones marked 🔒:
   - `GH_CLIENT_ID` and 🔒 `GH_CLIENT_SECRET`: from your GitHub OAuth app (already set if GitHub sign-in works).
   - `GOOGLE_CLIENT_ID`: the same Google client ID shown under 🔐 Editor access.
   - 🔒 `GH_WRITE_TOKEN`: a fine-grained GitHub token (section 2B) with **Contents: Read and write** on this repository only. The worker uses it to save for Google editors.
   - `REPO_OWNER` = `engr-shahriar`, `REPO_NAME` = `engr-shahriar.github.io`, `REPO_BRANCH` = `claude1`.
   - 🔒 `RESEND_API_KEY`: make a free account at resend.com → API Keys → Create. `NOTIFY_EMAIL` = the address that should get download emails. Optional `MAIL_FROM` once you verify your own domain in Resend (until then emails come from onboarding@resend.dev and can only go to your Resend account's email).
   - Optional `ALLOWED_ORIGINS`: your site addresses separated by commas, if you use a new domain. The defaults are engr-shahriar.github.io, engr.shahriar.pro and localhost:8000.
3. **Google sign-in setup.** console.cloud.google.com → APIs & Services → **Credentials** → your OAuth 2.0 Client ID (Web application) → **Authorized JavaScript origins** → add `https://engr-shahriar.github.io` (and `https://engr.shahriar.pro` later) → Save. If you made a new client, paste its ID under 🔐 Editor access → Google client ID, and in the worker's `GOOGLE_CLIENT_ID`.
4. **Publish once yourself with GitHub** after updating, so the new settings (CV, theme, Google) are saved to the live site before Google editors use it.

## Backups and undo

- **⚙️ Connection & backup → Download backup** saves all your text and settings into one file.
- **Restore from backup** loads it back (then Publish).
- **Discard unpublished changes** throws away your draft and goes back to what's live.
- Every publish is also saved in GitHub's history (the repository's **Commits** page), so any older version can be recovered.

## Is the editor safe?

The editor page itself is public but unlinked. It **cannot change anything without your token**, and the token lives only in your browser. Keep the token private. If you think it leaked, delete it on GitHub (Settings → Developer settings → Personal access tokens) and create a new one. You can also rename the `admin` folder to something only you know.

## Your own domain

The `CNAME` file holds `engr.shahriar.pro`, copied from your earlier site, so GitHub Pages keeps using that domain. To change it, edit `CNAME` or use **Settings → Pages → Custom domain**.

## Trying it on your computer (optional)

The site loads its content file, so opening `index.html` by double-clicking won't work. Use any small local web server, for example the free VS Code extension "Live Server", then open the address it gives you.
