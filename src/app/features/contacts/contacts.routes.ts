import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';

import { ContactsList } from './contacts-list/contacts-list';

/** Contact inbox (UI-009); the server gates every route on `contacts.manage`. */
export const CONTACTS_ROUTES: Routes = [
  {
    path: '',
    component: ContactsList,
    title: 'پیام‌های تماس',
    canActivate: [permissionGuard],
    data: {
      title: 'پیام‌های تماس',
      breadcrumb: 'پیام‌های تماس',
      permission: 'contacts.manage',
    },
  },
];
