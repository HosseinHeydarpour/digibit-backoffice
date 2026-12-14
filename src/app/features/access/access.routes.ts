import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';

import { AccessPage } from './access-page/access-page';

/** Admin accounts and roles (UI-007). Every API call needs `admins.manage`. */
export const ACCESS_ROUTES: Routes = [
  {
    path: '',
    component: AccessPage,
    title: 'ادمین‌ها و نقش‌ها',
    canActivate: [permissionGuard],
    data: {
      title: 'ادمین‌ها و نقش‌ها',
      breadcrumb: 'ادمین‌ها و نقش‌ها',
      permission: 'admins.manage',
    },
  },
];
