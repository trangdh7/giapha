import { Lunar } from 'lunar-typescript';
import { getPool } from '../config/db';
import { escapeHtml, mailEnabled, notifyAdmins } from './mailer';

const DAYS_AHEAD = Number(process.env.REMINDER_DAYS) || 7;
const SEND_HOUR = Number(process.env.REMINDER_HOUR) || 8;

interface Item {
  kind: 'sinh-nhat' | 'gio';
  memberId: number;
  name: string;
  date: Date;
  detail: string;
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const fmt = (d: Date) => `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
const daysBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86400000);

function nextSolarBirthday(bd: Date, today: Date): Date {
  let d = new Date(today.getFullYear(), bd.getMonth(), bd.getDate());
  if (d < today) d = new Date(today.getFullYear() + 1, bd.getMonth(), bd.getDate());
  return d;
}

function nextLunarAnniversary(lunarMonth: number, lunarDay: number, today: Date): Date | null {
  const ly = Lunar.fromDate(today).getYear();
  for (const y of [ly, ly + 1]) {
    try {
      const s = Lunar.fromYmd(y, lunarMonth, lunarDay).getSolar();
      const d = new Date(s.getYear(), s.getMonth() - 1, s.getDay());
      if (d >= today) return d;
    } catch {
      /* ngày âm không tồn tại ở năm đó */
    }
  }
  return null;
}

// Sinh nhật / ngày giỗ sắp tới (trong DAYS_AHEAD ngày) mà chưa có sự kiện tương ứng => nhắc admin tạo
export async function collectUpcoming(today = startOfDay(new Date())): Promise<Item[]> {
  const pool = getPool();
  const mem = await pool.request().query(
    `SELECT MemberId, FullName, BirthDate, DeathYear, DeathDate, LunarDeathDay
     FROM dbo.Members
     WHERE IsDeleted = 0 AND ISNULL(ApprovalStatus, 'daDuyet') <> 'choDuyet'`
  );
  const ev = await pool.request().execute('dbo.sp_Event_List');
  const have = new Set<string>(
    ev.recordset.filter((e: any) => e.MemberId != null).map((e: any) => `${e.MemberId}|${e.EventType}`)
  );

  const out: Item[] = [];
  for (const m of mem.recordset) {
    const dead = m.DeathYear != null || m.DeathDate != null;
    if (!dead && m.BirthDate && !have.has(`${m.MemberId}|sinh-nhat`)) {
      const d = nextSolarBirthday(new Date(m.BirthDate), today);
      if (daysBetween(today, d) <= DAYS_AHEAD) {
        out.push({ kind: 'sinh-nhat', memberId: m.MemberId, name: m.FullName, date: d, detail: 'Sinh nhật' });
      }
    }
    if (dead && m.LunarDeathDay && !have.has(`${m.MemberId}|gio`)) {
      const [dd, mm] = String(m.LunarDeathDay).split('/').map((x) => parseInt(x, 10));
      if (dd && mm) {
        const d = nextLunarAnniversary(mm, dd, today);
        if (d && daysBetween(today, d) <= DAYS_AHEAD) {
          out.push({ kind: 'gio', memberId: m.MemberId, name: m.FullName, date: d, detail: `Giỗ (âm lịch ${dd}/${mm})` });
        }
      }
    }
  }
  return out.sort((a, b) => a.date.getTime() - b.date.getTime());
}

export async function sendUpcomingDigest(): Promise<void> {
  const today = startOfDay(new Date());
  const items = await collectUpcoming(today);
  if (items.length === 0) return;
  const rows = items
    .map(
      (i) =>
        `<tr><td style="padding:4px 10px">${escapeHtml(i.detail)}</td><td style="padding:4px 10px"><b>${escapeHtml(i.name)}</b></td><td style="padding:4px 10px">${fmt(i.date)} (còn ${daysBetween(today, i.date)} ngày)</td></tr>`
    )
    .join('');
  await notifyAdmins(
    `Nhắc: ${items.length} sự kiện gia phả sắp tới chưa có trên hệ thống`,
    `<p>Các sự kiện trong ${DAYS_AHEAD} ngày tới chưa được thêm vào mục "Sự kiện sắp tới". Bạn hãy thêm để mọi người cùng biết:</p>
     <table style="border-collapse:collapse">${rows}</table>`
  );
}

// Kiểm tra mỗi giờ; gửi tối đa 1 lần/ngày sau SEND_HOUR giờ
export function startReminderJob(): void {
  if (!mailEnabled()) {
    console.log('Mail chưa cấu hình (SMTP_USER/SMTP_PASS) — tắt nhắc sự kiện qua email');
    return;
  }
  let lastKey = '';
  const tick = async () => {
    const now = new Date();
    const key = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
    if (now.getHours() < SEND_HOUR || key === lastKey) return;
    lastKey = key;
    try {
      await sendUpcomingDigest();
    } catch (e) {
      console.error('[reminder]', (e as Error)?.message);
    }
  };
  void tick();
  setInterval(tick, 60 * 60 * 1000).unref();
}
