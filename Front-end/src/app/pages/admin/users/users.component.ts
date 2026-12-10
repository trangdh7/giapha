import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { AdminService, ApiUser } from '../../../core/services/admin.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../core/services/confirm.service';
import { AuthService } from '../../../core/services/auth.service';
import { UserRole } from '../../../core/models/user';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatIconModule,
    MatButtonModule
  ],
  templateUrl: './users.component.html',
  styleUrl: './users.component.css'
})
export class UsersComponent implements OnInit {
  users: ApiUser[] = [];
  currentId = '';

  hoTen = '';
  username = '';
  matKhau = '';
  role: UserRole = 'user';
  creating = false;
  // Form tạo tài khoản ẩn mặc định — chỉ xổ ra khi admin bấm "Thêm"
  formOpen = false;

  constructor(
    private admin: AdminService,
    private auth: AuthService,
    private toast: ToastService,
    private confirm: ConfirmService
  ) {}

  ngOnInit(): void {
    this.currentId = String(this.auth.getCurrentUser()?.id ?? '');
    this.load();
  }

  load(): void {
    this.admin.listUsers().subscribe({
      next: (users) => (this.users = users),
      error: (e) => this.toast.fromError(e, 'Không tải được danh sách tài khoản'),
    });
  }

  create(): void {
    if (!this.hoTen.trim() || !this.username.trim() || !this.matKhau.trim()) {
      this.toast.error('Vui lòng điền đủ họ tên, tên đăng nhập, mật khẩu');
      return;
    }
    this.creating = true;
    this.admin.createUser({
      Username: this.username.trim(),
      Password: this.matKhau,
      FullName: this.hoTen.trim(),
      Role: this.role,
    }).subscribe({
      next: () => {
        this.creating = false;
        this.formOpen = false;
        this.toast.success(
          `Đã tạo tài khoản "${this.hoTen.trim()}" (${this.role === 'admin' ? 'Quản trị' : 'Thành viên'})`
        );
        this.hoTen = '';
        this.username = '';
        this.matKhau = '';
        this.role = 'user';
        this.load();
      },
      error: (e) => {
        this.creating = false;
        this.toast.fromError(e, 'Không tạo được tài khoản');
      },
    });
  }

  setRole(u: ApiUser, role: UserRole): void {
    if (String(u.UserId) === this.currentId || role === u.Role) return;
    this.admin.setUserRole(u.UserId, role).subscribe({
      next: () => {
        this.toast.success(`${u.FullName} → ${role === 'admin' ? 'Quản trị' : 'Thành viên'}`);
        this.load();
      },
      error: (e) => this.toast.fromError(e, 'Không đổi được quyền'),
    });
  }

  // Khóa/mở khóa — xác nhận bằng modal (ConfirmService), không dùng confirm() gốc
  toggleActive(u: ApiUser): void {
    if (String(u.UserId) === this.currentId) return;
    const willLock = u.IsActive;
    this.confirm
      .confirm({
        title: willLock ? 'Khóa tài khoản' : 'Mở khóa tài khoản',
        message: willLock
          ? `Khóa tài khoản "${u.FullName}" (@${u.Username})? Người này sẽ không đăng nhập được.`
          : `Mở khóa tài khoản "${u.FullName}" (@${u.Username})? Người này sẽ đăng nhập lại được.`,
        confirmLabel: willLock ? 'Khóa' : 'Mở khóa',
        danger: willLock
      })
      .subscribe((ok) => {
        if (!ok) return;
        this.admin.setUserActive(u.UserId, !u.IsActive).subscribe({
          next: () => {
            this.toast.success(willLock ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản');
            this.load();
          },
          error: (e) => this.toast.fromError(e, 'Không thao tác được'),
        });
      });
  }

  // Xóa vĩnh viễn tài khoản — thành viên/ảnh do người này tạo vẫn giữ (CreatedBy cắt về NULL)
  deleteUser(u: ApiUser): void {
    if (String(u.UserId) === this.currentId) return;
    this.confirm
      .confirm({
        title: 'Xóa tài khoản',
        message: `Xóa vĩnh viễn tài khoản "${u.FullName}" (@${u.Username})? Hành động này không thể hoàn tác. Dữ liệu thành viên người này thêm vào cây gia phả vẫn được giữ.`,
        confirmLabel: 'Xóa',
        danger: true
      })
      .subscribe((ok) => {
        if (!ok) return;
        this.admin.deleteUser(u.UserId, Number(this.currentId) || null).subscribe({
          next: () => {
            this.toast.success(`Đã xóa tài khoản "${u.FullName}"`);
            this.load();
          },
          error: (e) => this.toast.fromError(e, 'Không xóa được tài khoản'),
        });
      });
  }

  initial(u: ApiUser): string {
    return (u.FullName || '?').charAt(0).toUpperCase();
  }

  isSelf(u: ApiUser): boolean {
    return String(u.UserId) === this.currentId;
  }
}