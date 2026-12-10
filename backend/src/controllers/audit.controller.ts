import type { NextFunction, Request, Response } from 'express';
import sql from 'mssql';
import { getPool } from '../config/db';

export const recent = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const r = await getPool()
      .request()
      .input('Top', sql.Int, Number(req.query.top) || 50)
      .execute('dbo.sp_Audit_GetRecent');
    res.json(r.recordset);
  } catch (e) {
    next(e);
  }
};