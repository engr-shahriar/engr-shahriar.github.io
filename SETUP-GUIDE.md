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

## 2. Create an access token for the editor (one time)

The token is like a key that lets the editor save to *this one repository* only.

1. On GitHub, open your profile picture → **Settings** → **Developer settings** (bottom left) → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
2. Name: `Portfolio editor`. Expiration: choose what you like (e.g. 1 year; you'll make a new one when it expires).
3. **Repository access**: *Only select repositories* → pick your site's repository.
4. **Permissions** → **Repository permissions** → **Contents**: set to **Read and write**. Leave everything else as it is.
5. Click **Generate token** and copy it (it starts with `github_pat_`). GitHub shows it only once.

## 3. Connect the editor

1. Open `https://YOURUSERNAME.github.io/admin/` (or `.../REPO-NAME/admin/`). Bookmark it. It isn't linked anywhere on your site.
2. Click **⚙️ Connection & backup** (bottom left).
3. Username and repository are usually filled in for you. Paste your token, then click **Save & test connection**. You should see **✅ Connected!**

Do this once on each computer or browser you use. On a shared computer, click **Disconnect** when you're done.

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

## Using your own domain (optional)

In the repository, open **Settings → Pages → Custom domain**, enter your domain, and follow GitHub's instructions for your domain's DNS settings.

## Trying it on your computer (optional)

The site loads its content file, so opening `index.html` by double-clicking won't work. Use any small local web server, for example the free VS Code extension "Live Server", then open the address it gives you.
