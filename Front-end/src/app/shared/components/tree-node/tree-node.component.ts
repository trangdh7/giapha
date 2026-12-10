import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Person } from '../../../core/models/person';

export interface FamilyNode {
  person: Person;
  spouse?: Person;
  children: FamilyNode[];
  collapsed: boolean;
}

@Component({
  selector: 'app-node',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './tree-node.component.html',
  styleUrl: './tree-node.component.css'
})
export class TreeNodeComponent {
  @Input() node!: FamilyNode;

  yrs(p: Person): string {
    const b = p.ngaySinh ? p.ngaySinh.split('-')[0] : '?';
    const d = p.ngayMat ? p.ngayMat.split('-')[0] : 'nay';
    return `${b} – ${d}`;
  }

  // Nam = xanh nước biển, nữ = đỏ
  av(p: Person): string {
    return p.gioiTinh === 'nam' ? '#64a9d4' : '#921f1f';
  }
}