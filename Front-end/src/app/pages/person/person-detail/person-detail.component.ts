import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule, MAT_DATE_FORMATS, DateAdapter } from '@angular/material/core';
import { VI_DATE_FORMATS } from '../../../core/config/vi-date-formats';
import { ViDateAdapter } from '../../../core/config/vi-date-adapter';
import { BackButtonComponent } from '../../../shared/components/back-button/back-button.component';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../core/services/confirm.service';
import { MemberService, MemberDetail, MemberProfile, MemberRow, TreeData, TreeMember } from '../../../core/services/member.service';
import { MarriageService } from '../../../core/services/marriage.service';
import { FeatureService } from '../../../core/services/feature.service';
import { AuthService } from '../../../core/services/auth.service';
import { Person } from '../../../core/models/person';
import { PersonPickerComponent, PickerOption, normalizeText } from '../../../shared/components/person-picker/person-picker.component';

@Component({
  selector: 'app-person-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatSelectModule, MatFormFieldModule, MatInputModule, MatDatepickerModule, MatNativeDateModule, RouterLink, BackButtonComponent, PersonPickerComponent],
  providers: [
    { provide: MAT_DATE_FORMATS, useValue: VI_DATE_FORMATS },
    { provide: DateAdapter, useClass: ViDateAdapter }
  ],
  templateUrl: './person-detail.component.html',
  styleUrl: './person-detail.component.css'
})
export class PersonDetailComponent implements OnInit {
  person?: Person;
  spouses: SpouseView[] = [];
  children: Person[] = [];
  parents: Person[] = [];
  canEdit = false;
  canDelete = false;
  initial = '?';
  years = '';
  age: number | null = null;

  // Quy tắc nghiệp vụ (khớp backend: src/rules.ts)
  readonly MIN_MARRIAGE_AGE = 20;
  readonly MAX_ACTIVE_SPOUSES = 2;
  readonly MIN_PARENT_GAP = 15;
  private readonly ACTIVE = 'Đang kết hôn';

  private fatherId: number | null = null;
  private motherId: number | null = null;
  private tree: TreeData | null = null;

  // Hộp thoại đang mở: hôn nhân / thêm con / cha mẹ
  dialog: 'marriage' | 'child' | 'parents' | null = null;

  // Hôn nhân
  spouseOptions: PickerOption[] = [];
  marriageBId: number | null = null;
  marriageDate: Date | null = null;
  marriageStatus = 'Đang kết hôn';
  marriageNote = '';

  // Thêm con
  childOtherParentId: number | null = null;
  childOptions: PickerOption[] = [];
  childId: number | null = null;

  // Cha mẹ
  fatherOptions: PickerOption[] = [];
  motherOptions: PickerOption[] = [];
  editFatherId: number | null = null;
  editMotherId: number | null = null;

  // Trạng thái hôn nhân ghi được khi ghi nhận/sửa (khớp CHECK của bảng Marriages)
  readonly statuses = ['Đang kết hôn', 'Ly hôn', 'Mất'];

  // Con dâu / con rể: suy ra từ vợ/chồng của các con, không cần nhập tay
  inLaws: InLawView[] = [];

  // Cháu chắt: nhóm theo nhánh của từng người con (thứ tự năm sinh),
  // genTab chọn đời hiển thị: 2 = cháu, 3 = chắt, 4 = chít
  genTab = 2;
  private descBranches = new Map<number, DescBranch[]>();
  private descCounts: Record<number, number> = { 2: 0, 3: 0, 4: 0 };

  get chips(): { level: number; label: string; gen: number; count: number }[] {
    const base = this.person?.doi ?? 1;
    const names: Record<number, string> = { 2: 'Cháu', 3: 'Chắt', 4: 'Chít' };
    return [2, 3, 4].map(lv => ({ level: lv, label: names[lv], gen: base + lv, count: this.descCounts[lv] }));
  }

