import { Routes } from '@angular/router';

// Route module Admin — nạp trễ dưới /admin, adminGuard gắn 1 lần ở app.routes.ts
export const adminRoutes: Routes = [
  { path: '', redirectTo: 'users', pathMatch: 'full' },
  {
    path: 'users',
    loadComponent: () => import('./pages/admin/users/users.component').then(c => c.UsersComponent)
  },
  {
    path: 'approval',
    loadComponent: () => import('./pages/admin/approval/approval.component').then(c => c.ApprovalComponent)
  },
  {
    path: 'import',
    loadComponent: () => import('./pages/admin/import/import.component').then(c => c.ImportComponent)
  },
  {
    path: 'settings',
    loadComponent: () => import('./pages/admin/settings/settings.component').then(c => c.SettingsComponent)
  }
];