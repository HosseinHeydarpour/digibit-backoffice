// src/app/features/banners/banners.routes.ts
//
// The banners module's routes, owned by the module (BO-L01). The route needs
// `content.view`, the string the sidebar item already carries.

import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';
import { unsavedChangesGuard } from '@core/guards/unsaved-changes.guard';

import { BannersPage } from './banners-page/banners-page';

export const BANNERS_ROUTES: Routes = [
  {
    path: '',
    component: BannersPage,
    title: 'چیدمان سایت',
    canActivate: [permissionGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'چیدمان سایت',
      breadcrumb: 'چیدمان سایت',
      permission: 'content.view',
    },
  },
];
