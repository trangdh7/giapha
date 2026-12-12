import type { NextFunction, Request, Response } from 'express';
import sql from 'mssql';
import ExcelJS from 'exceljs';
import { getPool } from '../config/db';

// Nhập/xuất Excel: 2 sheet "Thành viên" và "Hôn nhân", cha/mẹ/vợ/chồng tham chiếu bằng MÃ tự đặt.
const SHEET_MEMBERS = 'Thành viên';
const SHEET_MARRIAGES = 'Hôn nhân';
const MARRIAGE_STATUSES = ['Đang kết hôn', 'Ly hôn', 'Mất'];

const MEMBER_COLS = [
  { key: 'code', header: 'Mã', width: 10 },
  { key: 'name', header: 'Họ tên', width: 26 },
  { key: 'gender', header: 'Giới tính', width: 11 },
  { key: 'birthDate', header: 'Ngày sinh', width: 13 },
  { key: 'birthYear', header: 'Năm sinh', width: 10 },
  { key: 'deathDate', header: 'Ngày mất', width: 13 },
  { key: 'deathYear', header: 'Năm mất', width: 10 },
  { key: 'father', header: 'Mã cha', width: 10 },
  { key: 'mother', header: 'Mã mẹ', width: 10 },
  { key: 'generation', header: 'Đời', width: 7 },
  { key: 'birthPlace', header: 'Nơi sinh', width: 22 },
  { key: 'address', header: 'Địa chỉ', width: 26 },
  { key: 'occupation', header: 'Nghề nghiệp', width: 18 },
  { key: 'phone', header: 'Điện thoại', width: 14 },
  { key: 'bio', header: 'Tiểu sử', width: 30 },
  { key: 'buried', header: 'Nơi an táng', width: 20 },
  { key: 'lunarDeath', header: 'Ngày giỗ âm (dd/mm)', width: 18 },
];
const MARRIAGE_COLS = [
  { key: 'a', header: 'Mã người A', width: 13 },
  { key: 'b', header: 'Mã người B', width: 13 },
  { key: 'date', header: 'Ngày kết hôn', width: 15 },
  { key: 'status', header: 'Trạng thái', width: 15 },
  { key: 'note', header: 'Ghi chú', width: 30 },
];

interface MemberRow {
  row: number;
  code: string;
  FullName: string;
  Gender: string;
  BirthDate: string | null;
  BirthYear: number | null;
  DeathDate: string | null;
  DeathYear: number | null;
  father: string;
  mother: string;
  Generation: number | null;
  BirthPlace: string | null;
  Address: string | null;
  Occupation: string | null;
  Phone: string | null;
  Biography: string | null;
  BuriedPlace: string | null;
  LunarDeathDay: string | null;
}
interface MarriageRow {
  row: number;
  a: string;
  b: string;
  date: string | null;
  status: string;
  note: string | null;
}
interface Parsed {
  members: MemberRow[];
  marriages: MarriageRow[];
  errors: string[];
}

function cellText(v: unknown): string {
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    const o = v as any;
    if (Array.isArray(o.richText)) return o.richText.map((t: any) => t.text).join('').trim();
    if (o.result != null) return cellText(o.result);
    if (o.text != null) return String(o.text).trim();
    return '';
  }
  return String(v).trim();
}

const pad = (n: number) => String(n).padStart(2, '0');

