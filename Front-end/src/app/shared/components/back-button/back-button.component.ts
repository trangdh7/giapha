import { Component, Input } from '@angular/core';
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-back-button',
  standalone: true,
  imports: [MatIconModule],
  templateUrl: './back-button.component.html',
  styleUrl: './back-button.component.css'
})
export class BackButtonComponent {
  @Input() to?: string;

  constructor(
    private location: Location,
    private router: Router
  ) {}

  goBack(): void {
    if (this.to) {
      this.router.navigate([this.to]);
    } else {
      this.location.back();
    }
  }
}