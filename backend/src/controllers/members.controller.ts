import type { NextFunction, Request, Response } from 'express';
import sql from 'mssql';
import { getPool } from '../config/db';
import { escapeHtml, notifyAdmins } from '../services/mailer';
import { assertParentGap, getMemberLite, RuleError } from '../rules';

// Lọc người chờ duyệt khỏi các endpoint public
function visible<T extends { ApprovalStatus?: string | null }>(rows: T[]): T[] {
  return rows.filter((m) => m.ApprovalStatus !== 'choDuyet');
}

function gender3(v: unknown): string {
  const s = String(v ?? 'Nam');
  if (s === 'nam' || s === 'Nam') return 'Nam';
  if (s === 'nu' || s === 'Nữ') return 'Nữ';
  return s;
}

async function roleOf(userId?: number | null): Promise<string> {
  if (!userId) return 'user';
  const r = await getPool()
    .request()
    .input('id', sql.Int, Number(userId))
    .query('SELECT Role FROM dbo.Users WHERE UserId = @id');
  return r.recordset[0]?.Role || 'user';
}

// Tìm kiếm + lọc + phân trang
export const list = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = req.query;
    const gender =
      q.gender === 'nam' ? 'Nam' : q.gender === 'nu' ? 'Nữ' : (q.gender as string) || null;
    const r = await getPool()
      .request()
      .input('Keyword', sql.NVarChar(100), (q.keyword as string) || null)
      .input('Gender', sql.NVarChar(3), gender)
      .input('Generation', sql.Int, q.generation ? Number(q.generation) : null)
      .input('IsAlive', sql.Bit, q.isAlive === undefined ? null : q.isAlive === '1' ? 1 : 0)
      .input('Page', sql.Int, Number(q.page) || 1)
      .input('PageSize', sql.Int, Number(q.pageSize) || 20)
      .execute('dbo.sp_Member_Search');
    res.json({ rows: visible(r.recordset), totalCount: r.recordset[0]?.TotalCount ?? r.recordset.length });
  } catch (e) {
    next(e);
  }
};

// Danh sách chờ admin duyệt
export const pending = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const r = await getPool().request().query(
      `SELECT m.*, u.FullName AS CreatedByName
       FROM dbo.Members m
       LEFT JOIN dbo.Users u ON u.UserId = m.CreatedBy
       WHERE m.IsDeleted = 0 AND m.ApprovalStatus = 'choDuyet'
       ORDER BY m.CreatedAt DESC, m.MemberId DESC`
    );
    res.json(r.recordset);
  } catch (e) {
    next(e);
  }
};

// Dữ liệu dựng cây
export const tree = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const r = await getPool().request().execute('dbo.sp_Member_GetTree');
    const sets = r.recordsets as any[];
    // sp_Member_GetTree có thể không trả ApprovalStatus => tra riêng từ bảng Members
    const pend = await getPool()
      .request()
      .query("SELECT MemberId, CreatedBy FROM dbo.Members WHERE IsDeleted = 0 AND ApprovalStatus = 'choDuyet'");
    const pendingBy = new Map<number, number | null>(
      pend.recordset.map((x: any) => [x.MemberId, x.CreatedBy])
    );
    // Admin thấy mọi người chờ duyệt; user thường chỉ thấy người do chính mình đề xuất
    const userId = Number(req.query.userId) || null;
    const isAdmin = userId ? (await roleOf(userId)) === 'admin' : false;
    const members = sets[0]
      .filter(
        (m: any) =>
          !pendingBy.has(m.MemberId) || isAdmin || (userId && pendingBy.get(m.MemberId) === userId)
      )
      .map((m: any) => (pendingBy.has(m.MemberId) ? { ...m, ApprovalStatus: 'choDuyet' } : m));
    const ids = new Set<number>(members.map((m: any) => m.MemberId));
    const marriages = sets[1].filter(
      (m: any) => ids.has(m.PersonAId) && ids.has(m.PersonBId)
    );
    res.json({ members, marriages });
  } catch (e) {
    next(e);
  }
};