// Ô ngày: Date của Excel hoặc chuỗi dd/mm/yyyy | yyyy-mm-dd
function parseDate(raw: unknown): { value: string | null; bad: boolean } {
  if (raw == null || raw === '') return { value: null, bad: false };
  if (raw instanceof Date) {
    return { value: `${raw.getUTCFullYear()}-${pad(raw.getUTCMonth() + 1)}-${pad(raw.getUTCDate())}`, bad: false };
  }
  const s = cellText(raw);
  if (!s) return { value: null, bad: false };
  let y: number, m: number, d: number;
  let mt = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(s);
  if (mt) [d, m, y] = [+mt[1], +mt[2], +mt[3]];
  else if ((mt = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) [y, m, d] = [+mt[1], +mt[2], +mt[3]];
  else return { value: null, bad: true };
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return { value: null, bad: true };
  return { value: `${y}-${pad(m)}-${pad(d)}`, bad: false };
}

function parseIntCell(raw: unknown): { value: number | null; bad: boolean } {
  const s = cellText(raw);
  if (!s) return { value: null, bad: false };
  const n = Number(s);
  return Number.isInteger(n) ? { value: n, bad: false } : { value: null, bad: true };
}

function genderOf(raw: string): string | null {
  const s = raw.toLowerCase();
  if (['nam', 'male', 'm'].includes(s)) return 'Nam';
  if (['nữ', 'nu', 'female', 'f'].includes(s)) return 'Nữ';
  return null;
}

function headerMap(ws: ExcelJS.Worksheet, cols: { key: string; header: string }[]): Map<string, number> {
  const map = new Map<string, number>();
  const row = ws.getRow(1);
  cols.forEach((c) => {
    for (let i = 1; i <= row.cellCount; i++) {
      if (cellText(row.getCell(i).value).toLowerCase() === c.header.toLowerCase()) {
        map.set(c.key, i);
        break;
      }
    }
  });
  return map;
}

async function parseWorkbook(b64: string): Promise<Parsed> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(b64, 'base64') as any);
  const errors: string[] = [];
  const members: MemberRow[] = [];
  const marriages: MarriageRow[] = [];

  const ws = wb.getWorksheet(SHEET_MEMBERS);
  if (!ws) {
    errors.push(`Thiếu sheet "${SHEET_MEMBERS}".`);
    return { members, marriages, errors };
  }
  const hm = headerMap(ws, MEMBER_COLS);
  for (const need of ['code', 'name', 'gender']) {
    if (!hm.has(need)) errors.push(`Sheet "${SHEET_MEMBERS}" thiếu cột "${MEMBER_COLS.find((c) => c.key === need)!.header}".`);
  }
  if (errors.length) return { members, marriages, errors };
  const get = (r: ExcelJS.Row, k: string) => (hm.has(k) ? r.getCell(hm.get(k)!).value : null);

  ws.eachRow((r, idx) => {
    if (idx === 1) return;
    const code = cellText(get(r, 'code'));
    const name = cellText(get(r, 'name'));
    if (!code && !name) return; // dòng trống
    const err = (msg: string) => errors.push(`${SHEET_MEMBERS} dòng ${idx}: ${msg}`);
    if (!code) err('thiếu Mã');
    if (!name) err('thiếu Họ tên');
    const gender = genderOf(cellText(get(r, 'gender')));
    if (!gender) err('Giới tính phải là Nam hoặc Nữ');
    const bd = parseDate(get(r, 'birthDate'));
    const dd = parseDate(get(r, 'deathDate'));
    if (bd.bad) err('Ngày sinh sai định dạng (dd/mm/yyyy)');
    if (dd.bad) err('Ngày mất sai định dạng (dd/mm/yyyy)');
    const by = parseIntCell(get(r, 'birthYear'));
    const dy = parseIntCell(get(r, 'deathYear'));
    const gen = parseIntCell(get(r, 'generation'));
    if (by.bad) err('Năm sinh phải là số');
    if (dy.bad) err('Năm mất phải là số');
    if (gen.bad) err('Đời phải là số');
    const lunar = cellText(get(r, 'lunarDeath'));
    if (lunar && !/^\d{1,2}\/\d{1,2}$/.test(lunar)) err('Ngày giỗ âm phải dạng dd/mm');
    const t = (k: string, max: number) => cellText(get(r, k)).slice(0, max) || null;
    members.push({
      row: idx,
      code,
      FullName: name,
      Gender: gender || '',
      BirthDate: bd.value,
      BirthYear: by.value,
      DeathDate: dd.value,
      DeathYear: dy.value,
      father: cellText(get(r, 'father')),
      mother: cellText(get(r, 'mother')),
      Generation: gen.value,
      BirthPlace: t('birthPlace', 200),
      Address: t('address', 300),
      Occupation: t('occupation', 100),
      Phone: t('phone', 20),
      Biography: cellText(get(r, 'bio')) || null,
      BuriedPlace: t('buried', 200),
      LunarDeathDay: lunar || null,
    });
  });

  const wm = wb.getWorksheet(SHEET_MARRIAGES);
  if (wm) {
    const mm = headerMap(wm, MARRIAGE_COLS);
    if (!mm.has('a') || !mm.has('b')) {
      errors.push(`Sheet "${SHEET_MARRIAGES}" thiếu cột "Mã người A" hoặc "Mã người B".`);
    } else {
      const g = (r: ExcelJS.Row, k: string) => (mm.has(k) ? r.getCell(mm.get(k)!).value : null);
      wm.eachRow((r, idx) => {
        if (idx === 1) return;
        const a = cellText(g(r, 'a'));
        const b = cellText(g(r, 'b'));
        if (!a && !b) return;
        const d = parseDate(g(r, 'date'));
        if (d.bad) errors.push(`${SHEET_MARRIAGES} dòng ${idx}: Ngày kết hôn sai định dạng (dd/mm/yyyy)`);
        const status = cellText(g(r, 'status')) || 'Đang kết hôn';
        if (!MARRIAGE_STATUSES.includes(status)) {
          errors.push(`${SHEET_MARRIAGES} dòng ${idx}: Trạng thái phải là ${MARRIAGE_STATUSES.join(' / ')}`);
        }
        marriages.push({ row: idx, a, b, date: d.value, status, note: cellText(g(r, 'note')).slice(0, 300) || null });
      });
    }
  }
  return { members, marriages, errors };
}

