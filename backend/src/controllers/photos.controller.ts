import type { NextFunction, Request, Response } from 'express';
import sql from 'mssql';
import { getPool } from '../config/db';

export const byMember = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const r = await getPool()
      .request()
      .input('MemberId', sql.Int, Number(req.params.memberId))
      .execute('dbo.sp_Photo_GetByMember');
    res.json(r.recordset);
  } catch (e) {
    next(e);
  }
};

// Backend đã upload file lên chỗ chứa (Cloudinary/Blob...) rồi gọi endpoint này lưu URL
export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const b = req.body || {};
    if (!b.MemberId || !b.Url) {
      res.status(400).json({ error: 'Thiếu MemberId hoặc Url' });
      return;
    }
    const r = await getPool()
      .request()
      .input('MemberId', sql.Int, Number(b.MemberId))
      .input('Url', sql.NVarChar(500), b.Url)
      .input('Caption', sql.NVarChar(200), b.Caption || null)
      .input('UploadedBy', sql.Int, b.UploadedBy || null)
      .input('SetAsAvatar', sql.Bit, b.SetAsAvatar ? 1 : 0)
      .execute('dbo.sp_Photo_Add');
    res.status(201).json(r.recordset[0]);
  } catch (e) {
    next(e);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const r = await getPool()
      .request()
      .input('PhotoId', sql.Int, Number(req.params.id))
      .input('DeletedBy', sql.Int, Number(req.body?.DeletedBy) || null)
      .execute('dbo.sp_Photo_Delete');
    res.json({ ok: true, url: r.recordset[0]?.Url });
  } catch (e) {
    next(e);
  }
};