import { Component, ElementRef, EventEmitter, HostListener, Input, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, FormsModule, MatToolbarModule, MatButtonModule, MatIconModule],
  templateUrl: './header.component.html',
  styleUrl: './header.component.css'
})
export class HeaderComponent {
  readonly appName = environment.appName;
  @Input() isSidebarOpen = false;
  @Output() sidebarToggle = new EventEmitter<void>();
  @ViewChild('userWrap') userWrap?: ElementRef<HTMLElement>;
  menuOpen = false;

  constructor(
    public auth: AuthService,
    private router: Router,
    private toast: ToastService
  ) {}

  pwOpen = false;
  pwOld = '';
  pwNew = '';
  pwNew2 = '';
  pwBusy = false;
  pwError = '';

  openChangePassword(): void {
    this.menuOpen = false;
    this.pwOld = this.pwNew = this.pwNew2 = this.pwError = '';
    this.pwOpen = true;
  }

  submitChangePassword(): void {
    if (this.pwBusy) return;
    if (!this.pwOld || !this.pwNew) {
      this.pwError = 'Vui lòng nhập đủ thông tin';
    } else if (this.pwNew.length < 6) {
      this.pwError = 'Mật khẩu mới tối thiểu 6 ký tự';
    } else if (this.pwNew !== this.pwNew2) {
      this.pwError = 'Mật khẩu nhập lại không khớp';
    } else {
      this.pwError = '';
    }
    if (this.pwError) return;
    this.pwBusy = true;
    this.auth.changePassword(this.pwOld, this.pwNew).subscribe({
      next: () => {
        this.pwBusy = false;
        this.pwOpen = false;
        this.toast.success('Đã đổi mật khẩu');
      },
      error: (e) => {
        this.pwBusy = false;
        this.pwError = e?.error?.error || 'Không đổi được mật khẩu';
      },
    });
  }

  toggleSidebar(): void {
    this.sidebarToggle.emit();
  }

  toggleMenu(): void {
    this.menuOpen = !this.menuOpen;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.menuOpen && this.userWrap && !this.userWrap.nativeElement.contains(event.target as Node)) {
      this.menuOpen = false;
    }
  }

  initials(): string {
    const name = this.auth.getCurrentUser()?.hoTen?.trim();
    if (!name) return '?';
    const parts = name.split(/\s+/);
    const first = parts[0][0] ?? '';
    const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
    return (first + last).toUpperCase();
  }

  logout(): void {
    this.menuOpen = false;
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}