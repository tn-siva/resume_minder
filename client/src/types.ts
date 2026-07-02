export interface Skill {
  id: number;
  name: string;
  category: string | null;
  color: string | null;
  sort_order: number;
  bullet_count?: number;
}

export interface BulletExperienceRef {
  id: number;
  org: string;
  title: string;
  kind?: string;
  location?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  is_current?: boolean;
}

export interface Bullet {
  id: number;
  experience_id: number;
  text: string;
  metric: string | null;
  sort_order: number;
  is_favorite: boolean;
  skills: Skill[];
  experience?: BulletExperienceRef;
  used_in_versions?: number;
}

export interface Experience {
  id: number;
  org: string;
  title: string;
  location: string | null;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  summary: string | null;
  kind: string;
  sort_order: number;
  bullets: Bullet[];
}

export interface SectionItem {
  id: number;
  section_id: number;
  bullet_id: number | null;
  override_text: string | null;
  sort_order: number;
  text: string;
  bullet: Bullet | null;
}

export interface Section {
  id: number;
  version_id: number;
  type: string;
  title: string;
  sort_order: number;
  items: SectionItem[];
}

export interface ResumeVersion {
  id: number;
  name: string;
  target_role: string | null;
  target_company: string | null;
  notes: string | null;
  theme: string;
  created_at?: string;
  updated_at?: string;
  section_count?: number;
  item_count?: number;
  application_count?: number;
  sections?: Section[];
}

export interface Application {
  id: number;
  company: string;
  role: string;
  job_url: string | null;
  location: string | null;
  version_id: number | null;
  status: string;
  applied_at: string | null;
  notes: string | null;
  version_name?: string | null;
}

export interface Profile {
  id?: number;
  full_name: string | null;
  headline: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  website: string | null;
  linkedin: string | null;
  github: string | null;
  updated_at?: string | null;
}

export const KINDS = ['work', 'project', 'education', 'other'] as const;
export const APPLICATION_STATUSES = [
  'saved', 'applied', 'screen', 'interview', 'offer', 'accepted', 'rejected', 'withdrawn',
] as const;
