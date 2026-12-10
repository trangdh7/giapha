import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatIconModule } from '@angular/material/icon';
import { ToastService } from '../../../core/services/toast.service';
import { FeatureService } from '../../../core/services/feature.service';
import { AuthService } from '../../../core/services/auth.service';
import { FeatureFlag } from '../../../core/models/feature-flag';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatSlideToggleModule, MatIconModule],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.css'
})
export class SettingsComponent {
  flags: FeatureFlag[] = [];

  constructor(
    private featureService: FeatureService,
    private auth: AuthService,
    private toast: ToastService
  ) {
    this.featureService.flags$.subscribe((flags) => (this.flags = flags));
  }

  toggle(flag: FeatureFlag): void {
    const enabled = !flag.enabled;
    this.featureService
      .setFlag(flag.name, enabled, Number(this.auth.getCurrentUser()?.id) || null)
      .subscribe({
        next: () => {
          this.toast.success(`Đã ${enabled ? 'bật' : 'tắt'} "${flag.label}"`);
          this.featureService.reload();
        },
        error: (e) => this.toast.fromError(e, 'Không đổi được trạng thái'),
      });
  }
}