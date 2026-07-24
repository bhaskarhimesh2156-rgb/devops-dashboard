# DevOps Dashboard — Setup & Deployment Guide

This guide assumes you have never used a terminal, Git, GitHub, Render, or
Vercel before. Follow it in order — don't skip steps. Every command below
is meant to be copy-pasted exactly as written.

**Project folders** (after unzipping): `backend/` (FastAPI) and `frontend/`
(React). If you ever see a folder called `forntend`, that's a typo — it
must be renamed to `frontend` or nothing below will work.

---

## PART A — Local setup

### A1. Install the tools

**Windows:**
1. **Python 3.12** — go to https://www.python.org/downloads/, download the
   latest 3.12.x installer. Run it. **On the first install screen, check
   the box "Add python.exe to PATH"** before clicking Install — this is
   the single most common mistake beginners make.
2. **Node.js 20+** — go to https://nodejs.org, download the "LTS" version,
   run the installer, click Next through all the defaults.
3. **Git** — go to https://git-scm.com/download/win, download and run the
   installer, defaults are fine throughout.
4. **PostgreSQL 16** — go to https://www.postgresql.org/download/windows/,
   download the installer from the EDB link. During install, it will ask
   you to set a password for the `postgres` superuser — **write this down**,
   you'll need it below. Leave the port as `5432`.
5. **Redis** — Redis doesn't officially support Windows. The easiest path
   is Docker Desktop instead: go to https://www.docker.com/products/docker-desktop/,
   install it, open it once so it finishes setup, and leave it running in
   the background. You'll use it to run Redis (and optionally everything
   else — see Option A below).

**Mac:**
1. Install [Homebrew](https://brew.sh) first if you don't have it — open
   Terminal (press `Cmd+Space`, type "Terminal", press Enter) and paste:
   ```bash
   /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
   ```
2. Then, in the same Terminal window:
   ```bash
   brew install python@3.12 node git postgresql@16 redis
   brew services start postgresql@16
   brew services start redis
   ```

Verify everything installed by opening a fresh terminal and running:
```bash
python3 --version
node --version
git --version
```
Each should print a version number, not an error.

### A2. Create the local database

**Windows** (open the "SQL Shell (psql)" app installed with PostgreSQL,
press Enter through the prompts until it asks for a password, then enter
the password you set during install):
```sql
CREATE DATABASE devops_dashboard;
```
Then type `\q` and press Enter to exit.

**Mac:**
```bash
createdb devops_dashboard
```

### A3. Run the backend locally

Open a terminal, `cd` into the unzipped project folder, then:

```bash
cd backend
python3 -m venv .venv
```
Activate the virtual environment:
- **Windows (PowerShell):** `.venv\Scripts\Activate.ps1`
- **Windows (Command Prompt):** `.venv\Scripts\activate.bat`
- **Mac:** `source .venv/bin/activate`

You should now see `(.venv)` at the start of your terminal prompt. Then:
```bash
pip install -r requirements.txt
cp .env.example .env          # Windows: copy .env.example .env
```
Open the new `.env` file in any text editor and set:
```
JWT_SECRET_KEY=any-long-random-string-at-least-32-characters
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/devops_dashboard
REDIS_URL=redis://localhost:6379/0
CORS_ORIGINS=http://localhost:5173
```
(Replace `YOUR_PASSWORD` with the Postgres password from step A2. If you're
using Docker Desktop for Redis, start it first: `docker run -d -p 6379:6379 redis:7-alpine`.)

Run the migration, then start the server:
```bash
alembic upgrade head
uvicorn app.main:app --reload
```
**What you should see:** no errors, and a line like `Uvicorn running on
http://127.0.0.1:8000`. Open http://localhost:8000/health in your browser
— you should see `{"status":"ok","environment":"local","checks":{"database":"ok","redis":"ok"}}`.
If `checks` shows an error instead, your `DATABASE_URL` or `REDIS_URL` is
wrong — fix it in `.env` and restart `uvicorn`.

### A4. Run the frontend locally

Open a **second** terminal (leave the backend running in the first one):
```bash
cd frontend
npm install
npm run dev
```
**What you should see:** a line like `Local: http://localhost:5173/`.
Open that URL in your browser — you should land on a dark **"Sign in"**
screen. Click "Sign up", create an account, and you should land in the
dashboard. If this works, your local setup is correct.

---

## PART B — GitHub

### B1. Create a GitHub account (skip if you have one)
Go to https://github.com/signup and follow the prompts.

### B2. Create a new empty repository
1. Click the **+** icon in the top-right corner of any GitHub page →
   **New repository**.
2. Repository name: `devops-dashboard` (or anything you like).
3. Leave it **Public** or **Private**, your choice.
4. **Do not** check "Add a README file" — you already have project files.
5. Click the green **Create repository** button.
6. You'll land on a page with setup instructions — leave this tab open.

### B3. Generate a Personal Access Token (PAT)
GitHub no longer accepts your account password for `git push` over HTTPS —
you need a token instead.
1. Click your profile picture (top-right) → **Settings**.
2. Scroll to the bottom of the left sidebar → **Developer settings**.
3. Left sidebar → **Personal access tokens** → **Tokens (classic)**.
4. Click **Generate new token** → **Generate new token (classic)**.
5. Give it a note like "devops-dashboard-laptop", set an expiration (90
   days is fine), and check the **repo** checkbox (this checks all
   sub-boxes under it automatically).
6. Click **Generate token** at the bottom.
7. **Copy the token now** — GitHub only shows it once. Paste it somewhere
   safe temporarily (a notes app), not in your code.

### B4. Push the project
Back in your terminal, from the project's root folder (the one containing
both `backend/` and `frontend/`):
```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/devops-dashboard.git
git push -u origin main
```
When prompted for a username, enter your GitHub username. When prompted
for a password, **paste the token from B3** (not your GitHub password —
it will be rejected).

