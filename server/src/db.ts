import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const DB_PATH = process.env.RESUME_DB_PATH ?? resolve(here, '../data/resume.db');
mkdirSync(dirname(DB_PATH), { recursive: true });

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS skills (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL UNIQUE,
  category   TEXT,
  color      TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS experiences (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  org        TEXT NOT NULL,
  title      TEXT NOT NULL,
  location   TEXT,
  start_date TEXT,            -- 'YYYY-MM' or 'YYYY-MM-DD'
  end_date   TEXT,            -- NULL means ongoing
  is_current INTEGER NOT NULL DEFAULT 0,
  summary    TEXT,
  kind       TEXT NOT NULL DEFAULT 'work',  -- work | project | education | other
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bullets (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  experience_id INTEGER NOT NULL REFERENCES experiences(id) ON DELETE CASCADE,
  text          TEXT NOT NULL,
  metric        TEXT,         -- optional quantified impact
  sort_order    INTEGER NOT NULL DEFAULT 0,
  is_favorite   INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bullet_skills (
  bullet_id INTEGER NOT NULL REFERENCES bullets(id) ON DELETE CASCADE,
  skill_id  INTEGER NOT NULL REFERENCES skills(id)  ON DELETE CASCADE,
  PRIMARY KEY (bullet_id, skill_id)
);

CREATE TABLE IF NOT EXISTS resume_versions (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  name           TEXT NOT NULL,
  target_role    TEXT,
  target_company TEXT,
  notes          TEXT,
  theme          TEXT NOT NULL DEFAULT 'classic',
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sections (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  version_id INTEGER NOT NULL REFERENCES resume_versions(id) ON DELETE CASCADE,
  type       TEXT NOT NULL,   -- summary | experience | skills | projects | education | custom
  title      TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS section_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  section_id    INTEGER NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  bullet_id     INTEGER REFERENCES bullets(id) ON DELETE SET NULL,
  override_text TEXT,         -- per-version edited text; falls back to bullet.text
  sort_order    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS applications (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  company    TEXT NOT NULL,
  role       TEXT NOT NULL,
  job_url    TEXT,
  location   TEXT,
  version_id INTEGER REFERENCES resume_versions(id) ON DELETE SET NULL,
  status     TEXT NOT NULL DEFAULT 'applied',  -- saved|applied|screen|interview|offer|rejected|accepted|withdrawn
  applied_at TEXT,
  notes      TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS profile (
  id         INTEGER PRIMARY KEY CHECK (id = 1),
  full_name  TEXT,
  headline   TEXT,
  email      TEXT,
  phone      TEXT,
  location   TEXT,
  website    TEXT,
  linkedin   TEXT,
  github     TEXT,
  updated_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_bullets_experience    ON bullets(experience_id);
CREATE INDEX IF NOT EXISTS idx_bullet_skills_skill   ON bullet_skills(skill_id);
CREATE INDEX IF NOT EXISTS idx_sections_version      ON sections(version_id);
CREATE INDEX IF NOT EXISTS idx_section_items_section ON section_items(section_id);
CREATE INDEX IF NOT EXISTS idx_applications_version  ON applications(version_id);
`);

// Ensure the single profile row exists.
db.exec(`INSERT OR IGNORE INTO profile(id) VALUES (1)`);

// --- schema migrations (PRAGMA user_version ladder) ---
// The CREATE TABLE block above is the baseline for FRESH databases. Existing
// personal DBs won't pick up new columns from it, so any schema change after
// launch must ALSO be added here as a migration.
//
// To add a migration: append one SQL string to MIGRATIONS below AND mirror the
// change in the baseline CREATE block above (so fresh DBs are born up to date).
// Migrations run in order; user_version tracks how many have been applied.
const MIGRATIONS: string[] = [
  // e.g. `ALTER TABLE experiences ADD COLUMN tags TEXT`,
];

const currentVersion = db.pragma('user_version', { simple: true }) as number;
if (currentVersion < MIGRATIONS.length) {
  const migrate = db.transaction(() => {
    for (let i = currentVersion; i < MIGRATIONS.length; i++) db.exec(MIGRATIONS[i]);
    db.pragma(`user_version = ${MIGRATIONS.length}`);
  });
  migrate();
  console.log(`[db] migrated schema v${currentVersion} -> v${MIGRATIONS.length}`);
}

// --- tiny query helpers (better-sqlite3 rejects `undefined` params, so coerce to null) ---
function norm(params: unknown[]): unknown[] {
  return params.map((p) => (p === undefined ? null : p));
}

export function one<T = any>(sql: string, ...params: unknown[]): T | undefined {
  return db.prepare(sql).get(...(norm(params) as any[])) as T | undefined;
}

export function many<T = any>(sql: string, ...params: unknown[]): T[] {
  return db.prepare(sql).all(...(norm(params) as any[])) as T[];
}

export function run(sql: string, ...params: unknown[]) {
  return db.prepare(sql).run(...(norm(params) as any[]));
}
