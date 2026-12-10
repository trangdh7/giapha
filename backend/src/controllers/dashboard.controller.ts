import type { NextFunction, Request, Response } from 'express';
import sql from 'mssql';
import { getPool } from '../config/db';

export const stats = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const r = await getPool().request().execute('dbo.sp_Dashboard_GetStats');
    res.json(r.recordset[0]);
  } catch (e) {
    next(e);
  }
};

export const recentMembers = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const r = await getPool()
      .request()
      .input('Top', sql.Int, Number(req.query.top) || 5)
      .execute('dbo.sp_Dashboard_GetRecentMembers');
    res.json(r.recordset);
  } catch (e) {
    next(e);
  }
};