---

## PART C — Render (backend + Postgres + Redis)

Render's free web services have **no shell/terminal access** — this is
why the project's `Dockerfile` runs `alembic upgrade head` automatically
on every container start (see `backend/docker-entrypoint.sh`). You don't
need to run any migration command by hand on Render.

### C1. Sign up
Go to https://render.com, sign up (signing up with GitHub is easiest —
it also connects your repos automatically).

### C2. Create the Postgres database
1. In the Render Dashboard, click **New** → **Postgres**.
2. Give it a Name (e.g. `devops-dashboard-db`).
3. Choose a Region (pick one close to you — remember it, use the same
   region for everything else below).
4. Under Instance Type, choose **Free**.
5. Click **Create Database**.
6. Wait for its status to become "Available", then open its page and find
   the **Internal Database URL** field (not "External" — internal is
   faster and free, and works because your web service will run in the
   same region). Click to copy it. It looks like:
   `postgresql://user:password@dpg-xxxxx-a/dbname`
   **Keep this tab open** — you'll paste this value into the web service
   in step C4.

   ⚠️ **Render's free Postgres databases expire 30 days after creation**
   (with a 14-day grace period to upgrade before deletion). For a class
   project this is usually fine — just know your data won't be there
   forever unless you upgrade to a paid plan.

### C3. Create the Key Value (Redis) instance
1. Click **New** → **Key Value**.
2. Give it a Name (e.g. `devops-dashboard-redis`).
3. Same Region as your database.
4. Instance Type: **Free**.
5. Click **Create Key Value**.
6. Once it's "Available", open its page and copy the **Internal Redis
   URL** the same way. It looks like: `redis://red-xxxxx:6379`

### C4. Create the Web Service (backend)
1. Click **New** → **Web Service**.
2. Connect your GitHub account if prompted, then select your
   `devops-dashboard` repository.
3. Give it a Name (this becomes part of your URL, e.g.
   `devops-dashboard-api` → `devops-dashboard-api.onrender.com`).
