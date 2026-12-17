// src/app/features/footer/footer.routes.ts
//
// The footer editor route. Viewing needs content.view; saving needs
// content.manage. Leaving with unsaved edits asks first.

import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';
import { unsavedChangesGuard } from '@core/guards/unsaved-changes.guard';

import { FooterPage } from './footer-page/footer-page';

export const FOOTER_ROUTES: Routes = [
  {
    path: '',
    component: FooterPage,
    title: 'فوتر',
    canActivate: [permissionGuard],
    canDeactivate: [unsavedChangesGuard],
    data: {
      title: 'فوتر',
      breadcrumb: 'فوتر',
      permission: 'content.view',
    },
  },
];