// Kiểm tra logic (mã trùng, tham chiếu, vòng lặp) và trả thứ tự nhập (cha mẹ trước con)
function validateAndOrder(p: Parsed): MemberRow[] {
  const byCode = new Map<string, MemberRow>();
  const key = (c: string) => c.toLowerCase();
  for (const m of p.members) {
    if (!m.code) continue;
    if (byCode.has(key(m.code))) p.errors.push(`${SHEET_MEMBERS} dòng ${m.row}: Mã "${m.code}" bị trùng.`);
    else byCode.set(key(m.code), m);
  }
  for (const m of p.members) {
    for (const [ref, label, gender] of [[m.father, 'Mã cha', 'Nam'], [m.mother, 'Mã mẹ', 'Nữ']] as const) {
      if (!ref) continue;
      const parent = byCode.get(key(ref));
      if (!parent) p.errors.push(`${SHEET_MEMBERS} dòng ${m.row}: ${label} "${ref}" không có trong danh sách.`);
      else if (key(parent.code) === key(m.code)) p.errors.push(`${SHEET_MEMBERS} dòng ${m.row}: ${label} trùng chính mình.`);
      else if (parent.Gender && parent.Gender !== gender) p.errors.push(`${SHEET_MEMBERS} dòng ${m.row}: ${label} "${ref}" phải là ${gender}.`);
    }
  }
  const pairSeen = new Set<string>();
  for (const mr of p.marriages) {
    const a = byCode.get(key(mr.a));
    const b = byCode.get(key(mr.b));
    if (!a) p.errors.push(`${SHEET_MARRIAGES} dòng ${mr.row}: Mã người A "${mr.a}" không có trong danh sách.`);
    if (!b) p.errors.push(`${SHEET_MARRIAGES} dòng ${mr.row}: Mã người B "${mr.b}" không có trong danh sách.`);
    if (a && b) {
      if (a === b) p.errors.push(`${SHEET_MARRIAGES} dòng ${mr.row}: hai mã giống nhau.`);
      else if (a.Gender === b.Gender) p.errors.push(`${SHEET_MARRIAGES} dòng ${mr.row}: vợ chồng phải khác giới tính.`);
      const pk = [key(mr.a), key(mr.b)].sort().join('|');
      if (pairSeen.has(pk)) p.errors.push(`${SHEET_MARRIAGES} dòng ${mr.row}: cặp này bị lặp.`);
      pairSeen.add(pk);
    }
  }
  if (p.errors.length) return [];

  // Sắp xếp topo
  const ordered: MemberRow[] = [];
  const state = new Map<string, number>();
  const visit = (m: MemberRow, stack: string[]): void => {
    const k = key(m.code);
    if (state.get(k) === 2) return;
    if (state.get(k) === 1) {
      p.errors.push(`Vòng lặp cha/mẹ - con: ${[...stack, m.code].join(' → ')}`);
      return;
    }
    state.set(k, 1);
    for (const ref of [m.father, m.mother]) {
      if (ref) visit(byCode.get(key(ref))!, [...stack, m.code]);
    }
    state.set(k, 2);
    ordered.push(m);
  };
  p.members.forEach((m) => visit(m, []));
  return p.errors.length ? [] : ordered;
}

