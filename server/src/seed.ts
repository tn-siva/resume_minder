/**
 * Seed the database with illustrative sample data so the app is usable on first run.
 *
 *   npm run seed            seeds only if the library is empty
 *   npm run seed -- --force wipes existing rows and re-seeds
 *
 * All sample companies/people are fictional placeholders — replace with your own.
 */
import { db, run, one } from './db';

const force = process.argv.includes('--force');

const existing = one<{ n: number }>('SELECT COUNT(*) AS n FROM experiences')?.n ?? 0;
if (existing > 0 && !force) {
  console.log(`[seed] ${existing} experiences already present — skipping. Use "npm run seed -- --force" to reset.`);
  process.exit(0);
}

const SKILLS: Array<[string, string, string]> = [
  // name, category, color
  ['Communication', 'Soft', '#2563eb'],
  ['Problem Solving', 'Soft', '#7c3aed'],
  ['Leadership', 'Soft', '#ca8a04'],
  ['People Management', 'Management', '#db2777'],
  ['Technical Management', 'Management', '#dc2626'],
  ['Software Development', 'Technical', '#16a34a'],
  ['Architecture', 'Technical', '#ea580c'],
  ['DevOps', 'Technical', '#0891b2'],
  ['Data & ML', 'Technical', '#0d9488'],
  ['Product', 'Technical', '#4f46e5'],
];

interface SeedBullet { text: string; metric?: string; skills: string[]; favorite?: boolean }
interface SeedExp {
  org: string; title: string; location?: string; start_date?: string; end_date?: string;
  is_current?: boolean; summary?: string; kind?: string; bullets: SeedBullet[];
}

const EXPERIENCES: SeedExp[] = [
  {
    org: 'Northwind Analytics', title: 'Staff Software Engineer', location: 'Remote',
    start_date: '2021-03', is_current: true,
    summary: 'Platform & data infrastructure for a B2B analytics product.',
    bullets: [
      { text: 'Led the re-architecture of the data ingestion platform to an event-driven design, cutting end-to-end latency 60%.', metric: '-60% latency', skills: ['Architecture', 'Software Development', 'Problem Solving'], favorite: true },
      { text: 'Mentored a team of 6 engineers, establishing code-review standards and a weekly design-review forum.', skills: ['People Management', 'Leadership', 'Communication'], favorite: true },
      { text: 'Introduced infrastructure-as-code (Terraform) and CI/CD pipelines, reducing deploy time from hours to under 10 minutes.', metric: 'hours → <10 min', skills: ['DevOps', 'Software Development'] },
      { text: 'Partnered with product to define the analytics roadmap, translating customer needs into a phased technical plan.', skills: ['Product', 'Communication', 'Technical Management'] },
    ],
  },
  {
    org: 'Globex Systems', title: 'Senior Software Engineer', location: 'Bengaluru, IN',
    start_date: '2018-06', end_date: '2021-02',
    bullets: [
      { text: 'Designed and shipped a multi-tenant billing service handling $40M ARR at 99.99% uptime.', metric: '$40M ARR · 99.99%', skills: ['Architecture', 'Software Development'], favorite: true },
      { text: 'Drove the migration from a monolith to microservices, coordinating delivery across four teams.', skills: ['Architecture', 'Technical Management', 'Communication'] },
      { text: 'Diagnosed and resolved a critical production memory leak under load, restoring SLA within 24 hours.', skills: ['Problem Solving', 'DevOps'] },
      { text: 'Built a self-serve analytics dashboard adopted by 80% of enterprise customers within a quarter.', metric: '80% adoption', skills: ['Software Development', 'Product', 'Data & ML'] },
    ],
  },
  {
    org: 'Acme Cloud', title: 'Software Engineer', location: 'Bengaluru, IN',
    start_date: '2015-07', end_date: '2018-05',
    bullets: [
      { text: 'Built REST APIs in Node.js and Go serving 5M+ requests per day.', metric: '5M+ req/day', skills: ['Software Development'] },
      { text: 'Automated the release process, eliminating manual QA steps and halving the release cycle.', metric: '-50% cycle time', skills: ['DevOps', 'Problem Solving'] },
    ],
  },
  {
    org: 'State University', title: 'B.S. Computer Science', location: 'IN',
    start_date: '2011-08', end_date: '2015-05', kind: 'education',
    bullets: [
      { text: 'Graduated with honors; coursework in distributed systems, databases, and machine learning.', skills: ['Data & ML'] },
    ],
  },
];