export const getById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const r = await getPool()
      .request()
      .input('MemberId', sql.Int, Number(req.params.id))
      .execute('dbo.sp_Member_GetById');
    const sets = r.recordsets as any[];
    if (sets[0].length === 0) {
      res.status(404).json({ error: 'Không tìm thấy thành viên' });
      return;
    }
    res.json({
      profile: sets[0][0],
      spouses: sets[1],
      children: sets[2],
      photos: sets[3],
    });
  } catch (e) {
    next(e);
  }
};

export const descendants = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const r = await getPool()
      .request()
      .input('RootId', sql.Int, Number(req.params.id))
      .execute('dbo.sp_Member_GetDescendants');
    res.json(visible(r.recordset));
  } catch (e) {
    next(e);
  }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const b = req.body || {};
    if (!b.FullName || !b.Gender) {
      res.status(400).json({ error: 'Thiếu FullName hoặc Gender' });
      return;
    }
    const r = await getPool()
      .request()
      .input('FullName', sql.NVarChar(100), b.FullName)
      .input('Gender', sql.NVarChar(3), gender3(b.Gender))
      .input('BirthYear', sql.SmallInt, b.BirthYear || null)
      .input('BirthDate', sql.Date, b.BirthDate || null)
      .input('DeathYear', sql.SmallInt, b.DeathYear || null)
      .input('DeathDate', sql.Date, b.DeathDate || null)
      .input('FatherId', sql.Int, b.FatherId || null)
      .input('MotherId', sql.Int, b.MotherId || null)
      .input('Generation', sql.Int, b.Generation || null)
      .input('BirthPlace', sql.NVarChar(200), b.BirthPlace || null)
      .input('Address', sql.NVarChar(300), b.Address || null)
      .input('Occupation', sql.NVarChar(100), b.Occupation || null)
      .input('Phone', sql.VarChar(20), b.Phone || null)
      .input('Biography', sql.NVarChar(sql.MAX), b.Biography || null)
      .input('AvatarUrl', sql.NVarChar(500), b.AvatarUrl || null)
      .input('BuriedPlace', sql.NVarChar(200), b.BuriedPlace || null)
      .input('LunarDeathDay', sql.NVarChar(20), b.LunarDeathDay || null)
      .input('CreatedBy', sql.Int, b.CreatedBy || null)
      .execute('dbo.sp_Member_Add');
    const newId: number = r.recordset[0].MemberId;

    // Admin thêm => hiện thẳng; user thêm => chờ duyệt
    const role = await roleOf(b.CreatedBy);
    const status = role === 'admin' ? 'daDuyet' : 'choDuyet';
    await getPool()
      .request()
      .input('id', sql.Int, newId)
      .input('st', sql.NVarChar(20), status)
      .query('UPDATE dbo.Members SET ApprovalStatus = @st WHERE MemberId = @id');

    if (status === 'choDuyet') {
      void (async () => {
        const who = await getPool()
          .request()
          .input('id', sql.Int, Number(b.CreatedBy) || 0)
          .query('SELECT FullName FROM dbo.Users WHERE UserId = @id');
        const by = who.recordset[0]?.FullName || 'Một thành viên';
        await notifyAdmins(
          `Có đề xuất thêm người mới: ${b.FullName}`,
          `<p><b>${escapeHtml(by)}</b> vừa đề xuất thêm <b>${escapeHtml(b.FullName)}</b> vào cây gia phả.</p>
           <p>Vào mục <b>Chờ duyệt</b> trong trang quản trị để duyệt hoặc từ chối.</p>`
        );
      })().catch((e) => console.error('[notify-pending]', e?.message));
    }
    res.status(201).json({ MemberId: newId, ApprovalStatus: status });
  } catch (e) {
    next(e);
  }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const b = req.body || {};
    await getPool()
      .request()
      .input('MemberId', sql.Int, Number(req.params.id))
      .input('FullName', sql.NVarChar(100), b.FullName)
      .input('Gender', sql.NVarChar(3), gender3(b.Gender))
      .input('BirthYear', sql.SmallInt, b.BirthYear || null)
      .input('BirthDate', sql.Date, b.BirthDate || null)
      .input('DeathYear', sql.SmallInt, b.DeathYear || null)
      .input('DeathDate', sql.Date, b.DeathDate || null)
      .input('FatherId', sql.Int, b.FatherId || null)
      .input('MotherId', sql.Int, b.MotherId || null)
      .input('BirthPlace', sql.NVarChar(200), b.BirthPlace || null)
      .input('Address', sql.NVarChar(300), b.Address || null)
      .input('Occupation', sql.NVarChar(100), b.Occupation || null)
      .input('Phone', sql.VarChar(20), b.Phone || null)
      .input('Biography', sql.NVarChar(sql.MAX), b.Biography || null)
      .input('AvatarUrl', sql.NVarChar(500), b.AvatarUrl || null)
      .input('BuriedPlace', sql.NVarChar(200), b.BuriedPlace || null)
      .input('LunarDeathDay', sql.NVarChar(20), b.LunarDeathDay || null)
      .input('Generation', sql.Int, b.Generation ?? null)
      .input('UpdatedBy', sql.Int, b.UpdatedBy || null)
      .execute('dbo.sp_Member_Update');
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await getPool()
      .request()
      .input('MemberId', sql.Int, Number(req.params.id))
      .input('DeletedBy', sql.Int, Number(req.body?.DeletedBy) || null)
      .execute('dbo.sp_Member_Delete');
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
};

