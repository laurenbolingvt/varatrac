# Varatrac — App Brief

## Elevator Pitch

Varatrac is a personal wellness tracker that turns daily self-reflection into something you actually want to open. It combines a seasonal mood grid, habit tracking, sleep logging, a notebook-style journal, and — its signature feature — an Internal Weather Report that translates your emotional state into meteorological language. Instead of asking "how do you feel on a scale of 1–10," it asks whether there were sunny spells, what the pressure system was like, and how the evening forecast looks. The result is a poetic, personalized daily weather bulletin for your inner life.

Built for a small circle of people who want a mindful, beautiful alternative to clinical mood apps. No subscriptions, no algorithms, no ads — just a quiet, private place to track your year.

---

## What It Is

Varatrac is a full-stack progressive web app (React + Vite + Supabase + Vercel) that works on MacBook and iPhone. Anyone with the app URL can create their own account (email + password) and stay logged in from there; password reset is self-serve via email. All data is private, secured by Row Level Security at the database layer — no one else can see your entries, ever.

**The five tabs:**

- **Mood** — A calendar grid of seasonal SVG shapes (one per month: clover for March, pumpkin for October, etc.). Tap any day to log one or more moods. The shape fills with color. Moods are fully customizable — users can add, rename, reorder, delete, and set colors for their own mood set.
- **Habits** — A weekly scroll grid of daily habits plus sleep hours. Habits are fully customizable — users can add, rename, reorder, and delete up to 15 habits with optional emoji icons.
- **Journal** — A calendar index showing all days in the month with tiny entry previews and mood dots. Tap any day to open a full-screen notebook page with ruled lines, a red margin, and auto-save.
- **Stats** — Mood distribution bars, sleep scatter plot, habit completion progress bars for the month.
- **Internal Weather** — The signature fifth tab. A daily check-in across six meteorological questions (morning atmosphere, pressure systems, visibility, storm activity, sunny spells, evening forecast). Generates a poetic, personalized weather bulletin for your inner life. Ships in template tier (free, no AI) with an AI tier (Claude Haiku) coming next.

---

## Who It's For

A personal project for myself and my close friends. The app is multi-user by design — anyone with the URL can create a private account. No two users can see each other's data.

---

## Tech Stack

| Layer | Technology | Notes |
|---|---|---|
| Frontend | React 18, Vite 5 | Component folder structure; inline styles + CSS custom properties |
| Styling | `src/tokens.css` + Google Fonts | Lora (serif/poetic) + DM Sans (functional); full light/dark mode |
| Backend / DB | Supabase (Postgres + Auth + RLS) | One row per user per day in `entries`; soft-delete on moods and habits |
| Auth | Supabase Auth | Email + password (primary); magic link (legacy). Password required for iPhone PWA. |
| AI | Claude Haiku via Anthropic API | Guide 06 only; proxied through Vercel serverless function |
| Hosting | Vercel (Hobby tier, free) | Auto-deploys on push to `main` |
| Version control | GitHub | Private repo: `laurenbolingvt/mood-tracker` |

---

## Live URLs

- **Production app:** `https://your-app.vercel.app`
- **GitHub repo:** `https://github.com/laurenbolingvt/varatrac`
- **Supabase project:** `your-project-ref.supabase.co`
- **Local dev:** `http://localhost:5173` (via `npm run dev`)
- **Local project path:** `/Users/you/Documents/mood-tracker-app`

