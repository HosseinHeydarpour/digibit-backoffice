import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { FormField } from '@shared/components/form-field/form-field';
import { PageHeader } from '@shared/components/page-header/page-header';
import { LoadingDirective } from '@shared/directives/loading.directive';
import { ApiError } from '@shared/models';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { slugify } from '@shared/utils/slugify';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { InputNumber } from 'primeng/inputnumber';
import { InputText } from 'primeng/inputtext';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { forkJoin } from 'rxjs';

import type { BlogCategory } from '../models/blog.model';
import { BlogService } from '../services/blog.service';

/**
 * Article categories — `/blog/categories` (BO-L12).
 *
 * Order is per list and saved by swapping two `displayOrder` values, which is
 * what the API contract can express without a batch endpoint. Delete is hidden
 * for a category that still has articles; the server still answers 409 if a
 * stale row asks.
 */
@Component({
  selector: 'app-blog-categories',
  imports: [
    RouterLink,
    ReactiveFormsModule,
    FormField,
    LoadingDirective,
    ButtonDirective,
    Dialog,
    EmptyState,
    ErrorState,
    InputText,
    InputNumber,
    PageHeader,
    ToggleSwitch,
    PersianDigitsPipe,
  ],
  templateUrl: './blog-categories.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BlogCategories {
  private readonly blog = inject(BlogService);

  private readonly confirm = inject(ConfirmService);

  private readonly toast = inject(ToastService);

  private readonly destroyRef = inject(DestroyRef);

  private readonly permissions = inject(PERMISSIONS);

  readonly categories = signal<BlogCategory[]>([]);

  readonly loading = signal(true);

  readonly error = signal<string | null>(null);

  readonly dialogOpen = signal(false);

  readonly editing = signal<BlogCategory | null>(null);

  readonly saving = signal(false);

  readonly saveError = signal<string | null>(null);

  readonly canManage = () => this.permissions().includes('blog.manage');

  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(80)],
    }),
    slug: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)],
    }),
    displayOrder: new FormControl(1, { nonNullable: true, validators: [Validators.min(1)] }),
    isActive: new FormControl(true, { nonNullable: true }),
  });

  private slugEdited = false;

  private syncingSlug = false;

  constructor() {
    this.form.controls.name.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((name) => {
        if (this.slugEdited) {
          return;
        }

        this.syncingSlug = true;
        this.form.controls.slug.setValue(slugify(name));
        this.syncingSlug = false;
      });

    this.form.controls.slug.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (!this.syncingSlug) {
        this.slugEdited = true;
      }
    });

    this.load();
  }

  fieldError(name: string): string | null {
    const control = this.form.get(name);

    if (!control?.touched) {
      return null;
    }

    const server = control.errors?.['server'];

    if (typeof server === 'string') {
      return server;
    }

    if (control.errors?.['required']) {
      return 'این فیلد الزامی است.';
    }

    if (control.errors?.['pattern']) {
      return 'فقط حروف انگلیسی کوچک، عدد و خط تیره.';
    }

    return null;
  }

  openCreate(): void {
    if (!this.canManage()) {
      return;
    }

    this.editing.set(null);
    this.saveError.set(null);
    this.syncingSlug = true;
    this.form.reset({
      name: '',
      slug: '',
      displayOrder: this.nextOrder(),
      isActive: true,
    });
    this.syncingSlug = false;
    this.slugEdited = false;
    this.form.markAsPristine();
    this.dialogOpen.set(true);
  }

  openEdit(category: BlogCategory): void {
    if (!this.canManage()) {
      return;
    }

    this.editing.set(category);
    this.saveError.set(null);
    this.syncingSlug = true;
    this.form.reset({
      name: category.name,
      slug: category.slug,
      displayOrder: category.displayOrder,
      isActive: category.isActive,
    });
    this.syncingSlug = false;
    this.slugEdited = true;
    this.form.markAsPristine();
    this.dialogOpen.set(true);
  }

  async save(): Promise<void> {
    if (this.saving()) {
      return;
    }

    this.form.markAllAsTouched();
    this.saveError.set(null);
    this.clearServerErrors();

    if (this.form.invalid) {
      this.saveError.set('نام و اسلاگ دسته را کامل کنید.');
      return;
    }

    const value = this.form.getRawValue();
    const input = {
      name: value.name.trim(),
      slug: value.slug.trim(),
      displayOrder: Number(value.displayOrder) || 1,
      isActive: value.isActive,
    };
    const editing = this.editing();

    if (editing && editing.slug !== input.slug) {
      const confirmed = await this.confirm.confirm({
        message:
          'آدرس قبلی این دسته ۳۰۱ می‌شود و لینک‌های قدیمی به آدرس جدید می‌روند. ادامه می‌دهی؟',
        header: 'تغییر آدرس دسته',
        acceptLabel: 'ذخیره و ۳۰۱',
        rejectLabel: 'انصراف',
      });

      if (!confirmed) {
        return;
      }
    }

    this.saving.set(true);

    (editing
      ? this.blog.updateCategory(editing.id, input)
      : this.blog.createCategory(input)
    ).subscribe({
      next: () => {
        this.saving.set(false);
        this.dialogOpen.set(false);
        this.toast.success(editing ? 'دسته ذخیره شد.' : 'دسته ساخته شد.');
        this.load();
      },
      error: (error: unknown) => {
        this.saving.set(false);

        if (error instanceof ApiError && error.fields) {
          for (const [field, messages] of Object.entries(error.fields)) {
            const control = this.form.get(field);

            if (control && messages.length > 0) {
              control.setErrors({ server: messages[0] });
              control.markAsTouched();
            }
          }
        }

        this.saveError.set(error instanceof ApiError ? error.message : 'ذخیرهٔ دسته ناموفق بود.');
      },
    });
  }

  async remove(category: BlogCategory): Promise<void> {
    if (!this.canManage() || category.postCount > 0) {
      return;
    }

    const confirmed = await this.confirm.confirm({
      message: `دستهٔ «${category.name}» حذف شود؟`,
      header: 'حذف دسته',
      acceptLabel: 'حذف',
      danger: true,
    });

    if (!confirmed) {
      return;
    }

    this.blog.removeCategory(category.id).subscribe({
      next: () => {
        this.toast.success('دسته حذف شد.');
        this.load();
      },
    });
  }

  move(category: BlogCategory, direction: -1 | 1): void {
    if (!this.canManage()) {
      return;
    }

    const ordered = this.categories();
    const index = ordered.findIndex((item) => item.id === category.id);
    const neighbour = ordered[index + direction];

    if (index < 0 || !neighbour) {
      return;
    }

    forkJoin([
      this.blog.updateCategory(category.id, {
        name: category.name,
        slug: category.slug,
        displayOrder: neighbour.displayOrder,
        isActive: category.isActive,
      }),
      this.blog.updateCategory(neighbour.id, {
        name: neighbour.name,
        slug: neighbour.slug,
        displayOrder: category.displayOrder,
        isActive: neighbour.isActive,
      }),
    ]).subscribe({
      next: () => this.load(),
    });
  }

  closeDialog(): void {
    this.dialogOpen.set(false);
    this.editing.set(null);
  }

  retry(): void {
    this.load();
  }

  private nextOrder(): number {
    return Math.max(0, ...this.categories().map((category) => category.displayOrder)) + 1;
  }

  private clearServerErrors(): void {
    for (const control of Object.values(this.form.controls)) {
      if (control.errors?.['server']) {
        const errors: Record<string, unknown> = { ...control.errors };
        delete errors['server'];
        control.setErrors(Object.keys(errors).length > 0 ? errors : null);
      }
    }
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);

    this.blog
      .categories()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (categories) => {
          this.loading.set(false);
          this.categories.set(
            [...categories].sort(
              (a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name, 'fa'),
            ),
          );
        },
        error: () => {
          this.loading.set(false);
          this.error.set('دریافت دسته‌های وبلاگ ناموفق بود.');
        },
      });
  }
}
