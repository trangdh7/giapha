import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule, MAT_DATE_FORMATS, DateAdapter } from '@angular/material/core';
import { VI_DATE_FORMATS } from '../../core/config/vi-date-formats';
import { ViDateAdapter } from '../../core/config/vi-date-adapter';
import { Lunar } from 'lunar-typescript';
import { DashboardService } from '../../core/services/dashboard.service';
import { MemberService, TreeMember } from '../../core/services/member.service';
import { AuditService, AuditLogRow } from '../../core/services/audit.service';
import { EventService, EventRow, EventType } from '../../core/services/event.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../core/services/confirm.service';
import { AuthService } from '../../core/services/auth.service';

export interface UpcomingEvent {
  row: EventRow;
  daysLeft: number;
  when: string;
  extra: string | null;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatSelectModule, MatFormFieldModule, MatInputModule, MatDatepickerModule, MatNativeDateModule],
  providers: [
    { provide: MAT_DATE_FORMATS, useValue: VI_DATE_FORMATS },
    { provide: DateAdapter, useClass: ViDateAdapter }
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent implements OnInit {
  totalMembers = 0;
  totalGenerations = 0;
  male = 0;
  female = 0;
  generations: { doi: number; members: TreeMember[] }[] = [];
  username = '';
  isAdmin = false;
  audits: AuditLogRow[] = [];

  upcoming: UpcomingEvent[] = [];
  memberOptions: { id: number; label: string }[] = [];
  private birthYearById = new Map<number, number | null>();

  // Form thêm sự kiện (chỉ admin mở được)
  showEventForm = false;
  fType: EventType = 'sinh-nhat';
  fMemberId: number | null = null;
  fTitle = '';
  fDate: Date | null = null;
  fLunarMonth = 1;
  fLunarDay = 1;
  fLeap = false;
  fNote = '';
  readonly eventTypes: { value: EventType; label: string }[] = [
    { value: 'sinh-nhat', label: 'Sinh nhật' },
    { value: 'gio', label: 'Giỗ (âm lịch)' },
    { value: 'ky-niem', label: 'Kỷ niệm' },
    { value: 'le', label: 'Lễ / ngày đặc biệt' },
  ];
  readonly lunarMonths = Array.from({ length: 12 }, (_, i) => i + 1);
  readonly lunarDays = Array.from({ length: 30 }, (_, i) => i + 1);

  constructor(
    private dashboard: DashboardService,
    private members: MemberService,
    private audit: AuditService,
    private events: EventService,
    private auth: AuthService,
    private toast: ToastService,
    private confirm: ConfirmService
  ) {}

  ngOnInit(): void {
    this.username = this.auth.getCurrentUser()?.hoTen ?? '';
    this.dashboard.getStats().subscribe({
      next: (s) => {
        this.totalMembers = s.TotalMembers;
        this.totalGenerations = s.TotalGenerations;
        this.male = s.Male;
        this.female = s.Female;
      },
      error: (e) => this.toast.fromError(e, 'Không tải được số liệu thống kê'),
    });
    // Gom thành viên theo đời để hiển thị overview — luôn phản ánh dữ liệu hiện tại
    this.members.getTree().subscribe({
      next: (t) => {
        const byGen = new Map<number, TreeMember[]>();
        t.members.forEach(m => {
          const d = m.Generation ?? 1;
          if (!byGen.has(d)) byGen.set(d, []);
          byGen.get(d)!.push(m);
        });
        this.generations = [...byGen.entries()]
          .sort((a, b) => a[0] - b[0])
          .map(([doi, ms]) => ({ doi, members: [...ms].sort((a, b) => a.MemberId - b.MemberId) }));
        this.memberOptions = t.members
          .map(m => ({ id: m.MemberId, label: m.FullName }))
          .sort((a, b) => a.label.localeCompare(b.label, 'vi'));
        this.birthYearById = new Map(t.members.map(m => [m.MemberId, m.BirthYear]));
      },
      error: (e) => this.toast.fromError(e, 'Không tải được thành viên'),
    });
    this.isAdmin = this.auth.isAdmin();
    if (this.isAdmin) {
      this.audit.getRecent(8).subscribe({
        next: (list) => (this.audits = list),
        error: (e) => this.toast.fromError(e, 'Không tải được hoạt động gần đây'),
      });
    }
    this.loadEvents();
  }

  firstNameInitial(fullName: string): string {
    const parts = (fullName ?? '').trim().split(/\s+/);
    const last = parts[parts.length - 1] ?? '';
    return last.charAt(0).toUpperCase();
  }

  timeOf(a: AuditLogRow): string {
    return new Date(a.CreatedAt).toLocaleString('vi-VN', {
      hour12: false,
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  // ---- Sự kiện sắp tới ----

  private loadEvents(): void {
    this.events.list().subscribe({
      next: (list) => this.computeUpcoming(list),
      error: (e) => this.toast.fromError(e, 'Không tải được sự kiện'),
    });
  }

  private computeUpcoming(list: EventRow[]): void {
    const now = this.today();
    const items: UpcomingEvent[] = [];
    for (const e of list) {
      const next = this.nextOccurrence(e, now);
      if (!next) continue;
      items.push({
        row: e,
        daysLeft: Math.round((next.getTime() - now.getTime()) / 86400000),
        when: this.whenLabel(e, next),
        extra: this.extraLabel(e, next),
      });
    }
    items.sort((a, b) => a.daysLeft - b.daysLeft);
    this.upcoming = items.slice(0, 5);
  }

  private today(): Date {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }

  private nextOccurrence(e: EventRow, now: Date): Date | null {
    if (e.EventType === 'gio') {
      if (e.LunarMonth == null || e.LunarDay == null) return null;
      return this.nextLunarSolar(e.LunarMonth, e.LunarDay, now);
    }
    if (!e.EventDate) return null;
    const d = new Date(e.EventDate);
    if (isNaN(d.getTime())) return null;
    // Lễ một lần: đúng ngày đó; còn lại lặp lại theo tháng/ngày hằng năm
    if (e.EventType === 'le' && !e.Recurring) return d;
    const md = new Date(now.getFullYear(), d.getMonth(), d.getDate());
    if (md.getTime() < now.getTime()) md.setFullYear(md.getFullYear() + 1);
    return md;
  }

  // Giỗ: quy đổi tháng/ngày âm lịch sang dương lịch của năm nay hoặc năm tới
  private nextLunarSolar(month: number, day: number, now: Date): Date | null {
    const lunarYear = Lunar.fromDate(new Date()).getYear();
    for (const y of [lunarYear, lunarYear + 1]) {
      const solar = this.lunarToSolar(y, month, day);
      if (solar && solar.getTime() >= now.getTime()) return solar;
    }
    return null;
  }

  // Trả về null nếu năm âm lịch đó không có tháng này (vd tháng nhuận không tồn tại)
  private lunarToSolar(lunarYear: number, month: number, day: number): Date | null {
    try {
      const solar = Lunar.fromYmd(lunarYear, month, day).getSolar();
      const check = Lunar.fromDate(new Date(solar.getYear(), solar.getMonth() - 1, solar.getDay()));
      if (check.getMonth() === month && check.getDay() === day) {
        return new Date(solar.getYear(), solar.getMonth() - 1, solar.getDay());
      }
    } catch {
      // năm nhuận/tháng không tồn tại
    }
    return null;
  }

  private whenLabel(e: EventRow, next: Date): string {
    if (e.EventType === 'gio') {
      const raw = e.LunarMonth ?? 0;
      const leap = raw < 0 ? ' nhuận' : '';
      return `${next.getDate()}/${next.getMonth() + 1}/${next.getFullYear()} · âm lịch mùng ${e.LunarDay} tháng ${Math.abs(raw)}${leap}`;
    }
    const dd = String(next.getDate()).padStart(2, '0');
    const mm = String(next.getMonth() + 1).padStart(2, '0');
    return `${dd}/${mm}/${next.getFullYear()}`;
  }

  private extraLabel(e: EventRow, next: Date): string | null {
    if (e.EventType === 'sinh-nhat') {
      const birthYear = e.MemberId != null ? this.birthYearById.get(e.MemberId) : null;
      if (birthYear) return `lên ${next.getFullYear() - birthYear} tuổi`;
    }
    if (e.EventType === 'ky-niem' && e.EventDate) {
      const from = new Date(e.EventDate).getFullYear();
      if (!isNaN(from)) return `${next.getFullYear() - from} năm`;
    }
    return null;
  }

  daysLabel(u: UpcomingEvent): string {
    return u.daysLeft === 0 ? 'Hôm nay' : `còn ${u.daysLeft} ngày`;
  }

  typeLabel(t: EventType): string {
    switch (t) {
      case 'sinh-nhat': return 'Sinh nhật';
      case 'gio': return 'Giỗ';
      case 'ky-niem': return 'Kỷ niệm';
      default: return 'Lễ';
    }
  }

  // Chỉ hiện link thành viên khi tiêu đề chưa chứa sẵn tên
  showMemberLink(u: UpcomingEvent): boolean {
    return !!u.row.MemberId && !!u.row.MemberName && !u.row.Title.includes(u.row.MemberName);
  }

  // ---- Form thêm sự kiện ----

  openEventForm(): void {
    this.fType = 'sinh-nhat';
    this.fMemberId = null;
    this.fTitle = '';
    this.fDate = null;
    this.fLunarMonth = 1;
    this.fLunarDay = 1;
    this.fLeap = false;
    this.fNote = '';
    this.showEventForm = true;
  }

  closeEventForm(): void {
    this.showEventForm = false;
  }

  // Chọn thành viên: tự điền ngày sinh / ngày giỗ từ hồ sơ
  onEventMemberChange(): void {
    const id = this.fMemberId;
    if (id == null) return;
    const opt = this.memberOptions.find(o => o.id === id);
    this.members.getById(id).subscribe({
      next: (d) => {
        const p = d.profile;
        if (this.fType === 'gio' && p.LunarDeathDay) {
          const [dd, mm] = String(p.LunarDeathDay).split('/');
          const day = Number(dd);
          const month = Number(mm);
          if (day) this.fLunarDay = day;
          if (month) this.fLunarMonth = month;
        }
        if (this.fType === 'sinh-nhat' && p.BirthDate && !this.fDate) {
          this.fDate = this.parseDate(p.BirthDate);
        }
        if (!this.fTitle.trim() && opt) {
          this.fTitle =
            this.fType === 'sinh-nhat' ? `Sinh nhật ${opt.label}`
            : this.fType === 'gio' ? `Giỗ ${opt.label}`
            : opt.label;
        }
      },
      error: () => {},
    });
  }

  saveEvent(): void {
    if (!this.fTitle.trim()) {
      this.toast.error('Nhập tiêu đề sự kiện');
      return;
    }
    if (this.fType !== 'gio' && !this.fDate) {
      this.toast.error('Chọn ngày cho sự kiện');
      return;
    }
    const payload = {
      EventType: this.fType,
      Title: this.fTitle.trim(),
      MemberId: this.fMemberId,
      EventDate: this.fType === 'gio' ? null : this.fmtDate(this.fDate),
      LunarMonth: this.fType === 'gio' ? (this.fLeap ? -this.fLunarMonth : this.fLunarMonth) : null,
      LunarDay: this.fType === 'gio' ? this.fLunarDay : null,
      Recurring: this.fType !== 'le',
      Note: this.fNote.trim() || null,
      CreatedBy: Number(this.auth.getCurrentUser()?.id) || null,
    };
    this.events.create(payload).subscribe({
      next: () => {
        this.toast.success('Đã thêm sự kiện');
        this.closeEventForm();
        this.loadEvents();
      },
      error: (e) => this.toast.fromError(e, 'Không thêm được sự kiện'),
    });
  }

  removeEvent(e: EventRow): void {
    this.confirm
      .confirm({
        title: 'Xoá sự kiện',
        message: `Xoá sự kiện "${e.Title}"?`,
        confirmLabel: 'Xoá',
        danger: true
      })
      .subscribe((ok) => {
        if (!ok) return;
        this.events.remove(e.EventId, Number(this.auth.getCurrentUser()?.id) || null).subscribe({
          next: () => {
            this.toast.success('Đã xoá sự kiện');
            this.loadEvents();
          },
          error: (e2) => this.toast.fromError(e2, 'Không xoá được sự kiện'),
        });
      });
  }

  // 'yyyy-mm-dd' → Date (giờ địa phương, tránh lệch múi giờ khi format)
  private parseDate(v?: string | null): Date | null {
    if (!v) return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v));
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return isNaN(d.getTime()) ? null : d;
  }

  private fmtDate(d: Date | null): string | null {
    if (!d) return null;
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  }
}