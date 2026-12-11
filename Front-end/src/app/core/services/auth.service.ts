import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, map } from 'rxjs';
import { User } from '../models/user';
import { StorageService } from './storage.service';
import { ApiService } from './api.service';

interface LoginResponse {
  userId: number;
  username: string;
  fullName: string;
  role: 'admin' | 'user';
  memberId: number | null;
}

const CURRENT_USER_KEY = 'giapha_current_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private currentUserSubject = new BehaviorSubject<User | null>(this.loadCurrentUser());
  currentUser$: Observable<User | null> = this.currentUserSubject.asObservable();

  constructor(private storage: StorageService, private api: ApiService) {}

  private loadCurrentUser(): User | null {
    return this.storage.get<User>(CURRENT_USER_KEY);
  }

  private setCurrentUser(user: User | null): void {
    if (user) {
      this.storage.set(CURRENT_USER_KEY, user);
    } else {
      this.storage.remove(CURRENT_USER_KEY);
    }
    this.currentUserSubject.next(user);
  }

  // Đăng nhập qua backend (bcrypt so khớp); lỗi 401 => HttpErrorResponse
  login(username: string, matKhau: string): Observable<User> {
    return this.api.post<LoginResponse>('/auth/login', { username, password: matKhau }).pipe(
      map(r => {
        const user: User = {
          id: String(r.userId),
          username: r.username,
          hoTen: r.fullName,
          role: r.role,
          isActive: true,
        };
        this.setCurrentUser(user);
        return user;
      })
    );
  }

  // Xoá session cục bộ ngay; gọi API logout (ghi audit) best-effort, lỗi mạng không chặn
  logout(): void {
    const user = this.getCurrentUser();
    this.setCurrentUser(null);
    if (user) {
      this.api.post('/auth/logout', { userId: Number(user.id) || null }).subscribe({
        error: () => {},
      });
    }
  }

  // Tự đổi mật khẩu (server kiểm tra mật khẩu hiện tại)
  changePassword(oldPassword: string, newPassword: string): Observable<unknown> {
    const id = Number(this.getCurrentUser()?.id) || null;
    return this.api.post('/auth/change-password', { userId: id, oldPassword, newPassword });
  }

  // Quên mật khẩu: server mail báo admin
  forgotPassword(username: string, fullName?: string, note?: string): Observable<unknown> {
    return this.api.post('/auth/forgot', { username, fullName, note });
  }

  getCurrentUser(): User | null {
    return this.currentUserSubject.value;
  }

  isAdmin(): boolean {
    return this.currentUserSubject.value?.role === 'admin';
  }
}