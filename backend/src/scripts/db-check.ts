import { initDb, getPool } from '../config/db';

async function main() {
  try {
    await initDb();
    const pool = getPool();
    const r = await pool.request().query('SELECT DB_NAME() AS db, @@VERSION AS ver');
    console.log('Kết nối OK:', r.recordset[0].db);
    console.log(r.recordset[0].ver);
    const t = await pool.request().query(
      "SELECT name FROM sys.tables WHERE name IN ('Users','Members','Marriages','Photos','FeatureFlags','AuditLogs') ORDER BY name"
    );
    console.log('Bảng hiện có:', t.recordset.map((x: any) => x.name).join(', '));
    const m = await pool.request().query('SELECT COUNT(*) AS c FROM dbo.Members WHERE IsDeleted = 0');
    console.log('Số thành viên:', m.recordset[0].c);
    process.exit(0);
  } catch (e: any) {
    console.error('Kết nối THẤT BẠI:', e?.message || e);
    console.error('Gợi ý:');
    console.error(' - SQL Server (service) đã chạy chưa?');
    console.error(' - SQLEXPRESS cần DB_PORT=1433 trong .env (nối thẳng port, khỏi cần SQL Browser)');
    process.exit(1);
  }
}

main();