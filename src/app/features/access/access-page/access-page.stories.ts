import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { NEVER, of } from 'rxjs';

import type { AdminRole, AdminUser } from '../models/access.model';
import { AccessService } from '../services/access.service';

import { AccessPage } from './access-page';

const USERS: readonly AdminUser[] = [
  {
    id: 'u1',
    fullName: 'حسین حیدرپور',
    email: 'owner@example.com',
    isActive: true,
    adminRoleId: null,
    permissions: ['*'],
  },
  {
    id: 'u2',
    fullName: 'مریم حسینی',
    email: 'maryam@example.com',
    isActive: true,
    adminRoleId: 'r1',
    permissions: ['tickets.manage'],
  },
  {
    id: 'u3',
    fullName: 'رضا کریمی',
    email: 'reza@example.com',
    isActive: false,
    adminRoleId: 'r2',
    permissions: ['orders.manage'],
  },
];

const ROLES: readonly AdminRole[] = [
  { id: 'r0', name: 'SuperAdmin', isSystem: true, permissions: ['*'] },
  { id: 'r1', name: 'پشتیبانی', isSystem: false, permissions: ['tickets.manage'] },
  {
    id: 'r2',
    name: 'انبار و سفارش',
    isSystem: false,
    permissions: ['orders.manage', 'media.manage'],
  },
];

const SERVICE = {
  users: () => of([...USERS]),
  roles: () => of([...ROLES]),
  permissionCatalog: () =>
    of([
      'orders.manage',
      'tickets.manage',
      'media.manage',
      'admins.manage',
      'chat.manage',
      'contacts.manage',
    ]),
};

const meta: Meta<AccessPage> = {
  title: 'Features/Access',
  component: AccessPage,
  decorators: [
    applicationConfig({
      providers: [
        provideRouter([]),
        { provide: PERMISSIONS, useValue: signal(['admins.manage']) },
        { provide: ToastService, useValue: { success: () => undefined } },
        { provide: ConfirmService, useValue: { confirm: async () => true } },
      ],
    }),
  ],
  parameters: {
    docs: {
      description: {
        component: [
          'Admins and roles (UI-007): who can sign in, which role each account has, and the',
          'grant set a role or an admin carries. The system SuperAdmin role and SuperAdmin',
          'accounts are displayed but cannot be edited or reassigned; the API refuses that as well.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<AccessPage>;

/** Two roles and three admins, one of them disabled. */
export const Default: Story = {
  render: () => ({
    template: '<app-access-page />',
    moduleMetadata: {
      providers: [{ provide: AccessService, useValue: SERVICE }],
    },
  }),
};

/** First paint: skeleton rows. */
export const Loading: Story = {
  render: () => ({
    template: '<app-access-page />',
    moduleMetadata: {
      providers: [
        {
          provide: AccessService,
          useValue: { users: () => NEVER, roles: () => NEVER, permissionCatalog: () => NEVER },
        },
      ],
    },
  }),
};
