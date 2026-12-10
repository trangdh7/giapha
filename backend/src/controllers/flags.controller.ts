import type { NextFunction, Request, Response } from 'express';
import sql from 'mssql';
import { getPool } from '../config/db';

export const getAll = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const r = await getPool().request().execute('dbo.sp_FeatureFlag_GetAll');
    res.json(r.recordset);
  } catch (e) {
    next(e);
  }
};

export const set = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await getPool()
      .request()
      .input('FlagKey', sql.VarChar(50), req.params.key)
      .input('IsEnabled', sql.Bit, req.body?.IsEnabled ? 1 : 0)
      .input('UpdatedBy', sql.Int, req.body?.UpdatedBy || null)
      .execute('dbo.sp_FeatureFlag_Set');
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
};