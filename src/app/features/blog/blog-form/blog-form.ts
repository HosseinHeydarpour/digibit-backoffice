import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnChanges,
  ViewChild,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import type { SimpleChanges } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ToastService } from '@core/services/toast';
import { ErrorState } from '@shared/components/error-state/error-state';
import { FormField } from '@shared/components/form-field/form-field';
import { JalaliDatepicker } from '@shared/components/jalali-datepicker/jalali-datepicker';
import { PageHeader } from '@shared/components/page-header/page-header';
import { LoadingDirective } from '@shared/directives/loading.directive';
import type { SelectOption } from '@shared/models';
import { ApiError as ApiErrorClass } from '@shared/models';
import { AssetUrlPipe } from '@shared/pipes/asset-url.pipe';
import { resolveAssetUrl } from '@shared/pipes/asset-url.pipe';
import { PersianDatePipe } from '@shared/pipes/persian-date.pipe';
import { formatDigits } from '@shared/pipes/persian-digits.pipe';
import { IMAGE_ALT_MAX, SEO_TONE_CLASS, seoLength, seoLengthValidator } from '@shared/utils/seo';
import { slugify } from '@shared/utils/slugify';
import { PrimeTemplate } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { Editor } from 'primeng/editor';
import type { EditorInitEvent } from 'primeng/editor';
import { InputText } from 'primeng/inputtext';
import { ProgressSpinner } from 'primeng/progressspinner';
import { Select } from 'primeng/select';
import { Textarea } from 'primeng/textarea';
import { Subject, debounceTime, distinctUntilChanged, switchMap } from 'rxjs';

import type {
  BlogCategory,
  BlogMediaAsset,
  BlogPost,
  BlogPostStatus,
  BlogRelatedPost,
} from '../models/blog.model';
import { BlogService } from '../services/blog.service';

import {
  BLOG_SEO_DESCRIPTION_MAX,
  BLOG_SEO_TITLE_MAX,
  BLOG_SUMMARY_MAX,
  BLOG_TITLE_MAX,
  BLOG_TITLE_MIN,
  blogSlugValidator,
  blogSummaryValidator,
  blogTitleValidator,
  publishBlocker,
} from './blog-form.validators';
import type { BlogPostEditResult } from './blog-post.resolver';
import { BlogRelatedPosts } from './blog-related-posts';

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const IMAGE_MAX_BYTES = 2 * 1024 * 1024;

/** Only the formats the API sanitizer keeps, so no toolbar button lies. */
const EDITOR_FORMATS = [
  'header',
  'bold',
  'italic',
  'underline',
  'strike',
  'code',
  'list',
  'blockquote',
  'code-block',
  'link',
  'image',
];

/** The small slice of Quill the form uses, typed without importing the library. */
interface QuillEditor {
  getModule(name: 'toolbar'): {
    addHandler(format: string, handler: () => void): void;
    container?: HTMLElement;
  };
  getSelection(focus?: boolean): { index: number; length: number } | null;
  getLength(): number;
  insertEmbed(index: number, type: string, value: string, source?: 'user' | 'api'): void;
  setSelection(index: number, length?: number, source?: 'user' | 'api'): void;
}

/**
 * Create/edit article (BO-L10/L11).
 *
 * One form, two modes: the edit route resolves the post before the first paint,
 * so a saved article never briefly renders blank. Draft save and publish differ
 * only in the status this method sends; the server owns sanitising, the slug
 * redirect and the audit trail.
 */
