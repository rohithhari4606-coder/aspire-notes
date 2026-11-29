# ASPIRE Student Portal

Free to run:
- Website: GitHub Pages
- Accounts, chapter list, approvals and login history: a Google Sheet in your own Google account, run by Google Apps Script
- Notes: your Google Drive files

After the one-time setup below, everything is done from the website: approve students, add chapters (name + Drive link), manage accounts, view login activity.

---

## Part 1 — Set up the backend (Google Sheet + Apps Script) · about 10 minutes

1. Go to sheets.google.com and create a blank spreadsheet. Name it `ASPIRE Portal Data`.
2. In the sheet, click Extensions → Apps Script. A code editor opens.
3. Delete everything in the editor (`function myFunction() {}`), then open `backend/Code.gs` from this folder in Notepad, copy all of it, and paste it in.
4. At the top of the code, fill in YOUR SETTINGS:
   - `ADMIN_EMAIL` — your Gmail address (registration requests go here)
   - `ADMIN_USERNAME` — the username you want for the admin login (e.g. `rohith`)
   - `ADMIN_INITIAL_PASSWORD` — your admin password (at least 10 characters)
   - `SITE_URL` — leave empty for now; fill in after Part 2
5. Click the Save icon (💾).
6. In the toolbar, choose the function `setup` from the dropdown next to "Debug", then click Run.
7. Google asks for permission: Review permissions → choose your account → "Google hasn't verified this app" → Advanced → Go to (unsafe) → Allow. (It's your own script, so this is safe.)
8. When the log says "Setup complete", delete your password from `ADMIN_INITIAL_PASSWORD` (leave `""`) and Save again. Your sheet now has tabs: Users, Chapters, Sessions, LoginLog.
9. Click Deploy → New deployment → click the gear ⚙ → choose Web app.
   - Description: `ASPIRE portal`
   - Execute as: Me
   - Who has access: Anyone
   - Click Deploy, then copy the Web app URL (it ends in `/exec`).

## Part 2 — Put the website on GitHub Pages · about 5 minutes

1. Open `config.js` in Notepad and paste your Web app URL between the quotes:
   `window.API_URL = "https://script.google.com/macros/s/....../exec";`
2. On github.com create a new repository (e.g. `aspire-notes`), Public.
3. Click "uploading an existing file" and drag in everything from this folder (index.html, app.js, styles.css, particles.js, config.js, the `assets` folder). You don't need to upload the `backend` folder or this README.
4. Click Commit changes.
5. Settings → Pages → Branch: `main`, folder `/ (root)` → Save. After 1–2 minutes your link appears, like `https://YOUR-USERNAME.github.io/aspire-notes/`.
6. Optional: go back to Apps Script, put that link in `SITE_URL`, Save, then Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy. (Emails will then include the site link.)

If you already uploaded the old version: open the repository, delete `content.js`, and upload the new files (GitHub replaces files with the same name).

## Using it

Admin: open your site and sign in with your admin username and password. You'll see an Admin icon.
- Requests — approve (choose courses) or reject new students.
- Students — search, change courses, disable/reactivate, reset password (gives a temporary password), delete.
- Chapters — choose course + folder, type the chapter name, paste the Google Drive link, click Add. Reorder with ↑ ↓, edit, or remove.
- Login activity — who signed in, when, logout time, device/browser, success/failure, session duration, with search and date filters.

New student: clicks "New student? Register", fills the form and picks a course. You get an email with a "Review request" button — tap it to Approve or Reject straight from your phone, or use the Requests tab. The student gets an email when approved, and only then can they sign in.

Sharing notes from Google Drive (for each file):
1. Right-click the file → Share → General access: "Anyone with the link" → Viewer.
2. Click the gear ⚙ in the Share box and untick "Viewers and commenters can see the option to download, print, and copy".
3. Copy link → paste it in the Admin → Chapters form.

## If you change the backend code later

After editing Code.gs, you must publish a new version: Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy. The URL stays the same.

## Honest limits

- Students only ever see the chapter list after signing in, and only for courses you assigned. But each note is a Drive file shared by link — anyone who gets that link can view it.
- Download/print buttons are hidden by Drive's setting and the site blocks right-click and print shortcuts. No website can stop screenshots or phone photos.
- The free Google backend can't see visitors' IP addresses, so the login log shows device and browser instead.
- Each action talks to Google, so it can take 1–2 seconds. Google's free limits (about 100 emails a day, generous script time) are far above what a coaching centre needs.
- Animations use the GPU and run at your screen's own refresh rate — 120 fps on 120 Hz screens, 60 fps on standard ones. They switch off automatically for people who turn on "reduce motion".
