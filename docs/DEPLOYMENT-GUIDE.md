# Deploying Your Mood Tracker: Supabase + Vercel
### Step-by-step guide for cross-device access on Mac & iPhone

---

## Overview

By the end of this guide your app will:
- Live at a real URL (e.g. `https://my-tracker.vercel.app`)
- Require a one-time magic-link login (no password needed)
- Sync all data across your MacBook and iPhone automatically
- Work as a home screen app on iPhone (no App Store required)
- Auto-deploy whenever you update the code

**Time required:** ~45–60 minutes the first time.

**What you'll need:**
- A GitHub account (free) — [github.com](https://github.com)
- A Supabase account (free) — [supabase.com](https://supabase.com)
- A Vercel account (free) — [vercel.com](https://vercel.com)
- Node.js installed on your Mac — [nodejs.org](https://nodejs.org) (LTS version)

---

## Part 1: Set Up the Database (Supabase)

Supabase is your backend — it stores all your mood, habit, sleep, and journal data securely in a Postgres database and handles login.

### Step 1.1 — Create a Supabase account

1. Go to [supabase.com](https://supabase.com) and click **Start your project**
2. Sign up with your GitHub account (easiest) or email
3. Once in, click **New project**

### Step 1.2 — Create your project

1. Give it a name: `mood-tracker` (or anything you like)
2. Set a database password — **save this somewhere safe** (you won't need it often but don't lose it)
3. Choose a region closest to you (e.g. `US East` if you're in Seattle)
4. Click **Create new project** — takes about 1–2 minutes to spin up

### Step 1.3 — Run the database schema

This creates the table where your data lives.

1. In your Supabase project, click **SQL Editor** in the left sidebar
2. Click **New query**
3. Open the file `supabase-schema.sql` from the project folder you downloaded
4. Copy the entire contents and paste it into the SQL editor
5. Click **Run** (or press `Cmd+Enter`)
6. You should see: `Success. No rows returned`

> **What this creates:** A table called `entries` with one row per day per user. It also sets up Row Level Security (RLS) so your data can only ever be accessed by you, even though it's in a shared database.

### Step 1.4 — Configure authentication

1. In the left sidebar, go to **Authentication** → **Providers**
2. Find **Email** — it should already be enabled. Make sure it is.
3. Still in Authentication, go to **URL Configuration**
4. In the **Site URL** field, enter your future Vercel URL — you can put a placeholder for now like `https://my-tracker.vercel.app` and update it after deployment
5. Under **Redirect URLs**, add the same URL

> **How login works in this app:** You enter your email, Supabase emails you a magic link. You click it, and you're in. No password ever. The link expires after 1 hour.

### Step 1.5 — Get your API keys

1. In the left sidebar, go to **Project Settings** → **API**
2. Find the section titled **Project URL** — copy that value
3. Find **Project API keys** → **anon / public** — copy that key

You'll need both of these in Part 3. Keep this browser tab open.

---

## Part 2: Set Up the Project on Your Mac

### Step 2.1 — Set up the project folder

1. Open **Terminal** on your Mac
2. Navigate to where you want the project to live:
   ```bash
   cd ~/Documents
   ```
3. Create a folder and move into it:
   ```bash
   mkdir mood-tracker && cd mood-tracker
   ```
4. Copy all the project files you downloaded into this folder. Your folder structure should look like:
   ```
   mood-tracker/
   ├── src/
   │   ├── App.jsx
   │   └── main.jsx
   ├── public/
   │   └── manifest.json
   ├── index.html
   ├── package.json
   ├── vite.config.js
   ├── supabase-schema.sql
   ├── .env.example
   └── .gitignore
   ```

### Step 2.2 — Create your environment file

1. In the `mood-tracker` folder, duplicate `.env.example` and name the copy `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Open `.env.local` in any text editor (TextEdit works, or VS Code)
3. Replace the placeholder values with your actual Supabase keys from Step 1.5:
   ```
   VITE_SUPABASE_URL=https://abcdefghij.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   ```
4. Save the file

> **Important:** `.env.local` is listed in `.gitignore` and will never be uploaded to GitHub. Your keys stay private on your machine.

### Step 2.3 — Install dependencies and test locally

In Terminal, from the `mood-tracker` folder:

```bash
npm install
npm run dev
```

You should see something like:
```
  VITE v5.x.x  ready in 300ms
  ➜  Local:   http://localhost:5173/
```

Open `http://localhost:5173` in your browser. You should see the login screen. Enter your email, click the magic link that arrives in your inbox, and you're in. Test a few mood entries — they should save and persist on refresh.

When you're done testing, press `Ctrl+C` in Terminal to stop the local server.

---

## Part 3: Put the Code on GitHub

Vercel deploys directly from GitHub. Every time you push an update to GitHub, Vercel automatically rebuilds and redeploys your app.

### Step 3.1 — Create a GitHub repository

1. Go to [github.com](https://github.com) and sign in
2. Click the **+** button → **New repository**
3. Name it `mood-tracker`
4. Set it to **Private** (recommended — this is personal data)
5. **Do not** check "Add a README" or "Add .gitignore" — the project already has these
6. Click **Create repository**

### Step 3.2 — Push your code to GitHub

Back in Terminal, from your `mood-tracker` folder:

```bash
# Initialize git
git init

# Stage all files
git add .

# Make your first commit
git commit -m "Initial commit"

# Connect to GitHub (replace YOUR_USERNAME with your GitHub username)
git remote add origin https://github.com/YOUR_USERNAME/mood-tracker.git

# Push to GitHub
git branch -M main
git push -u origin main
```

Go back to your GitHub repo page and refresh — you should see all your files there.

---

## Part 4: Deploy to Vercel

### Step 4.1 — Create a Vercel account

1. Go to [vercel.com](https://vercel.com) and click **Sign up**
2. Sign up with GitHub (strongly recommended — it simplifies everything)
3. Authorize Vercel to access your GitHub account

### Step 4.2 — Import your project

1. From the Vercel dashboard, click **Add New** → **Project**
2. Find your `mood-tracker` repository in the list and click **Import**
3. Vercel will auto-detect it as a Vite project — the settings should be correct:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`

### Step 4.3 — Add your environment variables

This is the critical step — without these, the app can't connect to Supabase.

1. In the project setup page, find the **Environment Variables** section
2. Add the first variable:
   - **Name:** `VITE_SUPABASE_URL`
   - **Value:** your Supabase project URL from Step 1.5
3. Click **Add** then add the second:
   - **Name:** `VITE_SUPABASE_ANON_KEY`
   - **Value:** your Supabase anon key from Step 1.5
4. Click **Deploy**

Vercel will take about 60 seconds to build and deploy. When it's done, you'll see a confetti animation and a live URL like `https://mood-tracker-abc123.vercel.app`.

### Step 4.4 — Set a custom name (optional but nice)

1. In your Vercel project, go to **Settings** → **Domains**
2. You can change the auto-generated subdomain to something cleaner like `my-tracker` → `https://my-tracker.vercel.app`

### Step 4.5 — Update Supabase with your real URL

Now that you have a live URL, go back to Supabase:

1. **Authentication** → **URL Configuration**
2. Update **Site URL** to your real Vercel URL (e.g. `https://my-tracker.vercel.app`)
3. Add the same URL to **Redirect URLs**
4. Save changes

> This ensures the magic link in your email redirects back to the live app, not localhost.

---

## Part 5: Add to iPhone Home Screen (PWA)

This makes the app feel like a native iPhone app — full screen, its own icon, no Safari address bar.

1. On your iPhone, open **Safari** (must be Safari, not Chrome)
2. Navigate to your Vercel URL (e.g. `https://my-tracker.vercel.app`)
3. Log in with your email magic link
4. Tap the **Share** button (the square with an arrow pointing up, at the bottom of Safari)
5. Scroll down and tap **Add to Home Screen**
6. Name it something like `My Tracker` and tap **Add**

The app icon now appears on your home screen. Tap it and it opens full-screen with no browser chrome — just like a native app.

---

## Part 6: How to Update the App

Whenever you want to change something in the code:

1. Edit the files on your Mac (e.g. open `src/App.jsx` in VS Code)
2. Test locally with `npm run dev`
3. When happy, push to GitHub:
   ```bash
   git add .
   git commit -m "Describe what you changed"
   git push
   ```
4. Vercel automatically detects the push and redeploys within ~60 seconds

Your live URL stays the same. On iPhone, just close and reopen the app — it'll have the latest version.

---

## Troubleshooting

**"Invalid API key" error on login**
→ Check that your `.env.local` values exactly match what's in Supabase Settings → API. No trailing spaces.

**Magic link redirects to localhost instead of the live site**
→ Go to Supabase Authentication → URL Configuration and make sure Site URL is your Vercel URL, not localhost.

**App works locally but not on Vercel**
→ Double-check the environment variables in Vercel (Settings → Environment Variables). They need to be there — Vercel doesn't read your local `.env.local`.

**"Failed to fetch" or blank data after login**
→ Check Supabase SQL Editor — make sure the schema ran successfully and the `entries` table exists. You can verify under Table Editor in the sidebar.

**iPhone home screen app looks like a website**
→ Make sure you added it from Safari, not Chrome. Chrome doesn't support the "Add to Home Screen" PWA feature on iOS.

---

## Security Notes

- Your data is protected by **Row Level Security** — even Supabase's own team can't read your entries
- The anon key in the code is safe to be in the client — it can only do what RLS policies allow (i.e., only access your own data when logged in)
- Your `.env.local` file is never uploaded to GitHub thanks to `.gitignore`
- The GitHub repo is private, so your source code isn't public

---

*That's it! Once set up, this is a zero-maintenance app. Vercel and Supabase both have generous free tiers that are more than sufficient for personal use.*
