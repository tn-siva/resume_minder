import express, { type Request, type Response, type NextFunction } from 'express';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DB_PATH } from './db';
import skills from './routes/skills';
import experiences from './routes/experiences';
import bullets from './routes/bullets';
import versions from './routes/versions';
import applications from './routes/applications';
import profile from './routes/profile';

const app = express();
app.use(express.json({ limit: '4mb' }));

app.get('/api/health', (_req: Request, res: Response) => res.json({ ok: true, db: DB_PATH }));
app.use('/api/skills', skills);
app.use('/api/experiences', experiences);
app.use('/api/bullets', bullets);
app.use('/api/versions', versions);
app.use('/api/applications', applications);
app.use('/api/profile', profile);

app.use('/api', (_req: Request, res: Response) => res.status(404).json({ error: 'unknown endpoint' }));

// Serve the built client if present (production mode); otherwise assume the
// Vite dev server fronts the UI and proxies /api here.
const here = dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = resolve(here, '../../client/dist');
const serveClient = existsSync(resolve(CLIENT_DIST, 'index.html'));
if (serveClient) {
  app.use(express.static(CLIENT_DIST));
  // SPA fallback for non-/api GET routes (the /api 404 handler above already
  // caught API misses, so this regex guard is belt-and-braces).
  app.get(/^\/(?!api(\/|$)).*/, (_req: Request, res: Response) =>
    res.sendFile(resolve(CLIENT_DIST, 'index.html'))
  );
}

// JSON error handler
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[server] error:', err);
  res.status(err?.status ?? 500).json({ error: err?.message ?? 'Internal error' });
});

// Use a dedicated var (not the generic PORT, which dev-server launchers inject
// for the Vite frontend) so the API always binds its own port.
const PORT = Number(process.env.API_PORT) || 3001;
// Bind localhost only unless API_HOST explicitly opts into wider exposure.
const HOST = process.env.API_HOST || '127.0.0.1';
app.listen(PORT, HOST, () => {
  console.log(`[server] Resume Studio API listening on http://${HOST}:${PORT}`);
  console.log(`[server] client: ${serveClient ? `serving static build from ${CLIENT_DIST}` : 'no client/dist build found, assuming Vite dev server'}`);
  console.log(`[server] database: ${DB_PATH}`);
});
