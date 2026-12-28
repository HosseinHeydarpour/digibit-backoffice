import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';

import { SessionDetail } from './session-detail/session-detail';
import { sessionDetailResolver } from './session-detail/session-detail.resolver';
import { TrafficPage } from './traffic-page/traffic-page';

/** The permission that guards both traffic routes, matching the sidebar item. */
const TRAFFIC_PERMISSION = 'reports.view';

/** First-party visitor list and session detail; no server feature flag required. */
export const TRAFFIC_ROUTES: Routes = [
  {
    path: '',
    component: TrafficPage,
    title: 'بازدیدکنندگان',
    canActivate: [permissionGuard],
    data: {
      title: 'بازدیدکنندگان',
      breadcrumb: 'بازدیدکنندگان',
      permission: TRAFFIC_PERMISSION,
    },
  },
  {
    path: ':id',
    component: SessionDetail,
    title: 'جزئیات بازدیدکننده',
    canActivate: [permissionGuard],
    runGuardsAndResolvers: 'always',
    resolve: { detail: sessionDetailResolver },
    data: {
      title: 'جزئیات بازدیدکننده',
      breadcrumb: 'جزئیات بازدیدکننده',
      permission: TRAFFIC_PERMISSION,
    },
  },
];