const seed = db.transaction(() => {
  if (force) {
    for (const t of ['section_items', 'sections', 'applications', 'resume_versions', 'bullet_skills', 'bullets', 'experiences', 'skills']) {
      run(`DELETE FROM ${t}`);
    }
    // reset AUTOINCREMENT counters so a reseed produces stable ids (version 1, etc.)
    run(`DELETE FROM sqlite_sequence`);
  }

  const skillId: Record<string, number> = {};
  SKILLS.forEach(([name, category, color], i) => {
    const info = run('INSERT INTO skills(name, category, color, sort_order) VALUES (?,?,?,?)', name, category, color, i);
    skillId[name] = Number(info.lastInsertRowid);
  });

  EXPERIENCES.forEach((e, ei) => {
    const eInfo = run(
      `INSERT INTO experiences(org, title, location, start_date, end_date, is_current, summary, kind, sort_order)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      e.org, e.title, e.location, e.start_date, e.end_date ?? null, e.is_current ? 1 : 0, e.summary ?? null, e.kind ?? 'work', ei,
    );
    const eid = Number(eInfo.lastInsertRowid);
    e.bullets.forEach((b, bi) => {
      const bInfo = run('INSERT INTO bullets(experience_id, text, metric, sort_order, is_favorite) VALUES (?,?,?,?,?)',
        eid, b.text, b.metric ?? null, bi, b.favorite ? 1 : 0);
      const bid = Number(bInfo.lastInsertRowid);
      for (const s of b.skills) {
        if (skillId[s]) run('INSERT OR IGNORE INTO bullet_skills(bullet_id, skill_id) VALUES (?,?)', bid, skillId[s]);
      }
    });
  });

  // A starter resume version that pulls in a few favorite bullets.
  const vInfo = run(
    'INSERT INTO resume_versions(name, target_role, target_company, notes, theme) VALUES (?,?,?,?,?)',
    'Platform / Backend Roles', 'Staff Software Engineer', null, 'Emphasis on architecture and platform work.', 'classic',
  );
  const vid = Number(vInfo.lastInsertRowid);
  const summary = run('INSERT INTO sections(version_id, type, title, sort_order) VALUES (?,?,?,?)', vid, 'summary', 'Summary', 0);
  run('INSERT INTO section_items(section_id, override_text, sort_order) VALUES (?,?,?)',
    Number(summary.lastInsertRowid),
    'Staff engineer with 10+ years building and scaling data platforms, leading teams, and turning ambiguous problems into shipped systems.', 0);

  const expSection = run('INSERT INTO sections(version_id, type, title, sort_order) VALUES (?,?,?,?)', vid, 'experience', 'Experience', 1);
  const favBullets = db.prepare('SELECT id FROM bullets WHERE is_favorite = 1 ORDER BY id').all() as Array<{ id: number }>;
  favBullets.forEach((b, i) =>
    run('INSERT INTO section_items(section_id, bullet_id, sort_order) VALUES (?,?,?)', Number(expSection.lastInsertRowid), b.id, i));

  // Sample profile (drives the resume header).
  run(
    `UPDATE profile SET full_name=?, headline=?, email=?, phone=?, location=?, linkedin=?, github=? WHERE id=1`,
    'Alex Doe', 'Staff Software Engineer · Platform & Data', 'alex.doe@example.com',
    '+1 (555) 010-0142', 'Remote (US)', 'linkedin.com/in/alexdoe', 'github.com/alexdoe',
  );

  // A couple of sample applications.
  run('INSERT INTO applications(company, role, version_id, status, applied_at, notes) VALUES (?,?,?,?,?,?)',
    'Vertex Labs', 'Staff Engineer, Platform', vid, 'interview', '2026-05-20', 'Referred by ex-colleague.');
  run('INSERT INTO applications(company, role, version_id, status, applied_at) VALUES (?,?,?,?,?)',
    'Meridian AI', 'Senior Backend Engineer', vid, 'applied', '2026-06-02');
});

seed();
const counts = {
  skills: one<{ n: number }>('SELECT COUNT(*) n FROM skills')?.n,
  experiences: one<{ n: number }>('SELECT COUNT(*) n FROM experiences')?.n,
  bullets: one<{ n: number }>('SELECT COUNT(*) n FROM bullets')?.n,
  versions: one<{ n: number }>('SELECT COUNT(*) n FROM resume_versions')?.n,
  applications: one<{ n: number }>('SELECT COUNT(*) n FROM applications')?.n,
};
console.log('[seed] done:', JSON.stringify(counts));
process.exit(0);
