import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { MemberService, MemberRow } from '../../core/services/member.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-search',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, RouterLink],
  templateUrl: './search.component.html'
})
export class SearchComponent {
  query = '';
  results: MemberRow[] = [];
  searched = false;
  loading = false;

  constructor(private members: MemberService, private toast: ToastService) {}

  search(): void {
    this.searched = true;
    this.loading = true;
    this.members.search(this.query.trim()).subscribe({
      next: (r) => {
        this.loading = false;
        this.results = r.rows;
      },
      error: (e) => {
        this.loading = false;
        this.toast.fromError(e, 'Không tìm kiếm được');
      },
    });
  }
}