  get descGroups(): DescBranch[] {
    return this.descBranches.get(this.genTab) ?? [];
  }

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private members: MemberService,
    private marriage: MarriageService,
    private featureService: FeatureService,
    private auth: AuthService,
    private toast: ToastService,
    private confirm: ConfirmService
  ) {}

  ngOnInit(): void {
    this.load();
    this.featureService.flags$.subscribe(() => {
      this.canEdit = this.auth.isAdmin() || this.featureService.isFeatureEnabled('user_edit_member');
      this.canDelete = this.auth.isAdmin() || this.featureService.isFeatureEnabled('user_delete_member');
    });
  }

  private fill(d: MemberDetail): void {
    this.person = this.toPerson(d.profile);
    this.initial = this.person.ten.charAt(0).toUpperCase();
    const b = this.person.ngaySinh ? this.person.ngaySinh.split('-')[0] : '?';
    const dep = this.person.ngayMat ? this.person.ngayMat.split('-')[0] : 'nay';
    this.years = `${b} – ${dep} · Đời ${this.person.doi}`;
    this.age = this.calcAge(this.person);

    this.spouses = d.spouses.map(sp => ({
      id: String(sp.SpouseId),
      ten: sp.FullName,
      gioiTinh: sp.Gender === 'Nữ' ? 'nu' : 'nam',
      marriageId: sp.MarriageId ?? null,
      status: sp.Status ?? null,
      dead: sp.DeathYear != null,
    }));

    this.fatherId = d.profile.FatherId ?? null;
    this.motherId = d.profile.MotherId ?? null;
    this.parents = [];
    if (d.profile.FatherId != null && d.profile.FatherName) {
      this.parents.push({ id: String(d.profile.FatherId), ten: d.profile.FatherName, gioiTinh: 'nam', doi: 1 });
    }
    if (d.profile.MotherId != null && d.profile.MotherName) {
      this.parents.push({ id: String(d.profile.MotherId), ten: d.profile.MotherName, gioiTinh: 'nu', doi: 1 });
    }

    // Con cả / con thứ 2… = năm sinh tăng dần, không rõ năm sinh xếp cuối
    this.children = d.children
      .slice()
      .sort((a, b) => (a.BirthYear ?? 9999) - (b.BirthYear ?? 9999))
      .map(c => ({
        id: String(c.MemberId),
        ten: c.FullName,
        gioiTinh: c.Gender === 'Nữ' ? 'nu' : 'nam',
        doi: c.Generation ?? 1,
        ngaySinh: c.BirthYear != null ? `${c.BirthYear}-01-01` : undefined,
        ngayMat: c.DeathYear != null ? String(c.DeathYear) : undefined,
      }));
  }

  // Adapter: Members profile => Person view model cho template
  private toPerson(p: MemberProfile): Person {
    return {
      id: String(p.MemberId),
      ten: p.FullName,
      gioiTinh: p.Gender === 'Nữ' ? 'nu' : 'nam',
      doi: p.Generation ?? 1,
      ngaySinh: p.BirthDate?.slice(0, 10) ?? (p.BirthYear != null ? `${p.BirthYear}-01-01` : undefined),
      ngayMat: p.DeathDate?.slice(0, 10) ?? (p.DeathYear != null ? `${p.DeathYear}-01-01` : undefined),
      queQuan: p.BirthPlace ?? undefined,
      noiOHienTai: p.Address ?? undefined,
      ngheNghiep: p.Occupation ?? undefined,
      ghiChu: p.Biography ?? undefined,
    };
  }

  genderColor(p: { gioiTinh: 'nam' | 'nu' }): string {
    return p.gioiTinh === 'nam' ? '#64a9d4' : '#921f1f';
  }

  initialOf(p: { ten: string }): string {
    return p.ten.charAt(0).toUpperCase();
  }

  roleOf(s: SpouseView): string {
    return s.gioiTinh === 'nam' ? 'Chồng' : 'Vợ';
  }

  get subLine(): string {
    const p = this.person;
    if (!p) return '';
    const parts: string[] = [];
    if (p.ngaySinh) parts.push(`Sinh năm ${p.ngaySinh.slice(0, 4)}`);
    if (p.ngayMat) parts.push(`Mất năm ${p.ngayMat.slice(0, 4)}`);
    return parts.length ? parts.join(' · ') : 'Chưa có thông tin';
  }

  // Mỗi con ghép với vợ/chồng đang kết hôn của người đó — hiển thị thành card cặp
  get couples(): { child: Person; spouse?: InLawView }[] {
    return this.children.map(c => ({
      child: c,
      spouse: this.inLaws.find(il => il.sub.endsWith(c.ten)),
    }));
  }

  load(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.members.getById(id).subscribe({
        next: (d) => {
          this.fill(d);
          // Suy ra con dâu/con rể từ hôn nhân của các con
          this.members.getTree().subscribe({
            next: (t) => {
              this.computeInLaws(d.children, t);
              this.computeDesc(t);
              this.enrichParentsDead(t);
            },
            error: () => {},
          });
        },
        error: (e) => this.toast.fromError(e, 'Không tải được thành viên'),
      });
    }
  }

  private computeInLaws(children: MemberRow[], t: TreeData): void {
    const map = this.byId(t);
    const out: InLawView[] = [];
    for (const c of children) {
      const marr = t.marriages.find(
        x => (x.PersonAId === c.MemberId || x.PersonBId === c.MemberId) && x.Status === this.ACTIVE
      );
      if (!marr) continue;
      const spId = marr.PersonAId === c.MemberId ? marr.PersonBId : marr.PersonAId;
      const sp = map.get(spId);
      if (!sp) continue;
      const isNu = sp.Gender === 'Nữ';
      out.push({
        id: String(spId),
        ten: sp.FullName,
        gioiTinh: isNu ? 'nu' : 'nam',
        loai: isNu ? 'Con dâu' : 'Con rể',
        sub: `${isNu ? 'Vợ' : 'Chồng'} của ${c.FullName}`,
        dead: sp.DeathYear != null,
      });
    }
    this.inLaws = out;
  }

  // Payload detail chỉ có tên cha/mẹ, không có năm mất — lấy bù từ cây
  private enrichParentsDead(t: TreeData): void {
    const map = this.byId(t);
    for (const p of this.parents) {
      p.ngayMat = map.get(Number(p.id))?.DeathYear != null
        ? String(map.get(Number(p.id))!.DeathYear)
        : undefined;
    }
  }

  // Duyệt từ người đang xem xuống từng đời; tại mỗi đời, nhóm thành viên
  // theo cha/mẹ TRỰC TIẾP của từng người để nhãn nhánh "con của X" khớp
  // với thế hệ đang hiển thị (đời 3: con của con người xem → cháu; đời 4:
  // con của cháu → chắt; đời 5 likewise)
  private computeDesc(t: TreeData): void {
    const map = this.byId(t);
    const kidsOf = (id: number): TreeMember[] =>
      t.members.filter(m => m.FatherId === id || m.MotherId === id);
    const byBirth = (a: TreeMember, b: TreeMember): number =>
      (a.BirthYear ?? 9999) - (b.BirthYear ?? 9999) || a.FullName.localeCompare(b.FullName);
    const capOf = (lv: number, m: TreeMember): string => {
      const loai = lv === 2 ? 'Cháu' : lv === 3 ? 'Chắt' : 'Chít';
      return `${loai} ${m.Gender === 'Nữ' ? 'gái' : 'trai'}${m.BirthYear != null ? ` · sinh ${m.BirthYear}` : ''}`;
    };
    const branches = new Map<number, DescBranch[]>();
    const counts: Record<number, number> = { 2: 0, 3: 0, 4: 0 };
    const personId = Number(this.person?.id);
    let frontier = kidsOf(personId).sort(byBirth); // đời 1 so với người đang xem
    for (const lv of [2, 3, 4]) {
      const next: TreeMember[] = [];
      for (const m of frontier) next.push(...kidsOf(m.MemberId));
      frontier = next.sort(byBirth);
      counts[lv] = frontier.length;
      const byParent = new Map<number, DescBranch>();
      for (const m of frontier) {
        const pid = m.FatherId ?? m.MotherId;
        if (pid == null) continue;
        let br = byParent.get(pid);
        if (!br) {
          br = { childId: pid, childName: map.get(pid)?.FullName ?? 'Chưa rõ cha mẹ', members: [] };
          byParent.set(pid, br);
        }
        br.members.push({
          id: String(m.MemberId),
          ten: m.FullName,
          gioiTinh: m.Gender === 'Nữ' ? 'nu' : 'nam',
          cap: capOf(lv, m),
          dead: m.DeathYear != null,
        });
      }
      // Nhánh sắp theo năm sinh của cha/mẹ trực tiếp
      branches.set(
        lv,
        [...byParent.values()].sort((a, b) => {
          const ya = map.get(a.childId)?.BirthYear ?? 9999;
          const yb = map.get(b.childId)?.BirthYear ?? 9999;
          return ya - yb || a.childName.localeCompare(b.childName);
        })
      );
    }
    this.descBranches = branches;
    this.descCounts = counts;
  }

  // ---- Quy tắc hiển thị ----
  private get birthYear(): number | null {
    return this.person?.ngaySinh ? Number(this.person.ngaySinh.slice(0, 4)) : null;
  }

  get activeSpouseCount(): number {
    return this.spouses.filter(s => s.status === this.ACTIVE).length;
  }

  // Đủ 20 tuổi (chưa biết năm sinh thì không chặn), và còn chỗ (tối đa 2 vợ/chồng đang kết hôn)
  get isAdult(): boolean {
    return this.age === null || this.age >= this.MIN_MARRIAGE_AGE;
  }

  get canAddSpouse(): boolean {
    return this.canEdit && this.isAdult && this.activeSpouseCount < this.MAX_ACTIVE_SPOUSES;
  }

  // Chỉ có vợ/chồng mới thêm con (để biết con của bố nào, mẹ nào)
  get canAddChild(): boolean {
    return this.canEdit && this.spouses.length > 0;
  }

  // ---- Dữ liệu cây dùng cho các hộp thoại ----
  private withTree(cb: (t: TreeData) => void): void {
    this.members.getTree().subscribe({
      next: (t) => {
        this.tree = t;
        cb(t);
      },
      error: (e) => this.toast.fromError(e, 'Không tải được danh sách thành viên'),
    });
  }

  private byId(t: TreeData): Map<number, TreeMember> {
    return new Map(t.members.map(m => [m.MemberId, m]));
  }

  private descendantsOf(t: TreeData, rootId: number): Set<number> {
    const out = new Set<number>();
    const stack = [rootId];
    while (stack.length) {
      const cur = stack.pop()!;
      for (const m of t.members) {
        if ((m.FatherId === cur || m.MotherId === cur) && !out.has(m.MemberId)) {
          out.add(m.MemberId);
          stack.push(m.MemberId);
        }
      }
    }
    return out;
  }

  private ancestorsOf(t: TreeData, rootId: number): Set<number> {
    const map = this.byId(t);
    const out = new Set<number>();
    const stack = [rootId];
    while (stack.length) {
      const m = map.get(stack.pop()!);
      for (const pid of [m?.FatherId, m?.MotherId]) {
        if (pid != null && !out.has(pid)) {
          out.add(pid);
          stack.push(pid);
        }
      }
    }
    return out;
  }

  private option(m: TreeMember, byId: Map<number, TreeMember>): PickerOption {
    const names = [m.FatherId, m.MotherId]
      .map(id => (id != null ? byId.get(id)?.FullName : undefined))
      .filter(Boolean) as string[];
    const parents = names.length ? `Con của ${names.join(' & ')}` : 'Chưa rõ cha mẹ';
    const year = m.BirthYear ? ` (${m.BirthYear})` : '';
    return {
      id: m.MemberId,
      title: `${m.FullName}${year}`,
      sub: `Đời ${m.Generation ?? '?'} · ${parents}`,
      search: normalizeText(`${m.FullName} ${names.join(' ')}`),
    };
  }

  private sortMembers(list: TreeMember[]): TreeMember[] {
    return list.sort((a, b) => (a.Generation ?? 0) - (b.Generation ?? 0) || a.FullName.localeCompare(b.FullName));
  }

  private activeSpousesInTree(t: TreeData, id: number): number[] {
    return t.marriages
      .filter(x => x.Status === this.ACTIVE && (x.PersonAId === id || x.PersonBId === id))
      .map(x => (x.PersonAId === id ? x.PersonBId : x.PersonAId));
  }

  // ---- Ghi nhận hôn nhân ----
  openMarriageForm(): void {
    const selfId = Number(this.person?.id);
    const existing = new Set(this.spouses.map(s => Number(s.id)));
    const year = new Date().getFullYear();
    this.withTree((t) => {
      const map = this.byId(t);
      const self = map.get(selfId);
      const list = t.members.filter(m => {
        if (m.MemberId === selfId || existing.has(m.MemberId)) return false;
        if (m.Gender === (self?.Gender ?? '')) return false; // vợ chồng khác giới
        if (m.BirthYear != null && year - m.BirthYear < this.MIN_MARRIAGE_AGE) return false;
        if (this.activeSpousesInTree(t, m.MemberId).length >= this.MAX_ACTIVE_SPOUSES) return false;
        // Không phải cha mẹ/con/anh chị em ruột
        if (m.FatherId === selfId || m.MotherId === selfId) return false;
        if (m.MemberId === this.fatherId || m.MemberId === this.motherId) return false;
        if ((this.fatherId != null && m.FatherId === this.fatherId) || (this.motherId != null && m.MotherId === this.motherId)) return false;
        return true;
      });
      this.spouseOptions = this.sortMembers(list).map(m => this.option(m, map));
      this.marriageBId = null;
      this.marriageDate = null;
      this.marriageStatus = this.ACTIVE;
      this.marriageNote = '';
      this.dialog = 'marriage';
    });
  }

  closeDialog(): void {
    this.dialog = null;
  }

  // Vợ/chồng chưa có trong gia phả (con dâu, con rể…): tạo mới rồi tự ghi nhận hôn nhân
  createNewSpouse(): void {
    if (!this.person) return;
    this.dialog = null;
    this.router.navigate(['/person', 'new'], { queryParams: { spouseId: this.person.id } });
  }

  saveMarriage(): void {
    if (!this.marriageBId) {
      this.toast.error('Chọn người kết hôn');
      return;
    }
    this.marriage
      .create({
        PersonAId: Number(this.person?.id),
        PersonBId: this.marriageBId,
        MarriageDate: this.fmtDate(this.marriageDate),
        Status: this.marriageStatus,
        Note: this.marriageNote.trim() || null,
        CreatedBy: Number(this.auth.getCurrentUser()?.id) || null,
      })
      .subscribe({
        next: () => {
          this.toast.success('Đã ghi nhận hôn nhân');
          this.dialog = null;
          this.load();
        },
        error: (e) => this.toast.fromError(e, 'Không ghi nhận được hôn nhân'),
      });
  }

  // ---- Thêm con (chọn người có sẵn, hoặc tạo mới) ----
  openChildForm(): void {
    this.withTree(() => {
      this.childOtherParentId = this.spouses.length ? Number(this.spouses[0].id) : null;
      this.childId = null;
      this.rebuildChildOptions();
      this.dialog = 'child';
    });
  }

  onOtherParentChange(): void {
    this.childId = null;
    this.rebuildChildOptions();
  }

  private rebuildChildOptions(): void {
    const t = this.tree;
    if (!t || !this.person) return;
    const selfId = Number(this.person.id);
    const isFather = this.person.gioiTinh === 'nam';
    const map = this.byId(t);
    const spouseIds = new Set(this.spouses.map(s => Number(s.id)));
    const ancestors = this.ancestorsOf(t, selfId);
    const myYear = this.birthYear;
    const list = t.members.filter(m => {
      if (m.MemberId === selfId || spouseIds.has(m.MemberId) || ancestors.has(m.MemberId)) return false;
      if (m.FatherId === selfId || m.MotherId === selfId) return false; // đã là con
      // Ô cha/mẹ phía mình phải còn trống; ô còn lại phải trống hoặc đúng vợ/chồng đã chọn
      const mine = isFather ? m.FatherId : m.MotherId;
      const other = isFather ? m.MotherId : m.FatherId;
      if (mine != null) return false;
      if (other != null && other !== this.childOtherParentId) return false;
      if (myYear != null && m.BirthYear != null && m.BirthYear - myYear < this.MIN_PARENT_GAP) return false;
      return true;
    });
    this.childOptions = this.sortMembers(list).map(m => this.option(m, map));
  }

  createNewChild(): void {
    this.dialog = null;
    this.addChild(this.childOtherParentId != null ? String(this.childOtherParentId) : undefined);
  }

  saveChild(): void {
    if (!this.childId) {
      this.toast.error('Chọn người con');
      return;
    }
    const isFather = this.person?.gioiTinh === 'nam';
    const self = Number(this.person?.id);
    this.members
      .setParents(this.childId, {
        FatherId: isFather ? self : this.childOtherParentId,
        MotherId: isFather ? this.childOtherParentId : self,
        UpdatedBy: Number(this.auth.getCurrentUser()?.id) || null,
      })
      .subscribe({
        next: () => {
          this.toast.success('Đã thêm con');
          this.dialog = null;
          this.load();
        },
        error: (e) => this.toast.fromError(e, 'Không thêm được con'),
      });
  }

  // ---- Cha mẹ ----
  openParentsForm(): void {
    const selfId = Number(this.person?.id);
    this.withTree((t) => {
      const map = this.byId(t);
      const desc = this.descendantsOf(t, selfId);
      const myYear = this.birthYear;
      const ok = (m: TreeMember): boolean => {
        if (m.MemberId === selfId || desc.has(m.MemberId)) return false;
        if (myYear != null && m.BirthYear != null && myYear - m.BirthYear < this.MIN_PARENT_GAP) return false;
        return true;
      };
      this.fatherOptions = this.sortMembers(t.members.filter(m => m.Gender !== 'Nữ' && ok(m))).map(m => this.option(m, map));
      this.motherOptions = this.sortMembers(t.members.filter(m => m.Gender === 'Nữ' && ok(m))).map(m => this.option(m, map));
      this.editFatherId = this.fatherId;
      this.editMotherId = this.motherId;
      this.dialog = 'parents';
    });
  }

  // Chọn cha mà mẹ chưa chọn (hoặc ngược lại) => gợi ý luôn vợ/chồng đang kết hôn của người đó
  onParentPicked(which: 'father' | 'mother', id: number | null): void {
    if (which === 'father') this.editFatherId = id;
    else this.editMotherId = id;
    const t = this.tree;
    if (!t || id == null) return;
    const map = this.byId(t);
    const wantGender = which === 'father' ? 'Nữ' : 'Nam';
    const others = this.activeSpousesInTree(t, id).filter(x => map.get(x)?.Gender === wantGender);
    if (others.length === 1) {
      if (which === 'father' && this.editMotherId == null && this.motherOptions.some(o => o.id === others[0])) this.editMotherId = others[0];
      if (which === 'mother' && this.editFatherId == null && this.fatherOptions.some(o => o.id === others[0])) this.editFatherId = others[0];
    }
  }

  saveParents(): void {
    if (!this.editFatherId && !this.editMotherId) {
      this.toast.error('Chọn ít nhất cha hoặc mẹ');
      return;
    }
    this.members
      .setParents(Number(this.person?.id), {
        FatherId: this.editFatherId,
        MotherId: this.editMotherId,
        UpdatedBy: Number(this.auth.getCurrentUser()?.id) || null,
      })
      .subscribe({
        next: () => {
          this.toast.success('Đã cập nhật cha mẹ');
          this.dialog = null;
          this.load();
        },
        error: (e) => this.toast.fromError(e, 'Không cập nhật được cha mẹ'),
      });
  }

  // Tạo người con mới: người đang xem là cha/mẹ, người còn lại là vợ/chồng (nếu có)
  addChild(spouseId?: string): void {
    if (!this.person) return;
    const sid = spouseId ?? (this.spouses.length === 1 ? this.spouses[0].id : undefined);
    const key = this.person.gioiTinh === 'nam' ? 'fatherId' : 'motherId';
    const other = this.person.gioiTinh === 'nam' ? 'motherId' : 'fatherId';
    const queryParams: Record<string, string> = { [key]: this.person.id };
    if (sid) queryParams[other] = sid;
    this.router.navigate(['/person', 'new'], { queryParams });
  }

  removeMarriage(s: SpouseView): void {
    this.confirm
      .confirm({
        title: 'Xoá hôn nhân',
        message: `Xoá hôn nhân của "${s.ten}"?`,
        confirmLabel: 'Xoá',
        danger: true
      })
      .subscribe((ok) => {
        if (!ok) return;
        this.marriage.remove(s.marriageId!).subscribe({
          next: () => {
            this.toast.success('Đã xoá hôn nhân');
            this.load();
          },
          error: (e) => this.toast.fromError(e, 'Không xoá được hôn nhân'),
        });
      });
  }

  private fmtDate(d: Date | null): string | null {
    if (!d) return null;
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  }

  private calcAge(p: Person): number | null {
    if (!p.ngaySinh) return null;
    const b = new Date(p.ngaySinh);
    const end = p.ngayMat ? new Date(p.ngayMat) : new Date();
    let a = end.getFullYear() - b.getFullYear();
    const m = end.getMonth() - b.getMonth();
    if (m < 0 || (m === 0 && end.getDate() < b.getDate())) a--;
    return a >= 0 ? a : null;
  }

  delete(): void {
    if (!this.person) return;
    const doDelete = (): void => {
      this.members.removeMember(this.person!.id, Number(this.auth.getCurrentUser()?.id) || null).subscribe({
        next: () => {
          this.toast.success('Đã xoá');
          this.router.navigate(['/family-tree']);
        },
        error: (e) => this.toast.fromError(e, 'Không xoá được'),
      });
    };
    if (this.children.length > 0) {
      this.confirm
        .confirm({
          title: 'Xoá thành viên',
          message: `Người này có ${this.children.length} con. Tiếp tục?`,
          confirmLabel: 'Tiếp tục',
          danger: true
        })
        .subscribe((ok) => {
          if (ok) doDelete();
        });
    } else {
      doDelete();
    }
  }
}

export interface SpouseView {
  id: string;
  ten: string;
  gioiTinh: 'nam' | 'nu';
  marriageId: number | null;
  status: string | null;
  dead: boolean;
}

export interface InLawView {
  id: string;
  ten: string;
  gioiTinh: 'nam' | 'nu';
  loai: string; // 'Con dâu' | 'Con rể'
  sub: string; // 'Vợ của X' | 'Chồng của X'
  dead: boolean;
}
export interface DescBranch {
  childId: number;
  childName: string;
  members: DescRow[];
}
export interface DescRow {
  id: string;
  ten: string;
  gioiTinh: 'nam' | 'nu';
  cap: string; // 'Cháu gái · sinh 1995'…
  dead: boolean;
}
export interface SpouseCandidate {
  id: number;
  ten: string;
  doi: string;
  parents: string;
  label: string;
  search: string;
}