@Component({
  selector: 'app-blog-form',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    AssetUrlPipe,
    BlogRelatedPosts,
    FormField,
    JalaliDatepicker,
    LoadingDirective,
    ButtonDirective,
    Dialog,
    Editor,
    ErrorState,
    InputText,
    PageHeader,
    PersianDatePipe,
    PrimeTemplate,
    ProgressSpinner,
    Select,
    Textarea,
  ],
  templateUrl: './blog-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BlogForm implements OnChanges {
  private readonly blog = inject(BlogService);

  private readonly toast = inject(ToastService);

  private readonly router = inject(Router);

  private readonly destroyRef = inject(DestroyRef);

  private readonly permissions = inject(PERMISSIONS);

  readonly edit = input<BlogPostEditResult | null>(null);

  readonly loading = signal(false);

  readonly saving = signal(false);

  readonly saveError = signal<string | null>(null);

  readonly uploadError = signal<string | null>(null);

  readonly uploading = signal(false);

  readonly previewOpen = signal(false);

  readonly mediaOpen = signal(false);

  readonly mediaLoading = signal(false);

  readonly mediaAssets = signal<BlogMediaAsset[]>([]);

  readonly mediaSearch = new FormControl('', { nonNullable: true });

  readonly scheduleOpen = signal(false);

  readonly scheduleDate = new FormControl<string | null>(null, {
    validators: [Validators.required],
  });

  readonly scheduleTime = new FormControl('10:00', { nonNullable: true });

  readonly categories = signal<BlogCategory[]>([]);

  readonly categoryDialogOpen = signal(false);

  readonly categorySaving = signal(false);

  readonly categorySaveError = signal<string | null>(null);

  readonly coverMediaAssetId = signal<string | null>(null);

  readonly coverImageUrl = signal<string>('');

  readonly post = signal<BlogPost | null>(null);

  readonly relatedPosts = signal<BlogRelatedPost[]>([]);

  readonly relatedSuggestions = signal<BlogRelatedPost[]>([]);

  private readonly relatedSearch$ = new Subject<string>();

  readonly scheduleError = signal<string | null>(null);

  @ViewChild('inlineImage') private inlineImage?: ElementRef<HTMLInputElement>;

  private quill: QuillEditor | null = null;

  private saved = false;

  private slugEdited = false;

  private syncingSlug = false;

  private categorySlugEdited = false;

  private syncingCategorySlug = false;

  protected readonly editorFormats = EDITOR_FORMATS;

  protected readonly titleMin = BLOG_TITLE_MIN;
  protected readonly titleMax = BLOG_TITLE_MAX;
  protected readonly summaryMax = BLOG_SUMMARY_MAX;
  protected readonly seoTitleMax = BLOG_SEO_TITLE_MAX;
  protected readonly seoDescriptionMax = BLOG_SEO_DESCRIPTION_MAX;
  protected readonly coverImageAltMax = IMAGE_ALT_MAX;

  readonly categoryForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(80)],
    }),
    slug: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)],
    }),
  });

  readonly form = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [blogTitleValidator],
    }),
    slug: new FormControl('', {
      nonNullable: true,
      validators: [blogSlugValidator],
    }),
    summary: new FormControl('', {
      nonNullable: true,
      validators: [blogSummaryValidator],
    }),
    contentHtml: new FormControl('', { nonNullable: true }),
    categoryId: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    seoTitle: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(BLOG_SEO_TITLE_MAX)],
    }),
    seoDescription: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(BLOG_SEO_DESCRIPTION_MAX)],
    }),
    // Empty is legal: the storefront then prints the article title (U-11).
    coverImageAlt: new FormControl('', {
      nonNullable: true,
      validators: [seoLengthValidator(IMAGE_ALT_MAX)],
    }),
    relatedPostIds: new FormControl<string[]>([], { nonNullable: true }),
  });

  readonly isEdit = computed(() => this.post() !== null);

  readonly isLive = computed(() => {
    const status = this.post()?.effectiveStatus;

    return status === 'published' || status === 'scheduled';
  });

  readonly canPublish = computed(() => this.permissions().includes('blog.publish'));

  readonly canManage = computed(() => this.permissions().includes('blog.manage'));

  readonly categoryOptions = computed<SelectOption<string>[]>(() => [
    { label: 'انتخاب دسته…', value: '' },
    ...this.categories().map((category) => ({
      label: category.isActive ? category.name : `${category.name} (غیرفعال)`,
      value: category.id,
    })),
  ]);

  readonly titleCount = computed(() => formatDigits(this.form.controls.title.value.length));
  readonly summaryCount = computed(() => formatDigits(this.form.controls.summary.value.length));
  readonly contentCount = computed(() => formatDigits(this.form.controls.contentHtml.value.length));
  readonly seoTitleCount = computed(() => formatDigits(this.form.controls.seoTitle.value.length));
  readonly seoDescriptionCount = computed(() =>
    formatDigits(this.form.controls.seoDescription.value.length),
  );

  /** Alt length as the API measures it, in Persian digits for the counter. */
  coverImageAltCount(): string {
    return formatDigits(seoLength(this.form.controls.coverImageAlt.value));
  }

  /** Green inside the cap, red past it. */
  coverImageAltToneClass(): string {
    return SEO_TONE_CLASS[
      seoLength(this.form.controls.coverImageAlt.value) > IMAGE_ALT_MAX ? 'over' : 'ok'
    ];
  }

  /**
   * The preview's alt is the one that will be saved, so the panel never shows a
   * description the site will not print. Empty falls back to the title, which is
   * what the storefront does with a null alt.
   */
  coverPreviewAlt(): string {
    const typed = this.form.controls.coverImageAlt.value.trim();

    return typed === '' ? this.form.controls.title.value.trim() || 'کاور مقاله' : typed;
  }

  readonly editError = computed(() => {
    const result = this.edit();

    return result && 'error' in result ? result.error : null;
  });

  constructor() {
    this.form.controls.title.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((title) => {
        if (this.slugEdited) {
          return;
        }

        this.syncingSlug = true;
        this.form.controls.slug.setValue(slugify(title));
        this.syncingSlug = false;
      });

    this.form.controls.slug.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (!this.syncingSlug) {
        this.slugEdited = true;
      }
    });

    this.categoryForm.controls.name.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((name) => {
        if (this.categorySlugEdited) {
          return;
        }

        this.syncingCategorySlug = true;
        this.categoryForm.controls.slug.setValue(slugify(name));
        this.syncingCategorySlug = false;
      });

    this.categoryForm.controls.slug.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (!this.syncingCategorySlug) {
          this.categorySlugEdited = true;
        }
      });

    this.mediaSearch.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadMedia());

    this.relatedSearch$
      .pipe(
        debounceTime(250),
        switchMap((query) => this.blog.list({ q: query.trim(), page: 1, pageSize: 20 })),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (page) => {
          const selfId = this.post()?.id;
          const chosen = new Set(this.relatedPosts().map((item) => item.id));

          this.relatedSuggestions.set(
            page.items
              .filter((item) => item.id !== selfId && !chosen.has(item.id))
              .map((item) => ({
                id: item.id,
                title: item.title,
                slug: item.slug,
                status: item.status,
              })),
          );
        },
        error: () => this.relatedSuggestions.set([]),
      });

    this.loadCategories();
    this.loadFromInput();

    const beforeUnload = (event: BeforeUnloadEvent): void => {
      if (this.hasUnsavedChanges()) {
        event.preventDefault();
        event.returnValue = '';
      }
    };

    window.addEventListener('beforeunload', beforeUnload);
    this.destroyRef.onDestroy(() => window.removeEventListener('beforeunload', beforeUnload));
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['edit']) {
      this.loadFromInput();
    }
  }

  /** `CanDeactivate` reads this; a saved form must not ask on its own redirect. */
  hasUnsavedChanges(): boolean {
    return !this.saved && this.form.dirty;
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

    if (control.errors?.['maxlength']) {
      return `حداکثر ${formatDigits(control.errors['maxlength'].requiredLength)} کاراکتر مجاز است.`;
    }

    return null;
  }

  searchRelated(query: string): void {
    this.relatedSearch$.next(query);
  }

  addRelated(post: BlogRelatedPost): void {
    if (
      post.id === this.post()?.id ||
      this.relatedPosts().length >= 6 ||
      this.relatedPosts().some((item) => item.id === post.id)
    ) {
      return;
    }

    this.relatedPosts.update((list) => [...list, post]);
    this.syncRelatedPostIds();
  }

  removeRelated(id: string): void {
    this.relatedPosts.update((list) => list.filter((post) => post.id !== id));
    this.syncRelatedPostIds();
  }

  moveRelated(event: { index: number; direction: -1 | 1 }): void {
    const list = [...this.relatedPosts()];
    const target = event.index + event.direction;

    if (target < 0 || target >= list.length) {
      return;
    }

    [list[event.index], list[target]] = [list[target], list[event.index]];
    this.relatedPosts.set(list);
    this.syncRelatedPostIds();
  }

  private syncRelatedPostIds(): void {
    this.form.controls.relatedPostIds.setValue(this.relatedPosts().map((post) => post.id));
  }

  categoryFieldError(name: string): string | null {
    const control = this.categoryForm.get(name);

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

    if (control.errors?.['minlength']) {
      return 'حداقل ۲ کاراکتر.';
    }

    if (control.errors?.['maxlength']) {
      return 'حداکثر ۸۰ کاراکتر.';
    }

    return null;
  }

  openCategoryDialog(): void {
    if (!this.canManage()) {
      return;
    }

    this.categorySaveError.set(null);
    this.syncingCategorySlug = true;
    this.categoryForm.reset({ name: '', slug: '' });
    this.syncingCategorySlug = false;
    this.categorySlugEdited = false;
    this.categoryForm.markAsPristine();
    this.categoryDialogOpen.set(true);
  }

  closeCategoryDialog(): void {
    this.categoryDialogOpen.set(false);
  }

  /** Creates the category inline, then selects it on the article. */
  saveCategory(): void {
    if (this.categorySaving() || !this.canManage()) {
      return;
    }

    this.categoryForm.markAllAsTouched();
    this.categorySaveError.set(null);

    if (this.categoryForm.invalid) {
      this.categorySaveError.set('نام و اسلاگ دسته را کامل کنید.');
      return;
    }

    const value = this.categoryForm.getRawValue();
    const input = {
      name: value.name.trim(),
      slug: value.slug.trim(),
      displayOrder: Math.max(0, ...this.categories().map((item) => item.displayOrder)) + 1,
      isActive: true,
    };

    this.categorySaving.set(true);
    this.blog.createCategory(input).subscribe({
      next: (created) => {
        this.categorySaving.set(false);
        this.categories.update((list) => [...list, created]);
        this.form.controls.categoryId.setValue(created.id);
        this.categoryDialogOpen.set(false);
        this.toast.success('دسته ساخته شد.');
      },
      error: (error: unknown) => {
        this.categorySaving.set(false);

        if (error instanceof ApiErrorClass && error.fields) {
          for (const [field, messages] of Object.entries(error.fields)) {
            const control = this.categoryForm.get(field);

            if (control && messages.length > 0) {
              control.setErrors({ server: messages[0] });
              control.markAsTouched();
            }
          }
        }

        this.categorySaveError.set(
          error instanceof ApiErrorClass ? error.message : 'ساخت دسته ناموفق بود.',
        );
      },
    });
  }

  /** Takes over Quill's image button so the file goes to the media library. */
  onEditorInit(event: EditorInitEvent): void {
    const editor = event.editor as QuillEditor | null;

    if (!editor) {
      return;
    }

    this.quill = editor;
    const toolbar = editor.getModule('toolbar');
    toolbar.addHandler('image', () => this.inlineImage?.nativeElement.click());

    // Quill copies the header select's aria-label onto its wrapper span, which
    // has no role, and leaves the role="button" label unnamed (BO-P10).
    const picker = toolbar.container?.querySelector<HTMLElement>('.ql-picker.ql-header');
    const pickerLabel = picker?.querySelector<HTMLElement>('.ql-picker-label');
    const pickerName = picker?.getAttribute('aria-label');
    if (picker && pickerLabel && pickerName) {
      picker.removeAttribute('aria-label');
      pickerLabel.setAttribute('aria-label', pickerName);
    }
  }

  uploadInlineImage(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) {
      return;
    }

    if (!IMAGE_TYPES.includes(file.type)) {
      this.toast.error('فقط تصویر PNG، JPG یا WebP مجاز است.');
      input.value = '';
      return;
    }

    if (file.size > IMAGE_MAX_BYTES) {
      this.toast.error('حجم تصویر نباید بیشتر از ۲ مگابایت باشد.');
      input.value = '';
      return;
    }

    this.blog.uploadMedia(file).subscribe({
      next: (asset) => {
        const quill = this.quill;

        if (quill) {
          const range = quill.getSelection(true);
          const index = range?.index ?? quill.getLength();
          quill.insertEmbed(index, 'image', resolveAssetUrl(asset.url), 'user');
          quill.setSelection(index + 1, 0, 'user');
        }

        input.value = '';
      },
      error: () => {
        this.toast.error('بارگذاری تصویر ناموفق بود.');
        input.value = '';
      },
    });
  }

  saveDraft(): void {
    // An existing article keeps its stored status: saving a live article must
    // not silently unpublish it.
    this.save(this.post()?.status ?? 'draft');
  }

  publishNow(): void {
    this.save('published', new Date().toISOString());
  }

  openSchedule(): void {
    this.scheduleError.set(null);
    this.scheduleDate.setValue(null);
    this.scheduleTime.setValue('10:00');
    this.scheduleOpen.set(true);
  }

  confirmSchedule(): void {
    this.scheduleDate.markAsTouched();
    this.scheduleError.set(null);

    if (this.scheduleDate.invalid) {
      this.scheduleError.set('تاریخ انتشار را انتخاب کنید.');
      return;
    }

    const [year, month, day] = (this.scheduleDate.value ?? '').split('-').map(Number);
    const [hour, minute] = this.scheduleTime.value.split(':').map(Number);
    const moment = new Date(year, month - 1, day, hour, minute, 0, 0);

    if (Number.isNaN(moment.getTime())) {
      this.scheduleError.set('تاریخ یا ساعت معتبر نیست.');
      return;
    }

    this.scheduleOpen.set(false);
    this.save('scheduled', moment.toISOString());
  }

  openPreview(): void {
    this.previewOpen.set(true);
  }

  openMedia(): void {
    this.mediaOpen.set(true);
    this.loadMedia();
  }

  selectMedia(asset: BlogMediaAsset): void {
    this.coverMediaAssetId.set(asset.id);
    this.coverImageUrl.set(asset.url);
    this.mediaOpen.set(false);
    this.form.markAsDirty();
  }

  removeCover(): void {
    this.coverMediaAssetId.set(null);
    this.coverImageUrl.set('');
    this.form.markAsDirty();
  }

  uploadCover(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) {
      return;
    }

    if (!IMAGE_TYPES.includes(file.type)) {
      this.uploadError.set('فقط تصویر PNG، JPG یا WebP مجاز است.');
      input.value = '';
      return;
    }

    if (file.size > IMAGE_MAX_BYTES) {
      this.uploadError.set('حجم تصویر نباید بیشتر از ۲ مگابایت باشد.');
      input.value = '';
      return;
    }

    this.uploadError.set(null);
    this.uploading.set(true);

    this.blog.uploadMedia(file).subscribe({
      next: (asset) => {
        this.uploading.set(false);
        this.coverMediaAssetId.set(asset.id);
        this.coverImageUrl.set(asset.url);
        this.form.markAsDirty();
      },
      error: () => {
        this.uploading.set(false);
        this.uploadError.set('بارگذاری تصویر ناموفق بود.');
      },
    });
    input.value = '';
  }

  retryLoad(): void {
    void this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
  }

  /** The publish gate's sentence, or null when the article can go live. */
  publishBlockerMessage(): string | null {
    return publishBlocker({
      title: this.form.controls.title.value,
      contentHtml: this.form.controls.contentHtml.value,
      categoryId: this.form.controls.categoryId.value,
      coverMediaAssetId: this.coverMediaAssetId(),
    });
  }

  /** True only for an article that is not already public. */
  publishBlocked(): boolean {
    return !this.isLive() && this.publishBlockerMessage() !== null;
  }

  private save(status: BlogPostStatus, publishedAtUtc: string | null = null): void {
    if (this.saving()) {
      return;
    }

    this.form.markAllAsTouched();
    this.form.controls.seoTitle.markAsTouched();
    this.form.controls.seoDescription.markAsTouched();
    this.saveError.set(null);
    this.clearServerErrors();

    if (this.form.invalid) {
      this.saveError.set('فیلدهای مشخص‌شده را اصلاح کنید.');
      return;
    }

    if (status !== 'draft' && !this.isLive()) {
      const blocker = this.publishBlockerMessage();

      if (blocker) {
        this.saveError.set(blocker);
        return;
      }
    }

    const value = this.form.getRawValue();
    const current = this.post();
    const payload = {
      title: value.title.trim(),
      slug: value.slug.trim(),
      summary: value.summary.trim(),
      contentHtml: value.contentHtml,
      categoryId: value.categoryId,
      coverMediaAssetId: this.coverMediaAssetId(),
      coverImageAlt: value.coverImageAlt.trim(),
      seoTitle: value.seoTitle.trim(),
      seoDescription: value.seoDescription.trim(),
      status,
      publishedAtUtc:
        status === 'scheduled'
          ? publishedAtUtc
          : status === 'published'
            ? (publishedAtUtc ??
              (current?.publishedAtUtc ? new Date(current.publishedAtUtc).toISOString() : null))
            : null,
      rowVersion: current?.rowVersion,
      relatedPostIds: value.relatedPostIds,
    };

    this.saving.set(true);
    const request = current ? this.blog.update(current.id, payload) : this.blog.create(payload);

    request.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.saved = true;
        this.toast.success(
          status === 'draft'
            ? 'مقاله ذخیره شد.'
            : status === 'scheduled'
              ? 'زمان انتشار ذخیره شد.'
              : 'مقاله منتشر شد.',
        );

        if (!current) {
          void this.router.navigate(['/blog', saved.id, 'edit'], { replaceUrl: true });
          return;
        }

        // PUT answers only id/slug/status/rowVersion, so re-read the record:
        // hydrating from the short answer would blank the title and the cover.
        this.blog.get(saved.id).subscribe({
          next: (fresh) => {
            this.post.set(fresh);
            this.hydrate(fresh);
          },
          error: () => this.toast.error('مقاله ذخیره شد، اما دریافت نسخهٔ تازه ناموفق بود.'),
        });
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.onSaveError(error);
      },
    });
  }

  private onSaveError(error: unknown): void {
    if (error instanceof ApiErrorClass) {
      if (error.fields) {
        for (const [field, messages] of Object.entries(error.fields)) {
          const control = this.form.get(field);

          if (control && messages.length > 0) {
            control.setErrors({ server: messages[0] });
            control.markAsTouched();
          }
        }
      }

      this.saveError.set(error.message);
      return;
    }

    this.saveError.set('ذخیرهٔ مقاله ناموفق بود. دوباره تلاش کنید.');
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

  private loadFromInput(): void {
    const result = this.edit();

    if (!result) {
      return;
    }

    if ('error' in result) {
      return;
    }

    this.hydrate(result.post);
  }

  private hydrate(post: BlogPost): void {
    this.slugEdited = true;
    this.post.set(post);
    this.relatedPosts.set([...(post.relatedPosts ?? [])]);
    this.form.reset({
      title: post.title,
      slug: post.slug,
      summary: post.summary,
      contentHtml: post.contentHtml,
      categoryId: post.categoryId,
      seoTitle: post.seoTitle,
      seoDescription: post.seoDescription,
      coverImageAlt: post.coverImageAlt ?? '',
      relatedPostIds: (post.relatedPosts ?? []).map((item) => item.id),
    });
    this.coverMediaAssetId.set(post.coverMediaAssetId);
    this.coverImageUrl.set(post.coverImageUrl ?? '');
    this.form.markAsPristine();
    this.saveError.set(null);
    this.saved = false;
  }

  private loadCategories(): void {
    this.blog
      .categories()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (categories) => this.categories.set(categories),
        error: () => this.categories.set([]),
      });
  }

  private loadMedia(): void {
    this.mediaLoading.set(true);
    this.blog
      .media(this.mediaSearch.value)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.mediaLoading.set(false);
          this.mediaAssets.set(page.items);
        },
        error: () => {
          this.mediaLoading.set(false);
          this.mediaAssets.set([]);
        },
      });
  }
}