// Nhập thật (commit=true) hoặc chạy thử rồi rollback (commit=false) để lộ lỗi quy tắc từ DB
async function runImport(p: Parsed, order: MemberRow[], commit: boolean, createdBy: number | null) {
  const tx = new sql.Transaction(getPool());
  await tx.begin();
  const idOf = new Map<string, number>();
  let current = '';
  try {
    for (const m of order) {
      current = `${SHEET_MEMBERS} dòng ${m.row} (${m.FullName})`;
      const r = await tx
        .request()
        .input('FullName', sql.NVarChar(100), m.FullName.slice(0, 100))
        .input('Gender', sql.NVarChar(3), m.Gender)
        .input('BirthYear', sql.SmallInt, m.BirthYear)
        .input('BirthDate', sql.Date, m.BirthDate)
        .input('DeathYear', sql.SmallInt, m.DeathYear)
        .input('DeathDate', sql.Date, m.DeathDate)
        .input('FatherId', sql.Int, m.father ? idOf.get(m.father.toLowerCase())! : null)
        .input('MotherId', sql.Int, m.mother ? idOf.get(m.mother.toLowerCase())! : null)
        .input('Generation', sql.Int, m.Generation)
        .input('BirthPlace', sql.NVarChar(200), m.BirthPlace)
        .input('Address', sql.NVarChar(300), m.Address)
        .input('Occupation', sql.NVarChar(100), m.Occupation)
        .input('Phone', sql.VarChar(20), m.Phone)
        .input('Biography', sql.NVarChar(sql.MAX), m.Biography)
        .input('AvatarUrl', sql.NVarChar(500), null)
        .input('BuriedPlace', sql.NVarChar(200), m.BuriedPlace)
        .input('LunarDeathDay', sql.NVarChar(20), m.LunarDeathDay)
        .input('CreatedBy', sql.Int, createdBy)
        .execute('dbo.sp_Member_Add');
      idOf.set(m.code.toLowerCase(), r.recordset[0].MemberId);
    }
    for (const mr of p.marriages) {
      current = `${SHEET_MARRIAGES} dòng ${mr.row}`;
      await tx
        .request()
        .input('PersonAId', sql.Int, idOf.get(mr.a.toLowerCase())!)
        .input('PersonBId', sql.Int, idOf.get(mr.b.toLowerCase())!)
        .input('MarriageDate', sql.Date, mr.date)
        .input('Status', sql.NVarChar(20), mr.status)
        .input('Note', sql.NVarChar(300), mr.note)
        .input('CreatedBy', sql.Int, createdBy)
        .execute('dbo.sp_Marriage_Add');
    }
    if (commit) await tx.commit();
    else await tx.rollback();
    return { ok: true as const };
  } catch (e) {
    try {
      await tx.rollback();
    } catch {
      /* transaction đã bị rollback bởi XACT_ABORT */
    }
    return { ok: false as const, error: `${current}: ${(e as Error).message}` };
  }
}

