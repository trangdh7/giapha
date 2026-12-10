import { Component, EventEmitter, HostBinding, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { AdminService } from '../../core/services/admin.service';
import { FeatureService } from '../../core/services/feature.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, MatListModule, MatIconModule, RouterLink, RouterLinkActive],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.css'
})
export class SidebarComponent {
  @Input() isOpen = true;
  @Output() close = new EventEmitter<void>();

  @HostBinding('class.rail')
  get rail(): boolean {
    return !this.isOpen;
  }

  pendingCount = 0;
  canAddMember = false;

  constructor(public auth: AuthService, admin: AdminService, features: FeatureService) {
    if (this.auth.isAdmin()) {
      admin.getPendingMembers().subscribe({ error: () => {} });
      admin.pendingCount$.subscribe(count => (this.pendingCount = count));
    }
    // Ẩn "Thêm người mới" khi admin tắt flag (admin luôn thấy)
    features.flags$.subscribe(() => {
      this.canAddMember = this.auth.isAdmin() || features.isFeatureEnabled('user_add_member');
    });
  }

  closeSidebar(): void {
    this.close.emit();
  }
}
