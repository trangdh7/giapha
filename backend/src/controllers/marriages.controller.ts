import type { NextFunction, Request, Response } from 'express';
import sql from 'mssql';
import { getPool } from '../config/db';
import { assertCanMarry, RuleError } from '../rules';

const DEFAULT_STATUS = 'Đang kết hôn';

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const b = req.body || {};
    if (!b.PersonAId || !b.PersonBId) {
      res.status(400).json({ error: 'Thiếu PersonAId hoặc PersonBId' });
      return;
    }
    await assertCanMarry(
      Number(b.PersonAId),
      Number(b.PersonBId),
      b.MarriageDate || null,
      b.Status || DEFAULT_STATUS
    );
    const r = await getPool()
      .request()
      .input('PersonAId', sql.Int, Number(b.PersonAId))
      .input('PersonBId', sql.Int, Number(b.PersonBId))
      .input('MarriageDate', sql.Date, b.MarriageDate || null)
      .input('Status', sql.NVarChar(20), b.Status || DEFAULT_STATUS)
      .input('Note', sql.NVarChar(300), b.Note || null)
      .input('CreatedBy', sql.Int, b.CreatedBy || null)
      .execute('dbo.sp_Marriage_Add');
    res.status(201).json(r.recordset[0]);
  } catch (e) {
    if (e instanceof RuleError) {
      res.status(400).json({ error: e.message });
      return;
    }
    next(e);
  }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const b = req.body || {};
    await getPool()
      .request()
      .input('MarriageId', sql.Int, Number(req.params.id))
      .input('MarriageDate', sql.Date, b.MarriageDate || null)
      .input('EndDate', sql.Date, b.EndDate || null)
      .input('Status', sql.NVarChar(20), b.Status || DEFAULT_STATUS)
      .input('Note', sql.NVarChar(300), b.Note || null)
      .execute('dbo.sp_Marriage_Update');
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await getPool()
      .request()
      .input('MarriageId', sql.Int, Number(req.params.id))
      .execute('dbo.sp_Marriage_Delete');
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
};