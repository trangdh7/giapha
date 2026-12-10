export type UserRole = 'admin' | 'user';

export interface User {
  id: string;
  username: string;
  hoTen: string;
  role: UserRole;
  isActive: boolean;
}