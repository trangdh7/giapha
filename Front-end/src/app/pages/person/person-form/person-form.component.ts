import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatRadioModule } from '@angular/material/radio';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule, MAT_DATE_FORMATS, DateAdapter } from '@angular/material/core';
import { VI_DATE_FORMATS } from '../../../core/config/vi-date-formats';
import { ViDateAdapter } from '../../../core/config/vi-date-adapter';
import { BackButtonComponent } from '../../../shared/components/back-button/back-button.component';
import { PersonPickerComponent, PickerOption, normalizeText } from '../../../shared/components/person-picker/person-picker.component';
import { ToastService } from '../../../core/services/toast.service';
import { MemberService } from '../../../core/services/member.service';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-person-form',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule, MatRadioModule, MatSelectModule, MatDatepickerModule, MatNativeDateModule, RouterLink, BackButtonComponent, PersonPickerComponent],
  providers: [
    { provide: MAT_DATE_FORMATS, useValue: VI_DATE_FORMATS },
    { provide: DateAdapter, useClass: ViDateAdapter }
  ],
  templateUrl: './person-form.component.html',
  styleUrl: './person-form.component.css'
})
export class PersonFormComponent implements OnInit {
  isEdit = false;
  personId?: string;

  ten = '';
  ngaySinh: Date | null = null;
  ngayMat: Date | null = null;
  // Ngày sinh không chọn quá ngày hiện tại
  readonly today = new Date();
  // Dự phòng khi hồ sơ chỉ có năm (BirthYear/DeathYear) — giữ nguyên khi lưu
  private birthYearOnly: number | null = null;
  private deathYearOnly: number | null = null;
  gioiTinh: 'nam' | 'nu' = 'nam';
  doi = 1;
  queQuan = '';
  noiOHienTai = '';
  ngheNghiep = '';
  ghiChu = '';
  fatherId: number | null = null;
  motherId: number | null = null;
  fathers: PickerOption[] = [];
  mothers: PickerOption[] = [];
  private genById = new Map<number, number>();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private members: MemberService,
    private auth: AuthService,
    private toast: ToastService
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    const qp = this.route.snapshot.queryParamMap;
    const isEdit = !!id && id !== 'new';

    this.members.getTree().subscribe({
      next: (t) => {
        const self = isEdit ? Number(id) : -1;
        const opt = (m: { MemberId: number; FullName: string; Generation: number | null }): PickerOption =>
          ({ id: m.MemberId, title: m.FullName, sub: `Đời ${m.Generation ?? '?'}`, search: normalizeText(m.FullName) });
        const others = t.members.filter(m => m.MemberId !== self);
        this.fathers = others.filter(m => m.Gender !== 'Nữ').map(opt);
        this.mothers = others.filter(m => m.Gender === 'Nữ').map(opt);
        t.members.forEach(m => this.genById.set(m.MemberId, m.Generation ?? 0));
        if (!isEdit) {
          if (this.fatherId != null || this.motherId != null) {
            this.syncDoiFromParents();
          } else {
            const max = t.members.reduce((acc, m) => Math.max(acc, m.Generation ?? 0), 0);
            this.doi = Math.min(10, max + 1);
          }
        }
      },
      error: () => {},
    });

