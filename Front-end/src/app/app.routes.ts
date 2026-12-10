import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { adminGuard } from './core/guards/admin.guard';
import { userRoutes } from './user.routes';

export const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login.component').then(c => c.LoginComponent)
  },
  {
    // Mọi trang cần đăng nhập
    path: '',
    canActivate: [authGuard],
    children: [
      // Người dùng thường
      ...userRoutes,
      // Module admin — adminGuard chỉ cần gắn 1 lần ở đây
      {
        path: 'admin',
        canActivate: [adminGuard],
        loadChildren: () => import('./admin.routes').then(m => m.adminRoutes)
      }
    ]
  },
  { path: '**', redirectTo: 'home' }
];