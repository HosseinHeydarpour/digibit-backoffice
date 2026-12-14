import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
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
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { InputNumber } from 'primeng/inputnumber';
import { InputText } from 'primeng/inputtext';
import { Tag } from 'primeng/tag';
import { Textarea } from 'primeng/textarea';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { BehaviorSubject, catchError, of, switchMap, tap } from 'rxjs';

import type { FaqInput, FaqItem } from '../models/faq.model';
import { FaqService } from '../services/faq.service';

/**
 * FAQ CMS — `/faq` (UI-006).
 *
 * The storefront's FAQ page reads `FaqItems`, while the old «صفحات» editor
 * wrote `ContentPages.faq`; saving there changed nothing on the site. This page
 * is the real editor: category, question, answer, order and an active switch.
 *
 * Order is the server's sort key; two rows may share it, and the stable list
 * keeps their last saved order. Deleting asks first because a question can be
 * linked from a support reply.
 */
@Component({
  selector: 'app-faq-list',
  imports: [
    ReactiveFormsModule,
    PageHeader,
    EmptyState,
    ErrorState,
    FormField,
    LoadingDirective,
    PersianDigitsPipe,
    ButtonDirective,
    Dialog,
    InputNumber,
    InputText,
    Tag,
    Textarea,
    ToggleSwitch,
  ],
  templateUrl: './faq-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FaqList {
  private readonly faq = inject(FaqService);

  private readonly toast = inject(ToastService);

  private readonly confirm = inject(ConfirmService);

  private readonly permissions = inject(PERMISSIONS);

  private readonly reload$ = new BehaviorSubject<void>(undefined);

  readonly listError = signal<string | null>(null);

  readonly loading = signal(true);

  readonly saving = signal(false);

  readonly formError = signal<string | null>(null);

  readonly dialogOpen = signal(false);

  readonly editing = signal<FaqItem | null>(null);

  readonly canManage = computed(() => this.permissions().includes('content.manage'));

  readonly form = new FormGroup({
    category: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(80)],
    }),
    question: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(300)],
    }),
    answer: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(5000)],
    }),
    displayOrder: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.min(0)],
    }),
    isActive: new FormControl(true, { nonNullable: true }),
  });

  readonly rows = toSignal<readonly FaqItem[] | null>(
    this.reload$.pipe(
      tap(() => {
        this.listError.set(null);
        this.loading.set(true);
      }),
      switchMap(() =>
        this.faq.list().pipe(
          tap({
            next: () => {
              this.listError.set(null);
              this.loading.set(false);
            },
            error: () => {
              this.listError.set('دریافت سوال‌ها ناموفق بود');
              this.loading.set(false);
            },
          }),
          catchError(() => of(null)),
        ),
      ),
    ),
    { initialValue: null },
  );

  openCreate(): void {
    if (!this.canManage()) {
      return;
    }

    this.editing.set(null);
    this.formError.set(null);
    this.form.reset({ category: '', question: '', answer: '', displayOrder: 0, isActive: true });
    this.dialogOpen.set(true);
  }

  openEdit(item: FaqItem): void {
    if (!this.canManage()) {
      return;
    }

    this.editing.set(item);
    this.formError.set(null);
    this.form.reset({
      category: item.category,
      question: item.question,
      answer: item.answer,
      displayOrder: item.displayOrder,
      isActive: item.isActive,
    });
    this.dialogOpen.set(true);
  }

  onDialogVisibility(open: boolean): void {
    if (!open && !this.saving()) {
      this.dialogOpen.set(false);
    }
  }

  save(): void {
    if (!this.canManage() || this.saving()) {
      return;
    }

    this.form.markAllAsTouched();
    this.formError.set(null);

    if (this.form.invalid) {
      this.formError.set('دسته، سوال و پاسخ را کامل کن.');
      return;
    }

    const value = this.form.getRawValue();
    const input: FaqInput = {
      category: value.category.trim(),
      question: value.question.trim(),
      answer: value.answer.trim(),
      displayOrder: value.displayOrder,
      isActive: value.isActive,
    };

    this.saving.set(true);
    const request = this.editing()
      ? this.faq.update(this.editing()!.id, input)
      : this.faq.create(input);

    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.dialogOpen.set(false);
        this.toast.success(this.editing() ? 'سوال به‌روز شد.' : 'سوال اضافه شد.');
        this.reload$.next();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.formError.set(
          error instanceof ApiError ? error.message : 'ذخیرهٔ سوال ناموفق بود؛ دوباره تلاش کن.',
        );
      },
    });
  }

  async remove(item: FaqItem): Promise<void> {
    if (!this.canManage()) {
      return;
    }

    const confirmed = await this.confirm.confirm({
      message: `سوال «${item.question}» حذف شود؟`,
      header: 'حذف سوال',
      acceptLabel: 'حذف',
      rejectLabel: 'انصراف',
      danger: true,
    });

    if (!confirmed) {
      return;
    }

    this.faq.remove(item.id).subscribe({
      next: () => {
        this.toast.success('سوال حذف شد.');
        this.reload$.next();
      },
      error: () => this.listError.set('حذف سوال ناموفق بود.'),
    });
  }

  retry(): void {
    this.reload$.next();
  }

  fieldError(name: string): string | null {
    const control = this.form.get(name);

    if (!control?.touched || !control.errors) {
      return null;
    }

    const server = control.errors['server'];

    if (typeof server === 'string') {
      return server;
    }

    if (control.hasError('required')) {
      return 'این فیلد الزامی است.';
    }

    if (control.hasError('maxlength')) {
      return 'متن بیش از حد بلند است.';
    }

    if (control.hasError('min')) {
      return 'ترتیب نمی‌تواند منفی باشد.';
    }

    return null;
  }
}
