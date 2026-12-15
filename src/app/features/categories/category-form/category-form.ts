import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ConfirmService } from '@core/services/confirm';
import { environment } from '@env/environment';
import { LoadingDirective } from '@shared/directives/loading.directive';
import { ApiError } from '@shared/models';
import { AssetUrlPipe } from '@shared/pipes/asset-url.pipe';
import { PersianDigitsPipe, formatDigits } from '@shared/pipes/persian-digits.pipe';
import {
  IMAGE_ALT_MAX,
  SEO_DESCRIPTION_LONG,
  SEO_DESCRIPTION_MAX,
  SEO_TITLE_LONG,
  SEO_TITLE_MAX,
  SEO_TONE_CLASS,
  seoLength,
  seoLengthTone,
  seoLengthValidator,
} from '@shared/utils/seo';
import type { SeoLengthTone } from '@shared/utils/seo';
import { slugify } from '@shared/utils/slugify';
import { PrimeTemplate } from 'primeng/api';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { Textarea } from 'primeng/textarea';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { take } from 'rxjs';

import { allowedParents, findSiblings } from '../category-hierarchy';
import type { CategoryInput, CategoryNode } from '../models/category.model';
import { CategoriesService } from '../services/categories.service';

import {
  CATEGORY_IMAGE_ACCEPT,
  CATEGORY_IMAGE_HINT,
  categoryImageErrorMessage,
  validateCategoryImageFile,
} from './category-image';
import {
  categoryNameValidator,
  categoryOrderValidator,
  categorySlugValidator,
  isDuplicateName,
} from './category-validators';

/** The PrimeIcons the picker offers; the value is the class the row stores. */
const ICON_OPTIONS = [
  { label: 'پوشه', value: 'pi pi-folder' },
  { label: 'پوشهٔ باز', value: 'pi pi-folder-open' },
  { label: 'نقشهٔ سایت', value: 'pi pi-sitemap' },
  { label: 'جعبه', value: 'pi pi-box' },
  { label: 'تحریر', value: 'pi pi-pen-to-square' },
  { label: 'کتاب', value: 'pi pi-book' },
  { label: 'کاغذ و پرونده', value: 'pi pi-file' },
  { label: 'پیوست', value: 'pi pi-paperclip' },
  { label: 'حافظه', value: 'pi pi-database' },
  { label: 'سرور', value: 'pi pi-server' },
  { label: 'کابل', value: 'pi pi-link' },
  { label: 'وای‌فای', value: 'pi pi-wifi' },
  { label: 'موبایل', value: 'pi pi-mobile' },
  { label: 'تبلت', value: 'pi pi-tablet' },
  { label: 'کامپیوتر', value: 'pi pi-desktop' },
  { label: 'هدفون', value: 'pi pi-headphones' },
  { label: 'میکروفون', value: 'pi pi-microphone' },
  { label: 'صدا', value: 'pi pi-volume-up' },
  { label: 'صدای کم', value: 'pi pi-volume-down' },
  { label: 'دوربین', value: 'pi pi-camera' },
  { label: 'ویدئو', value: 'pi pi-video' },
  { label: 'پخش', value: 'pi pi-play-circle' },
  { label: 'تصویر', value: 'pi pi-image' },
  { label: 'پالت رنگ', value: 'pi pi-palette' },
  { label: 'چاپگر', value: 'pi pi-print' },
  { label: 'باتری', value: 'pi pi-bolt' },
  { label: 'روشنایی', value: 'pi pi-lightbulb' },
  { label: 'قاب و محافظ', value: 'pi pi-shield' },
  { label: 'ابزار', value: 'pi pi-wrench' },
  { label: 'تنظیمات', value: 'pi pi-cog' },
  { label: 'اسلایدر', value: 'pi pi-sliders-h' },
  { label: 'فیلتر', value: 'pi pi-filter' },
  { label: 'کیف اداری', value: 'pi pi-briefcase' },
  { label: 'برچسب', value: 'pi pi-tag' },
  { label: 'ستاره', value: 'pi pi-star' },
  { label: 'هدیه', value: 'pi pi-gift' },
  { label: 'تخفیف و بلیت', value: 'pi pi-ticket' },
  { label: 'کارت بانکی', value: 'pi pi-credit-card' },
  { label: 'کیف پول', value: 'pi pi-wallet' },
  { label: 'سبد خرید', value: 'pi pi-shopping-cart' },
  { label: 'ارسال', value: 'pi pi-truck' },
  { label: 'ساختمان', value: 'pi pi-building' },
  { label: 'خانه', value: 'pi pi-home' },
  { label: 'نمودار', value: 'pi pi-chart-bar' },
  { label: 'نمودار خطی', value: 'pi pi-chart-line' },
  { label: 'ساعت', value: 'pi pi-clock' },
  { label: 'تقویم', value: 'pi pi-calendar' },
  { label: 'ماشین‌حساب', value: 'pi pi-calculator' },
  { label: 'کاربر', value: 'pi pi-user' },
  { label: 'کاربران', value: 'pi pi-users' },
  { label: 'نظر', value: 'pi pi-comments' },
  { label: 'ایمیل', value: 'pi pi-envelope' },
  { label: 'تلفن', value: 'pi pi-phone' },
  { label: 'مکان', value: 'pi pi-map-marker' },
  { label: 'خودرو', value: 'pi pi-car' },
  { label: 'جهان', value: 'pi pi-globe' },
  { label: 'قلب', value: 'pi pi-heart' },
  { label: 'پسند', value: 'pi pi-thumbs-up' },
  { label: 'بدون دسته', value: 'pi pi-inbox' },
];

