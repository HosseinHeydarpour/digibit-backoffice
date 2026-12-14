import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';

import { FaqList } from './faq-list/faq-list';

/** FAQ CMS (UI-006). Viewing needs `content.view`; writes check `content.manage`. */
export const FAQ_ROUTES: Routes = [
  {
    path: '',
    component: FaqList,
    title: 'سوالات متداول',
    canActivate: [permissionGuard],
    data: {
      title: 'سوالات متداول',
      breadcrumb: 'سوالات متداول',
      permission: 'content.view',
    },
  },
];
