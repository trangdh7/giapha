import { Injectable, signal } from '@angular/core';

// Đếm số request HTTP đang chạy; overlay hiện khi > 0 (sau 300ms để tránh nháy với request nhanh)
@Injectable({ providedIn: 'root' })
export class LoadingService {
  private pending = 0;
  private showTimer: ReturnType<typeof setTimeout> | null = null;
  private slowTimer: ReturnType<typeof setTimeout> | null = null;

  readonly visible = signal(false);
  // Chờ lâu (>4s) => thường do Render free tier đang "ngủ" dậy
  readonly slow = signal(false);

  start(): void {
    this.pending++;
    if (this.pending === 1) {
      this.showTimer = setTimeout(() => this.visible.set(true), 300);
      this.slowTimer = setTimeout(() => this.slow.set(true), 4000);
    }
  }

  stop(): void {
    this.pending = Math.max(0, this.pending - 1);
    if (this.pending === 0) {
      if (this.showTimer) clearTimeout(this.showTimer);
      if (this.slowTimer) clearTimeout(this.slowTimer);
      this.showTimer = this.slowTimer = null;
      this.visible.set(false);
      this.slow.set(false);
    }
  }
}
