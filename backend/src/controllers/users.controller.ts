import type { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import sql from 'mssql';
import crypto from 'crypto';
import { getPool } from '../config/db';
import { escapeHtml, getUserEmail, sendMail, SPAM_NOTE, APP_NAME } from '../services/mailer';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const list = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = getPool();
    const r = await pool.request().execute('dbo.sp_User_List');
    const em = await pool.request().query('SELECT UserId, Email FROM dbo.Users');
    const emails = new Map<number, string | null>(em.recordset.map((x: any) => [x.UserId, x.Email]));
    res.json(r.recordset.map((u: any) => ({ ...u, Email: emails.get(u.UserId) ?? null })));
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
    const created = r.recordset[0];
    const email = String(b.Email || '').trim();
    if (email && created?.UserId) {
      if (!EMAIL_RE.test(email)) {
        res.status(400).json({ error: 'Email không hợp lệ' });
        return;
      }
      await getPool()
        .request()
        .input('id', sql.Int, Number(created.UserId))
        .input('email', sql.NVarChar(150), email)
        .query('UPDATE dbo.Users SET Email = @email WHERE UserId = @id');
      const isAdmin = b.Role === 'admin';
      const appUrl = (process.env.APP_URL || '').trim();
      void sendMail(
        email,
        'Tài khoản của bạn đã được tạo thành công',
        `<p>Xin chào <b>${escapeHtml(b.FullName)}</b>,</p>
         <p>Tài khoản <b>${escapeHtml(b.Username)}</b> của bạn đã được quản trị viên tạo thành công.</p>
         <p>Thông tin tài khoản:</p>
         <ul>
           <li>Họ tên: ${escapeHtml(b.FullName)}</li>
           <li>Tên đăng nhập: ${escapeHtml(b.Username)}</li>
           <li>Mật khẩu: <b>${escapeHtml(b.Password)}</b></li>
           <li>Email: ${escapeHtml(email)}</li>
           <li>Vai trò: ${isAdmin ? 'Quản trị viên' : 'Thành viên'}</li>
           <li>Trạng thái: Đang hoạt động</li>
         </ul>
         <p>Bạn có thể truy cập hệ thống bằng tên đăng nhập đã đăng ký${appUrl ? `: <a href="${escapeHtml(appUrl)}">${escapeHtml(appUrl)}</a>` : ''}.
         Vui lòng đổi mật khẩu ngay sau khi đăng nhập (bấm vào tên của bạn ở góc phải → Đổi mật khẩu).</p>
         <p>Trân trọng,<br>Ban quản trị ${escapeHtml(APP_NAME)}</p>
         ${SPAM_NOTE}`
      );
    }
    res.status(201).json(created);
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

// Cập nhật email của tài khoản
export const setEmail = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const email = String(req.body?.email || '').trim();
    if (email && !EMAIL_RE.test(email)) {
      res.status(400).json({ error: 'Email không hợp lệ' });
      return;
    }
    await getPool()
      .request()
      .input('id', sql.Int, Number(req.params.id))
      .input('email', sql.NVarChar(150), email || null)
      .query('UPDATE dbo.Users SET Email = @email WHERE UserId = @id');
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
};

function tempPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < 10; i++) out += chars[crypto.randomInt(chars.length)];
  return `${out}@1`;
}

// Admin cấp lại mật khẩu: tạo mật khẩu tạm. Có email => gửi mail; không => trả về cho admin báo trực tiếp.
export const resetPassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Number(req.params.id);
    const u = await getPool()
      .request()
      .input('id', sql.Int, id)
      .query('SELECT Username, FullName, Email FROM dbo.Users WHERE UserId = @id');
    const user = u.recordset[0];
    if (!user) {
      res.status(404).json({ error: 'Không tìm thấy tài khoản' });
      return;
    }
    const pwd = tempPassword();
    const hash = await bcrypt.hash(pwd, 10);
    await getPool()
      .request()
      .input('UserId', sql.Int, id)
      .input('PasswordHash', sql.NVarChar(255), hash)
      .execute('dbo.sp_User_ChangePassword');

    const email = await getUserEmail(id);
    if (email) {
      const ok = await sendMail(
        email,
        `Cấp lại mật khẩu - ${APP_NAME}`,
        `<p>Xin chào <b>${escapeHtml(user.FullName)}</b>,</p>
         <p>Quản trị viên đã cấp lại mật khẩu cho tài khoản của bạn:</p>
         <p>Tên đăng nhập: <b>${escapeHtml(user.Username)}</b><br>Mật khẩu tạm: <b>${escapeHtml(pwd)}</b></p>
         <p>Vui lòng đăng nhập và đổi mật khẩu ngay (menu tài khoản → Đổi mật khẩu).</p>
         ${SPAM_NOTE}`
      );
      if (ok) {
        res.json({ ok: true, emailed: true, email });
        return;
      }
    }
    // Không có email hoặc gửi lỗi: trả mật khẩu tạm cho admin báo trực tiếp
    res.json({ ok: true, emailed: false, tempPassword: pwd });
  } catch (e) {
    next(e);
  }
};
