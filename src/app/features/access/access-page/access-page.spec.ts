import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { AuthService } from '@core/services/auth';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { of } from 'rxjs';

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
    permissions: ['orders.manage', 'tickets.manage'],
  },
];

const ROLES: readonly AdminRole[] = [
  { id: 'r0', name: 'SuperAdmin', isSystem: true, permissions: ['*'] },
  { id: 'r1', name: 'پشتیبانی', isSystem: false, permissions: ['tickets.manage'] },
];

const CATALOG = [
  'orders.manage',
  'tickets.manage',
  'media.manage',
  'chat.manage',
  'contacts.manage',
];

/** The component calls `users()`, `roles()` and `permissionCatalog()`. */
class ServiceStub {
  users = vi.fn(() => of([...USERS]));
  roles = vi.fn(() => of([...ROLES]));
  permissionCatalog = vi.fn(() => of(CATALOG));
  createUser = vi.fn(() => of({}));
  updateName = vi.fn(() => of({}));
  setPermissions = vi.fn(() => of({}));
  setStatus = vi.fn(() => of({}));
  assignRole = vi.fn(() => of({}));
  createRole = vi.fn(() => of({}));
  updateRole = vi.fn(() => of({}));
  removeRole = vi.fn(() => of(undefined));
}

async function settle(fixture: ComponentFixture<AccessPage>): Promise<void> {
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('AccessPage (UI-007)', () => {
  let fixture: ComponentFixture<AccessPage>;
  let component: AccessPage;
  let service: ServiceStub;
  let toast: { success: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    service = new ServiceStub();
    toast = { success: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [AccessPage],
      providers: [
        { provide: AccessService, useValue: service },
        { provide: ToastService, useValue: toast },
        { provide: AuthService, useValue: { user: signal(null), loadMe: () => of(null) } },
        { provide: ConfirmService, useValue: { confirm: vi.fn().mockResolvedValue(true) } },
        { provide: PERMISSIONS, useValue: signal(['admins.manage']) },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AccessPage);
    component = fixture.componentInstance;
    await settle(fixture);
  });

  it('lists admins and roles with the system role marked', () => {
    const text = fixture.nativeElement.textContent;

    expect(fixture.nativeElement.querySelectorAll('[data-admin-id]').length).toBe(2);
    expect(fixture.nativeElement.querySelectorAll('[data-role-id]').length).toBe(2);
    expect(text).toContain('حسین حیدرپور');
    expect(text).toContain('سیستمی');
    expect(fixture.nativeElement.querySelector('[data-delete-role="r0"]')).toBeNull();
  });

  it('creates an admin with the selected permissions', () => {
    component.openCreateUser();
    component.userForm.setValue({
      fullName: 'رضا کریمی',
      email: 'reza@example.com',
      password: 'Str0ngPass!2026',
    });
    component.togglePermission('media.manage', true);
    component.saveUser();

    expect(service.createUser).toHaveBeenCalledWith({
      fullName: 'رضا کریمی',
      email: 'reza@example.com',
      password: 'Str0ngPass!2026',
      permissions: ['media.manage'],
    });
    expect(toast.success).toHaveBeenCalledWith('ادمین جدید ساخته شد.');
  });

  it('keeps a weak password in the dialog with the rule that failed', () => {
    component.openCreateUser();
    component.userForm.setValue({
      fullName: 'رضا کریمی',
      email: 'reza@example.com',
      password: 'Short1!',
    });
    component.saveUser();

    expect(service.createUser).not.toHaveBeenCalled();
    expect(component.passwordError()).toBe('رمز عبور باید حداقل ۱۲ کاراکتر باشد.');
  });

  it('locks SuperAdmin permissions, role and status in the UI', () => {
    expect(fixture.nativeElement.querySelector('[data-edit-permissions="u1"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('#admin-role-u1')).toBeNull();
    expect(fixture.nativeElement.querySelector('#admin-status-u1')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-superadmin-locked]')).toBeTruthy();
    expect(
      fixture.nativeElement.querySelector('[data-superadmin-role="u1"]')?.textContent,
    ).toContain('SuperAdmin');
    expect(
      fixture.nativeElement.querySelector('[data-superadmin-status="u1"]')?.textContent,
    ).toContain('فعال');

    component.openName(USERS[0]);
    expect(component.nameUser()?.id).toBe('u1');
    component.onNameVisibility(false);

    component.openPermissions(USERS[0]);
    component.assignRole(USERS[0], 'r1');
    component.toggleStatus(USERS[0], false);

    expect(component.permissionsUser()).toBeNull();
    expect(service.assignRole).not.toHaveBeenCalled();
    expect(service.setStatus).not.toHaveBeenCalled();
  });

  it('edits an admin name and rejects a blank name', async () => {
    component.openName(USERS[1]);
    component.nameForm.setValue({ fullName: 'مریم کریمی' });
    component.saveName();

    expect(service.updateName).toHaveBeenCalledWith('u2', 'مریم کریمی');
    expect(toast.success).toHaveBeenCalledWith('نام ادمین تغییر کرد.');
    await settle(fixture);

    service.updateName.mockClear();
    component.openName(USERS[1]);
    component.nameForm.setValue({ fullName: '   ' });
    component.saveName();
    await settle(fixture);

    expect(service.updateName).not.toHaveBeenCalled();
    expect(component.nameFieldError()).toBe('نام و نام خانوادگی را وارد کنید.');
  });

  it('clears an admin role by selecting without role', () => {
    component.assignRole(USERS[1], '');

    expect(service.assignRole).toHaveBeenCalledWith('u2', null);
    expect(toast.success).toHaveBeenCalledWith('نقش ادمین حذف شد.');
  });

  it('deletes a custom role and refuses to delete a system role', async () => {
    const confirm = TestBed.inject(ConfirmService);

    await component.removeRole(ROLES[1]);
    await component.removeRole(ROLES[0]);

    expect(confirm.confirm).toHaveBeenCalledTimes(1);
    expect(service.removeRole).toHaveBeenCalledWith('r1');
    expect(toast.success).toHaveBeenCalledWith('نقش حذف شد.');
  });

  it('saves one admin permissions from the dialog', () => {
    component.openPermissions(USERS[1]);
    component.selectedPermissions.set(['tickets.manage', 'orders.manage']);
    component.savePermissions();

    expect(service.setPermissions).toHaveBeenCalledWith('u2', ['tickets.manage', 'orders.manage']);
  });

  it('labels support app permissions clearly and explains them when creating an admin', async () => {
    expect(component.permissionLabel('chat.manage')).toBe(
      'پاسخ به گفتگوهای آنلاین (اپلیکیشن پشتیبانی)',
    );
    expect(component.permissionLabel('tickets.manage')).toBe('پاسخ به تیکت‌ها (اپلیکیشن پشتیبانی)');
    expect(component.permissionLabel('contacts.manage')).toBe('پیام‌های تماس (اپلیکیشن پشتیبانی)');
    expect(component.permissionLabel('blog.publish')).toBe('انتشار وبلاگ');
    expect(component.permissionLabel('custom.unknown')).toBe('custom.unknown');

    component.openCreateUser();
    await settle(fixture);
    component.togglePermission('chat.manage', true);
    expect(component.selectedPermissions()).toContain('chat.manage');
    expect(fixture.nativeElement.textContent).toContain('اپلیکیشن پشتیبانی');
  });

  it('creates a role and never edits a system role', () => {
    component.openRole('new');
    component.roleForm.setValue({ name: 'انبار' });
    component.toggleRolePermission('orders.manage', true);
    component.saveRole();

    expect(service.createRole).toHaveBeenCalledWith({
      name: 'انبار',
      permissions: ['orders.manage'],
    });

    expect(fixture.nativeElement.querySelector('[data-edit-role="r0"]')).toBeNull();
  });

  it('hides every write control without admins.manage', async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [AccessPage],
      providers: [
        { provide: AccessService, useValue: service },
        { provide: ToastService, useValue: toast },
        { provide: AuthService, useValue: { user: signal(null), loadMe: () => of(null) } },
        { provide: ConfirmService, useValue: { confirm: vi.fn() } },
        { provide: PERMISSIONS, useValue: signal([]) },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AccessPage);
    await settle(fixture);

    expect(fixture.nativeElement.querySelector('[data-create-admin]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-edit-name]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-edit-permissions]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-edit-role]')).toBeNull();
  });
});
