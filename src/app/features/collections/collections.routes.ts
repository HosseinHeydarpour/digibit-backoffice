// src/app/features/collections/collections.routes.ts
//
// The collections module owns its routes (BO-CL-02). Reading needs
// `content.view`, the same grant the sidebar item carries; writes are gated
// inside the page on `content.manage`.

import type { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';

import { CollectionList } from './collection-list/collection-list';

export const COLLECTIONS_ROUTES: Routes = [
  {
    path: '',
    component: CollectionList,
    title: 'کالکشن‌ها',
    canActivate: [permissionGuard],
    data: {
      title: 'کالکشن‌ها',
      breadcrumb: 'کالکشن‌ها',
      permission: 'content.view',
    },
  },
];
