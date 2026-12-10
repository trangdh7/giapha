import sql from 'mssql';

async function tryConn(label: string, cfg: sql.config) {
  try {
    const p = await new sql.ConnectionPool(cfg).connect();
    const r = await p.request().query('SELECT SUSER_SNAME() AS who, DB_NAME() AS db');
    console.log(label, '=> OK', JSON.stringify(r.recordset[0]));
    await p.close();
  } catch (e: any) {
    console.log(label, '=> FAIL', e.message);
  }
}

async function main() {
  await tryConn('trusted+port', {
    server: 'localhost',
    database: 'GiaPha',
    options: { port: 1433, trustedConnection: true, encrypt: false, trustServerCertificate: true },
  });
  await tryConn('trusted no-port(instance)', {
    server: 'localhost',
    database: 'GiaPha',
    options: { instanceName: 'SQLEXPRESS', trustedConnection: true, encrypt: false, trustServerCertificate: true },
  });
  await tryConn('trusted no-port no-instance', {
    server: 'localhost',
    database: 'master',
    options: { trustedConnection: true, encrypt: false, trustServerCertificate: true },
  });
}

main();