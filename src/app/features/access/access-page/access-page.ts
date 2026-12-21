import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { AuthService } from '@core/services/auth';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { FormField } from '@shared/components/form-field/form-field';
import { PageHeader } from '@shared/components/page-header/page-header';
import { LoadingDirective } from '@shared/directives/loading.directive';
import { ApiError } from '@shared/models';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { ButtonDirective } from 'primeng/button';
import { Checkbox } from 'primeng/checkbox';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { Tag } from 'primeng/tag';
import { ToggleSwitch } from 'primeng/toggleswitch';

import type { AdminRole, AdminUser } from '../models/access.model';
import { passwordProblem } from '../password-policy';
import { AccessService } from '../services/access.service';

/** Persian labels for the permission catalogue. An unknown code stays visible. */
const PERMISSION_LABELS: Readonly<Record<string, string>> = {
  'products.view': 'مشاهده محصولات',
  'products.manage': 'مدیریت محصولات',
  'customers.view': 'مشاهده مشتریان',
  'customers.block': 'مسدودسازی مشتری',
  'orders.view': 'مشاهده سفارش‌ها',
  'orders.manage': 'مدیریت سفارش‌ها',
  'payments.view': 'مشاهده پرداخت‌ها',
  'payments.manage': 'مدیریت پرداخت‌ها',
  'payments.refund': 'عودت وجه',
  'coupons.view': 'مشاهده کوپن‌ها',
  'coupons.manage': 'مدیریت کوپن‌ها',
  'shipping.view': 'مشاهده ارسال',
  'shipping.manage': 'مدیریت ارسال',
  'content.view': 'مشاهده محتوا',
  'content.manage': 'مدیریت محتوا',
  'settings.write': 'تنظیمات سایت',
  'tickets.view': 'مشاهده تیکت‌ها',
  'tickets.manage': 'پاسخ به تیکت‌ها (اپلیکیشن پشتیبانی)',
  'chat.view': 'مشاهده گفتگوهای آنلاین',
  'chat.manage': 'پاسخ به گفتگوهای آنلاین (اپلیکیشن پشتیبانی)',
  'contacts.manage': 'پیام‌های تماس (اپلیکیشن پشتیبانی)',
  'blog.view': 'مشاهده وبلاگ',
  'blog.manage': 'مدیریت وبلاگ',
  'blog.publish': 'انتشار وبلاگ',
  'media.manage': 'کتابخانهٔ رسانه',
  'comments.view': 'مشاهده نظرات',
  'comments.manage': 'مدیریت نظرات',
  'reports.view': 'گزارش‌ها',
  'admins.manage': 'مدیریت ادمین‌ها',
};

/**
 * Admins and roles — `/access` (UI-007).
 *
 * One page, two lists: who can sign in and what a role grants. Creating an admin
 * needs an email and a strong password; permissions are chosen from the server's
 * own catalogue, so a new grant cannot be invented in the browser. The role's
 * grant set is copied into members by the backend when a role changes.
 *
 * A system role (the built-in SuperAdmin) is shown but not editable; the API
 * refuses that too, and the UI hides the buttons rather than showing a dead one.
 * An admin's display name is editable, a role can be cleared from an admin, and
 * deleting a custom role detaches it from its members.
 */
