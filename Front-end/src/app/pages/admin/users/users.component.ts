import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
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
    MatButtonModule,
    MatTooltipModule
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
  email = '';
  showPw = false;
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
      Email: this.email.trim() || undefined,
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
        this.email = '';
        this.showPw = false;
        this.role = 'user';
        this.load();
      },
      error: (e) => {
        this.creating = false;
        this.toast.fromError(e, 'Không tạo được tài khoản');
      },
    });
  }

  // Tạo mật khẩu ngẫu nhiên 10 ký tự (chữ hoa, thường, số, ký tự đặc biệt), bỏ ký tự dễ nhầm như 0/O, 1/l
  generatePassword(): void {
    const sets = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnpqrstuvwxyz', '23456789', '@#$%&*'];
    const all = sets.join('');
    const rnd = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
    const chars = sets.map((s) => s[rnd(s.length)]);
    while (chars.length < 10) chars.push(all[rnd(all.length)]);
    for (let i = chars.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    this.matKhau = chars.join('');
    this.showPw = true;
  }

  // Modal sửa email
  emailTarget: ApiUser | null = null;
  emailValue = '';
  emailBusy = false;

  editEmail(u: ApiUser): void {
    this.emailTarget = u;
    this.emailValue = u.Email || '';
  }

  closeEmailModal(): void {
    this.emailTarget = null;
  }

  saveEmail(): void {
    const u = this.emailTarget;
    if (!u || this.emailBusy) return;
    const v = this.emailValue.trim();
    if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      this.toast.error('Email không hợp lệ');
      return;
    }
    this.emailBusy = true;
    this.admin.setUserEmail(u.UserId, v).subscribe({
      next: () => {
        this.emailBusy = false;
        this.emailTarget = null;
        this.toast.success(v ? 'Đã cập nhật email' : 'Đã xoá email');
        this.load();
      },
      error: (e) => {
        this.emailBusy = false;
        this.toast.fromError(e, 'Không cập nhật được email');
      },
    });
  }

  // Modal hiện mật khẩu tạm (khi tài khoản chưa có email)
  tempInfo: { username: string; password: string } | null = null;

  copyTemp(): void {
    if (!this.tempInfo) return;
    navigator.clipboard?.writeText(this.tempInfo.password).then(
      () => this.toast.success('Đã sao chép mật khẩu'),
      () => this.toast.error('Không sao chép được, hãy chọn và copy thủ công')
    );
  }

  // Cấp lại mật khẩu: mật khẩu tạm gửi email nếu có, không thì hiển thị cho admin báo trực tiếp
  resetPassword(u: ApiUser): void {
    this.confirm
      .confirm({
        title: 'Cấp lại mật khẩu',
        message: u.Email
          ? `Tạo mật khẩu tạm cho "${u.FullName}" và gửi tới ${u.Email}?`
          : `"${u.FullName}" chưa có email. Hệ thống sẽ tạo mật khẩu tạm và hiển thị cho bạn báo trực tiếp. Tiếp tục?`,
        confirmLabel: 'Cấp lại',
        danger: false
      })
      .subscribe((ok) => {
        if (!ok) return;
        this.admin.resetUserPassword(u.UserId).subscribe({
          next: (r) => {
            if (r.emailed) {
              this.toast.success(`Đã gửi mật khẩu tạm tới ${r.email}`);
            } else {
              this.tempInfo = { username: u.Username, password: r.tempPassword || '' };
            }
          },
          error: (e) => this.toast.fromError(e, 'Không cấp lại được mật khẩu'),
        });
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