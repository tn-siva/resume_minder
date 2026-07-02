# Resume Studio

A local-first app to manage a **library of experience bullets** (tagged by skill) and compose **tailored resume versions** from them — with job-application tracking and analytics.

- **UI:** Vite + React + TypeScript
- **Backend:** Express + SQLite (`better-sqlite3`), single local DB file
- **PDF export:** Playwright (headless Chromium) renders the same HTML you preview
- Everything runs locally; your data never leaves your machine.

## Getting started

```bash
npm install          # installs root + server deps
npm install --prefix client   # installs client deps (after client is scaffolded)
npm run seed         # create + seed the local database with sample data
npm run dev          # runs server (http://localhost:3001) + client (http://localhost:5174)
```

Open http://localhost:5174.

## Data model (overview)

- **Skill** — taxonomy tag (Communication, DevOps, Architecture, People Management, …)
- **Experience** — a role at an org (title, dates, location) with many **Bullets**
- **Bullet** — a reusable achievement line, tagged with one or more skills
- **ResumeVersion** — a named, targeted resume made of ordered **Sections**
- **Section** — a block (Summary / Experience / Skills / Projects / Education) holding ordered items that reference bullets (with optional per-version text overrides)
- **Application** — a job you applied to, linked to the resume version you used (powers analytics)

The database is a standard SQLite file at `server/data/resume.db` — portable and easy to back up.
