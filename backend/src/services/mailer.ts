import nodemailer, { Transporter } from 'nodemailer';
import sql from 'mssql';
import { getPool } from '../config/db';

// Gửi mail qua Gmail (App Password). Chưa cấu hình SMTP_USER/SMTP_PASS => bỏ qua, không làm hỏng luồng chính.
let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.SMTP_PORT) || 465,
      secure: (process.env.SMTP_SECURE ?? 'true') !== 'false',
      auth: { user, pass: pass.replace(/\s+/g, '') },
    });
  }
  return transporter;
}

export function mailEnabled(): boolean {
  return !!getTransporter();
}

export function escapeHtml(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string)
  );
}

// Tên hiển thị của bản triển khai (mỗi dòng họ một bản): dùng cho người gửi, tiêu đề và chữ ký mail
export const APP_NAME = process.env.APP_NAME || 'Gia Phả';

// Nhắc người nhận kiểm tra Spam (mail từ Gmail cá nhân hay bị đưa vào thư rác)
export const SPAM_NOTE =
  '<p style="color:#8a7a5a;font-size:13px">Nếu không thấy email trong Hộp thư đến, vui lòng kiểm tra thư mục <b>Spam / Thư rác</b> và bấm "Không phải thư rác" để nhận các thông báo sau.</p>';

function htmlToText(html: string): string {
  return html
    .replace(/<\/(p|li|tr|h\d)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Trả true nếu gửi thành công; không bao giờ throw
export async function sendMail(to: string | string[], subject: string, html: string): Promise<boolean> {
  const t = getTransporter();
  if (!t) {
    console.warn('[mail] chưa cấu hình SMTP_USER/SMTP_PASS, bỏ qua:', subject);
    return false;
  }
  try {
    await t.sendMail({
      from: process.env.MAIL_FROM || `"${APP_NAME}" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
      text: htmlToText(html), // có bản text kèm theo giúp giảm điểm spam
    });
    return true;
  } catch (e) {
    console.error('[mail] gửi thất bại:', (e as Error)?.message);
    return false;
  }
}

// Địa chỉ nhận thông báo admin: ADMIN_EMAIL (.env) + Email của các tài khoản admin
export async function adminRecipients(): Promise<string[]> {
  const set = new Set<string>();
  (process.env.ADMIN_EMAIL || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach((e) => set.add(e));
  try {
    const r = await getPool()
      .request()
      .query("SELECT Email FROM dbo.Users WHERE Role = 'admin' AND IsActive = 1 AND Email IS NOT NULL AND Email <> ''");
    r.recordset.forEach((x: any) => set.add(String(x.Email).trim()));
  } catch (e) {
    console.error('[mail] đọc email admin lỗi:', (e as Error)?.message);
  }
  return [...set];
}

export async function notifyAdmins(subject: string, html: string): Promise<void> {
  const to = await adminRecipients();
  if (to.length === 0) {
    console.warn('[mail] không có email admin để gửi:', subject);
    return;
  }
  await sendMail(to, subject, html);
}

export async function getUserEmail(userId: number): Promise<string | null> {
  const r = await getPool()
    .request()
    .input('id', sql.Int, userId)
    .query('SELECT Email FROM dbo.Users WHERE UserId = @id');
  return r.recordset[0]?.Email || null;
}
