import type { NextFunction, Request, Response } from 'express';
import sql from 'mssql';
import { getPool } from '../config/db';

export const list = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const r = await getPool().request().execute('dbo.sp_Event_List');
    res.json(r.recordset);
  } catch (e) {
    next(e);
  }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const b = req.body || {};
    if (!b.EventType || !b.Title) {
      res.status(400).json({ error: 'Thiếu EventType hoặc Title' });
      return;
    }
    const r = await getPool()
      .request()
      .input('EventType', sql.NVarChar(20), b.EventType)
      .input('Title', sql.NVarChar(200), b.Title)
      .input('MemberId', sql.Int, b.MemberId ?? null)
      .input('EventDate', sql.Date, b.EventDate || null)
      .input('LunarMonth', sql.Int, b.LunarMonth ?? null)
      .input('LunarDay', sql.Int, b.LunarDay ?? null)
      .input('Recurring', sql.Bit, b.Recurring === false ? 0 : 1)
      .input('Note', sql.NVarChar(500), b.Note || null)
      .input('CreatedBy', sql.Int, b.CreatedBy ?? null)
      .execute('dbo.sp_Event_Add');
    res.status(201).json(r.recordset[0]);
  } catch (e) {
    next(e);
  }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const b = req.body || {};
    await getPool()
      .request()
      .input('EventId', sql.Int, Number(req.params.id))
      .input('EventType', sql.NVarChar(20), b.EventType)
      .input('Title', sql.NVarChar(200), b.Title)
      .input('MemberId', sql.Int, b.MemberId ?? null)
      .input('EventDate', sql.Date, b.EventDate || null)
      .input('LunarMonth', sql.Int, b.LunarMonth ?? null)
      .input('LunarDay', sql.Int, b.LunarDay ?? null)
      .input('Recurring', sql.Bit, b.Recurring === false ? 0 : 1)
      .input('Note', sql.NVarChar(500), b.Note || null)
      .input('UpdatedBy', sql.Int, b.UpdatedBy ?? null)
      .execute('dbo.sp_Event_Update');
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await getPool()
      .request()
      .input('EventId', sql.Int, Number(req.params.id))
      .input('DeletedBy', sql.Int, req.body?.DeletedBy ?? null)
      .execute('dbo.sp_Event_Delete');
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
};