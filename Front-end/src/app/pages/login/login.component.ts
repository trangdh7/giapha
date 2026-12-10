import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent {
  username = '';
  matKhau = '';
  error = '';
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

  fillDemo(username: string, pass: string): void {
    this.username = username;
    this.matKhau = pass;
    this.error = '';
  }
}