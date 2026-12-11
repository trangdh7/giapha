import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

// Khớp rows của sp_Member_Search
export interface MemberRow {
  MemberId: number;
  FullName: string;
  Gender: string;
  Generation: number | null;
  BirthYear: number | null;
  DeathYear: number | null;
  IsAlive: boolean;
  Occupation: string | null;
  AvatarUrl: string | null;
}

export interface MemberSearchResult {
  rows: MemberRow[];
  totalCount: number;
}

// Khớp GET /members/tree
export interface TreeMember {
  MemberId: number;
  FullName: string;
  Gender: string;
  Generation: number | null;
  BirthYear: number | null;
  DeathYear: number | null;
  IsAlive: boolean;
  FatherId: number | null;
  MotherId: number | null;
  AvatarUrl: string | null;
  ApprovalStatus?: string | null;
}

export interface TreeMarriage {
  MarriageId: number;
  PersonAId: number;
  PersonBId: number;
  Status: string;
}

export interface TreeData {
  members: TreeMember[];
  marriages: TreeMarriage[];
}

// Khớp GET /members/:id
export interface MemberProfile {
  MemberId: number;
  FullName: string;
  Gender: string;
  BirthYear: number | null;
  BirthDate: string | null;
  DeathYear: number | null;
  DeathDate: string | null;
  IsAlive: boolean;
  Generation: number | null;
  FatherId: number | null;
  MotherId: number | null;
  FatherName: string | null;
  MotherName: string | null;
  BirthPlace: string | null;
  Address: string | null;
  Occupation: string | null;
  Biography: string | null;
  Phone: string | null;
  AvatarUrl: string | null;
  LunarDeathDay: string | null;
}

export interface SpouseRow {
  MarriageId: number;
  MarriageDate: string | null;
  EndDate: string | null;
  Status: string | null;
  Note: string | null;
  SpouseId: number;
  FullName: string;
  Gender: string;
  BirthYear: number | null;
  DeathYear: number | null;
}

export interface MemberDetail {
  profile: MemberProfile;
  spouses: SpouseRow[];
  children: MemberRow[];
  photos: unknown[];
}

// Service API phía user cho dữ liệu thành viên (search, tree, detail...)
@Injectable({ providedIn: 'root' })
export class MemberService {
  constructor(private api: ApiService) {}

  search(keyword: string, pageSize = 100): Observable<MemberSearchResult> {
    const q = new URLSearchParams();
    if (keyword) q.set('keyword', keyword);
    q.set('pageSize', String(pageSize));
    return this.api.get<MemberSearchResult>(`/members?${q.toString()}`);
  }

  // Gán/đổi cha mẹ cho người đã có (BE kiểm tra giới tính, tuổi, vòng lặp)
  setParents(id: number | string, body: { FatherId: number | null; MotherId: number | null; UpdatedBy: number | null }): Observable<{ ok: boolean }> {
    return this.api.put<{ ok: boolean }>(`/members/${id}/parents`, body);
  }

  // userId: kèm theo để thấy cả người mình đề xuất đang chờ duyệt (admin thấy tất cả)
  getTree(userId?: number | null): Observable<TreeData> {
    return this.api.get<TreeData>(userId ? `/members/tree?userId=${userId}` : '/members/tree');
  }

  getById(id: number | string): Observable<MemberDetail> {
    return this.api.get<MemberDetail>(`/members/detail/${id}`);
  }

  createMember(payload: Record<string, unknown>): Observable<{ MemberId: number; ApprovalStatus: string }> {
    return this.api.post('/members', payload);
  }

  updateMember(id: number | string, payload: Record<string, unknown>): Observable<{ ok: boolean }> {
    return this.api.put(`/members/${id}`, payload);
  }

  removeMember(id: number | string, deletedBy: number | null): Observable<{ ok: boolean }> {
    return this.api.delete(`/members/${id}`, { DeletedBy: deletedBy });
  }
}