4. **Root Directory**: `backend` — this is critical, it tells Render
   where the Dockerfile lives.
5. **Runtime**: Render should auto-detect **Docker** since there's a
   `Dockerfile` in that folder. If it offers a choice, pick Docker.
6. Instance Type: **Free**.
7. Scroll to **Environment Variables** and add each of these (click "Add
   Environment Variable" for each row):

   | Key | Value | Where it comes from |
   |---|---|---|
   | `ENVIRONMENT` | `production` | fixed |
   | `DEBUG` | `false` | fixed |
   | `JWT_SECRET_KEY` | *(see below)* | you generate this |
   | `DATABASE_URL` | *(paste)* | Internal Database URL from step C2 |
   | `REDIS_URL` | *(paste)* | Internal Redis URL from step C3 |
   | `CORS_ORIGINS` | `http://localhost:5173` for now | you'll update this in Part E once you have your Vercel URL |
   | `COOKIE_SECURE` | `true` | fixed — required for cross-domain cookies |
   | `COOKIE_SAMESITE` | `none` | fixed — required because frontend and backend are on different domains |
   | `FRONTEND_URL` | `http://localhost:5173` for now | you'll update this in Part E too |

   To generate `JWT_SECRET_KEY`, run this in your local terminal and
   paste the output:
   ```bash
   python3 -c "import secrets; print(secrets.token_hex(32))"
   ```
8. Click **Create Web Service**.

### C5. Confirm the backend deployed
Watch the **Logs** tab. You should see the migration step run
(`=== Running database migrations... === Migrations applied successfully ===`)
followed by uvicorn starting. If it fails, the log will show exactly why
(see Part F).

Once it says "Live", visit `https://YOUR-SERVICE-NAME.onrender.com/health`
in your browser. Expect:
```json
{"status":"ok","environment":"production","checks":{"database":"ok","redis":"ok"}}
```
If you see this, your backend is fully deployed and connected to its
database and Redis.

---

## PART D — Vercel (frontend)

### D1. Sign up
Go to https://vercel.com and sign up with your GitHub account (this
auto-connects your repos).

### D2. Import the repo
1. On your Vercel dashboard, click **Add New** → **Project**.
2. Find your `devops-dashboard` repo in the list and click **Import**.
3. On the configuration screen, click **Edit** next to "Root Directory"
   and select `frontend`.
4. Framework Preset should auto-detect as **Vite** — leave it.
5. Expand **Environment Variables** and add:

   | Key | Value | Where it comes from |
   |---|---|---|
   | `VITE_API_BASE_URL` | `https://YOUR-SERVICE-NAME.onrender.com/api/v1` | your Render backend URL from Part C, with `/api/v1` appended |

6. Click **Deploy**.

### D3. Get your live URL
Once the build finishes, Vercel shows you a URL like
`https://devops-dashboard-xyz.vercel.app`. Open it — you'll see the
Sign in screen, but signing up won't work yet (the backend doesn't know
about this domain yet). That's expected — fix it in Part E.

---

## PART E — Connecting the two

1. Copy your **exact** Vercel URL (e.g. `https://devops-dashboard-xyz.vercel.app`
   — no trailing slash).
2. Go back to your Render Web Service → **Environment** tab.
3. Update these two variables:
   - `CORS_ORIGINS` → paste your Vercel URL
   - `FRONTEND_URL` → paste your Vercel URL
4. Click **Save Changes** — Render automatically redeploys the service
   when you change environment variables. Watch the Logs tab until it
   says "Live" again.

### Final end-to-end checklist
- [ ] Visit your Vercel URL, click Sign up, create an account with a
      valid password (10+ chars, upper/lower/digit/special character).
- [ ] You should land directly in the dashboard (no errors in the browser
      console — press F12 to check if something seems wrong).
