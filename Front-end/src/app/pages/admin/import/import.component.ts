import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { AdminService, ImportPreview } from '../../../core/services/admin.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../core/services/confirm.service';

@Component({
  selector: 'app-import',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatIconModule],
  templateUrl: './import.component.html',
  styleUrl: './import.component.css'
})
export class ImportComponent {
  fileName = '';
  private fileB64 = '';
  preview: ImportPreview | null = null;
  busy = false;
  done: { members: number; marriages: number } | null = null;

  constructor(
    private admin: AdminService,
    private auth: AuthService,
    private toast: ToastService,
    private confirm: ConfirmService
  ) {}

  downloadTemplate(): void {
    this.admin.importTemplate().subscribe({
      next: (b) => this.save(b, 'mau-nhap-gia-pha.xlsx'),
      error: (e) => this.toast.fromError(e, 'Không tải được file mẫu'),
    });
  }

  exportAll(): void {
    this.admin.exportAll().subscribe({
      next: (b) => this.save(b, `gia-pha-${new Date().toISOString().slice(0, 10)}.xlsx`),
      error: (e) => this.toast.fromError(e, 'Không xuất được file'),
    });
  }

  private save(blob: Blob, name: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }

  onFile(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    if (!/\.xlsx$/i.test(f.name)) {
      this.toast.error('Chỉ nhận file .xlsx');
      return;
    }
    this.fileName = f.name;
    this.preview = null;
    this.done = null;
    const reader = new FileReader();
    reader.onload = () => {
      this.fileB64 = String(reader.result).split(',')[1] || '';
      this.runPreview();
    };
    reader.readAsDataURL(f);
  }

  private runPreview(): void {
    this.busy = true;
    this.admin.importPreview(this.fileB64).subscribe({
      next: (p) => {
        this.busy = false;
        this.preview = p;
      },
      error: (e) => {
        this.busy = false;
        this.preview = { ok: false, members: 0, marriages: 0, errors: [e?.error?.error || 'Không đọc được file'] };
      },
    });
  }

  doImport(): void {
    if (!this.preview?.ok || this.busy) return;
    this.confirm
      .confirm({
        title: 'Nhập vào hệ thống',
        message: `Nhập ${this.preview.members} thành viên và ${this.preview.marriages} cặp vợ chồng từ "${this.fileName}"? Dữ liệu nhập vào ở trạng thái đã duyệt.`,
        confirmLabel: 'Nhập',
        danger: false
      })
      .subscribe((ok) => {
        if (!ok) return;
        this.busy = true;
        this.admin.importCommit(this.fileB64, Number(this.auth.getCurrentUser()?.id) || null).subscribe({
          next: (r) => {
            this.busy = false;
            this.done = { members: r.members, marriages: r.marriages };
            this.preview = null;
            this.fileB64 = '';
            this.fileName = '';
            this.toast.success('Đã nhập xong');
          },
          error: (e) => {
            this.busy = false;
            this.preview = { ok: false, members: 0, marriages: 0, errors: e?.error?.errors || [e?.error?.error || 'Nhập thất bại'] };
          },
        });
      });
  }
}
