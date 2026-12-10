import { Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Observable, map } from 'rxjs';
import { ConfirmData, ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';

// Modal xác nhận dùng chung — thay cho window.confirm() của trình duyệt
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  constructor(private dialogs: MatDialog) {}

  /** true nếu người dùng bấm xác nhận; false khi hủy/đóng dialog */
  confirm(data: ConfirmData): Observable<boolean> {
    // Blur phần tử đang focus trước khi mở: nếu không, CDK gắn aria-hidden lên
    // app-root khi dialog mở trong khi focus còn ở nút bấm => Chrome warning
    // "Blocked aria-hidden on an element because its subtree contained the focus"
    const active = document.activeElement;
    if (active instanceof HTMLElement) {
      active.blur();
    }
    const ref = this.dialogs.open(ConfirmDialogComponent, {
      data,
      width: '420px',
      maxWidth: '92vw'
    });
    return ref.afterClosed().pipe(map((result) => result === true));
  }
}