- [ ] Refresh the page — you should stay logged in.
- [ ] Click Settings → Sign out — you should return to the Sign in screen.
- [ ] Log back in with the same email/password — it should work.
- [ ] **Confirm the account was really saved to the database**: on Render,
      open your Postgres instance → **Connect** (top right) → copy the
      **PSQL Command**, paste it into your local terminal (this connects
      directly to the live database using `psql`, which was installed
      alongside PostgreSQL in Part A), then run:
      ```sql
      SELECT id, email, created_at FROM users;
      ```
      You should see the row for the account you just created. Type `\q`
      to exit.

If every box is checked, the app is fully deployed and working end to end.

---

## PART F — Common errors and how to recognize them from logs alone

You won't have shell access on Render's free plan, so the **Logs** tab
(Render) and browser DevTools **Console/Network** tabs (Vercel/frontend)
are your only debugging tools. Here are the five most common issues for
this exact stack:

**1. CORS errors**
- *Symptom:* Browser console shows something like `has been blocked by
  CORS policy: No 'Access-Control-Allow-Origin' header`.
- *Cause:* `CORS_ORIGINS` on Render doesn't exactly match your Vercel URL
  (including `https://`, and no trailing slash).
- *Fix:* Copy the URL directly from your browser's address bar when
  visiting the deployed frontend, paste it into `CORS_ORIGINS` on Render,
  save, wait for redeploy.

**2. Cookies not being sent / user looks logged out immediately after login**
- *Symptom:* Login succeeds (200 response in Network tab) but the next
  request to `/users/me` returns 401, or you're bounced straight back to
  the Sign in screen.
- *Cause:* `COOKIE_SAMESITE` isn't set to `none`, or `COOKIE_SECURE` isn't
  `true`. Browsers silently drop cross-domain cookies that don't meet
  both conditions — there's no error message, which makes this confusing.
- *Fix:* Double-check both env vars on Render are exactly `none` and
  `true` (not `None`/`True`, lowercase matters), save, redeploy.

**3. Migrations never ran / "relation users does not exist" in logs**
- *Symptom:* Render logs show a Python traceback mentioning
  `UndefinedTableError` or `relation "users" does not exist`, or you never
  see the `=== Running database migrations ===` line at all in the logs.
- *Cause:* Either the Dockerfile isn't being used (wrong Root Directory —
  should be `backend`), or `DATABASE_URL` is wrong so the migration step
  itself failed silently before you noticed.
- *Fix:* Confirm Root Directory is `backend` in the service Settings.
  Scroll up in the Logs tab to find the actual migration output — with
  this project's Dockerfile, a failed migration prints its full traceback
  and stops the deploy (it won't fail silently), so the real error should
  be visible a few lines above where uvicorn would normally start.

**4. Wrong `DATABASE_URL` scheme**
- *Symptom:* Logs show something like `sqlalchemy.exc.InvalidRequestError`
  mentioning `postgres://` or a driver/dialect error.
- *Cause:* Some providers hand out URLs starting with `postgres://`
  instead of `postgresql://`. This project's `app/db/session.py` already
  normalizes `postgresql://` → `postgresql+asyncpg://` automatically, but
  it does **not** handle a bare `postgres://` prefix.
- *Fix:* If your copied URL starts with `postgres://`, manually change it
  to `postgresql://` before pasting it into Render's `DATABASE_URL`.
  (Render's own Postgres URLs already start with `postgresql://`, so this
  mainly matters if you ever switch database providers.)

**5. Mismatched folder names / build fails immediately with "no such file"**
- *Symptom:* Render or Vercel build fails within a few seconds with an
  error like `Dockerfile not found` or `package.json not found`.
- *Cause:* The Root Directory setting (`backend` on Render, `frontend` on
  Vercel) doesn't match the actual folder name in your repo — often
  because a folder got renamed locally but the change wasn't committed
  and pushed, or a typo crept back in.
- *Fix:* Check your GitHub repo in the browser — confirm you see exactly
  `backend/` and `frontend/` (no typos) at the top level, and that the Root
  Directory field on each platform matches exactly.
