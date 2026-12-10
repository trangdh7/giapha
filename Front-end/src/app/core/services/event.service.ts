import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

export type EventType = 'sinh-nhat' | 'gio' | 'ky-niem' | 'le';

export interface EventRow {
  EventId: number;
  EventType: EventType;
  MemberId: number | null;
  Title: string;
  EventDate: string | null;
  LunarMonth: number | null;
  LunarDay: number | null;
  Recurring: boolean;
  Note: string | null;
  CreatedAt: string;
  MemberName: string | null;
}

export interface EventPayload {
  EventType: EventType;
  Title: string;
  MemberId: number | null;
  EventDate: string | null;
  LunarMonth: number | null;
  LunarDay: number | null;
  Recurring: boolean;
  Note: string | null;
  CreatedBy: number | null;
}

@Injectable({ providedIn: 'root' })
export class EventService {
  constructor(private api: ApiService) {}

  list(): Observable<EventRow[]> {
    return this.api.get<EventRow[]>('/events');
  }

  create(p: EventPayload): Observable<{ EventId: number }> {
    return this.api.post<{ EventId: number }>('/events', p);
  }

  remove(id: number, deletedBy: number | null): Observable<{ ok: boolean }> {
    return this.api.delete<{ ok: boolean }>(`/events/${id}`, { DeletedBy: deletedBy });
  }
}