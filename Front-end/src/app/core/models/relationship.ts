export type RelationshipType = 'voChong' | 'chaCon' | 'meCon' | 'anhEm';

export interface Relationship {
  id: string;
  personA: string;
  personB: string;
  loai: RelationshipType;
}
