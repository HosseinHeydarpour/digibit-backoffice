// src/app/features/promotions/promotions.routes.ts
//
// The promotions module owns its route (BO-PR-02). Reading needs
// `content.view`; writes are gated inside the page on `content.manage`.

import type { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';

import { PromotionList } from './promotion-list/promotion-list';

export const PROMOTIONS_ROUTES: Routes = [
  {
    path: '',
    component: PromotionList,
    title: 'تخفیف‌های خودکار',
    canActivate: [permissionGuard],
    data: {
      title: 'تخفیف‌های خودکار',
      breadcrumb: 'تخفیف‌های خودکار',
      permission: 'content.view',
    },
  },
];
