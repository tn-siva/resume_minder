// Row shapes exactly as they come out of SQLite (see the schema in db.ts).
// SQLite has no boolean type: is_current / is_favorite are 0/1 INTEGERs here
// and get converted to real booleans at the API boundary (e.g. `!!b.is_favorite`).

export interface SkillRow {
  id: number;
  name: string;
  category: string | null;
  color: string | null;
  sort_order: number;
}

export interface ExperienceRow {
  id: number;
  org: string;
  title: string;
  location: string | null;
  start_date: string | null;
  end_date: string | null;
  is_current: 0 | 1;
  summary: string | null;
  kind: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface BulletRow {
  id: number;
  experience_id: number;
  text: string;
  metric: string | null;
  sort_order: number;
  is_favorite: 0 | 1;
  created_at: string;
  updated_at: string;
}

export interface ResumeVersionRow {
  id: number;
  name: string;
  target_role: string | null;
  target_company: string | null;
  notes: string | null;
  theme: string;
  created_at: string;
  updated_at: string;
}

export interface SectionRow {
  id: number;
  version_id: number;
  type: string;
  title: string;
  sort_order: number;
}

export interface SectionItemRow {
  id: number;
  section_id: number;
  bullet_id: number | null;
  override_text: string | null;
  sort_order: number;
}

export interface ApplicationRow {
  id: number;
  company: string;
  role: string;
  job_url: string | null;
  location: string | null;
  version_id: number | null;
  status: string;
  applied_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProfileRow {
  id: number;
  full_name: string | null;
  headline: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  website: string | null;
  linkedin: string | null;
  github: string | null;
  updated_at: string | null;
}
