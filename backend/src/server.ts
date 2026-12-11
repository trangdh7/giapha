import { initDb } from './config/db';
import { applyPatch } from './db/patch';
import { createApp } from './app';
import { startReminderJob } from './services/reminders';

async function main() {
  await initDb();
  await applyPatch();
  console.log('Database GiaPha sẵn sàng');

  const app = createApp();
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => {
    console.log(`API đang chạy: http://localhost:${port}/api`);
  });
  startReminderJob();
}

main().catch((err) => {
  console.error('Không khởi động được server:', err?.message || err);
  console.error('Kiểm tra SQL Server đã bật chưa, rồi chạy: npm run db:check');
  process.exit(1);
});