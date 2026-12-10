import { Injectable } from '@angular/core';
import { MatDatepickerIntl } from '@angular/material/datepicker';

// Nhãn tiếng Việt cho datepicker Material (mặc định tiếng Anh)
@Injectable()
export class ViDatepickerIntl extends MatDatepickerIntl {
  override calendarLabel = 'Lịch';
  override openCalendarLabel = 'Mở lịch';
  override closeCalendarLabel = 'Đóng';
  override prevMonthLabel = 'Tháng trước';
  override nextMonthLabel = 'Tháng sau';
  override prevYearLabel = 'Năm trước';
  override nextYearLabel = 'Năm sau';
  override prevMultiYearLabel = '24 năm trước';
  override nextMultiYearLabel = '24 năm sau';
  override switchToMonthViewLabel = 'Chọn ngày';
  override switchToMultiYearViewLabel = 'Chọn tháng và năm';
}