import { Component, OnDestroy, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HeaderComponent } from './layout/header/header.component';
import { SidebarComponent } from './layout/sidebar/sidebar.component';
import { CommonModule } from '@angular/common';
import { AuthService } from './core/services/auth.service';
import { Title } from '@angular/platform-browser';
import { environment } from '../environments/environment';
import { LoadingOverlayComponent } from './shared/components/loading-overlay/loading-overlay.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, HeaderComponent, SidebarComponent, LoadingOverlayComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent implements OnInit, OnDestroy {
  isSidebarOpen = true;
  isAuthed = false;

  // ≤900px sidebar luôn rail (icon-only): label render bằng @if isOpen nên phải ép từ TS, CSS không đủ
  private narrowMq = window.matchMedia('(max-width: 900px)');

  constructor(private auth: AuthService, title: Title) {
    title.setTitle(environment.appTitle);
  }

  ngOnInit(): void {
    this.auth.currentUser$.subscribe(user => {
      this.isAuthed = !!user;
    });
    if (this.narrowMq.matches) this.isSidebarOpen = false;
    this.narrowMq.addEventListener('change', this.onNarrowChange);
  }

  ngOnDestroy(): void {
    this.narrowMq.removeEventListener('change', this.onNarrowChange);
  }

  private onNarrowChange = (): void => {
    this.isSidebarOpen = !this.narrowMq.matches;
  };

  toggleSidebar(): void {
    if (this.narrowMq.matches) return;
    this.isSidebarOpen = !this.isSidebarOpen;
  }
}
