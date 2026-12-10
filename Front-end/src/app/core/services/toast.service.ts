import { Injectable } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ToastComponent, ToastType } from '../../shared/components/toast/toast.component';

// Toast dùng chung cho toàn app (bọc MatSnackBar): success / error / info / warning / lỗi từ backend
@Injectable({ providedIn: 'root' })
export class ToastService {
  constructor(private snackBar: MatSnackBar) {}

  // Toast nổi ở góc trên phải theo yêu cầu của user (2026-12-09)
  private static readonly POS = { horizontalPosition: 'right' as const, verticalPosition: 'top' as const };

  success(message: string): void {
    this.open('success', message, 2500);
  }

  error(message: string): void {
    this.open('error', message, 3500);
  }

  info(message: string): void {
    this.open('info', message, 3000);
  }

  warning(message: string): void {
    this.open('warning', message, 3500);
  }

  // HttpErrorResponse => ưu tiên message server, không có thì fallback
  fromError(e: any, fallback: string): void {
    this.error(e?.error?.error || fallback);
  }

  private open(type: ToastType, message: string, duration: number): void {
    this.snackBar.openFromComponent(ToastComponent, {
      data: { type, message },
      duration,
      panelClass: 'toast-card',
      ...ToastService.POS
    });
  }
}