async function prepare(req: Request, res: Response): Promise<{ p: Parsed; order: MemberRow[] } | null> {
  const b64 = String(req.body?.file || '').replace(/^data:.*?;base64,/, '');
  if (!b64) {
    res.status(400).json({ error: 'Chưa có file' });
    return null;
  }
  let p: Parsed;
  try {
    p = await parseWorkbook(b64);
  } catch {
    res.status(400).json({ error: 'Không đọc được file. Hãy dùng file .xlsx đúng mẫu.' });
    return null;
  }
  const order = p.errors.length ? [] : validateAndOrder(p);
  return { p, order };
}

export const preview = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const x = await prepare(req, res);
    if (!x) return;
    const { p, order } = x;
    let errors = p.errors;
    if (!errors.length) {
      const dry = await runImport(p, order, false, null);
      if (!dry.ok) errors = [dry.error];
    }
    res.json({ members: p.members.length, marriages: p.marriages.length, errors: errors.slice(0, 200), ok: errors.length === 0 });
  } catch (e) {
    next(e);
  }
};

export const commit = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const x = await prepare(req, res);
    if (!x) return;
    const { p, order } = x;
    if (p.errors.length) {
      res.status(400).json({ error: 'File còn lỗi', errors: p.errors.slice(0, 200) });
      return;
    }
    const r = await runImport(p, order, true, Number(req.body?.createdBy) || null);
    if (!r.ok) {
      res.status(400).json({ error: r.error, errors: [r.error] });
      return;
    }
    res.json({ ok: true, members: p.members.length, marriages: p.marriages.length });
  } catch (e) {
    next(e);
  }
};

function styleHeader(ws: ExcelJS.Worksheet) {
  const h = ws.getRow(1);
  h.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  h.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF8B1E1E' } };
  h.alignment = { vertical: 'middle' };
  ws.views = [{ state: 'frozen', ySplit: 1 }];
}

function buildWorkbook(): { wb: ExcelJS.Workbook; wsM: ExcelJS.Worksheet; wsK: ExcelJS.Worksheet } {
  const wb = new ExcelJS.Workbook();
  const guide = wb.addWorksheet('Hướng dẫn');
  guide.getColumn(1).width = 110;
  [
    'HƯỚNG DẪN NHẬP GIA PHẢ TỪ EXCEL',
    '',
    `1. Sheet "${SHEET_MEMBERS}": mỗi dòng một người. Cột Mã do bạn tự đặt (ví dụ A1, A2, B1…), không được trùng.`,
    '2. Mã cha / Mã mẹ: ghi MÃ của cha/mẹ đã có trong cùng file (bỏ trống nếu là người đầu tiên của dòng họ). Cha phải là Nam, mẹ phải là Nữ.',
    '3. Giới tính: Nam hoặc Nữ. Ngày: dd/mm/yyyy. Chỉ biết năm thì điền cột Năm sinh / Năm mất. Để trống Ngày mất và Năm mất nếu còn sống.',
    '4. Đời: có thể bỏ trống nếu có cha/mẹ (hệ thống tự tính). Người gốc không có cha/mẹ mà bỏ trống sẽ là đời 1.',
    '5. Ngày giỗ âm: dạng dd/mm (ví dụ 15/07).',
    `6. Sheet "${SHEET_MARRIAGES}": mỗi dòng một cặp vợ chồng, ghi Mã người A và Mã người B (khác giới). Trạng thái: ${MARRIAGE_STATUSES.join(' / ')}.`,
    '7. Hệ thống áp dụng các quy tắc như khi thêm tay (cha/mẹ hơn con tối thiểu 15 năm, vợ chồng đủ tuổi…). Có lỗi sẽ không nhập gì và báo rõ dòng nào sai.',
    '8. Nhập xong dữ liệu vào hệ thống ở trạng thái đã duyệt.',
  ].forEach((t, i) => {
    const c = guide.getCell(i + 1, 1);
    c.value = t;
    c.alignment = { wrapText: true, vertical: 'top' };
    if (i === 0) c.font = { bold: true, size: 14 };
  });
  const wsM = wb.addWorksheet(SHEET_MEMBERS);
  wsM.columns = MEMBER_COLS.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  styleHeader(wsM);
  const wsK = wb.addWorksheet(SHEET_MARRIAGES);
  wsK.columns = MARRIAGE_COLS.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  styleHeader(wsK);
  return { wb, wsM, wsK };
}

