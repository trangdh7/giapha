import type { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import sql from 'mssql';
import { getPool } from '../config/db';
import { APP_NAME, escapeHtml, notifyAdmins } from '../services/mailer';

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

// Người dùng tự đổi mật khẩu: bắt buộc đúng mật khẩu hiện tại
export const changePassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { userId, oldPassword, newPassword } = req.body || {};
    if (!userId || !oldPassword || !newPassword) {
      res.status(400).json({ error: 'Thiếu mật khẩu hiện tại hoặc mật khẩu mới' });
      return;
    }
    if (String(newPassword).length < 6) {
      res.status(400).json({ error: 'Mật khẩu mới tối thiểu 6 ký tự' });
      return;
    }
    const cur = await getPool()
      .request()
      .input('id', sql.Int, Number(userId))
      .query('SELECT PasswordHash FROM dbo.Users WHERE UserId = @id AND IsActive = 1');
    const hashNow = cur.recordset[0]?.PasswordHash;
    if (!hashNow || !(await bcrypt.compare(String(oldPassword), hashNow))) {
      res.status(400).json({ error: 'Mật khẩu hiện tại không đúng' });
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

// Quên mật khẩu/tài khoản: báo cho admin qua mail. Luôn trả ok để không lộ username có tồn tại hay không.
export const forgot = async (req: Request, res: Response) => {
  try {
    const q = String(req.body?.username || req.body?.contact || '').trim().slice(0, 100);
    const fullName = String(req.body?.fullName || '').trim().slice(0, 100);
    const note = String(req.body?.note || '').trim().slice(0, 500);
    const extra =
      (fullName ? `<p>Họ tên người gửi khai báo: <b>${escapeHtml(fullName)}</b></p>` : '') +
      (note ? `<p>Ghi chú / cách liên hệ: ${escapeHtml(note)}</p>` : '');
    if (q) {
      const r = await getPool()
        .request()
        .input('q', sql.NVarChar(100), q)
        .query('SELECT TOP 1 UserId, Username, FullName FROM dbo.Users WHERE Username = @q OR Email = @q');
      const u = r.recordset[0];
      void notifyAdmins(
        `Yêu cầu cấp lại mật khẩu - ${APP_NAME}`,
        u
          ? `<p>Người dùng <b>${escapeHtml(u.FullName)}</b> (@${escapeHtml(u.Username)}) yêu cầu cấp lại mật khẩu.</p>
             ${extra}
             <p>Vào mục Tài khoản và bấm "Cấp lại mật khẩu" cho người này.</p>`
          : `<p>Có người nhập "<b>${escapeHtml(q)}</b>" vào mục quên mật khẩu nhưng không khớp tài khoản nào (có thể họ quên cả tên đăng nhập).</p>${extra}`
      );
    }
  } catch (e) {
    console.error('[forgot]', (e as Error)?.message);
  }
  res.json({ ok: true });
};
