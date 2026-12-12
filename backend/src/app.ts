import express from 'express';
import cors from 'cors';
import { authRoutes } from './routes/auth.routes';
import { membersRoutes } from './routes/members.routes';
import { usersRoutes } from './routes/users.routes';
import { marriagesRoutes } from './routes/marriages.routes';
import { photosRoutes } from './routes/photos.routes';
import { flagsRoutes } from './routes/flags.routes';
import { dashboardRoutes } from './routes/dashboard.routes';
import { auditRoutes } from './routes/audit.routes';
import { eventsRoutes } from './routes/events.routes';
import { importRoutes } from './routes/import.routes';

export function createApp() {
  const app = express();
  const allowedOrigins = process.env.CORS_ORIGIN?.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  app.use(cors(allowedOrigins?.length ? { origin: allowedOrigins } : undefined));
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, time: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/members', membersRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/marriages', marriagesRoutes);
  app.use('/api/photos', photosRoutes);
  app.use('/api/flags', flagsRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/audit', auditRoutes);
  app.use('/api/events', eventsRoutes);
  app.use('/api/import', importRoutes);

  // Bắt lỗi tập trung: THROW từ stored procedure (50001..50099) => 400 kèm thông báo tiếng Việt
  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const num = Number(err?.number);
    if (num >= 50000 && num <= 50099) {
      res.status(400).json({ error: err.message });
      return;
    }
    console.error('[api-error]', err?.message || err);
    res.status(500).json({ error: 'Lỗi server', detail: err?.message });
  });

  return app;
}