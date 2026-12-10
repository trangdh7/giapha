import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatAutocompleteModule, MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

export interface PickerOption {
  id: number;
  title: string;
  sub?: string;
  search: string; // đã normalize
}

// Bỏ dấu + hạ chữ thường để gõ "son" vẫn ra "Sơn"
export function normalizeText(v: string): string {
  return v.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
}

// Ô chọn 1 người: gõ để lọc, mỗi dòng có tên + dòng phụ (đời, con ai)
@Component({
  selector: 'app-person-picker',
  standalone: true,
  imports: [FormsModule, MatFormFieldModule, MatInputModule, MatAutocompleteModule],
  template: `
    <mat-form-field appearance="outline" class="full-width">
      <mat-label>{{ label }}</mat-label>
      <input matInput [placeholder]="placeholder" [matAutocomplete]="auto" [ngModel]="query" (ngModelChange)="onInput($event)" />
      <mat-autocomplete #auto="matAutocomplete" [displayWith]="displayFn" (optionSelected)="onSelected($event)">
        @for (o of filtered; track o.id) {
          <mat-option [value]="o.id">
            <div class="pp-title">{{ o.title }}</div>
            @if (o.sub) { <div class="pp-sub">{{ o.sub }}</div> }
          </mat-option>
        }
        @if (filtered.length === 0) {
          <mat-option disabled>Không có người phù hợp</mat-option>
        }
      </mat-autocomplete>
    </mat-form-field>
  `,
  styles: [`
    .full-width { width: 100%; }
    .pp-title { font-size: .9rem; line-height: 1.3; }
    .pp-sub { font-size: .75rem; color: #8a7f6e; line-height: 1.2; }
  `]
})
export class PersonPickerComponent implements OnChanges {
  @Input() label = '';
  @Input() placeholder = 'Gõ tên để lọc...';
  @Input() options: PickerOption[] = [];
  @Input() value: number | null = null;
  @Output() valueChange = new EventEmitter<number | null>();

  query = '';
  filtered: PickerOption[] = [];

  // Material ghi value thô (id) vào input khi chọn option — map id sang tên để hiển thị
  displayFn = (v: number | string | null): string => {
    if (v == null) return '';
    if (typeof v === 'number') return this.options.find(o => o.id === v)?.title ?? String(v);
    return String(v);
  };

  ngOnChanges(): void {
    const sel = this.value != null ? this.options.find(o => o.id === this.value) : undefined;
    if (sel) this.query = sel.title;
    else if (this.value == null && this.selectedShown()) this.query = '';
    this.refilter();
  }

  private selectedShown(): boolean {
    return this.options.some(o => o.title === this.query);
  }

  private refilter(): void {
    const q = normalizeText(this.query);
    const sel = this.value != null ? this.options.find(o => o.id === this.value) : undefined;
    // Đã chọn xong thì hiện lại đủ danh sách khi mở ô
    this.filtered = !q || (sel && sel.title === this.query) ? this.options : this.options.filter(o => o.search.includes(q));
  }

  onInput(v: string): void {
    // Material echo lại value thô (id) của option vừa chọn qua ngModelChange —
    // không được coi là gõ mới nếu khớp đúng người đang chọn
    if (this.value != null && String(this.value) === String(v).trim()) return;
    this.query = v;
    if (this.value != null) this.valueChange.emit(null); // gõ lại => phải chọn lại
    this.refilter();
  }

  onSelected(e: MatAutocompleteSelectedEvent): void {
    const o = this.options.find(x => x.id === e.option.value);
    if (!o) return;
    this.valueChange.emit(o.id);
    this.query = o.title;
    this.refilter();
  }
}