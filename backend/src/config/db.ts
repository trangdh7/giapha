import sql from 'mssql';
import dotenv from 'dotenv';

dotenv.config();

const DB_NAME = process.env.DB_NAME || 'GiaPha';

function baseConfig(database: string): sql.config {
  const useSqlAuth = !!process.env.DB_USER;
  // Có DB_PORT thì nối thẳng host:port — không cần SQL Browser cho named instance
  const port = process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined;
  // Cloud SQL Server (Azure SQL...) yêu cầu encrypt: true; local mặc định false
  const encrypt = process.env.DB_ENCRYPT === 'true';
  const trustServerCertificate = process.env.DB_TRUST_CERT !== 'false';
  return {
    server: process.env.DB_SERVER || 'localhost',
    database,
    options: {
      port,
      instanceName: port ? undefined : process.env.DB_INSTANCE || undefined,
      trustedConnection: !useSqlAuth,
      encrypt,
      trustServerCertificate,
    },
    ...(useSqlAuth
      ? { user: process.env.DB_USER, password: process.env.DB_PASSWORD }
      : {}),
  };
}

let pool: sql.ConnectionPool | null = null;

// Kết nối master để tạo database nếu chưa có, rồi mở pool chính.
// Trên cloud DB tạo sẵn (DB_SKIP_CREATE=true), nối thẳng vào DB_NAME vì user thường không có quyền master.
export async function initDb(): Promise<sql.ConnectionPool> {
  if (process.env.DB_SKIP_CREATE !== 'true') {
    const master = await new sql.ConnectionPool(baseConfig('master')).connect();
    await master.request().query(
      `IF DB_ID(N'${DB_NAME}') IS NULL CREATE DATABASE [${DB_NAME}]`
    );
    await master.close();
  }

  pool = await new sql.ConnectionPool(baseConfig(DB_NAME)).connect();
  return pool;
}

export function getPool(): sql.ConnectionPool {
  if (!pool) throw new Error('DB chưa được kết nối — gọi initDb() trước');
  return pool;
}