import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { FormField } from '@shared/components/form-field/form-field';
import { PageHeader } from '@shared/components/page-header/page-header';
import { LoadingDirective } from '@shared/directives/loading.directive';
import { ApiError } from '@shared/models';
import type { Page, SelectOption } from '@shared/models';
import { AssetUrlPipe } from '@shared/pipes/asset-url.pipe';
import { PersianDatePipe } from '@shared/pipes/persian-date.pipe';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { Tooltip } from 'primeng/tooltip';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import type { MediaAsset } from '../models/media.model';
import { MediaService } from '../services/media.service';

const PAGE_SIZE = 24;

/**
 * Media library — `/media` (UI-008).
 *
 * One catalogue for every file the panel uploads: view, search, edit the title
 * and alt text, copy a URL and delete. Deleting asks first because the API
 * refuses a file still referenced by a product, banner or page — the refusal is
 * the safety net, the confirmation is the courtesy.
 *
 * The context decides where the upload may be used. It is a closed list that
 * matches the backend's `IsAllowedContext`, so a select option cannot create an
 * upload the server rejects.
 */
@Component({
  selector: 'app-media-library',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    PageHeader,
    EmptyState,
    ErrorState,
    FormField,
    LoadingDirective,
    AssetUrlPipe,
    PersianDatePipe,
    PersianDigitsPipe,
    ButtonDirective,
    Dialog,
    IconField,
    InputIcon,
    InputText,
    Select,
    Tooltip,
  ],
  templateUrl: './media-library.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MediaLibrary {
  private readonly media = inject(MediaService);

  private readonly confirm = inject(ConfirmService);

  private readonly toast = inject(ToastService);

  private readonly permissions = inject(PERMISSIONS);

  private readonly destroyRef = inject(DestroyRef);

  readonly page = signal<Page<MediaAsset> | null>(null);

  readonly loading = signal(true);

  readonly error = signal<string | null>(null);

  readonly pageNumber = signal(1);

  readonly context = signal('');

  readonly queryControl = new FormControl('', { nonNullable: true });

  readonly uploading = signal(false);

  readonly editOpen = signal(false);

  readonly editing = signal<MediaAsset | null>(null);

  readonly saving = signal(false);

  readonly formError = signal<string | null>(null);

  readonly canManage = computed(() => this.permissions().includes('media.manage'));

  readonly items = computed(() => this.page()?.items ?? []);

  readonly total = computed(() => this.page()?.total ?? 0);

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / PAGE_SIZE)));

  readonly hasFilters = computed(
    () => this.queryControl.value.trim() !== '' || this.context() !== '',
  );

  readonly contextOptions: SelectOption<string>[] = [
    { label: 'همهٔ محل‌ها', value: '' },
    { label: 'محتوا', value: 'content' },
    { label: 'محصول', value: 'product' },
    { label: 'بنر', value: 'banner' },
    { label: 'وبلاگ', value: 'blog' },
    { label: 'تنظیمات', value: 'settings' },
  ];

  readonly uploadContextOptions: SelectOption<string>[] = [
    { label: 'محتوا', value: 'content' },
    { label: 'محصول', value: 'product' },
    { label: 'بنر', value: 'banner' },
    { label: 'وبلاگ', value: 'blog' },
    { label: 'تنظیمات', value: 'settings' },
  ];

  readonly uploadContext = new FormControl('content', { nonNullable: true });

  readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(150)] }),
    alt: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(160)] }),
  });

  constructor() {
    this.queryControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.pageNumber.set(1);
        this.load();
      });

    this.load();
  }

  onContextChange(value: string): void {
    this.context.set(value);
    this.pageNumber.set(1);
    this.load();
  }

  clearFilters(): void {
    this.context.set('');
    this.queryControl.setValue('', { emitEvent: false });
    this.pageNumber.set(1);
    this.load();
  }

  /** Native file picker → one upload → reload, so the new row is the server's. */
  uploadFiles(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file || !this.canManage()) {
      return;
    }

    this.uploading.set(true);
    this.error.set(null);

    this.media
      .upload(file, this.uploadContext.value)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.uploading.set(false);
          this.toast.success('فایل به کتابخانه اضافه شد.');
          this.load();
        },
        error: (error: unknown) => {
          this.uploading.set(false);
          this.error.set(error instanceof ApiError ? error.message : 'بارگذاری فایل ناموفق بود.');
        },
      })
      .add(() => {
        input.value = '';
      });
  }

  openEdit(asset: MediaAsset): void {
    if (!this.canManage()) {
      return;
    }

    this.editing.set(asset);
    this.formError.set(null);
    this.form.reset({ title: asset.title ?? '', alt: asset.alt ?? '' });
    this.editOpen.set(true);
  }

  onEditVisibility(open: boolean): void {
    if (!open && !this.saving()) {
      this.editOpen.set(false);
    }
  }

  saveMeta(): void {
    const asset = this.editing();

    if (!asset || this.saving() || !this.canManage()) {
      return;
    }

    this.form.markAllAsTouched();
    this.formError.set(null);

    if (this.form.invalid) {
      this.formError.set('عنوان و متن جایگزین حداکثر ۱۵۰ و ۱۶۰ کاراکتر هستند.');
      return;
    }

    this.saving.set(true);
    const value = this.form.getRawValue();

    this.media
      .updateMeta(asset.id, value.title.trim(), value.alt.trim())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.editOpen.set(false);
          this.toast.success('اطلاعات فایل ذخیره شد.');
          this.load();
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.formError.set(
            error instanceof ApiError ? error.message : 'ذخیرهٔ اطلاعات فایل ناموفق بود.',
          );
        },
      });
  }

  async remove(asset: MediaAsset): Promise<void> {
    if (!this.canManage()) {
      return;
    }

    const confirmed = await this.confirm.confirm({
      message: `فایل «${asset.fileName}» حذف شود؟ فایل‌هایی که در محتوا استفاده شده‌اند قابل حذف نیستند.`,
      header: 'حذف فایل',
      acceptLabel: 'حذف',
      rejectLabel: 'انصراف',
      danger: true,
    });

    if (!confirmed) {
      return;
    }

    this.media.remove(asset.id).subscribe({
      next: () => {
        this.toast.success('فایل حذف شد.');
        this.load();
      },
      error: (error: unknown) =>
        this.error.set(
          error instanceof ApiError && error.message
            ? error.message
            : 'حذف فایل ناموفق بود؛ ممکن است در محتوا استفاده شده باشد.',
        ),
    });
  }

  copyUrl(asset: MediaAsset): void {
    const clipboard = navigator.clipboard;

    if (!clipboard?.writeText) {
      return;
    }

    void clipboard.writeText(asset.url).then(
      () => this.toast.success('آدرس فایل کپی شد.'),
      () => undefined,
    );
  }

  goToPage(page: number): void {
    const next = Math.min(Math.max(1, page), this.totalPages());

    if (next === this.pageNumber()) {
      return;
    }

    this.pageNumber.set(next);
    this.load();
  }

  retry(): void {
    this.load();
  }

  sizeText(bytes: number): string {
    return bytes >= 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toLocaleString('fa-IR', { maximumFractionDigits: 1 })} مگابایت`
      : `${Math.max(1, Math.round(bytes / 1024)).toLocaleString('fa-IR')} کیلوبایت`;
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);

    this.media
      .list({
        query: this.queryControl.value,
        context: this.context() || undefined,
        page: this.pageNumber(),
        pageSize: PAGE_SIZE,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.loading.set(false);
          this.page.set(page);
        },
        error: () => {
          this.loading.set(false);
          this.error.set('دریافت کتابخانهٔ رسانه ناموفق بود');
        },
      });
  }
}
