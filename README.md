# Varatrac

**A personal wellness tracker that's pleasant enough to open every day.**

Varatrac combines a seasonal mood grid, habit and sleep tracking, a notebook-style journal, and a signature "Internal Weather" check-in that turns your day into a short, poetic weather bulletin. It's a personal project for myself and my close friends, who want a quiet, private alternative to clinical mood apps: no subscriptions, no ads, no algorithms.

## Features

- **Mood grid:** a calendar of seasonal SVG shapes (a clover in March, a pumpkin in October) that fill with color as you log moods. Moods are fully customizable, with drag-to-reorder and color presets.
- **Habits and sleep:** a weekly scroll grid of up to 15 custom habits, plus sleep hours.
- **Journal:** a month index with entry previews and mood dots, opening to a full-screen ruled notebook page with auto-save.
- **Stats:** mood distribution, sleep scatter plot and habit completion for the month, with year-by-year navigation.
- **Internal Weather:** a six-question check-in that produces a weather bulletin for your inner life, with a deterministic template tier and an AI tier powered by Claude Haiku.
- **Data export:** CSV export of your own data.
- **Installable PWA:** works on laptop and iPhone (Add to Home Screen), with light and dark mode.

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | React 18, Vite |
| Backend | Supabase (Postgres, Auth) |
| AI | Claude Haiku, called through a Vercel serverless function |
| Hosting | Vercel, with CI on GitHub Actions |
| Testing | Vitest and React Testing Library (unit, hook and component tests) |

## Engineering notes

- **Private by design:** every user's data is isolated with Postgres row-level security. No user can read another's entries.
- **AI behind a server boundary:** the Anthropic key never reaches the browser. The serverless function verifies the caller's Supabase session and enforces the daily report limit in Postgres, so the cap can't be bypassed from the client.
- **Soft deletes** on moods and habits, so history stays intact when you rename or remove one.
- **Design tokens:** a single CSS token file drives the brand, typography (Lora and DM Sans) and light/dark themes, and has its own tests.
- **Documented as it was built:** numbered build guides and a product brief live in [`docs/`](docs).

## Getting started

```bash
npm install
cp .env.local.example .env.local   # fill in your Supabase URL + anon key
npm run dev                        # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Production build into `dist/` |
| `npm test` | Vitest suite |

Setup for Supabase and Vercel is in [docs/DEPLOYMENT-GUIDE.md](docs/DEPLOYMENT-GUIDE.md). The optional AI tier needs an `ANTHROPIC_API_KEY` set as a server-side environment variable.

## About this project

Built from March 2026 as a solo project, using Claude Code as an AI pair-programmer. The product brief is in [docs/VARATRAC-BRIEF.md](docs/VARATRAC-BRIEF.md).
