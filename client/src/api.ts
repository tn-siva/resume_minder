import type { Application, Bullet, Experience, Profile, ResumeVersion, Skill } from './types';

const BASE = '/api';

async function http<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const res = await fetch(BASE + path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  });
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      const j = await res.json();
      if (j?.error) msg = j.error;
    } catch {
      /* response had no JSON body */
    }
    throw new Error(msg);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

const body = (data: unknown) => JSON.stringify(data);

export interface BulletQuery {
  q?: string;
  skills?: number[];
  match?: 'any' | 'all';
  favorite?: boolean;
  sort?: 'experience' | 'recent' | 'alpha';
}

function bulletQS(query: BulletQuery): string {
  const p = new URLSearchParams();
  if (query.q) p.set('q', query.q);
  if (query.skills?.length) p.set('skills', query.skills.join(','));
  if (query.match) p.set('match', query.match);
  if (query.favorite) p.set('favorite', '1');
  if (query.sort) p.set('sort', query.sort);
  const s = p.toString();
  return s ? `?${s}` : '';
}

export const api = {
  skills: {
    list: () => http<Skill[]>('/skills'),
    create: (data: Partial<Skill>) => http<Skill>('/skills', { method: 'POST', body: body(data) }),
    update: (id: number, data: Partial<Skill>) => http<Skill>(`/skills/${id}`, { method: 'PUT', body: body(data) }),
    remove: (id: number) => http<void>(`/skills/${id}`, { method: 'DELETE' }),
  },
  experiences: {
    list: () => http<Experience[]>('/experiences'),
    create: (data: Partial<Experience>) => http<Experience>('/experiences', { method: 'POST', body: body(data) }),
    update: (id: number, data: Partial<Experience>) =>
      http<Experience>(`/experiences/${id}`, { method: 'PUT', body: body(data) }),
    remove: (id: number) => http<void>(`/experiences/${id}`, { method: 'DELETE' }),
  },
  bullets: {
    list: (query: BulletQuery = {}) => http<Bullet[]>(`/bullets${bulletQS(query)}`),
    create: (data: { experience_id: number; text: string; metric?: string | null; skillIds?: number[] }) =>
      http<Bullet>('/bullets', { method: 'POST', body: body(data) }),
    update: (
      id: number,
      data: Partial<{ text: string; metric: string | null; is_favorite: boolean; skillIds: number[] }>,
    ) => http<Bullet>(`/bullets/${id}`, { method: 'PUT', body: body(data) }),
    remove: (id: number) => http<void>(`/bullets/${id}`, { method: 'DELETE' }),
  },
  versions: {
    list: () => http<ResumeVersion[]>('/versions'),
    get: (id: number) => http<ResumeVersion>(`/versions/${id}`),
    create: (data: Partial<ResumeVersion>) => http<ResumeVersion>('/versions', { method: 'POST', body: body(data) }),
    update: (id: number, data: Partial<ResumeVersion>) =>
      http<ResumeVersion>(`/versions/${id}`, { method: 'PUT', body: body(data) }),
    remove: (id: number) => http<void>(`/versions/${id}`, { method: 'DELETE' }),
    duplicate: (id: number) => http<ResumeVersion>(`/versions/${id}/duplicate`, { method: 'POST' }),
    addSection: (versionId: number, data: { type: string; title: string }) =>
      http<ResumeVersion>(`/versions/${versionId}/sections`, { method: 'POST', body: body(data) }),
    updateSection: (sectionId: number, data: Partial<{ type: string; title: string; sort_order: number }>) =>
      http<ResumeVersion>(`/versions/sections/${sectionId}`, { method: 'PATCH', body: body(data) }),
    removeSection: (sectionId: number) => http<ResumeVersion>(`/versions/sections/${sectionId}`, { method: 'DELETE' }),
    reorderSections: (versionId: number, ids: number[]) =>
      http<ResumeVersion>(`/versions/${versionId}/sections/order`, { method: 'PUT', body: body({ ids }) }),
    addItem: (sectionId: number, data: { bullet_id?: number | null; override_text?: string | null }) =>
      http<ResumeVersion>(`/versions/sections/${sectionId}/items`, { method: 'POST', body: body(data) }),
    updateItem: (
      itemId: number,
      data: Partial<{ bullet_id: number | null; override_text: string | null; sort_order: number; section_id: number }>,
    ) => http<ResumeVersion>(`/versions/items/${itemId}`, { method: 'PATCH', body: body(data) }),
    removeItem: (itemId: number) => http<ResumeVersion>(`/versions/items/${itemId}`, { method: 'DELETE' }),
    reorderItems: (sectionId: number, ids: number[]) =>
      http<ResumeVersion>(`/versions/sections/${sectionId}/items/order`, { method: 'PUT', body: body({ ids }) }),
  },
  applications: {
    list: () => http<Application[]>('/applications'),
    create: (data: Partial<Application>) => http<Application>('/applications', { method: 'POST', body: body(data) }),
    update: (id: number, data: Partial<Application>) =>
      http<Application>(`/applications/${id}`, { method: 'PUT', body: body(data) }),
    remove: (id: number) => http<void>(`/applications/${id}`, { method: 'DELETE' }),
    stats: () =>
      http<{ byStatus: { status: string; count: number }[]; byVersion: { version_id: number; version_name: string; applications: number }[]; total: number }>(
        '/applications/stats/summary',
      ),
  },
  profile: {
    get: () => http<Profile>('/profile'),
    update: (data: Partial<Profile>) => http<Profile>('/profile', { method: 'PUT', body: body(data) }),
  },
};
