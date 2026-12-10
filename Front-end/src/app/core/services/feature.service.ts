import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { ApiService } from './api.service';
import { FeatureFlag } from '../models/feature-flag';

// Khớp kết quả sp_FeatureFlag_GetAll
interface ApiFlag {
  FlagKey: string;
  Title: string;
  Description: string;
  IsEnabled: boolean;
  UpdatedAt: string | null;
}

@Injectable({ providedIn: 'root' })
export class FeatureService {
  private flagsSubject = new BehaviorSubject<FeatureFlag[]>([]);
  flags$: Observable<FeatureFlag[]> = this.flagsSubject.asObservable();

  constructor(private api: ApiService) {
    this.reload();
  }

  // Tải lại danh sách flag từ backend
  reload(): void {
    this.api.get<ApiFlag[]>('/flags').subscribe({
      next: (rows) =>
        this.flagsSubject.next(
          rows.map((f) => ({
            name: f.FlagKey,
            label: f.Title,
            description: f.Description,
            enabled: f.IsEnabled,
            updatedAt: f.UpdatedAt ?? '',
          }))
        ),
      error: () => {},
    });
  }

  getFlags(): FeatureFlag[] {
    return this.flagsSubject.value;
  }

  isFeatureEnabled(name: string): boolean {
    const flag = this.getFlags().find((f) => f.name === name);
    return flag ? flag.enabled : false;
  }

  setFlag(name: string, enabled: boolean, updatedBy: number | null): Observable<unknown> {
    return this.api.post(`/flags/${name}/set`, { IsEnabled: enabled, UpdatedBy: updatedBy });
  }
}