import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';

import { SystemStatus } from './system-status/system-status';

/** System observability (UI-013, UI-014). The API gates every call on admins.manage. */
export const SYSTEM_ROUTES: Routes = [
  {
    path: '',
    component: SystemStatus,
    title: 'سیستم',
    canActivate: [permissionGuard],
    data: {
      title: 'سیستم',
      breadcrumb: 'سیستم',
      permission: 'admins.manage',
    },
  },
];
