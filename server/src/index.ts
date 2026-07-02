import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import { DB_PATH } from './db';
import skills from './routes/skills';
import experiences from './routes/experiences';
import bullets from './routes/bullets';
import versions from './routes/versions';
import applications from './routes/applications';
import profile from './routes/profile';

const app = express();
app.use(cors());
app.use(express.json({ limit: '4mb' }));

app.get('/api/health', (_req: Request, res: Response) => res.json({ ok: true, db: DB_PATH }));
app.use('/api/skills', skills);
app.use('/api/experiences', experiences);
app.use('/api/bullets', bullets);
app.use('/api/versions', versions);
app.use('/api/applications', applications);
app.use('/api/profile', profile);

app.use('/api', (_req: Request, res: Response) => res.status(404).json({ error: 'unknown endpoint' }));

// JSON error handler
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[server] error:', err);
  res.status(err?.status ?? 500).json({ error: err?.message ?? 'Internal error' });
});

// Use a dedicated var (not the generic PORT, which dev-server launchers inject
// for the Vite frontend) so the API always binds its own port.
const PORT = Number(process.env.API_PORT) || 3001;
app.listen(PORT, () => {
  console.log(`[server] Resume Studio API listening on http://localhost:${PORT}`);
  console.log(`[server] database: ${DB_PATH}`);
});
