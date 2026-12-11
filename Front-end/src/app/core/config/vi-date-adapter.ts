import { Injectable } from '@angular/core';
import { NativeDateAdapter } from '@angular/material/core';

// vi locale: tuần bắt đầu thứ Hai (adapter gốc mặc định Chủ nhật);
// nhãn kỳ định dạng "Tháng 12, 2026" thay vì "tháng 12 năm 2026"
@Injectable()
export class ViDateAdapter extends NativeDateAdapter {
  override getFirstDayOfWeek(): number {
    return 1;
  }

  // Nhập tay theo dd/MM/yyyy (adapter gốc parse theo MM/dd/yyyy nên 28/07/1958 bị coi là sai)
  override parse(value: any, parseFormat?: any): Date | null {
    if (typeof value === 'string') {
      const s = value.trim();
      if (!s) return null;
      const m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(s);
      if (m) {
        const day = +m[1], month = +m[2], year = +m[3];
        const d = new Date(year, month - 1, day);
        const ok = d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
        return ok ? d : this.invalid();
      }
      return this.invalid();
    }
    return super.parse(value, parseFormat);
  }

  override format(date: Date, displayFormat: any): string {
    const f = (displayFormat ?? {}) as Record<string, string | undefined>;
    if (f['month'] === 'long' && f['year'] === 'numeric' && !f['day']) {
      return `Tháng ${this.getMonth(date) + 1}, ${this.getYear(date)}`;
    }
    return super.format(date, displayFormat);
  }
}