// Gọi SAU khi đã thêm dữ liệu (nếu tạo trước, addRow sẽ ghi xuống sau dòng 1000)
function addValidations(wsM: ExcelJS.Worksheet, wsK: ExcelJS.Worksheet) {
  for (let r = 2; r <= 1000; r++) {
    wsM.getCell(r, 3).dataValidation = { type: 'list', allowBlank: true, formulae: ['"Nam,Nữ"'] };
    wsK.getCell(r, 4).dataValidation = { type: 'list', allowBlank: true, formulae: [`"${MARRIAGE_STATUSES.join(',')}"`] };
  }
}

async function sendWorkbook(res: Response, wb: ExcelJS.Workbook, filename: string) {
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  await wb.xlsx.write(res);
  res.end();
}

export const template = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { wb, wsM, wsK } = buildWorkbook();
    addValidations(wsM, wsK);
    await sendWorkbook(res, wb, 'mau-nhap-gia-pha.xlsx');
  } catch (e) {
    next(e);
  }
};

// Xuất toàn bộ cây hiện tại theo đúng định dạng file mẫu (nhập lại được)
export const exportAll = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = getPool();
    const mem = await pool.request().query(
      `SELECT * FROM dbo.Members WHERE IsDeleted = 0 AND ISNULL(ApprovalStatus, 'daDuyet') <> 'choDuyet' ORDER BY Generation, MemberId`
    );
    const ids = new Set<number>(mem.recordset.map((m: any) => m.MemberId));
    const mar = await pool.request().query('SELECT * FROM dbo.Marriages ORDER BY MarriageId');
    const { wb, wsM, wsK } = buildWorkbook();
    const code = (id: number | null) => (id != null && ids.has(id) ? `M${id}` : '');
    const dmy = (d: Date | null) => (d ? `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}` : '');
    for (const m of mem.recordset) {
      wsM.addRow({
        code: `M${m.MemberId}`,
        name: m.FullName,
        gender: m.Gender,
        birthDate: dmy(m.BirthDate),
        birthYear: m.BirthDate ? '' : m.BirthYear ?? '',
        deathDate: dmy(m.DeathDate),
        deathYear: m.DeathDate ? '' : m.DeathYear ?? '',
        father: code(m.FatherId),
        mother: code(m.MotherId),
        generation: m.Generation ?? '',
        birthPlace: m.BirthPlace ?? '',
        address: m.Address ?? '',
        occupation: m.Occupation ?? '',
        phone: m.Phone ?? '',
        bio: m.Biography ?? '',
        buried: m.BuriedPlace ?? '',
        lunarDeath: m.LunarDeathDay ?? '',
      });
    }
    for (const k of mar.recordset) {
      if (!ids.has(k.PersonAId) || !ids.has(k.PersonBId)) continue;
      wsK.addRow({
        a: `M${k.PersonAId}`,
        b: `M${k.PersonBId}`,
        date: dmy(k.MarriageDate),
        status: k.Status,
        note: k.Note ?? '',
      });
    }
    addValidations(wsM, wsK);
    await sendWorkbook(res, wb, `gia-pha-${new Date().toISOString().slice(0, 10)}.xlsx`);
  } catch (e) {
    next(e);
  }
};
