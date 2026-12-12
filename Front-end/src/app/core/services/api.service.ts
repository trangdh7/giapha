import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

// Backend Express (dev: environment.ts, prod: environment.prod.ts)
export const API_URL = environment.apiUrl;

@Injectable({ providedIn: 'root' })
export class ApiService {
  constructor(private http: HttpClient) {}

  get<T>(path: string): Observable<T> {
    return this.http.get<T>(`${API_URL}${path}`);
  }

  // Tải file nhị phân (xlsx...)
  getBlob(path: string): Observable<Blob> {
    return this.http.get(`${API_URL}${path}`, { responseType: 'blob' });
  }

  post<T>(path: string, body?: unknown): Observable<T> {
    return this.http.post<T>(`${API_URL}${path}`, body ?? {});
  }

  put<T>(path: string, body?: unknown): Observable<T> {
    return this.http.put<T>(`${API_URL}${path}`, body ?? {});
  }

  delete<T>(path: string, body?: unknown): Observable<T> {
    return this.http.delete<T>(`${API_URL}${path}`, { body: body ?? {} });
  }
}