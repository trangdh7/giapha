import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

export interface AuditLogRow {
  LogId: string;
  CreatedAt: string;
  Action: string;
  EntityType: string | null;
  EntityId: number | null;
  Detail: string | null;
  Username: string | null;
  UserFullName: string | null;
}

@Injectable({ providedIn: 'root' })
export class AuditService {
  constructor(private api: ApiService) {}

  getRecent(top = 8): Observable<AuditLogRow[]> {
    return this.api.get<AuditLogRow[]>(`/audit/recent?top=${top}`);
  }
}