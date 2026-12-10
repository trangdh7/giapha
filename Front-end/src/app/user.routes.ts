import { Routes } from '@angular/router';
import { featureGuard } from './core/guards/feature.guard';

// Route của người dùng thường — được gắn dưới authGuard trong app.routes.ts
export const userRoutes: Routes = [
  {
    path: 'home',
    loadComponent: () => import('./pages/home/home.component').then(c => c.HomeComponent)
  },
  {
    path: 'family-tree',
    loadComponent: () => import('./pages/family-tree/family-tree.component').then(c => c.FamilyTreeComponent)
  },
  {
    path: 'person/new',
    canActivate: [featureGuard],
    data: { feature: 'user_add_member' },
    loadComponent: () => import('./pages/person/person-form/person-form.component').then(c => c.PersonFormComponent)
  },
  {
    path: 'person/detail/:id',
    loadComponent: () => import('./pages/person/person-detail/person-detail.component').then(c => c.PersonDetailComponent)
  },
  {
    path: 'person/detail/:id/edit',
    canActivate: [featureGuard],
    data: { feature: 'user_edit_member' },
    loadComponent: () => import('./pages/person/person-form/person-form.component').then(c => c.PersonFormComponent)
  },
  {
    path: 'search',
    loadComponent: () => import('./pages/search/search.component').then(c => c.SearchComponent)
  }
];