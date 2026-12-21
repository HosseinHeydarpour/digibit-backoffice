import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { AuthService } from '@core/services/auth';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { NEVER, of, throwError } from 'rxjs';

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
  createUser: () => of({}),
  updateName: () => of({}),
  setPermissions: () => of({}),
  setStatus: () => of({}),
  assignRole: () => of({}),
  createRole: () => of({}),
  updateRole: () => of({}),
  removeRole: () => of(undefined),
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
        { provide: AuthService, useValue: { user: signal(null), loadMe: () => of(null) } },
        { provide: ConfirmService, useValue: { confirm: async () => true } },
      ],
    }),
  ],
  parameters: {
    docs: {
      description: {
        component: [
          'Admins and roles (UI-007): who can sign in, which role each account has, and the',
          'grant set a role or an admin carries. An admin name can be edited. The system',
          'SuperAdmin role and SuperAdmin accounts keep their permissions, role and active',
          'status locked; the API refuses those changes as well. A custom role can be removed',
          'from an admin or deleted, which detaches it from its members without changing their',
          'permissions.',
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

/** No admins or roles yet. */
export const Empty: Story = {
  render: () => ({
    template: '<app-access-page />',
    moduleMetadata: {
      providers: [
        {
          provide: AccessService,
          useValue: { ...SERVICE, users: () => of([]), roles: () => of([]) },
        },
      ],
    },
  }),
};

/** The admins list failed to load; the error state offers retry. */
export const LoadError: Story = {
  render: () => ({
    template: '<app-access-page />',
    moduleMetadata: {
      providers: [
        {
          provide: AccessService,
          useValue: {
            ...SERVICE,
            users: () => throwError(() => new Error('network')),
          },
        },
      ],
    },
  }),
};
