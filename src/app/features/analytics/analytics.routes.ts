import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';

import { AnalyticsPage } from './analytics-page/analytics-page';

/** Website analytics overview; the server also requires the `analytics` feature. */
export const ANALYTICS_ROUTES: Routes = [
  {
    path: '',
    component: AnalyticsPage,
    title: 'آمار بازدید',
    canActivate: [permissionGuard],
    data: {
      title: 'آمار بازدید',
      breadcrumb: 'آمار بازدید',
      permission: 'reports.view',
    },
  },
];
