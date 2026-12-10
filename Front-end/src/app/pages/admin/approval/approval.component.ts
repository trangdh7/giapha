import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { AdminService, PendingMember } from '../../../core/services/admin.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../core/services/confirm.service';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-approval',
  standalone: true,
  imports: [CommonModule, RouterLink, MatIconModule],
  templateUrl: './approval.component.html',
  styleUrl: './approval.component.css'
})
export class ApprovalComponent implements OnInit {
  pending: PendingMember[] = [];

  constructor(
    private admin: AdminService,
    private auth: AuthService,
    private toast: ToastService,
    private confirm: ConfirmService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.admin.getPendingMembers().subscribe({
      next: (list) => (this.pending = list),
      error: (e) => this.toast.fromError(e, 'Không tải được danh sách chờ duyệt'),
    });
  }

  approve(p: PendingMember): void {
    this.admin.approveMember(p.MemberId).subscribe({
      next: () => {
        this.toast.success(`Đã duyệt "${p.FullName}"`);
        this.load();
      },
      error: (e) => this.toast.fromError(e, 'Không duyệt được'),
    });
  }

  reject(p: PendingMember): void {
    this.confirm
      .confirm({
        title: 'Từ chối đề xuất',
        message: `Từ chối "${p.FullName}"? Dữ liệu đề xuất sẽ bị xoá.`,
        confirmLabel: 'Từ chối',
        danger: true
      })
      .subscribe((ok) => {
        if (!ok) return;
        this.admin.rejectMember(p.MemberId, Number(this.auth.getCurrentUser()?.id) || null).subscribe({
          next: () => {
            this.toast.success('Đã từ chối và xoá đề xuất');
            this.load();
          },
          error: (e) => this.toast.fromError(e, 'Không từ chối được'),
        });
      });
  }

  genderColor(p: PendingMember): string {
    return p.Gender === 'Nữ' ? '#921f1f' : '#64a9d4';
  }

  initial(p: PendingMember): string {
    return p.FullName.charAt(0).toUpperCase();
  }

  addedOn(p: PendingMember): string {
    return p.CreatedAt ? new Date(p.CreatedAt).toLocaleDateString('vi-VN') : '';
  }
}