export const restore = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await getPool()
      .request()
      .input('MemberId', sql.Int, Number(req.params.id))
      .input('RestoredBy', sql.Int, Number(req.body?.RestoredBy) || null)
      .execute('dbo.sp_Member_Restore');
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
};

// Admin duyệt
export const approve = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const r = await getPool()
      .request()
      .input('id', sql.Int, Number(req.params.id))
      .query(
        `UPDATE dbo.Members SET ApprovalStatus = 'daDuyet'
         OUTPUT INSERTED.MemberId WHERE MemberId = @id AND IsDeleted = 0`
      );
    if (r.recordset.length === 0) {
      res.status(404).json({ error: 'Không tìm thấy thành viên' });
      return;
    }
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
};

// Gán/đổi cha mẹ cho một người đã có (không đụng các trường khác).
// Luật giới tính, năm sinh, vòng lặp nằm trong usp_Member_CheckParents; đời của con cháu tự dịch theo.
export const setParents = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Number(req.params.id);
    const b = req.body || {};
    const fatherId = b.FatherId ? Number(b.FatherId) : null;
    const motherId = b.MotherId ? Number(b.MotherId) : null;
    const child = await getMemberLite(id);
    if (!child) {
      res.status(404).json({ error: 'Không tìm thấy thành viên' });
      return;
    }
    await assertParentGap(child, fatherId, motherId);
    const full = await getPool()
      .request()
      .input('id', sql.Int, id)
      .query('SELECT * FROM dbo.Members WHERE MemberId = @id');
    const m = full.recordset[0];
    await getPool()
      .request()
      .input('MemberId', sql.Int, id)
      .input('FullName', sql.NVarChar(100), m.FullName)
      .input('Gender', sql.NVarChar(3), m.Gender)
      .input('BirthYear', sql.SmallInt, m.BirthYear)
      .input('BirthDate', sql.Date, m.BirthDate)
      .input('DeathYear', sql.SmallInt, m.DeathYear)
      .input('DeathDate', sql.Date, m.DeathDate)
      .input('FatherId', sql.Int, fatherId)
      .input('MotherId', sql.Int, motherId)
      .input('BirthPlace', sql.NVarChar(200), m.BirthPlace)
      .input('Address', sql.NVarChar(300), m.Address)
      .input('Occupation', sql.NVarChar(100), m.Occupation)
      .input('Phone', sql.VarChar(20), m.Phone)
      .input('Biography', sql.NVarChar(sql.MAX), m.Biography)
      .input('AvatarUrl', sql.NVarChar(500), m.AvatarUrl)
      .input('BuriedPlace', sql.NVarChar(200), m.BuriedPlace)
      .input('LunarDeathDay', sql.NVarChar(20), m.LunarDeathDay)
      .input('UpdatedBy', sql.Int, b.UpdatedBy || null)
      .execute('dbo.sp_Member_Update');
    res.json({ ok: true });
  } catch (e) {
    if (e instanceof RuleError) {
      res.status(400).json({ error: e.message });
      return;
    }
    next(e);
  }
};
