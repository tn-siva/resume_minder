# Resume Studio

A local-first app to manage a **library of experience bullets** (tagged by skill) and compose **tailored resume versions** from them — with job-application tracking and analytics.

- **UI:** Vite + React + TypeScript (`client/`)
- **Backend:** Express + SQLite (`better-sqlite3`), single local DB file (`server/`)
- **PDF export:** Playwright (headless Chromium) renders the same HTML you preview
- Everything runs locally; your data never leaves your machine.

## Getting started

```bash
npm run setup   # installs root/server/client deps, downloads Playwright Chromium
                # (required for PDF export), and seeds sample data
npm run dev     # server on http://localhost:3001, client on http://localhost:5174
```

Open http://localhost:5174. In dev, the Vite server proxies `/api` to the Express backend, so the browser talks to one origin.

### Production-ish mode

```bash
npm run build   # builds the client into client/dist
npm run start   # Express serves the API *and* the built client on http://127.0.0.1:3001
```

The server serves `client/dist` statically (with an SPA fallback) whenever that build exists; otherwise it assumes the Vite dev server is fronting the UI.

Other scripts: `npm run check` typechecks both server and client.

## Seeding

`npm run seed` populates the database with fictional sample data **only if the library is empty** — it is safe to run at any time.

To wipe and re-seed:

```bash
npm run seed -- --force
```

> **⚠️ `--force` DELETES ALL DATA** — every skill, experience, bullet, resume version, and application, including your real resume content — and replaces it with the sample data. There is no undo (see [Data & backup](#data--backup)).

## Configuration

All optional, via environment variables:

| Variable | Default | Purpose |
|---|---|---|
| `API_PORT` | `3001` | Port for the Express API. Deliberately **not** `PORT`: dev-server launchers often inject `PORT` for the Vite frontend, which would otherwise hijack the backend. |
| `API_HOST` | `127.0.0.1` | Bind address. Localhost-only by default; setting anything wider is an explicit opt-in (see the architecture note below). |
| `RESUME_DB_PATH` | `server/data/resume.db` | Absolute or relative path to the SQLite database file. |

Note: the dev-mode Vite proxy is hardcoded to `http://localhost:3001` in `client/vite.config.ts` — if you change `API_PORT`, update the proxy target too.

## PDF export

```
GET /api/versions/:id/export.pdf
```

- `?format=html` — returns the rendered HTML instead of a PDF (handy for inspecting the markup; it's the exact same HTML the PDF is printed from).
- `?theme=classic|modern` — override the version's saved theme for this render.

## Data & backup

Everything lives in a single SQLite database at `server/data/resume.db` (or wherever `RESUME_DB_PATH` points). The database runs in WAL mode, so while the server is running there are up to **three** files: `resume.db`, `resume.db-wal`, and `resume.db-shm`.

To back up:

- **Server stopped:** copy `resume.db` (a clean shutdown checkpoints the WAL back into the main file).
- **Server running:** either copy all three files together, or better, use `sqlite3 resume.db ".backup backup.db"` for a consistent hot snapshot.

## Architecture note (before you host this anywhere)

The app is **single-user by design**: one profile row, one shared database, and no authentication of any kind. That's fine on localhost — it is not fine on a network. Exposing it beyond `127.0.0.1` (e.g. via `API_HOST=0.0.0.0` or a reverse proxy) would let anyone who can reach the port read and edit everything. Making it multi-user or internet-facing would require an auth layer **and** a per-user data model — a rearchitecture, not a config change.

## Data model (overview)

- **Skill** — taxonomy tag (Communication, DevOps, Architecture, People Management, …) with optional category and color
- **Experience** — a role at an org (title, dates, location; kind: work / project / education / other) with many **Bullets**
- **Bullet** — a reusable achievement line with an optional metric, tagged with one or more skills, favoritable
- **ResumeVersion** — a named, targeted resume (target role/company, theme) made of ordered **Sections**
- **Section** — a block (Summary / Experience / Skills / Projects / Education / custom) holding ordered items that reference bullets (with optional per-version text overrides)
- **Application** — a job you applied to, linked to the resume version you used (powers analytics); status pipeline from saved through offer/rejected
- **Profile** — a single row of contact/header info (name, headline, email, links) that drives the resume header

Schema changes after a database exists are applied via a small `PRAGMA user_version` migration ladder in `server/src/db.ts`.

## License

MIT — see [LICENSE](LICENSE).
