// src/app/features/footer/footer.routes.ts
//
// Menu management route. Viewing needs content.view; saving needs
// content.manage. Leaving with unsaved edits asks first.

import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';
import { unsavedChangesGuard } from '@core/guards/unsaved-changes.guard';

import { FooterPage } from './footer-page/footer-page';

export const FOOTER_ROUTES: Routes = [
  {
    path: '',
    component: FooterPage,
    title: 'مدیریت منوها',
    canActivate: [permissionGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'مدیریت منوها',
      breadcrumb: 'مدیریت منوها',
      permission: 'content.view',
    },
  },
];
