import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MemberService, TreeData, TreeMember } from '../../core/services/member.service';
import { ToastService } from '../../core/services/toast.service';
import { FeatureService } from '../../core/services/feature.service';
import { AuthService } from '../../core/services/auth.service';
import { Person } from '../../core/models/person';
import { TreeNodeComponent, FamilyNode } from '../../shared/components/tree-node/tree-node.component';

@Component({
  selector: 'app-family-tree',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TreeNodeComponent],
  templateUrl: './family-tree.component.html',
  styleUrl: './family-tree.component.css'
})
export class FamilyTreeComponent implements OnInit {
  roots: FamilyNode[] = [];
  displayRoots: FamilyNode[] = [];
  q = '';
  canAdd = false;

  private raw = new Map<number, TreeMember>();
  private byId = new Map<string, Person>();
  private spouseOf = new Map<number, number>();

  constructor(
    private members: MemberService,
    private featureService: FeatureService,
    private auth: AuthService,
    private toast: ToastService
  ) {}

  ngOnInit(): void {
    this.featureService.flags$.subscribe(() => {
      this.canAdd = this.auth.isAdmin() || this.featureService.isFeatureEnabled('user_add_member');
    });
    this.members.getTree(Number(this.auth.getCurrentUser()?.id) || null).subscribe({
      next: (data) => this.build(data),
      error: (e) => this.toast.fromError(e, 'Không tải được cây gia phả'),
    });
  }

  private build(data: TreeData): void {
    this.raw.clear();
    this.byId.clear();
    this.spouseOf.clear();
    data.members.forEach(m => {
      this.raw.set(m.MemberId, m);
      this.byId.set(String(m.MemberId), this.toPerson(m));
    });
    data.marriages.forEach(m => {
      this.spouseOf.set(m.PersonAId, m.PersonBId);
      this.spouseOf.set(m.PersonBId, m.PersonAId);
    });
    this.roots = this.buildRoots();
    this.refresh();
  }

  // Lọc cây theo ô tìm kiếm: giữ nhánh có người/vợ chồng khớp tên, mở rộng để thấy kết quả
  refresh(): void {
    const term = this.q.trim().toLowerCase();
    if (!term) {
      this.displayRoots = this.roots;
      return;
    }
    const match = (p?: Person) => !!p && p.ten.toLowerCase().includes(term);
    const prune = (n: FamilyNode): FamilyNode | null => {
      if (match(n.person) || match(n.spouse)) return { ...n, collapsed: false };
      const children = n.children.map(prune).filter((c): c is FamilyNode => !!c);
      if (children.length > 0) return { ...n, children, collapsed: false };
      return null;
    };
    this.displayRoots = this.roots.map(prune).filter((r): r is FamilyNode => !!r);
  }

  // Adapter: Members row => Person view model cho tree-node component
  private toPerson(m: TreeMember): Person {
    return {
      id: String(m.MemberId),
      ten: m.FullName,
      gioiTinh: m.Gender === 'Nữ' ? 'nu' : 'nam',
      doi: m.Generation ?? 1,
      ngaySinh: m.BirthYear != null ? `${m.BirthYear}-01-01` : undefined,
      ngayMat: m.DeathYear != null ? `${m.DeathYear}-01-01` : undefined,
      trangThai: m.ApprovalStatus === 'choDuyet' ? 'choDuyet' : 'daDuyet',
    };
  }

  // Gốc = người chưa có cha mẹ trong dữ liệu; ghép với vợ/chồng thành một cặp
  private buildRoots(): FamilyNode[] {
    const used = new Set<string>();
    const roots: FamilyNode[] = [];
    [...this.raw.values()]
      .sort((a, b) => (a.Generation ?? 0) - (b.Generation ?? 0) || a.MemberId - b.MemberId)
      .forEach(m => {
        const id = String(m.MemberId);
        if (used.has(id) || this.hasParents(m.MemberId)) return;
        used.add(id);
        roots.push(this.makeNode(m.MemberId, used));
      });
    return roots;
  }

  private hasParents(id: number): boolean {
    const m = this.raw.get(id);
    return !!(m && (m.FatherId != null || m.MotherId != null));
  }

  private childrenOf(id: number): Person[] {
    return [...this.raw.values()]
      .filter(m => m.FatherId === id || m.MotherId === id)
      .map(m => this.byId.get(String(m.MemberId))!);
  }

  private makeNode(id: number, used: Set<string>): FamilyNode {
    used.add(String(id));
    const spId = this.spouseOf.get(id);
    const spouse = spId != null ? this.byId.get(String(spId)) : undefined;
    if (spouse) used.add(spouse.id);

    const node: FamilyNode = { person: this.byId.get(String(id))!, spouse, children: [], collapsed: false };

    // Con = hợp con của cả hai vợ chồng, khử trùng theo id
    const kids = new Map<string, Person>();
    this.childrenOf(id).forEach(c => kids.set(c.id, c));
    if (spouse) this.childrenOf(Number(spouse.id)).forEach(c => kids.set(c.id, c));

    [...kids.values()]
      .filter(c => !used.has(c.id))
      .sort((a, b) => a.doi - b.doi)
      .forEach(c => node.children.push(this.makeNode(Number(c.id), used)));

    return node;
  }

  expandAll(): void {
    this.walk(this.roots, n => (n.collapsed = false));
  }

  collapseAll(): void {
    this.roots.forEach(r => this.walk(r.children, n => (n.collapsed = true)));
  }

  private walk(nodes: FamilyNode[], fn: (n: FamilyNode) => void): void {
    nodes.forEach(n => {
      fn(n);
      this.walk(n.children, fn);
    });
  }
}