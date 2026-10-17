# Varatrac

A personal wellness tracker: seasonal mood grid, habits, sleep, journal, and Internal Weather. Built for a small, trusted circle — not commercial.

React 18 + Vite 8, Supabase (Postgres + Auth), deployed on Vercel.

## Getting started

```bash
npm install
cp .env.local.example .env.local   # fill in your Supabase URL + anon key
npm run dev                        # http://localhost:5173
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Production build into `dist/` |
| `npm test` | Vitest suite (unit, hook, component) |

## Docs

- [CLAUDE.md](CLAUDE.md) — operating manual: stack, repo structure, build phases, gotchas, changelog
- [docs/DEPLOYMENT-GUIDE.md](docs/DEPLOYMENT-GUIDE.md) — Supabase + Vercel setup
- [docs/VARATRAC-BRIEF.md](docs/VARATRAC-BRIEF.md) — product brief