    if (isEdit) {
      this.isEdit = true;
      this.personId = id!;
      this.members.getById(id!).subscribe({
        next: (d) => {
          const p = d.profile;
          this.ten = p.FullName;
          this.gioiTinh = p.Gender === 'Nữ' ? 'nu' : 'nam';
          this.doi = p.Generation ?? 1;
          this.fatherId = p.FatherId ?? null;
          this.motherId = p.MotherId ?? null;
          this.birthYearOnly = p.BirthDate ? null : p.BirthYear ?? null;
          this.deathYearOnly = p.DeathDate ? null : p.DeathYear ?? null;
          this.ngaySinh = this.parseDate(p.BirthDate);
          this.ngayMat = this.parseDate(p.DeathDate);
          this.queQuan = p.BirthPlace ?? '';
          this.noiOHienTai = p.Address ?? '';
          this.ngheNghiep = p.Occupation ?? '';
          this.ghiChu = p.Biography ?? '';
        },
        error: (e) => this.toast.fromError(e, 'Không tải được thông tin'),
      });
    } else {
      // Thêm con từ trang chi tiết: /person/new?fatherId=..&motherId=..
      this.fatherId = Number(qp.get('fatherId')) || null;
      this.motherId = Number(qp.get('motherId')) || null;
    }
  }

  onFatherChange(id: number | null): void {
    this.fatherId = id;
    this.syncDoiFromParents();
  }

  onMotherChange(id: number | null): void {
    this.motherId = id;
    this.syncDoiFromParents();
  }

  // Chọn cha/mẹ → đời của con = đời cha/mẹ + 1
  syncDoiFromParents(): void {
    const g = Math.max(
      this.fatherId != null ? this.genById.get(this.fatherId) ?? 0 : 0,
      this.motherId != null ? this.genById.get(this.motherId) ?? 0 : 0
    );
    if (g > 0) this.doi = Math.min(10, g + 1);
  }

  step(delta: number): void {
    this.doi = Math.min(10, Math.max(1, this.doi + delta));
  }

  get avatarColor(): string {
    return this.gioiTinh === 'nam'
      ? 'linear-gradient(135deg, #7db8dd, #4d90bd)'
      : 'linear-gradient(135deg, #b03030, #921f1f)';
  }

  get previewInitial(): string {
    const t = this.ten.trim();
    return t ? t.charAt(0).toUpperCase() : '?';
  }

  get age(): number | null {
    if (!this.ngaySinh) return null;
    const b = this.ngaySinh;
    const end = this.ngayMat ?? new Date();
    let a = end.getFullYear() - b.getFullYear();
    const m = end.getMonth() - b.getMonth();
    if (m < 0 || (m === 0 && end.getDate() < b.getDate())) a--;
    return a >= 0 ? a : null;
  }

  get ageHint(): string {
    if (this.age === null) return '';
    return this.ngayMat ? `${this.age} tuổi (khi mất)` : `${this.age} tuổi`;
  }

  save(): void {
    if (!this.ten.trim()) {
      this.toast.error('Vui lòng nhập tên');
      return;
    }
    const userId = Number(this.auth.getCurrentUser()?.id) || null;
    const payload: Record<string, unknown> = {
      FullName: this.ten.trim(),
      Gender: this.gioiTinh === 'nam' ? 'Nam' : 'Nữ',
      BirthDate: this.fmtDate(this.ngaySinh),
      BirthYear: this.ngaySinh ? this.ngaySinh.getFullYear() : this.birthYearOnly,
      DeathDate: this.fmtDate(this.ngayMat),
      DeathYear: this.ngayMat ? this.ngayMat.getFullYear() : this.deathYearOnly,
      Generation: this.doi,
      FatherId: this.fatherId,
      MotherId: this.motherId,
      BirthPlace: this.queQuan || null,
      Address: this.noiOHienTai || null,
      Occupation: this.ngheNghiep || null,
      Biography: this.ghiChu || null,
    };

    if (this.isEdit && this.personId) {
      this.members.updateMember(this.personId, { ...payload, UpdatedBy: userId }).subscribe({
        next: () => {
          this.toast.success('Đã cập nhật');
          this.router.navigate(['/person', 'detail', this.personId]);
        },
        error: (e) => this.toast.fromError(e, 'Không cập nhật được'),
      });
    } else {
      this.members.createMember({ ...payload, CreatedBy: userId }).subscribe({
        next: (r) => {
          if (r.ApprovalStatus === 'choDuyet') {
            this.toast.success('Đã gửi đề xuất — chờ admin duyệt');
            this.router.navigate(['/family-tree']);
          } else {
            this.toast.success('Đã thêm mới');
            this.router.navigate(['/person', 'detail', r.MemberId]);
          }
        },
        error: (e) => this.toast.fromError(e, 'Không thêm được'),
      });
    }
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
