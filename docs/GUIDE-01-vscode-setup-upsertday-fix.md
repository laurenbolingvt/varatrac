# Guide 01 — VS Code Setup + upsertDay Fix

**Phase:** 2A — Environment & Bug Fix  
**Status:** ✅ Complete (2026-06-01)  
**Time taken:** ~60 minutes  
**Dependencies:** None — this is the foundation for everything else.

---

## Goal

Get VS Code pointed at the existing project, fix the critical data persistence bug, and push the fix to GitHub so Vercel auto-deploys it.

---

## Part 1 — Open the Project in VS Code

1. Open **VS Code**
2. **File → Open Folder** → navigate to `Documents/mood-tracker-app` → click **Open**
3. Open the integrated terminal: **Terminal → New Terminal** (or `` Ctrl+` ``)
4. The prompt should show `laurenboling@... mood-tracker-app %` — if it doesn't, you're in the wrong folder
5. Run `npm run dev` — you should see `Local: http://localhost:5173` within a few seconds
6. Open `http://localhost:5173` in your browser

**If you get a white screen**, open the browser console (`Cmd+Option+J`) and check for errors. The most common cause is a missing or broken `.env.local` file (see gotcha below).

**Safe to ignore — these two warnings appear in local dev and are harmless:**
- `<meta name="apple-mobile-web-app-capable"> is deprecated` — PWA manifest issue, irrelevant in browser
- `Error while trying to use icon from Manifest` — same, only matters on iPhone

**Optional VS Code extensions** (`Cmd+Shift+X`):
- ESLint by Microsoft
- Prettier by Prettier

---

## Part 2 — Fix `.env.local`

> **This step was not in the original plan but is required.** The `.env.local` file had the wrong Supabase key type, causing a "Forbidden use of secret API key in browser" error on the login screen.

### The problem

The `VITE_SUPABASE_ANON_KEY` was set to a **secret key** (starts with `sb_secret_`). Supabase blocks secret keys from being used in the browser. The app showed the error message on screen and couldn't proceed past login.

### The fix

Get the correct key from Supabase:
1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) → your project
2. Left sidebar → **Settings** → **API**
3. Copy the key labeled **`anon`** **`public`** — it starts with `eyJ` and is very long

Open `.env.local` in VS Code terminal:
```bash
open -e .env.local
```

Your `.env.local` should look exactly like this:
```
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...your full anon public key...
```

Save, then **restart the dev server** (Vite only reads `.env.local` at startup):
```bash
# Ctrl+C to stop, then:
npm run dev
```

Refresh `http://localhost:5173` — you should see the login screen with no error.

### Also update Vercel

Vercel does not read your local `.env.local`. Update it separately:
1. [vercel.com/dashboard](https://vercel.com/dashboard) → your project → **Settings** → **Environment Variables**
2. Find `VITE_SUPABASE_ANON_KEY` → update to the `eyJ...` anon public key
3. Vercel redeploys automatically

---

## Part 3 — Fix upsertDay

This is the core bug fix. One function, two lines changed.

**Find the function:** Press `Cmd+Shift+F` in VS Code, search for `upsertDay`, click through to `src/App.jsx` (around line 282).

**The broken version:**
```js
async function upsertDay(year, month, day, fields) {
  const { error } = await supabase.from("entries").upsert(
    { year, month, day, updated_at: new Date().toISOString(), ...fields },
    { onConflict: "user_id,year,month,day" }
  );
  if (error) console.error("upsertDay:", error);
}
```

**Replace with:**
```js
async function upsertDay(year, month, day, fields) {
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from("entries").upsert(
    { user_id: user.id, year, month, day, updated_at: new Date().toISOString(), ...fields },
    { onConflict: "user_id,year,month,day" }
  );
  if (error) console.error("upsertDay:", error);
}
```

The two changes:
- **Added:** `const { data: { user } } = await supabase.auth.getUser();`
- **Added:** `user_id: user.id` to the upsert payload

Save with `Cmd+S`.

**Test before pushing:**
1. Go to `http://localhost:5173`, log in
2. Log a mood on any day
3. Hard-refresh (`Cmd+Shift+R`)
4. The mood should still be there ✅

---

## Part 4 — Fix Git Config + Push to GitHub

### Git email must match GitHub account

If your git email doesn't match your GitHub account, Vercel blocks the deployment. Fix it once and it persists:

```bash
git config --global user.name "laurenbolingvt"
git config --global user.email "267480712+laurenbolingvt@users.noreply.github.com"
```

### Push

```bash
git add .
git commit -m "Fix upsertDay missing user_id — data now persists to Supabase"
git push
```

Vercel auto-deploys within ~60 seconds.

### Verify on the live site

1. Go to `https://your-app.vercel.app`
2. Log in, log a mood, hard-refresh (`Cmd+Shift+R`)
3. Mood should still be there ✅

---

## Gotchas Encountered This Session

| Gotcha | What happened | Fix |
|--------|--------------|-----|
| White screen on load | `.env.local` missing or broken | Create/fix the file, restart `npm run dev` |
| Wrong Supabase key type | `sb_secret_` key used instead of `eyJ...` anon key | Get anon public key from Supabase → Settings → API |
| "Forbidden use of secret API key in browser" | Shows on login screen when secret key is present | Replace with anon public key in both `.env.local` and Vercel |
| Git email mismatch | Vercel blocked deployment | `git config --global user.email "267480712+laurenbolingvt@users.noreply.github.com"` |
| `.env.local` is a hidden file | Not visible in Finder | `Cmd+Shift+.` in Finder, or `open -e .env.local` in terminal |

---

## Final Checklist

- ✅ VS Code opens `mood-tracker-app` folder correctly
- ✅ `npm run dev` runs clean at `http://localhost:5173`
- ✅ `.env.local` uses anon public key (`eyJ...`), not secret key
- ✅ Vercel environment variable updated to anon public key
- ✅ `upsertDay` fix applied and saved in `src/App.jsx`
- ✅ Data persists locally after hard refresh
- ✅ Git user email matches GitHub account
- ✅ Pushed to GitHub with correct commit message
- ✅ Vercel deployment live and green
- ✅ Data persists on live site after hard refresh
- ✅ CLAUDE.md changelog and session log updated
- ✅ Phase 2 checklist updated (Guide 01 checked off)
- ✅ Updated CLAUDE.md pasted into Claude Project Instructions