@Component({
  selector: 'app-access-page',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    PageHeader,
    EmptyState,
    ErrorState,
    FormField,
    LoadingDirective,
    PersianDigitsPipe,
    ButtonDirective,
    Checkbox,
    Dialog,
    InputText,
    Select,
    Tag,
    ToggleSwitch,
  ],
  templateUrl: './access-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccessPage {
  private readonly access = inject(AccessService);

  private readonly confirm = inject(ConfirmService);

  private readonly toast = inject(ToastService);

  private readonly permissions = inject(PERMISSIONS);

  private readonly auth = inject(AuthService);

  private readonly destroyRef = inject(DestroyRef);

  readonly users = signal<readonly AdminUser[] | null>(null);

  readonly roles = signal<readonly AdminRole[] | null>(null);

  readonly catalog = signal<readonly string[]>([]);

  readonly loading = signal(true);

  readonly loadError = signal<string | null>(null);

  readonly saving = signal(false);

  readonly formError = signal<string | null>(null);

  /** The rejected create request, so each field can show its own server message. */
  readonly userError = signal<ApiError | null>(null);

  readonly submitted = signal(false);

  readonly permissionsUser = signal<AdminUser | null>(null);

  readonly userDialog = signal(false);

  readonly nameUser = signal<AdminUser | null>(null);

  readonly nameSubmitted = signal(false);

  readonly roleDialog = signal<AdminRole | 'new' | null>(null);

  readonly selectedPermissions = signal<readonly string[]>([]);

  readonly selectedRolePermissions = signal<readonly string[]>([]);

  readonly canManage = computed(() => this.permissions().includes('admins.manage'));

  readonly userForm = new FormGroup({
    fullName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(150)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(200)],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(128)],
    }),
  });

  /** Re-evaluates the error messages while the dialog is being corrected. */
  private readonly changes = toSignal(this.userForm.valueChanges, {
    initialValue: this.userForm.getRawValue(),
  });

  readonly fullNameError = computed<string | null>(() => {
    this.changes();

    if (!this.submitted()) {
      return null;
    }

    const control = this.userForm.controls.fullName;

    if (control.hasError('required')) {
      return 'نام و نام خانوادگی را وارد کنید.';
    }

    if (control.hasError('maxlength')) {
      return 'نام و نام خانوادگی حداکثر ۱۵۰ کاراکتر است.';
    }

    return null;
  });

  readonly emailError = computed<string | null>(() => {
    this.changes();

    if (!this.submitted()) {
      return null;
    }

    const control = this.userForm.controls.email;

    if (control.hasError('required')) {
      return 'ایمیل را وارد کنید.';
    }

    if (control.hasError('email')) {
      return 'ایمیل معتبر وارد کنید.';
    }

    if (control.hasError('maxlength')) {
      return 'ایمیل حداکثر ۲۰۰ کاراکتر است.';
    }

    return null;
  });

  readonly passwordError = computed<string | null>(() => {
    this.changes();

    if (!this.submitted()) {
      return null;
    }

    const control = this.userForm.controls.password;

    if (control.hasError('required')) {
      return 'رمز عبور را وارد کنید.';
    }

    if (control.hasError('maxlength')) {
      return 'رمز عبور حداکثر ۱۲۸ کاراکتر است.';
    }

    return passwordProblem(control.value, this.userForm.controls.email.value);
  });

  readonly roleForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(80)],
    }),
  });

  readonly nameForm = new FormGroup({
    fullName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(150)],
    }),
  });

  private readonly nameChanges = toSignal(this.nameForm.valueChanges, {
    initialValue: this.nameForm.getRawValue(),
  });

  readonly nameFieldError = computed<string | null>(() => {
    this.nameChanges();

    if (!this.nameSubmitted()) {
      return null;
    }

    const control = this.nameForm.controls.fullName;

    if (control.hasError('required') || control.value.trim().length === 0) {
      return 'نام و نام خانوادگی را وارد کنید.';
    }

    if (control.hasError('maxlength')) {
      return 'نام و نام خانوادگی حداکثر ۱۵۰ کاراکتر است.';
    }

    return null;
  });

  readonly roleOptions = computed(() => [
    { label: 'بدون نقش', value: '' },
    ...(this.roles() ?? [])
      .filter((role) => !role.isSystem)
      .map((role) => ({ label: role.name, value: role.id })),
  ]);

  constructor() {
    this.userForm.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.userError.set(null));
    this.load();
  }

  permissionLabel(code: string): string {
    return PERMISSION_LABELS[code] ?? code;
  }

  /** A wildcard account is the SuperAdmin; its grants and role are immutable. */
  isSuperAdmin(user: AdminUser): boolean {
    return user.permissions.includes('*');
  }

  roleName(user: AdminUser): string {
    return this.roles()?.find((role) => role.id === user.adminRoleId)?.name ?? 'SuperAdmin';
  }

  hasPermission(code: string): boolean {
    return this.selectedPermissions().includes(code);
  }

  togglePermission(code: string, checked: boolean): void {
    this.selectedPermissions.update((current) =>
      checked ? [...current, code] : current.filter((value) => value !== code),
    );
  }

  hasRolePermission(code: string): boolean {
    return this.selectedRolePermissions().includes(code);
  }

  toggleRolePermission(code: string, checked: boolean): void {
    this.selectedRolePermissions.update((current) =>
      checked ? [...current, code] : current.filter((value) => value !== code),
    );
  }

  openCreateUser(): void {
    if (!this.canManage()) {
      return;
    }

    this.formError.set(null);
    this.userError.set(null);
    this.submitted.set(false);
    this.selectedPermissions.set([]);
    this.userForm.reset({ fullName: '', email: '', password: '' });
    this.userDialog.set(true);
  }

  onCreateUserVisibility(open: boolean): void {
    if (!open && !this.saving()) {
      this.userDialog.set(false);
    }
  }

  saveUser(): void {
    if (!this.canManage() || this.saving()) {
      return;
    }

    this.formError.set(null);
    this.userError.set(null);
    this.submitted.set(true);
    this.userForm.markAllAsTouched();

    const value = this.userForm.getRawValue();

    if (this.userForm.invalid || passwordProblem(value.password, value.email) !== null) {
      return;
    }

    this.saving.set(true);

    this.access
      .createUser({
        fullName: value.fullName.trim(),
        email: value.email.trim(),
        password: value.password,
        permissions: this.selectedPermissions(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.userDialog.set(false);
          this.toast.success('ادمین جدید ساخته شد.');
          this.load();
        },
        error: (error: unknown) => {
          this.saving.set(false);

          if (error instanceof ApiError) {
            this.userError.set(error);
            this.formError.set(error.fields ? null : error.message);
          } else {
            this.formError.set('ساخت ادمین ناموفق بود.');
          }
        },
      });
  }

  openName(user: AdminUser): void {
    if (!this.canManage()) {
      return;
    }

    this.formError.set(null);
    this.nameSubmitted.set(false);
    this.nameForm.reset({ fullName: user.fullName });
    this.nameUser.set(user);
  }

  onNameVisibility(open: boolean): void {
    if (!open && !this.saving()) {
      this.nameUser.set(null);
    }
  }

  saveName(): void {
    const user = this.nameUser();

    if (!user || this.saving() || !this.canManage()) {
      return;
    }

    this.formError.set(null);
    this.nameSubmitted.set(true);
    this.nameForm.markAllAsTouched();

    const fullName = this.nameForm.controls.fullName.value.trim();

    if (this.nameForm.invalid || fullName.length === 0) {
      return;
    }

    this.saving.set(true);

    this.access
      .updateName(user.id, fullName)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.nameUser.set(null);
          this.toast.success('نام ادمین تغییر کرد.');

          if (this.auth.user()?.id === user.id) {
            this.auth
              .loadMe()
              .pipe(takeUntilDestroyed(this.destroyRef))
              .subscribe({ next: () => this.load(), error: () => this.load() });
          } else {
            this.load();
          }
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.formError.set(error instanceof ApiError ? error.message : 'ذخیرهٔ نام ناموفق بود.');
        },
      });
  }

  openPermissions(user: AdminUser): void {
    if (!this.canManage() || this.isSuperAdmin(user)) {
      return;
    }

    this.formError.set(null);
    this.selectedPermissions.set([...user.permissions]);
    this.permissionsUser.set(user);
  }

  onPermissionsVisibility(open: boolean): void {
    if (!open && !this.saving()) {
      this.permissionsUser.set(null);
    }
  }

  savePermissions(): void {
    const user = this.permissionsUser();

    if (!user || this.saving() || !this.canManage() || this.isSuperAdmin(user)) {
      return;
    }

    this.saving.set(true);
    this.formError.set(null);

    this.access
      .setPermissions(user.id, this.selectedPermissions())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.permissionsUser.set(null);
          this.toast.success('دسترسی‌های ادمین به‌روز شد.');
          this.load();
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.formError.set(
            error instanceof ApiError ? error.message : 'ذخیرهٔ دسترسی‌ها ناموفق بود.',
          );
        },
      });
  }

  toggleStatus(user: AdminUser, isActive: boolean): void {
    if (!this.canManage() || this.isSuperAdmin(user)) {
      return;
    }

    this.access.setStatus(user.id, isActive).subscribe({
      next: () => {
        this.toast.success(isActive ? 'حساب فعال شد.' : 'حساب غیرفعال شد.');
        this.load();
      },
      error: (error: unknown) =>
        this.loadError.set(
          error instanceof ApiError ? error.message : 'تغییر وضعیت حساب ناموفق بود.',
        ),
    });
  }

  assignRole(user: AdminUser, roleId: string): void {
    if (!this.canManage() || this.isSuperAdmin(user)) {
      return;
    }

    const nextRoleId = roleId === '' ? null : roleId;

    this.access.assignRole(user.id, nextRoleId).subscribe({
      next: () => {
        this.toast.success(nextRoleId === null ? 'نقش ادمین حذف شد.' : 'نقش ادمین تغییر کرد.');
        this.load();
      },
      error: (error: unknown) =>
        this.loadError.set(error instanceof ApiError ? error.message : 'تغییر نقش ناموفق بود.'),
    });
  }

  openRole(role: AdminRole | 'new'): void {
    if (!this.canManage()) {
      return;
    }

    this.formError.set(null);
    this.roleForm.reset({ name: role === 'new' ? '' : role.name });
    this.selectedRolePermissions.set(role === 'new' ? [] : [...role.permissions]);
    this.roleDialog.set(role);
  }

  onRoleVisibility(open: boolean): void {
    if (!open && !this.saving()) {
      this.roleDialog.set(null);
    }
  }

  saveRole(): void {
    const mode = this.roleDialog();

    if (!mode || this.saving() || !this.canManage()) {
      return;
    }

    this.formError.set(null);
    this.roleForm.markAllAsTouched();

    if (this.roleForm.invalid) {
      this.formError.set('نام نقش را وارد کنید.');
      return;
    }

    const input = {
      name: this.roleForm.controls.name.value.trim(),
      permissions: this.selectedRolePermissions(),
    };

    this.saving.set(true);
    const request =
      mode === 'new' ? this.access.createRole(input) : this.access.updateRole(mode.id, input);

    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        this.roleDialog.set(null);
        this.toast.success(mode === 'new' ? 'نقش ساخته شد.' : 'نقش ذخیره شد.');
        this.load();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.formError.set(error instanceof ApiError ? error.message : 'ذخیرهٔ نقش ناموفق بود.');
      },
    });
  }

  async removeRole(role: AdminRole): Promise<void> {
    if (!this.canManage() || role.isSystem) {
      return;
    }

    const confirmed = await this.confirm.confirm({
      message: `نقش «${role.name}» حذف شود؟ از حساب‌های متصل برداشته می‌شود.`,
      header: 'حذف نقش',
      acceptLabel: 'حذف',
      rejectLabel: 'انصراف',
      danger: true,
    });

    if (!confirmed) {
      return;
    }

    this.access.removeRole(role.id).subscribe({
      next: () => {
        this.toast.success('نقش حذف شد.');
        this.load();
      },
      error: (error: unknown) =>
        this.loadError.set(error instanceof ApiError ? error.message : 'حذف نقش ناموفق بود.'),
    });
  }

  retry(): void {
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.loadError.set(null);

    this.access
      .users()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (users) => {
          this.users.set(users);
          this.access
            .roles()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (roles) => {
                this.roles.set(roles);
                this.access
                  .permissionCatalog()
                  .pipe(takeUntilDestroyed(this.destroyRef))
                  .subscribe({
                    next: (catalog) => {
                      this.catalog.set(catalog);
                      this.loading.set(false);
                    },
                    error: () => {
                      this.loading.set(false);
                      this.loadError.set('دریافت فهرست دسترسی‌ها ناموفق بود.');
                    },
                  });
              },
              error: () => {
                this.loading.set(false);
                this.loadError.set('دریافت نقش‌ها ناموفق بود.');
              },
            });
        },
        error: () => {
          this.loading.set(false);
          this.loadError.set('دریافت ادمین‌ها ناموفق بود.');
        },
      });
  }
}
