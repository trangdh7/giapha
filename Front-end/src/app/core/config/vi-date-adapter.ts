import { Injectable } from '@angular/core';
import { NativeDateAdapter } from '@angular/material/core';

// vi locale: tuần bắt đầu thứ Hai (adapter gốc mặc định Chủ nhật);
// nhãn kỳ định dạng "Tháng 12, 2026" thay vì "tháng 12 năm 2026"
@Injectable()
export class ViDateAdapter extends NativeDateAdapter {
  override getFirstDayOfWeek(): number {
    return 1;
  }

  override format(date: Date, displayFormat: any): string {
    const f = (displayFormat ?? {}) as Record<string, string | undefined>;
    if (f['month'] === 'long' && f['year'] === 'numeric' && !f['day']) {
      return `Tháng ${this.getMonth(date) + 1}, ${this.getYear(date)}`;
    }
    return super.format(date, displayFormat);
  }
}