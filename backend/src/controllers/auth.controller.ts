import type { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import sql from 'mssql';
import { getPool } from '../config/db';

// Đăng nhập bằng username + mật khẩu (so khớp bcrypt hash trong DB)
export const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      res.status(400).json({ error: 'Thiếu username hoặc mật khẩu' });
      return;
    }
    const r = await getPool()
      .request()
      .input('Username', sql.NVarChar(50), String(username))
      .execute('dbo.sp_Auth_GetUser');
    const user = r.recordset[0];
    if (!user || !user.IsActive) {
      res.status(401).json({ error: 'Sai tài khoản/mật khẩu, hoặc tài khoản bị khóa' });
      return;
    }
    const ok = await bcrypt.compare(String(password), user.PasswordHash);
    if (!ok) {
      res.status(401).json({ error: 'Sai tài khoản/mật khẩu' });
      return;
    }
    res.json({
      userId: user.UserId,
      username: user.Username,
      fullName: user.FullName,
      role: user.Role,
      memberId: user.MemberId,
    });
  } catch (e) {
    next(e);
  }
};

// Đăng xuất: ghi audit log best-effort; session phía client tự xoá nên lỗi API không chặn logout
export const logout = async (req: Request, res: Response) => {
  const userId = req.body?.userId ? Number(req.body.userId) : null;
  if (userId) {
    try {
      await getPool()
        .request()
        .input('uid', sql.Int, userId)
        .query(
          `INSERT INTO dbo.AuditLogs (UserId, Action, EntityType, Detail)
           VALUES (@uid, 'logout', N'User', N'Đăng xuất')`
        );
    } catch (e) {
      console.error('[logout-audit]', (e as Error)?.message);
    }
  }
  res.json({ ok: true });
};

// Đổi mật khẩu (hash bcrypt phía server)
export const changePassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { userId, newPassword } = req.body || {};
    if (!userId || !newPassword) {
      res.status(400).json({ error: 'Thiếu userId hoặc mật khẩu mới' });
      return;
    }
    const hash = await bcrypt.hash(String(newPassword), 10);
    await getPool()
      .request()
      .input('UserId', sql.Int, Number(userId))
      .input('PasswordHash', sql.NVarChar(255), hash)
      .execute('dbo.sp_User_ChangePassword');
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
};