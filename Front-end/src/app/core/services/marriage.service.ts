import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

export interface MarriagePayload {
  PersonAId: number;
  PersonBId: number;
  MarriageDate: string | null;
  Status: string;
  Note: string | null;
  CreatedBy: number | null;
}

// API hôn nhân (backend: sp_Marriage_Add / sp_Marriage_Delete)
@Injectable({ providedIn: 'root' })
export class MarriageService {
  constructor(private api: ApiService) {}

  create(payload: MarriagePayload): Observable<unknown> {
    return this.api.post('/marriages', payload);
  }

  remove(id: number | string): Observable<{ ok: boolean }> {
    return this.api.delete(`/marriages/${id}`);
  }
}