/**
 * The create/edit category form (BO-G02), rendered inside the page's dialog.
 *
 * WHY THE FORM IS NOT THE DIALOG
 * ------------------------------
 * A component that owns `p-dialog` cannot be mounted in a story or a spec without
 * animation/overlay providers, and the page already has one dialog for both
 * modes. This component is the form only: the page decides when it is on screen.
 *
 * TRACE — «آزمایشی» with no slug typed:
 *
 *   1. `name.valueChanges` → `slugEdited` is false → `slugify('آزمایشی')` writes
 *      `azmayeshi` into the slug control.
 *   2. The user edits the slug by hand → `slugEdited` = true; the name no longer
 *      rewrites it.
 *   3. «ذخیره» → `save()`: local validators first, then the duplicate-name check
 *      against the SIBLINGS (same parent, excluding this node).
 *   4. Create posts, edit puts; a 422 with `fields` lands under the field it names
 *      (tc 5) and the dialog stays open with the typed values.
 *   5. The page closes the dialog and refetches the tree, so the new row (and its
 *      icon) appears without a manual reload (tc 7/10).
 */
@Component({
  selector: 'app-category-form',
  imports: [
    AssetUrlPipe,
    InputText,
    LoadingDirective,
    PersianDigitsPipe,
    PrimeTemplate,
    ReactiveFormsModule,
    Select,
    Textarea,
    ToggleSwitch,
  ],
  templateUrl: './category-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoryForm {
  private readonly categories = inject(CategoriesService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly confirm = inject(ConfirmService);

  /** The node being edited, or `null` for a new root category. */
  readonly category = input<CategoryNode | null>(null);

  /** The full tree; the form uses it for paths, allowed parents and siblings. */
  readonly tree = input<readonly CategoryNode[]>([]);

  /** The position a new category takes: one past the last sibling (BO-G03). */
  readonly defaultOrder = input<number>(1);

  readonly saved = output<CategoryNode>();
  readonly cancelled = output<void>();

  readonly saving = signal(false);
  readonly saveError = signal<string | null>(null);
  readonly duplicateName = signal(false);

  /** Server field messages, kept outside the controls so they survive a re-render. */
  private readonly serverErrors = signal<Readonly<Record<string, string>>>({});

  readonly form = this.fb.nonNullable.group({
    name: ['', categoryNameValidator],
    slug: ['', categorySlugValidator],
    icon: ['pi pi-folder', Validators.required],
    image: ['', Validators.required],
    // Empty is legal: the storefront then uses the category name. The cap is the
    // API's 200 (U-11); the counter is a hint, the validator is the rule.
    imageAlt: ['', seoLengthValidator(IMAGE_ALT_MAX)],
    order: [1, categoryOrderValidator],
    isActive: [true],
    description: [''],
    // Empty is legal: the storefront then keeps its generated meta (U-08). The
    // validators carry the hard caps only; 60/155 is a counter, not a rule.
    seoTitle: ['', seoLengthValidator(SEO_TITLE_MAX)],
    seoDescription: ['', seoLengthValidator(SEO_DESCRIPTION_MAX)],
    // U-13: empty categories stay hidden, thin ones stay out of Google's index.
    noIndex: [false],
    faq1Question: [''],
    faq1Answer: [''],
    faq2Question: [''],
    faq2Answer: [''],
    faq3Question: [''],
    faq3Answer: [''],
    // '' is the «no parent» sentinel: PrimeNG's select shows a null option as the
    // placeholder, so the roots entry needs a real value to be selectable.
    parentId: [''],
  });

  /**
   * The SEO meter's inputs, as signals. OnPush does not track a plain
   * `control.value` read, so a programmatic write would leave the meter on its
   * first paint; one `valueChanges` subscription per field fixes that.
   */
  protected readonly seoTitleValue = toSignal(this.form.controls.seoTitle.valueChanges, {
    initialValue: this.form.controls.seoTitle.value,
  });

  protected readonly seoDescriptionValue = toSignal(
    this.form.controls.seoDescription.valueChanges,
    { initialValue: this.form.controls.seoDescription.value },
  );

  readonly iconOptions = ICON_OPTIONS;

  /** The server URL or the local `blob:` preview of the picked image. */
  readonly imagePreview = signal('');

  /** The file picked this session; uploaded only when «ذخیره» is pressed. */
  readonly imageFile = signal<File | null>(null);

  /** Inline slot for a rejected file or a failed upload. */
  readonly imageError = signal<string | null>(null);

  /** Only the `blob:` this form created; a server URL is never revoked. */
  private localImageUrl: string | null = null;

  readonly isEdit = computed(() => this.category() !== null);

  /** «بدون والد» plus every parent that keeps the moved subtree inside three levels. */
  readonly parentOptions = computed(() => [
    { label: '— بدون والد (دستهٔ اصلی) —', value: '' },
    ...allowedParents(this.tree(), this.category()),
  ]);

  private slugEdited = false;

  constructor() {
    /**
     * Hydrate on open, reset on create: the page mounts one form instance and
     * flips `category` between rows, so the effect is the single entry point.
     */
    effect(() => {
      const category = this.category();
      this.slugEdited = category !== null;
      this.revokeLocalImage();
      this.form.reset({
        name: category?.name ?? '',
        slug: category?.slug ?? '',
        icon: category?.icon ?? 'pi pi-folder',
        image: category?.image ?? '',
        imageAlt: category?.imageAlt ?? '',
        order: category?.order ?? this.defaultOrder(),
        isActive: category?.isActive ?? true,
        description: category?.description ?? '',
        seoTitle: category?.seoTitle ?? '',
        seoDescription: category?.seoDescription ?? '',
        noIndex: category?.noIndex ?? false,
        faq1Question: category?.faqs?.[0]?.question ?? '',
        faq1Answer: category?.faqs?.[0]?.answer ?? '',
        faq2Question: category?.faqs?.[1]?.question ?? '',
        faq2Answer: category?.faqs?.[1]?.answer ?? '',
        faq3Question: category?.faqs?.[2]?.question ?? '',
        faq3Answer: category?.faqs?.[2]?.answer ?? '',
        parentId:
          category?.parentId === null || category?.parentId === undefined
            ? ''
            : String(category.parentId),
      });
      this.imageFile.set(null);
      this.imagePreview.set(category?.image ?? '');
      this.imageError.set(null);
      this.serverErrors.set({});
      this.duplicateName.set(false);
      this.saveError.set(null);
    });

    this.form.controls.name.valueChanges.subscribe((name) => {
      if (!this.slugEdited) {
        this.form.controls.slug.setValue(slugify(name));
      }
    });

    this.destroyRef.onDestroy(() => this.revokeLocalImage());
  }

  /** A manual slug edit wins over the generated one (tc 3). */
  onSlugInput(): void {
    this.slugEdited = true;
  }

  /** A getter, not a field: the constants live in the eager spec graph too. */
  get imageAccept(): string {
    return CATEGORY_IMAGE_ACCEPT;
  }

  get imageHint(): string {
    return CATEGORY_IMAGE_HINT;
  }

  /**
   * The SEO limits as getters, not fields: the constants live in the eager spec
   * graph too, and a field initialiser could run before that module is ready.
   */
  get seoTitleMax(): number {
    return SEO_TITLE_MAX;
  }

  get seoDescriptionMax(): number {
    return SEO_DESCRIPTION_MAX;
  }

  /** The alt cap, as a getter for the same reason as the two above. */
  get imageAltMax(): number {
    return IMAGE_ALT_MAX;
  }

  /** Alt length as the API measures it: trimmed, one code point per character. */
  imageAltLength(): number {
    return seoLength(this.form.controls.imageAlt.value);
  }

  /** Red once the field is past the cap; there is no "long" hint for alt. */
  imageAltToneClass(): string {
    return SEO_TONE_CLASS[this.imageAltLength() > IMAGE_ALT_MAX ? 'over' : 'ok'];
  }

  /** The SERP preview's domain, without the protocol a search result never prints. */
  get siteHost(): string {
    return environment.SITE_URL.replace(/^https?:\/\//, '');
  }

  /** Trimmed code-point length — the same number the server measures (U-08). */
  seoTitleLength(): number {
    return seoLength(this.seoTitleValue());
  }

  seoDescriptionLength(): number {
    return seoLength(this.seoDescriptionValue());
  }

  /** Counter tone: green to 60, amber to 70, red past the cap. */
  seoTitleTone(): SeoLengthTone {
    return seoLengthTone(this.seoTitleLength(), SEO_TITLE_LONG, SEO_TITLE_MAX);
  }

  seoDescriptionTone(): SeoLengthTone {
    return seoLengthTone(this.seoDescriptionLength(), SEO_DESCRIPTION_LONG, SEO_DESCRIPTION_MAX);
  }

  /** The counter's colour class for the current tone. */
  seoTitleToneClass(): string {
    return SEO_TONE_CLASS[this.seoTitleTone()];
  }

  seoDescriptionToneClass(): string {
    return SEO_TONE_CLASS[this.seoDescriptionTone()];
  }

  /**
   * True past either hard cap. The save path uses it to move the user to the
   * field that blocks the save; the button cannot bind it, or a keyboard user
   * would meet a dead button with no message explaining why.
   */
  seoOverLimit(): boolean {
    return (
      this.seoTitleLength() > SEO_TITLE_MAX || this.seoDescriptionLength() > SEO_DESCRIPTION_MAX
    );
  }

  /** The two SEO inputs, focused when the save is refused for their length. */
  private readonly seoTitleField = viewChild<ElementRef<HTMLInputElement>>('seoTitleField');

  private readonly seoDescriptionField =
    viewChild<ElementRef<HTMLTextAreaElement>>('seoDescriptionField');

  /** The saved alt verbatim: empty stays empty, so the preview is what the site prints. */
  imageAltFor(): string {
    return this.form.controls.imageAlt.value.trim();
  }

  /**
   * Choose a category image. The file is validated here and uploaded on «ذخیره»;
   * the control holds the `blob:` preview until the server URL replaces it, so a
   * required `image` field is valid while the file waits in memory.
   */
  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    // Reset so picking the SAME file again fires `change` once more.
    input.value = '';

    if (!file) {
      return;
    }

    const error = validateCategoryImageFile(file);

    if (error !== null) {
      this.imageError.set(categoryImageErrorMessage(file, error));
      return;
    }

    this.revokeLocalImage();
    const preview = URL.createObjectURL(file);
    this.localImageUrl = preview;
    this.imageFile.set(file);
    this.imagePreview.set(preview);
    this.form.controls.image.setValue(preview);
    this.form.controls.image.markAsTouched();
    this.imageError.set(null);
  }

  /** Clear the image; the required rule blocks saving until another is picked. */
  removeImage(): void {
    this.revokeLocalImage();
    this.imageFile.set(null);
    this.imagePreview.set('');
    this.imageError.set(null);
    this.form.controls.image.setValue('');
    this.form.controls.image.markAsTouched();
  }

  /** Changing the parent makes the current parent's next slot the useful default. */
  onParentChange(parentId: string): void {
    const siblings = findSiblings(this.tree(), parentId === '' ? null : parentId);
    const next = siblings.reduce((max, node) => Math.max(max, node.order), 0) + 1;

    this.form.controls.order.setValue(next);
    this.duplicateName.set(false);
  }

  /** First visible message for a field: server copy first, then the local rule. */
  errorFor(
    field:
      'name' | 'slug' | 'order' | 'icon' | 'image' | 'imageAlt' | 'seoTitle' | 'seoDescription',
  ): string | null {
    if (field === 'name' && this.duplicateName()) {
      return 'دسته‌ای با این نام در همین سطح وجود دارد.';
    }

    const server = this.serverErrors()[field];

    if (server) {
      return server;
    }

    const control = this.form.controls[field];

    if (!control.touched || !control.errors) {
      return null;
    }

    if (control.errors['required']) {
      if (field === 'icon') {
        return 'آیکون دسته الزامی است.';
      }

      if (field === 'image') {
        return 'تصویر دسته الزامی است.';
      }

      return field === 'name' ? 'نام دسته الزامی است.' : 'نامک (slug) الزامی است.';
    }

    if (control.errors['pattern']) {
      return 'فقط حروف انگلیسی، عدد و خط تیره مجاز است.';
    }

    if (control.errors['number'] || control.errors['negative']) {
      return 'یک عدد صحیح نامنفی وارد کنید.';
    }

    if (control.errors['maxlength']) {
      return `حداکثر ${formatDigits(control.errors['maxlength'].requiredLength)} کاراکتر مجاز است.`;
    }

    return 'مقدار واردشده معتبر نیست.';
  }

  /**
   * Validate → duplicate check → POST/PUT (tc 1/2/4/5/6).
   *
   * A validation failure marks controls and stops; a server 422 keeps the dialog
   * open with its fields mapped; a 201/200 reports the saved node upward.
   */
  async save(): Promise<void> {
    if (this.saving()) {
      return;
    }

    // A length the API will reject is refused here, at the field: marking the
    // controls is what renders the local maxlength sentence, and focus moves to
    // the one that is actually too long.
    if (this.seoOverLimit()) {
      this.blockOnSeo();
      return;
    }

    this.form.markAllAsTouched();
    this.serverErrors.set({});
    this.saveError.set(null);
    this.duplicateName.set(false);
    this.imageError.set(null);

    if (this.form.invalid) {
      return;
    }

    const value = this.form.getRawValue();
    const editing = this.category();

    for (const [questionValue, answerValue] of [
      [value.faq1Question, value.faq1Answer],
      [value.faq2Question, value.faq2Answer],
      [value.faq3Question, value.faq3Answer],
    ]) {
      const question = questionValue.trim();
      const answer = answerValue.trim();

      if ((question === '') !== (answer === '')) {
        this.saveError.set('برای هر سؤال متداول، هم سؤال و هم پاسخ را کامل بنویسید.');
        return;
      }
    }

    if (
      isDuplicateName(
        findSiblings(this.tree(), value.parentId === '' ? null : value.parentId),
        value.name,
        editing?.id,
      )
    ) {
      this.duplicateName.set(true);
      return;
    }

    if (editing && editing.slug !== value.slug.trim()) {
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

    const file = this.imageFile();

    if (!file) {
      this.saveCategory(value.image, editing);
      return;
    }

    this.categories
      .uploadImage(file)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (url) => {
          this.form.controls.image.setValue(url);
          this.imagePreview.set(url);
          this.imageFile.set(null);
          this.revokeLocalImage();
          this.saveCategory(url, editing);
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.imageError.set(this.imageUploadMessage(error));
        },
      });
  }

  /** Refuse the save at the field, with a message and focus (a11y gate U-08). */
  private blockOnSeo(): void {
    this.form.controls.seoTitle.markAsTouched();
    this.form.controls.seoDescription.markAsTouched();
    this.saveError.set('عنوان یا توضیح سئو از سقف مجاز بلندتر است؛ اول آن را کوتاه کنید.');

    const titleOver = this.seoTitleLength() > SEO_TITLE_MAX;
    const field = titleOver ? this.seoTitleField() : this.seoDescriptionField();

    field?.nativeElement.focus();
  }

  private saveCategory(image: string, editing: CategoryNode | null): void {
    const value = this.form.getRawValue();
    const dto: CategoryInput = {
      name: value.name.trim(),
      slug: value.slug.trim(),
      icon: value.icon,
      image,
      imageAlt: value.imageAlt.trim(),
      order: value.order,
      isActive: value.isActive,
      description: value.description.trim(),
      seoTitle: value.seoTitle.trim(),
      seoDescription: value.seoDescription.trim(),
      parentId: value.parentId === '' ? null : value.parentId,
      noIndex: value.noIndex,
      faqs: [
        [value.faq1Question, value.faq1Answer],
        [value.faq2Question, value.faq2Answer],
        [value.faq3Question, value.faq3Answer],
      ]
        .map(([question, answer]) => ({
          question: question.trim(),
          answer: answer.trim(),
        }))
        .filter((faq) => faq.question !== '' && faq.answer !== ''),
    };

    const request = editing
      ? this.categories.update(String(editing.id), dto)
      : this.categories.create(dto);

    request.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (node) => {
        this.saving.set(false);
        this.saved.emit(node);
      },
      error: (error: unknown) => {
        this.saving.set(false);

        if (error instanceof ApiError && error.isValidation) {
          this.applyServerErrors(error.fields);
          this.saveError.set(error.message);
          return;
        }

        this.saveError.set('ذخیرهٔ دسته ناموفق بود. دوباره تلاش کنید.');
      },
    });
  }

  cancel(): void {
    if (this.saving()) {
      return;
    }

    this.revokeLocalImage();
    this.cancelled.emit();
  }

  private imageUploadMessage(error: unknown): string {
    return error instanceof ApiError && error.message.trim() !== ''
      ? error.message
      : 'بارگذاری تصویر ناموفق بود. دوباره تلاش کنید.';
  }

  private revokeLocalImage(): void {
    if (this.localImageUrl === null) {
      return;
    }

    URL.revokeObjectURL(this.localImageUrl);
    this.localImageUrl = null;
  }

  private applyServerErrors(fields: Readonly<Record<string, readonly string[]>> | undefined): void {
    if (!fields) {
      return;
    }

    const messages: Record<string, string> = {};

    for (const [name, list] of Object.entries(fields)) {
      const message = list[0];

      if (!message) {
        continue;
      }

      messages[name] = message;
      this.form.get(name)?.markAsTouched();
    }

    this.serverErrors.set(messages);
  }
}
