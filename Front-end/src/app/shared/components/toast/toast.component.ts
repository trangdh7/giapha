import { Component, Inject } from '@angular/core';
import { MAT_SNACK_BAR_DATA, MatSnackBarRef } from '@angular/material/snack-bar';
import { MatIconModule } from '@angular/material/icon';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastData {
  type: ToastType;
  message: string;
}

const TITLES: Record<ToastType, string> = {
  success: 'Thành công!',
  error: 'Lỗi!',
  info: 'Thông tin!',
  warning: 'Cảnh báo!'
};

const ICONS: Record<ToastType, string> = {
  success: 'check_circle',
  error: 'error',
  info: 'info',
  warning: 'warning'
};

@Component({
  selector: 'app-toast',
  standalone: true,
  imports: [MatIconModule],
  templateUrl: './toast.component.html',
  styleUrl: './toast.component.css'
})
export class ToastComponent {
  readonly type: ToastType;
  readonly title: string;
  readonly message: string;
  readonly icon: string;

  constructor(
    @Inject(MAT_SNACK_BAR_DATA) data: ToastData,
    private snackRef: MatSnackBarRef<ToastComponent>
  ) {
    this.type = data.type;
    this.title = TITLES[data.type];
    this.message = data.message;
    this.icon = ICONS[data.type];
  }

  close(): void {
    this.snackRef.dismiss();
  }
}