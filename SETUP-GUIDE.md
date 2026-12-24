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

The editor at `https://engr.shahriar.pro/admin/` (or `https://YOURUSERNAME.github.io/admin/`) shows a sign-in screen. Only GitHub accounts on the **allowed list** get in. Everyone else sees "Sorry, you are not allowed". You manage the list under **🔐 Editor access**:

- **Admin:** can change everything, including the allowed list.
- **Editor:** sees only the sections you tick for them (for example, only Strengths).
- Each person also needs **write access** to the repository on GitHub (repository → Settings → Collaborators) to publish.

There are two ways to sign in.

**A. "Sign in with GitHub" button (easiest every day).** This uses the GitHub OAuth app and Cloudflare worker from your earlier site. Their details are already filled in under 🔐 Editor access. One-time fix: on GitHub open **Settings → Developer settings → OAuth Apps →** your app, and set **Authorization callback URL** to your editor address, e.g. `https://engr.shahriar.pro/admin/`. If your worker only accepts requests from your old site address, add the new one there too.

**B. Access token (always works).**
1. On GitHub: profile picture → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
2. **Repository access**: *Only select repositories* → your site's repository.
3. **Permissions → Repository permissions → Contents**: **Read and write**.
4. Generate, copy it (starts with `github_pat_`), and paste it under "Use an access token instead" on the sign-in screen.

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

**Look & identity** sets your name, logo, CV (PDF), colours, fonts, corner style, default dark or light mode, and social links.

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
