# Deploying Varatrac: Supabase + Vercel
### Set up your own copy, with cross-device sync, an iPhone home-screen app and optional AI weather reports

> **Last updated:** October 2026. This guide describes the app as it works today: password sign-in
> (with sign-up, password reset and an optional magic link), the Internal Weather AI tier, an Account
> panel for exporting and deleting data, and optional bot protection. This guide is only about getting a copy running.

---

## Overview

When you finish this guide, your app will:
- Live at a real URL (e.g. `https://my-tracker.vercel.app`)
- Let people sign up and sign in with an email and password (magic link and "forgot password" also work)
- Sync all data across your computer and iPhone
- Work as a home-screen app on iPhone (no App Store needed)
- Auto-deploy whenever you push code
- Optionally generate AI "Internal Weather" reports (2 per person per day)
- Let each person export or permanently delete their own data from the **Account** button

**Time required:** about 45–60 minutes the first time (plus ~15 minutes for the optional parts).

**What you'll need** (all have free tiers):
- A GitHub account: [github.com](https://github.com)
- A Supabase account: [supabase.com](https://supabase.com)
- A Vercel account: [vercel.com](https://vercel.com)
- Node.js on your computer (LTS version): [nodejs.org](https://nodejs.org)
- *Optional:* an Anthropic API key for the AI weather reports: [console.anthropic.com](https://console.anthropic.com)
- *Optional:* a Cloudflare account for the sign-up "I'm human" check: [cloudflare.com](https://cloudflare.com)

| Layer | Service | Role |
|---|---|---|
| Frontend | Vercel | Hosts the React app and one small server function (`api/weather.js`) |
| Database | Supabase (Postgres) | Stores every entry, protected by Row Level Security |
| Auth | Supabase Auth | Email + password, magic link, password reset |
| AI (optional) | Anthropic Claude Haiku | Writes the weather report; called only from the server function |
| Bot protection (optional) | Cloudflare Turnstile | Human check on the login/sign-up form |
| iPhone | Safari "Add to Home Screen" | Makes it feel like a native app |

---

## Part 1: Set Up the Database (Supabase)

### Step 1.1 — Create a Supabase account and project

1. Go to [supabase.com](https://supabase.com), click **Start your project** and sign up (GitHub is easiest).
2. Click **New project** and give it a name (e.g. `varatrac`).
3. Set a database password and **save it somewhere safe** (you rarely need it, but you can't recover it).
4. Pick the region closest to you and click **Create new project**. It takes 1–2 minutes.

### Step 1.2 — Run the database schema

`supabase-schema.sql` is the **single source of truth** for the whole database: every table, the
security rules, and the server functions. It's safe to run on a brand-new project, and it's also safe
to re-run later on an existing one (every statement is "create if missing" or guarded).

1. In your Supabase project, click **SQL Editor** in the left sidebar, then **New query**.
2. Open `supabase-schema.sql` from the project folder, copy **all** of it, and paste it into the editor.
3. Click **Run** (or press `Cmd+Enter`). You should see `Success. No rows returned`.

> **What this creates**
> - `entries`: one row per person per day (moods, habits, sleep, journal, weather report)
> - `user_moods`, `user_habits`, `user_settings`: each person's customised moods, habits and preferences
> - `weather_generation_counts`: the server-side daily cap for AI reports
> - **Row Level Security** on every table, so a signed-in user can only ever read or write their own rows
> - Data limits (e.g. sleep 0–24 hours, journal length) enforced by the database itself
> - Three server functions: `increment_weather_generation()` and `refund_weather_generation()` (the AI
>   daily cap) and `delete_my_account()` (powers the Delete account button)

**Check it worked:** open **Table Editor** in the sidebar. You should see the five tables above.

> **Changing the database later:** edit `supabase-schema.sql` and run it again. Don't hand-edit tables in
> the dashboard without also updating this file, or the next person to set up a copy gets a different
> database.

### Step 1.3 — Configure authentication

1. In the left sidebar, go to **Authentication**. Make sure the **Email** provider is enabled
   (it is by default).
2. **Confirm email:** decide whether new sign-ups must click a confirmation link before they can sign in.
   - **On (recommended if other people will sign up).** The AI weather feature also requires a confirmed
     email, so throwaway addresses can't spend your AI budget.
   - **Off** is fine for a private app only you use.
3. Go to **Authentication → URL Configuration**:
   - **Site URL:** your future Vercel URL. A placeholder like `https://my-tracker.vercel.app` is fine for now.
   - **Redirect URLs:** add the same URL, plus `http://localhost:5173` so you can test locally.
4. *(Optional)* Under the password settings, you can raise the minimum password length. The app itself
   requires at least 8 characters.

> **How sign-in works:** people sign in with email + password. They can also request a magic link or a
> password-reset email. **On iPhone, use the password.** A magic link opens in Safari, which has separate
> storage from the home-screen app, so it won't sign the home-screen app in.

### Step 1.4 — Get your API keys

1. Go to **Project Settings → API**.
2. Copy the **Project URL**.
3. Copy the **anon / public** key (it starts with `eyJ…`).

> ⚠️ **Never use the `service_role` / secret key in this project.** It bypasses all security rules. Only the
> `anon` key belongs in the app.

Keep this browser tab open: you'll need both values twice (locally and in Vercel).

---

## Part 2: Run It on Your Computer

### Step 2.1 — Get the code

```bash
cd ~/projects                      # or wherever you keep code
git clone https://github.com/YOUR_USERNAME/mood-tracker.git
cd mood-tracker
```

*(If you're starting from a downloaded folder instead of a clone, just `cd` into it.)*

### Step 2.2 — Create your environment file

```bash
cp .env.local.example .env.local
```

Open `.env.local` in a text editor and fill in the values from Step 1.4:

```
VITE_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIs...
```

> `.env.local` is in `.gitignore` and is never uploaded. It's hidden in Finder: press `Cmd+Shift+.` to
> show hidden files, or run `open -e .env.local`.
>
> The `VITE_` prefix is **required** for anything the browser needs. Vite silently drops variables without it.
> After any change to `.env.local`, stop and restart `npm run dev`.

### Step 2.3 — Install and run

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. You should see the sign-in screen. Click **Sign Up**, create an account
(confirm the email if you left that setting on), then log a mood. Refresh the page: it should still be there.

### Step 2.4 — Run the checks

```bash
npm test             # the automated test suite
npm run build        # a production build
npm run health       # project health check (add -- --full to include the tests)
```

All three should pass before you deploy.

> **Testing the AI weather tier locally** is optional. The `/api/weather` function only runs under the
> Vercel CLI: run `vercel dev` (it serves on port 3000, which `vite.config.js` proxies to) in a second
> terminal, and put `ANTHROPIC_API_KEY=sk-ant-...` in your environment first. Most people skip this and
> test the AI tier on a Vercel preview deploy instead.

---

## Part 3: Put the Code on GitHub

Vercel deploys straight from GitHub: every push rebuilds and redeploys the app.

1. On [github.com](https://github.com), click **+ → New repository**. Name it `mood-tracker`, set it to
   **Private** (it's personal data), and **don't** add a README or `.gitignore`.
2. In Terminal, from the project folder:

```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/YOUR_USERNAME/mood-tracker.git
git branch -M main
git push -u origin main
```

GitHub asks for a **personal access token**, not your password (create one at GitHub → Settings →
Developer settings → Personal access tokens). Alternatively, run `gh auth login` if you use the GitHub CLI.

Refresh the repo page: you should see your files. A GitHub Actions workflow (`.github/workflows/ci.yml`)
now runs the tests, a build and a dependency audit on every push and pull request.

> **Git email gotcha:** if Vercel later says "Deployment Blocked", your Git email must match your GitHub
> account: `git config --global user.email "you@example.com"`.

---

## Part 4: Deploy to Vercel

### Step 4.1 — Import the project

1. At [vercel.com](https://vercel.com), sign up with GitHub, then **Add New → Project**.
2. Import your `mood-tracker` repository. Vercel detects **Vite**; the defaults are right
   (build `npm run build`, output `dist`).

### Step 4.2 — Add environment variables (before the first deploy)

Vercel never reads your `.env.local`, so everything must be added here
(**Settings → Environment Variables**):

| Name | Value | Environments | Notes |
|---|---|---|---|
| `VITE_SUPABASE_URL` | your Supabase project URL | Production, Preview, Development | Needed by the app **and** by `api/weather.js` |
| `VITE_SUPABASE_ANON_KEY` | your `anon` key | Production, Preview, Development | Same |
| `ANTHROPIC_API_KEY` | `sk-ant-...` | Production, Preview | *Optional* — AI weather reports. **No `VITE_` prefix**, or the key would be bundled into public JavaScript |
| `VITE_TURNSTILE_SITE_KEY` | Cloudflare site key | Production, Preview | *Optional* — see Part 6 |
| `WEATHER_MODEL` | a Claude model ID | any | *Optional* — overrides the default model |

Click **Deploy**. It takes about a minute.

> **Without `ANTHROPIC_API_KEY`**, the rest of the app works normally. Only generating an AI report fails
> (with "API key not configured").
>
> Variables that start with `VITE_` are baked into the app **at build time**. After adding or changing one,
> you must **redeploy** (Deployments → ⋯ → Redeploy) for it to take effect.

### Step 4.3 — Tell Supabase your real URL

1. In Supabase: **Authentication → URL Configuration**.
2. Set **Site URL** to your live Vercel URL (e.g. `https://my-tracker.vercel.app`) and make sure it's also
   in **Redirect URLs**. Keep `http://localhost:5173` there for local testing.

This makes sign-up confirmations, magic links and password-reset emails send people to the live app
instead of localhost.

### Step 4.4 — Pick a nicer address *(optional)*

**Settings → Domains** lets you change the auto-generated subdomain.

### Step 4.5 — What gets deployed

- `vercel.json` adds security headers to every page: no framing, no content-type sniffing, a strict
  referrer policy, HSTS, and a **Content-Security-Policy in report-only mode**. Report-only means it logs
  violations to the browser console but blocks nothing yet. After a few days on the live site, open the
  browser console, check for "Content Security Policy" warnings, fix or allow anything legitimate, and
  then change the header name `Content-Security-Policy-Report-Only` to `Content-Security-Policy` to
  enforce it.
- The raw per-deployment URLs (`mood-tracker-abc123-….vercel.app`) may sit behind Vercel's own login
  wall ("Deployment Protection"). Your production domain is the public one.

---

## Part 5: Add to iPhone Home Screen

1. On your iPhone, open **Safari** (it must be Safari; Chrome on iOS can't add home-screen apps).
2. Go to your Vercel URL and **sign in with your password**, not a magic link (see the note in Step 1.3).
3. Tap **Share** (the square with an arrow) → **Add to Home Screen** → name it → **Add**.

The app now opens full-screen with its own icon. When you push an update, close and reopen it to get the
latest version.

---

## Part 6: Optional Extras

### 6a — AI weather reports

Already working if you added `ANTHROPIC_API_KEY` in Step 4.2. How the limits work:

- **Each person gets 2 reports per day.** This is enforced in the database, not in the browser, so it
  can't be bypassed by calling the API directly. The count resets at midnight **UTC**
  (that's the evening in US time zones).
- **A global cap of 300 reports per day across all users** protects your Anthropic bill from many
  throwaway accounts. To change it, edit `v_global_max` in `increment_weather_generation()` in
  `supabase-schema.sql` and re-run the file.
- A failed generation (timeout, Anthropic error) is **refunded**; it doesn't use up one of the 2.
- People must have a **confirmed email** to generate a report.

### 6b — Bot protection on sign-up (Cloudflare Turnstile)

Anyone with your URL can create an account. Turnstile adds a free, mostly invisible "are you human" check
to the sign-in/sign-up/reset forms. **Do the steps in this order**: enabling the Supabase side before the
site key is live would lock everyone out of signing in.

1. **Create the widget.** Cloudflare dashboard → **Turnstile → Add widget**. Add your Vercel domain (and
   `localhost` if you want it locally). You'll get a **site key** (public) and a **secret key** (private).
2. **Ship the site key first.** Add `VITE_TURNSTILE_SITE_KEY` in Vercel (Step 4.2) and **redeploy**. The
   login form now shows the check. Supabase isn't enforcing it yet, so nothing can break. Confirm you can
   still sign in.
3. **Then enforce it in Supabase.** **Authentication → Attack Protection → CAPTCHA protection**: turn it
   on, choose **Turnstile**, and paste the **secret key**. (Menu names move around occasionally; look for
   "CAPTCHA".)

To turn it off again, disable it in Supabase first, then remove the Vercel variable.

### 6c — Account panel: export and delete

Every signed-in user has an **Account** button next to **Sign out**:
- **Export** downloads everything as JSON (the complete backup) or CSV (one row per day, for spreadsheets).
- **Delete account** permanently removes the login and every mood, habit, sleep, journal and weather
  entry. The user must type `DELETE` to confirm. It can't be undone.

Delete relies on `delete_my_account()` from `supabase-schema.sql`. If that function hasn't been created
(see Step 1.2), the button shows "Couldn't delete your account. Nothing was removed."

---

## Part 7: Day-to-Day Workflow

```bash
# edit code, then:
npm test && npm run build          # must both pass
git add -A
git commit -m "Describe what changed"
git push                           # Vercel redeploys in about a minute
```

**Safer for bigger changes:** push to a branch and open a pull request instead of pushing straight to
`main`. Vercel builds a **preview deployment** for the branch, and the GitHub Actions checks run on the PR,
so you can test before it goes live.

**Database changes:** edit `supabase-schema.sql`, run it in the Supabase SQL Editor *before* pushing code
that depends on it (new code calling a function that doesn't exist yet is the usual way to break production).

### Optional: command-line access to both services

Handy for checking things without clicking through dashboards.

```bash
# Supabase CLI
supabase login
supabase link --project-ref YOUR-PROJECT-REF
supabase db query --linked "select count(*) from entries"      # read-only check

# Vercel CLI
vercel login
vercel link                                                    # pick the project
vercel env ls                                                  # list env var NAMES (values stay hidden)
vercel ls --prod                                               # recent production deployments
```

Both `supabase/.temp` and `.vercel` are git-ignored. Don't run write commands against production
(`supabase db push`, `vercel --prod`) without thinking: this is your real data.

---

## Troubleshooting

**"Invalid API key" on sign-in**
→ The `.env.local` (or Vercel) values must exactly match Supabase → Settings → API. No spaces or quotes,
and the key must be the `anon` key. If you see "Forbidden use of secret API key", you pasted the secret key.

**The app works locally but not on Vercel / blank data**
→ Check **Settings → Environment Variables**, then **redeploy**. `VITE_` variables only take effect on a
new build.

**Magic link / confirmation / reset email sends me to localhost**
→ Supabase **Authentication → URL Configuration → Site URL** must be your live URL, with `https://`.

**Sign-up says "check your email" but nothing arrives**
→ Check spam. Supabase's built-in email is rate-limited for new projects; for real use, add your own SMTP
provider under Authentication → Emails.

**Generating a weather report says…**
- *"Missing Authorization header" / "Invalid or expired session"* → sign out and back in.
- *"Please confirm your email address…"* (403) → the account hasn't clicked its confirmation link.
- *"You've reached today's limit of 2 reports"* (429) → expected. It resets at midnight UTC.
- *"Reports are paused for today"* (503) → the global daily cap was hit (Part 6a).
- *"The forecast service is unavailable"* (502) → Anthropic had a problem; your attempt was refunded. Try again.
- *"API key not configured"* → `ANTHROPIC_API_KEY` isn't set in Vercel for that environment (Production
  and Preview need it). Redeploy after adding it.
- Check the function logs: `vercel logs`, or Vercel dashboard → your deployment → Logs.

**"Couldn't load the human-check"**
→ An ad/tracker blocker or network filter is blocking `challenges.cloudflare.com`, or the Turnstile
widget's domain list doesn't include your site. Check the widget settings in Cloudflare.

**I enabled Turnstile in Supabase and now no one can sign in**
→ The site key isn't in the deployed build. Add `VITE_TURNSTILE_SITE_KEY` in Vercel and redeploy, or turn
CAPTCHA off in Supabase until you have.

**"Couldn't save that change" red message appears**
→ The save to Supabase failed (usually a network blip). The change was undone on screen so the app never
claims something is saved when it isn't. Try again. If it keeps happening, check the browser console and
the Supabase **Logs**.

**Schema errors when running `supabase-schema.sql`**
→ Re-running is safe. If a statement fails, read the error: it names the object. A common cause is an
older database whose column differs from the file; compare with
`select column_name, data_type from information_schema.columns where table_name = 'entries'`.

**iPhone home-screen app looks like a website, or keeps asking me to sign in**
→ It must be added from Safari, and you must sign in **inside the home-screen app** with your password.

---

## Security Notes

- **Row Level Security is the protection.** Every table only returns rows where `user_id` equals the
  signed-in user, so one person can't read another's entries even though they share a database.
- **The `anon` key is meant to be public**; it can do only what the security rules allow. The `service_role`
  key must never be in this project, in Vercel, or in the browser.
- **`ANTHROPIC_API_KEY` is server-only** (no `VITE_` prefix) and is used only by `api/weather.js`, which
  checks the caller's login, validates the input, and enforces the daily limits in the database.
- **Data limits live in the database** (e.g. sleep 0–24 h, 50,000-character journal), so they hold even if
  someone bypasses the app.
- **Sign-up abuse:** the optional Turnstile check, the confirmed-email requirement and the global AI cap
  work together; no single one is airtight.
- **People control their data:** export and permanent deletion are built in (Part 6c).
- **`.env.local` is never committed**, and the GitHub repo should stay **private**.

---

*Once set up, this is close to zero-maintenance. Vercel and Supabase's free tiers comfortably cover a
small group of people.*
