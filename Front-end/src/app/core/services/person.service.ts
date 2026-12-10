import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { Person } from '../models/person';
import { Relationship } from '../models/relationship';
import { StorageService } from './storage.service';
import { generateSampleData, generateTestData } from './sample-data';

const PERSONS_KEY = 'giapha_persons';
const RELATIONS_KEY = 'giapha_relationships';

@Injectable({ providedIn: 'root' })
export class PersonService {
  private personsSubject = new BehaviorSubject<Person[]>(this.loadPersons());
  private relationsSubject = new BehaviorSubject<Relationship[]>(this.loadRelations());
  persons$: Observable<Person[]> = this.personsSubject.asObservable();
  relations$: Observable<Relationship[]> = this.relationsSubject.asObservable();

  constructor(private storage: StorageService) {
    this.seedIfEmpty();
  }

  seedIfEmpty(): void {
    if (this.personsSubject.value.length === 0) {
      const data = generateSampleData(this.storage);
      this.savePersons(data.persons);
      this.saveRelations(data.relationships);
    }
  }

  private loadPersons(): Person[] {
    return this.storage.get<Person[]>(PERSONS_KEY) || [];
  }

  private loadRelations(): Relationship[] {
    return this.storage.get<Relationship[]>(RELATIONS_KEY) || [];
  }

  private savePersons(persons: Person[]): void {
    this.storage.set(PERSONS_KEY, persons);
    this.personsSubject.next(persons);
  }

  private saveRelations(relations: Relationship[]): void {
    this.storage.set(RELATIONS_KEY, relations);
    this.relationsSubject.next(relations);
  }

  getPersons(): Person[] {
    return this.personsSubject.value;
  }

  getPerson(id: string): Person | undefined {
    return this.getPersons().find(p => p.id === id);
  }

  getVisiblePersons(): Person[] {
    return this.getPersons().filter(p => p.trangThai !== 'choDuyet');
  }

  getPendingPersons(): Person[] {
    return this.getPersons().filter(p => p.trangThai === 'choDuyet');
  }

  approvePerson(id: string): void {
    this.updatePerson(id, { trangThai: 'daDuyet' });
  }

  // Nạp batch dữ liệu test; bỏ qua người trùng tên để gọi nhiều lần không nhân bản
  seedTestData(): number {
    const { persons, relationships } = generateTestData(this.storage);
    const existing = this.getPersons();
    const names = new Set(existing.map(p => p.ten));
    const fresh = persons.filter(p => !names.has(p.ten));
    if (fresh.length === 0) return 0;
    const freshIds = new Set(fresh.map(p => p.id));
    const freshRels = relationships.filter(
      r => freshIds.has(r.personA) && freshIds.has(r.personB)
    );
    this.savePersons([...existing, ...fresh]);
    this.saveRelations([...this.getRelations(), ...freshRels]);
    return fresh.length;
  }

  getRelations(): Relationship[] {
    return this.relationsSubject.value;
  }

  addPerson(person: Omit<Person, 'id'>): Person {
    const newPerson: Person = { ...person, id: this.storage.generateId() };
    const persons = [...this.getPersons(), newPerson];
    this.savePersons(persons);
    return newPerson;
  }

  updatePerson(id: string, updates: Partial<Person>): void {
    const persons = this.getPersons().map(p =>
      p.id === id ? { ...p, ...updates } : p
    );
    this.savePersons(persons);
  }

  deletePerson(id: string): void {
    const persons = this.getPersons().filter(p => p.id !== id);
    const relations = this.getRelations().filter(
      r => r.personA !== id && r.personB !== id
    );
    this.savePersons(persons);
    this.saveRelations(relations);
  }

  addRelationship(rel: Omit<Relationship, 'id'>): Relationship {
    const newRel: Relationship = { ...rel, id: this.storage.generateId() };
    const relations = [...this.getRelations(), newRel];
    this.saveRelations(relations);
    return newRel;
  }

  deleteRelationship(id: string): void {
    const relations = this.getRelations().filter(r => r.id !== id);
    this.saveRelations(relations);
  }

  getChildren(parentId: string): Person[] {
    const relations = this.getRelations();
    const childIds = relations
      .filter(r => (r.loai === 'chaCon' || r.loai === 'meCon') && r.personA === parentId)
      .map(r => r.personB);
    return this.getPersons().filter(p => childIds.includes(p.id));
  }

  getSpouse(personId: string): Person | undefined {
    const rel = this.getRelations().find(
      r => r.loai === 'voChong' && (r.personA === personId || r.personB === personId)
    );
    if (!rel) return undefined;
    const spouseId = rel.personA === personId ? rel.personB : rel.personA;
    return this.getPerson(spouseId);
  }

  getParents(personId: string): Person[] {
    const relations = this.getRelations();
    const parentIds = relations
      .filter(r => (r.loai === 'chaCon' || r.loai === 'meCon') && r.personB === personId)
      .map(r => r.personA);
    return this.getPersons().filter(p => parentIds.includes(p.id));
  }

  getTreeByGeneration(): Map<number, Person[]> {
    const persons = this.getVisiblePersons();
    const map = new Map<number, Person[]>();
    persons.forEach(p => {
      const list = map.get(p.doi) || [];
      list.push(p);
      map.set(p.doi, list);
    });
    return new Map([...map.entries()].sort((a, b) => a[0] - b[0]));
  }

  searchByTen(query: string): Person[] {
    const q = query.toLowerCase();
    return this.getVisiblePersons().filter(p => p.ten.toLowerCase().includes(q));
  }

  importData(persons: Person[], relations: Relationship[]): void {
    this.savePersons(persons);
    this.saveRelations(relations);
  }

  exportData(): { persons: Person[]; relations: Relationship[] } {
    return { persons: this.getPersons(), relations: this.getRelations() };
  }
}
