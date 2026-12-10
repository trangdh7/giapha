import type { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import sql from 'mssql';
import { getPool } from '../config/db';

export const list = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const r = await getPool().request().execute('dbo.sp_User_List');
    res.json(r.recordset);
  } catch (e) {
    next(e);
  }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const b = req.body || {};
    if (!b.Username || !b.Password || !b.FullName) {
      res.status(400).json({ error: 'Thiếu Username, Password hoặc FullName' });
      return;
    }
    const hash = await bcrypt.hash(String(b.Password), 10);
    const r = await getPool()
      .request()
      .input('Username', sql.NVarChar(50), b.Username)
      .input('PasswordHash', sql.NVarChar(255), hash)
      .input('FullName', sql.NVarChar(100), b.FullName)
      .input('Role', sql.VarChar(20), b.Role === 'admin' ? 'admin' : 'user')
      .input('MemberId', sql.Int, b.MemberId || null)
      .execute('dbo.sp_User_Create');
    res.status(201).json(r.recordset[0]);
  } catch (e) {
    next(e);
  }
};

// Đổi quyền admin/user (schema không có SP riêng cho việc này)
export const setRole = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const role = req.body?.role === 'admin' ? 'admin' : 'user';
    await getPool()
      .request()
      .input('id', sql.Int, Number(req.params.id))
      .input('role', sql.VarChar(20), role)
      .query('UPDATE dbo.Users SET Role = @role WHERE UserId = @id');
    res.json({ ok: true, role });
  } catch (e) {
    next(e);
  }
};

export const changePassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { newPassword } = req.body || {};
    if (!newPassword) {
      res.status(400).json({ error: 'Thiếu mật khẩu mới' });
      return;
    }
    const hash = await bcrypt.hash(String(newPassword), 10);
    await getPool()
      .request()
      .input('UserId', sql.Int, Number(req.params.id))
      .input('PasswordHash', sql.NVarChar(255), hash)
      .execute('dbo.sp_User_ChangePassword');
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
};

export const setActive = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await getPool()
      .request()
      .input('UserId', sql.Int, Number(req.params.id))
      .input('IsActive', sql.Bit, req.body?.IsActive ? 1 : 0)
      .execute('dbo.sp_User_SetActive');
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
};

// Xóa tài khoản (sp_User_Delete cắt FK rồi xóa, ghi AuditLogs DELETE_USER)
export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await getPool()
      .request()
      .input('UserId', sql.Int, Number(req.params.id))
      .input('DeletedBy', sql.Int, Number(req.body?.DeletedBy) || null)
      .execute('dbo.sp_User_Delete');
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
};