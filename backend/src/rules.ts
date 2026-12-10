import sql from 'mssql';
import { getPool } from './config/db';

// Quy tắc nghiệp vụ gia phả (dùng chung cho hôn nhân và cha mẹ - con)
export const MIN_MARRIAGE_AGE = 20; // tuổi tối thiểu để thêm vợ/chồng
export const MAX_ACTIVE_SPOUSES = 2; // số vợ/chồng "đang kết hôn" tối đa
export const MIN_PARENT_GAP = 15; // cha/mẹ phải hơn con ít nhất ngần này năm
export const ACTIVE_MARRIAGE = 'Đang kết hôn';

export class RuleError extends Error {}

export interface MemberLite {
  MemberId: number;
  FullName: string;
  Gender: string;
  BirthYear: number | null;
  DeathYear: number | null;
  FatherId: number | null;
  MotherId: number | null;
}

export async function getMemberLite(id: number): Promise<MemberLite | null> {
  const r = await getPool()
    .request()
    .input('id', sql.Int, id)
    .query(
      `SELECT MemberId, FullName, Gender, BirthYear, DeathYear, FatherId, MotherId
       FROM dbo.Members WHERE MemberId = @id AND IsDeleted = 0`
    );
  return r.recordset[0] ?? null;
}

// Tuổi vào năm refYear; không biết năm sinh => null (không chặn)
export function ageAt(m: MemberLite, refYear: number): number | null {
  if (m.BirthYear == null) return null;
  return refYear - m.BirthYear;
}

export async function countActiveSpouses(id: number): Promise<number> {
  const r = await getPool()
    .request()
    .input('id', sql.Int, id)
    .input('st', sql.NVarChar(20), ACTIVE_MARRIAGE)
    .query(
      `SELECT COUNT(*) AS c
       FROM dbo.Marriages mr
       JOIN dbo.Members s ON s.MemberId = CASE WHEN mr.PersonAId = @id THEN mr.PersonBId ELSE mr.PersonAId END
       WHERE (mr.PersonAId = @id OR mr.PersonBId = @id) AND mr.Status = @st AND s.IsDeleted = 0`
    );
  return r.recordset[0].c as number;
}

// Kiểm tra được phép ghi nhận hôn nhân giữa a và b
export async function assertCanMarry(
  aId: number,
  bId: number,
  marriageDate: string | null,
  status: string
): Promise<void> {
  const [a, b] = await Promise.all([getMemberLite(aId), getMemberLite(bId)]);
  if (!a || !b) throw new RuleError('Không tìm thấy một trong hai người.');
  if (a.MemberId === b.MemberId) throw new RuleError('Không thể kết hôn với chính mình.');
  if (a.Gender === b.Gender) throw new RuleError('Vợ chồng phải khác giới tính.');

  const refYear = marriageDate ? Number(marriageDate.slice(0, 4)) : new Date().getFullYear();
  for (const p of [a, b]) {
    const age = ageAt(p, refYear);
    if (age !== null && age < MIN_MARRIAGE_AGE) {
      throw new RuleError(`${p.FullName} chưa đủ ${MIN_MARRIAGE_AGE} tuổi để kết hôn.`);
    }
  }

  // Họ hàng trực hệ / anh chị em ruột
  if (a.FatherId === b.MemberId || a.MotherId === b.MemberId || b.FatherId === a.MemberId || b.MotherId === a.MemberId) {
    throw new RuleError('Không thể kết hôn giữa cha/mẹ và con.');
  }
  const sameFather = a.FatherId != null && a.FatherId === b.FatherId;
  const sameMother = a.MotherId != null && a.MotherId === b.MotherId;
  if (sameFather || sameMother) throw new RuleError('Không thể kết hôn giữa anh chị em ruột.');

  if (status === ACTIVE_MARRIAGE) {
    for (const p of [a, b]) {
      if ((await countActiveSpouses(p.MemberId)) >= MAX_ACTIVE_SPOUSES) {
        throw new RuleError(`${p.FullName} đã có tối đa ${MAX_ACTIVE_SPOUSES} vợ/chồng đang kết hôn.`);
      }
    }
  }
}

// Kiểm tra khoảng cách tuổi cha/mẹ - con (các luật khác đã có trong usp_Member_CheckParents)
export async function assertParentGap(child: MemberLite, fatherId: number | null, motherId: number | null): Promise<void> {
  for (const [pid, label] of [[fatherId, 'cha'], [motherId, 'mẹ']] as const) {
    if (pid == null) continue;
    const p = await getMemberLite(pid);
    if (!p) throw new RuleError(`Không tìm thấy ${label} trong gia phả.`);
    if (p.BirthYear != null && child.BirthYear != null && child.BirthYear - p.BirthYear < MIN_PARENT_GAP) {
      throw new RuleError(`Năm sinh của ${label} phải hơn con ít nhất ${MIN_PARENT_GAP} năm.`);
    }
  }
}
