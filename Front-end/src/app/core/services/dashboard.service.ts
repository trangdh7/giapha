import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

// Khớp kết quả sp_Dashboard_GetStats
export interface DashboardStats {
  TotalMembers: number;
  TotalGenerations: number;
  Male: number;
  Female: number;
}

// Khớp kết quả sp_Dashboard_GetRecentMembers
export interface RecentMember {
  MemberId: number;
  FullName: string;
  Gender: string;
  Generation: number;
  BirthYear: number | null;
  DeathYear: number | null;
  IsAlive: boolean;
  AvatarUrl: string | null;
}

@Injectable({ providedIn: 'root' })
export class DashboardService {
  constructor(private api: ApiService) {}

  getStats(): Observable<DashboardStats> {
    return this.api.get<DashboardStats>('/dashboard/stats');
  }

  getRecentMembers(top = 5): Observable<RecentMember[]> {
    return this.api.get<RecentMember[]>(`/dashboard/recent-members?top=${top}`);
  }
}