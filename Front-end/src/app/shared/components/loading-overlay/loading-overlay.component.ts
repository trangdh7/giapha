import { Component, inject } from '@angular/core';
import { LoadingService } from '../../../core/services/loading.service';

@Component({
  selector: 'app-loading-overlay',
  standalone: true,
  template: `
    @if (loading.visible()) {
      <div class="loading-backdrop" role="status" aria-live="polite">
        <div class="loading-box">
          <div class="spinner"></div>
          <p class="msg">Đang tải dữ liệu, vui lòng chờ...</p>
          @if (loading.slow()) {
            <p class="hint">Máy chủ đang khởi động lại sau thời gian không hoạt động, có thể mất đến ~1 phút.</p>
          }
        </div>
      </div>
    }
  `,
  styles: [`
    .loading-backdrop {
      position: fixed; inset: 0; z-index: 10000;
      background: rgba(246, 241, 227, 0.75);
      display: flex; align-items: center; justify-content: center;
    }
    .loading-box {
      background: var(--surface); border: 1px solid var(--border);
      border-radius: var(--radius); box-shadow: var(--shadow-lg);
      padding: 28px 32px; max-width: 340px; text-align: center;
    }
    .spinner {
      width: 40px; height: 40px; margin: 0 auto 14px;
      border: 4px solid var(--border); border-top-color: var(--primary);
      border-radius: 50%; animation: spin 0.8s linear infinite;
    }
    .msg { font-weight: 600; color: var(--text); }
    .hint { margin-top: 8px; font-size: 13px; color: var(--text-2); }
    @keyframes spin { to { transform: rotate(360deg); } }
  `]
})
export class LoadingOverlayComponent {
  loading = inject(LoadingService);
}
