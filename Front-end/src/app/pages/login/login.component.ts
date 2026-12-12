import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent {
  readonly appName = environment.appName;
  readonly appTitle = environment.appTitle;
  readonly tagline = environment.loginTagline;
  readonly showDemo = environment.showDemoAccounts;
  readonly year = new Date().getFullYear();
  username = '';
  matKhau = '';
  error = '';
  info = '';
  loading = false;

  constructor(private auth: AuthService, private router: Router) {}

  login(): void {
    if (this.loading) return;
    this.loading = true;
    this.error = '';
    this.auth.login(this.username.trim(), this.matKhau).subscribe({
      next: () => {
        this.loading = false;
        this.router.navigate(['/home']);
      },
      error: (e) => {
        this.loading = false;
        this.error = e?.error?.error || 'Không kết nối được server';
      },
    });
  }

  // Modal "Quên mật khẩu": bắt nhập tên đăng nhập/email (+ họ tên, ghi chú) để admin biết là ai
  forgotOpen = false;
  fgAccount = '';
  fgName = '';
  fgNote = '';
  fgError = '';
  fgBusy = false;

  openForgot(): void {
    this.fgAccount = this.username.trim();
    this.fgName = this.fgNote = this.fgError = '';
    this.forgotOpen = true;
  }

  submitForgot(): void {
    if (this.fgBusy) return;
    if (!this.fgAccount.trim() && !this.fgName.trim()) {
      this.fgError = 'Vui lòng nhập tên đăng nhập / email, hoặc họ tên nếu bạn quên tên đăng nhập';
      return;
    }
    this.fgBusy = true;
    this.fgError = '';
    this.auth.forgotPassword(this.fgAccount.trim() || this.fgName.trim(), this.fgName.trim(), this.fgNote.trim()).subscribe({
      next: () => {
        this.fgBusy = false;
        this.forgotOpen = false;
        this.error = '';
        this.info = 'Đã gửi yêu cầu tới quản trị viên. Admin sẽ cấp lại mật khẩu cho bạn.';
      },
      error: () => {
        this.fgBusy = false;
        this.fgError = 'Không gửi được yêu cầu, vui lòng thử lại';
      },
    });
  }

  fillDemo(username: string, pass: string): void {
    this.username = username;
    this.matKhau = pass;
    this.error = '';
  }
}