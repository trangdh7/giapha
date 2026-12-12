import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { ApiService } from './api.service';
import { UserRole } from '../models/user';

// Khớp kết quả GET /members/pending (Members JOIN Users)
export interface PendingMember {
  MemberId: number;
  FullName: string;
  Gender: string;
  Generation: number | null;
  Occupation: string | null;
  Address: string | null;
  BirthYear: number | null;
  CreatedAt: string | null;
  CreatedBy: number | null;
  CreatedByName: string | null;
}

// Khớp kết quả sp_User_List
export interface ApiUser {
  UserId: number;
  Username: string;
  FullName: string;
  Role: UserRole;
  IsActive: boolean;
  MemberId: number | null;
  MemberName: string | null;
  Email?: string | null;
}

export interface ImportPreview {
  ok: boolean;
  members: number;
  marriages: number;
  errors: string[];
}

// Các API dành riêng cho admin (tài khoản, và sau này là duyệt/cài đặt/audit)
// — tách khỏi person.service (phía user) giống như routes tách user/admin
@Injectable({ providedIn: 'root' })
export class AdminService {
  // Số chờ duyệt dùng chung cho badge sidebar + trang duyệt
  private pendingCountSubject = new BehaviorSubject<number>(0);
  readonly pendingCount$: Observable<number> = this.pendingCountSubject.asObservable();

  constructor(private api: ApiService) {}

  getPendingMembers(): Observable<PendingMember[]> {
    return this.api
      .get<PendingMember[]>('/members/pending')
      .pipe(tap((rows) => this.pendingCountSubject.next(rows.length)));
  }

  approveMember(memberId: number): Observable<unknown> {
    return this.api.post(`/members/${memberId}/approve`);
  }

  // Từ chối = soft-delete người đề xuất (sp_Member_Delete)
  rejectMember(memberId: number, deletedBy: number | null): Observable<unknown> {
    return this.api.delete(`/members/${memberId}`, { DeletedBy: deletedBy });
  }

  listUsers(): Observable<ApiUser[]> {
    return this.api.get<ApiUser[]>('/users');
  }

  createUser(payload: {
    Username: string;
    Password: string;
    FullName: string;
    Role: UserRole;
    Email?: string;
  }): Observable<unknown> {
    return this.api.post('/users', payload);
  }

  setUserRole(userId: number, role: UserRole): Observable<unknown> {
    return this.api.post(`/users/${userId}/role`, { role });
  }

  setUserActive(userId: number, isActive: boolean): Observable<unknown> {
    return this.api.post(`/users/${userId}/set-active`, { IsActive: isActive });
  }

  importTemplate(): Observable<Blob> {
    return this.api.getBlob('/import/template');
  }

  exportAll(): Observable<Blob> {
    return this.api.getBlob('/import/export');
  }

  importPreview(file: string): Observable<ImportPreview> {
    return this.api.post<ImportPreview>('/import/preview', { file });
  }

  importCommit(file: string, createdBy: number | null): Observable<{ ok: boolean; members: number; marriages: number }> {
    return this.api.post('/import/commit', { file, createdBy });
  }

  setUserEmail(userId: number, email: string): Observable<unknown> {
    return this.api.post(`/users/${userId}/email`, { email });
  }

  resetUserPassword(userId: number): Observable<{ ok: boolean; emailed: boolean; email?: string; tempPassword?: string }> {
    return this.api.post(`/users/${userId}/reset-password`);
  }

  deleteUser(userId: number, deletedBy: number | null): Observable<unknown> {
    return this.api.delete(`/users/${userId}`, { DeletedBy: deletedBy });
  }
}