# The Dispatch Register

A leather-bound record of every document you submit to an official — its
version, the day it went, the mode it travelled by, and where the final copy
now rests. Runs on your own machine, backs up to your own Google Drive, and
deploys to the web with Vercel.

Built with **Next.js 15**, **React 19** and **TypeScript**.

---

## What it does

- **Landing page** (`/`) — the register's cover.
- **The register** (`/register`) — record submissions, add versions to a
  document over time, filter by category / official / mode / status, mark
  acknowledgements, and export a CSV for any month.
- **Google Drive backup** — connect your Google account once; a single tidy
  backup file is kept in *your* Drive. Load it back on any device.
- Works offline after first load. Data lives in your browser and in your Drive
  — there is no separate account and no server holding your records.

---

## 1. Install the tools (once per computer)

You need two free programs:

1. **Node.js** — the engine that runs the app. Download the **LTS** version
   from <https://nodejs.org> and install it.
2. **Visual Studio Code** — the editor. Download from
   <https://code.visualstudio.com>.

To check Node installed, open VS Code → **Terminal → New Terminal**, and type:

```bash
node -v
```

You should see a version number like `v20.x`.

---

## 2. Run it locally in VS Code

1. Unzip this project somewhere permanent (not your Downloads folder).
2. In VS Code: **File → Open Folder…** and choose the `dispatch-register` folder.
3. Open the terminal (**Terminal → New Terminal**) and run:

```bash
npm install
npm run dev
```

4. Open <http://localhost:3000> in your browser. The register works
   immediately. (Google Drive backup needs step 4 below — everything else
   works without it.)

Press `Ctrl + C` in the terminal to stop the server.

---

## 3. Put it on GitHub

Create a free account at <https://github.com> if you don't have one, then make
a **new empty repository** (no README, no .gitignore — this project already
has them). Copy its address, then in the VS Code terminal:

```bash
git init
git add .
git commit -m "Dispatch Register — first commit"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/dispatch-register.git
git push -u origin main
```

> The `.env.local` file with your secrets is ignored by Git on purpose — it
> will **not** be uploaded. That is correct and safe.

---

## 4. Set up Google Drive backup

This is the only fiddly part. You are telling Google to trust your own app.

1. Go to <https://console.cloud.google.com> and create a **new project**
   (top bar → project dropdown → **New Project**). Name it *Dispatch Register*.
2. **APIs & Services → Library** → search **Google Drive API** → **Enable**.
3. **APIs & Services → OAuth consent screen**:
   - User type: **External** → Create.
   - Fill app name (*Dispatch Register*), your e-mail, save through the steps.
   - Under **Test users**, add your own Gmail address. (While the app is in
     "testing" mode only the users you list here can connect — that's fine for
     personal use.)
4. **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**.
   - **Authorized redirect URIs → Add URI**:
     `http://localhost:3000/api/drive/callback`
   - (After you deploy in step 5, come back and add
     `https://YOUR-APP.vercel.app/api/drive/callback` too.)
   - Create. Copy the **Client ID** and **Client secret**.
5. In the project, copy `.env.example` to a new file called **`.env.local`**
   and fill it in:

```bash
GOOGLE_CLIENT_ID=...paste client id...
GOOGLE_CLIENT_SECRET=...paste client secret...
GOOGLE_REDIRECT_URI=http://localhost:3000/api/drive/callback
APP_SECRET=any-long-random-text-you-like
```

6. Stop the server (`Ctrl + C`) and run `npm run dev` again so it reads the new
   file. On `/register`, click **Connect & back up** — Google will ask you to
   approve, then it saves a `dispatch-register-backup.json` file in your Drive.

> The app uses the full **Drive** permission because it uploads your files
> straight into the folder you choose for each official. Only you use your own
> OAuth app (you added yourself as the test user), so this access stays private
> to you.

### Uploading files

On the record form there's an **⬆ Upload file to this folder** button. Paste an
official's Drive folder link first (in *Officials & folders*, or on the form),
then upload — the file is saved into that person's folder and the view link
fills in automatically. Each entry then shows **View file**, **Download** and
**Open folder**. To let someone else see a file, open it in Drive and set it to
*Anyone with the link — Viewer*.

---

## 5. Deploy to Vercel

1. Create a free account at <https://vercel.com> and sign in **with GitHub**.
2. **Add New → Project**, and import your `dispatch-register` repository.
3. Before deploying, open **Environment Variables** and add the same four keys
   from your `.env.local`, but change the redirect URI to your live address:

   ```
   GOOGLE_CLIENT_ID        = ...
   GOOGLE_CLIENT_SECRET    = ...
   GOOGLE_REDIRECT_URI     = https://YOUR-APP.vercel.app/api/drive/callback
   APP_SECRET              = ...
   ```

4. Click **Deploy**. After a minute you'll get a live address.
5. Go back to **Google Cloud → Credentials → your OAuth client** and add that
   same `https://YOUR-APP.vercel.app/api/drive/callback` to the authorized
   redirect URIs. Save.

Done. Every time you `git push`, Vercel rebuilds and redeploys on its own.

---

## Keeping your records safe

- **Back up to Drive** at the end of each month — one click.
- The local copy lives in your browser. Clearing browser data with "cookies
  and site data" ticked will erase it, so the Drive backup is your safety net.
- **Export CSV** gives you a spreadsheet, one row per submission, for the file.

---

## Project layout

```
dispatch-register/
├── app/
│   ├── layout.tsx            fonts + shell
│   ├── page.tsx              the landing page (register cover)
│   ├── globals.css           leather-and-brass design tokens
│   ├── register/page.tsx     loads the register
│   └── api/drive/            Google Drive: auth, callback, save, load, status, disconnect
├── components/Register.tsx   the register itself (entries, versions, filters, CSV, sync)
├── lib/google.ts             Google OAuth + Drive helpers
├── .env.example              template for your secrets
├── tailwind.config.ts        colours & fonts
└── package.json
```

---

*A private record — not for circulation.*
