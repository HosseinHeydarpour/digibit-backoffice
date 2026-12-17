import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnChanges,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type { SimpleChanges } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormField } from '@shared/components/form-field/form-field';
import { JalaliDatepicker } from '@shared/components/jalali-datepicker/jalali-datepicker';
import { LoadingDirective } from '@shared/directives/loading.directive';
import type { BannerPosition, SelectOption } from '@shared/models';
import { ApiError } from '@shared/models';
import { AssetUrlPipe } from '@shared/pipes/asset-url.pipe';
import { ButtonDirective } from 'primeng/button';
import { Checkbox } from 'primeng/checkbox';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { of, switchMap } from 'rxjs';

import { BANNER_POSITION_LABELS } from '../banner-labels';
import type { Banner, BannerInput } from '../models/banner.model';
import { BannersService } from '../services/banners.service';
import type { BannerLinkTarget, BannerLinkTargets } from '../services/banners.service';

import { bannerAspectClass, bannerAspectLabel, validateBannerImage } from './banner-image';
import {
  bannerAltValidator,
  bannerDateRangeValidator,
  bannerLinkValidator,
  bannerTitleValidator,
} from './banner-validators';

const DAY = 86_400_000;

/**
 * The API requires `to`; an open-ended banner travels as the last millisecond of
 * 9999 so the storefront's `To >= now` filter never expires it.
 *
 * shortcut: replace with a nullable `Banner.To` once the API supports it.
 */
export const BANNER_NO_END_DATE = Date.UTC(9999, 11, 31, 23, 59, 59, 999);

/** Any stored `to` past this year is the open-ended sentinel above. */
const NO_END_DATE_THRESHOLD = Date.UTC(9000, 0, 1);

interface PositionGuide {
  readonly image: string;
  readonly title: string;
  readonly text: string;
}

/** Where each slot really renders, with a screenshot of the storefront. */
const POSITION_GUIDES: Readonly<Record<BannerPosition, PositionGuide>> = {
  'home-top': {
    image: '/banner-guides/position-slider.png',
    title: 'اسلایدر بالای صفحه',
    text: 'اولین بخش زیر منو؛ همان اسلایدر بزرگ صفحهٔ اصلی. تصویر پهن (حدود ۱۶:۴) بگذار.',
  },
  'home-middle': {
    image: '/banner-guides/position-promos.png',
    title: 'تبلیغات میانهٔ صفحه — بنر اول',
    text: 'در بخش «تبلیغات و پیشنهادات ویژه»؛ در چیدمان راست‌به‌چپ، بنر سمت راست.',
  },
  sidebar: {
    image: '/banner-guides/position-promos.png',
    title: 'تبلیغات میانهٔ صفحه — بنر دوم',
    text: 'همان بخش؛ بنر دوم که کنار بنر اول (سمت چپ در RTL) نمایش داده می‌شود.',
  },
  'home-bottom': {
    image: '/banner-guides/position-bottom.png',
    title: 'بنر زیر برندها',
    text: 'بعد از بخش «محبوب‌ترین برندها» و بالای فوتر، تمام‌عرض. تصویر پهن (حدود ۱۶:۴) بگذار.',
  },
};

/** `millis` → `YYYY-MM-DD` in LOCAL time (the datepicker's contract). */
function toDateInput(millis: number): string {
  const date = new Date(millis);
  const pad = (value: number): string => String(value).padStart(2, '0');

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** A `YYYY-MM-DD` string → the first or last millisecond of that local day. */
function toMillis(value: string | null, endOfDay: boolean): number {
  if (!value) {
    return 0;
  }

  const [year, month, day] = value.split('-').map(Number);
  const start = new Date(year, month - 1, day).getTime();

  return endOfDay ? start + DAY - 1 : start;
}

/**
 * Banner create/edit form (BO-L02/L03/L05).
 *
 * The image is uploaded AT SAVE: picking a file only validates it and shows a
 * blob: preview whose aspect ratio follows the position. The payload carries
 * the server URL, never the blob.
 *
 * The link has two modes (`/products` vs `https://…`); the active field owns
 * the error, so the user is never told "the link" while looking at two inputs.
 */
@Component({
  selector: 'app-banner-form',
  imports: [
    ReactiveFormsModule,
    FormField,
    JalaliDatepicker,
    AssetUrlPipe,
    LoadingDirective,
    ButtonDirective,
    Checkbox,
    InputText,
    Select,
    ToggleSwitch,
  ],
  templateUrl: './banner-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BannerForm implements OnChanges, OnInit {
  private readonly banners = inject(BannersService);

  private readonly destroyRef = inject(DestroyRef);

  /** Live internal destinations; null until the first lookup answers. */
  private readonly targets = signal<BannerLinkTargets | null>(null);

  readonly targetsError = signal(false);

  /** `null` = create. */
  readonly banner = input<Banner | null>(null);

  readonly saved = output<Banner>();

  readonly cancelled = output<void>();

  readonly saving = signal(false);

  readonly saveError = signal<string | null>(null);

  readonly imageError = signal<string | null>(null);

  /** The stored URL (edit/prefill) — replaced by the upload's URL on save. */
  readonly imageUrl = signal('');

  /** A local blob URL for the picked-but-not-uploaded file. */
  private readonly objectUrl = signal('');

  private readonly file = signal<File | null>(null);

  readonly form = new FormGroup(
    {
      title: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, bannerTitleValidator],
      }),
      alt: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, bannerAltValidator],
      }),
      position: new FormControl<BannerPosition>('home-top', { nonNullable: true }),
      mode: new FormControl<'internal' | 'external'>('internal', { nonNullable: true }),
      internalLink: new FormControl('/products', { nonNullable: true }),
      externalLink: new FormControl('', { nonNullable: true }),
      from: new FormControl<string | null>(null, { validators: [Validators.required] }),
      to: new FormControl<string | null>(null),
      noEndDate: new FormControl(false, { nonNullable: true }),
      isActive: new FormControl(false, { nonNullable: true }),
    },
    { validators: [bannerLinkValidator, bannerDateRangeValidator] },
  );

  private readonly position = toSignal(this.form.controls.position.valueChanges, {
    initialValue: this.form.controls.position.value,
  });

  readonly noEndDate = toSignal(this.form.controls.noEndDate.valueChanges, {
    initialValue: false,
  });

  readonly positionGuide = computed(() => POSITION_GUIDES[this.position()]);

  get positionOptions(): SelectOption<BannerPosition>[] {
    return [
      { label: BANNER_POSITION_LABELS['home-top'], value: 'home-top' },
      { label: BANNER_POSITION_LABELS['home-middle'], value: 'home-middle' },
      { label: BANNER_POSITION_LABELS.sidebar, value: 'sidebar' },
      { label: BANNER_POSITION_LABELS['home-bottom'], value: 'home-bottom' },
    ];
  }

  get modeOptions(): SelectOption<'internal' | 'external'>[] {
    return [
      { label: 'آدرس داخلی', value: 'internal' },
      { label: 'آدرس بیرونی', value: 'external' },
    ];
  }

  /**
   * Fixed routes plus every live category, product, content page, blog post and
   * blog category. A stored link that is no longer in the list stays visible as
   * «آدرس فعلی» so editing it is explicit, and the server rejects it on save.
   */
  get pageOptions(): SelectOption<string>[] {
    const targets = this.targets();
    const options: BannerLinkTarget[] = targets
      ? [
          ...targets.fixedTargets,
          ...targets.categories,
          ...targets.products,
          ...targets.pages,
          ...targets.blogCategories,
          ...targets.blogPosts,
        ]
      : [
          { label: 'خانه', value: '/' },
          { label: 'همه محصولات', value: '/products' },
          { label: 'وبلاگ', value: '/blog' },
          { label: 'سوالات متداول', value: '/faq' },
          { label: 'تماس با ما', value: '/contact' },
        ];
    const current = this.form.controls.internalLink.value;

    if (current && !options.some((option) => option.value === current)) {
      options.unshift({ label: `آدرس فعلی — ${current}`, value: current });
    }

    return options;
  }

  readonly preview = computed(() => this.objectUrl() || this.imageUrl());

  readonly isExternal = computed(() => this.form.controls.mode.value === 'external');

  readonly aspectClass = computed(() => bannerAspectClass(this.form.controls.position.value));

  readonly aspectLabel = computed(() => bannerAspectLabel(this.form.controls.position.value));

  constructor() {
    this.destroyRef.onDestroy(() => this.revokeObjectUrl());
  }

  ngOnInit(): void {
    this.banners
      .linkTargets()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (targets) => this.targets.set(targets),
        error: () => this.targetsError.set(true),
      });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['banner']) {
      this.hydrate();
    }
  }

  /** File picked: validate, preview with a blob, keep the bytes for save. */
  onFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) {
      return;
    }

    const error = validateBannerImage(file);

    if (error) {
      this.imageError.set(error);
      input.value = '';

      return;
    }

    this.revokeObjectUrl();
    this.file.set(file);
    this.imageError.set(null);
    this.objectUrl.set(URL.createObjectURL(file));
  }

  removeImage(): void {
    this.revokeObjectUrl();
    this.file.set(null);
    this.imageUrl.set('');
    this.imageError.set(null);
  }

  /** A server error's field message, shown only after the field was touched. */
  fieldError(name: string): string | null {
    const control = this.form.get(name);

    if (!control?.touched) {
      return null;
    }

    const server = control.errors?.['server'];

    if (typeof server === 'string') {
      return server;
    }

    const errors = control.errors ?? {};

    if (errors['titleShort']) return 'عنوان باید حداقل ۳ کاراکتر باشد.';
    if (errors['titleLong']) return 'عنوان باید حداکثر ۶۰ کاراکتر باشد.';
    if (errors['altLong']) return 'متن جایگزین حداکثر ۱۰۰ کاراکتر باشد.';
    if (errors['link']) return 'آدرس معتبر نیست.';
    if (errors['toRequired']) return 'تاریخ پایان را انتخاب کن یا «بدون تاریخ پایان» را روشن کن.';
    if (errors['afterFrom']) return 'پایان بازه باید بعد از شروع باشد.';

    return null;
  }

  save(): void {
    if (this.saving()) {
      return;
    }

    this.form.markAllAsTouched();
    this.saveError.set(null);
    this.clearServerErrors();

    const active = this.form.controls.isActive.value;

    if (active && this.preview() === '') {
      this.imageError.set('بنر فعال باید تصویر داشته باشد.');
      return;
    }

    if (this.form.invalid) {
      this.saveError.set('اطلاعات فرم را کامل کنید.');
      return;
    }

    this.saving.set(true);

    const editing = this.banner();
    const file = this.file();

    of(file)
      .pipe(
        switchMap((picked) => (picked ? this.banners.upload(picked) : of(null))),
        switchMap((uploaded) => {
          const input = this.toInput(uploaded?.url ?? this.imageUrl());

          return editing ? this.banners.update(editing.id, input) : this.banners.create(input);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (banner) => {
          this.saving.set(false);
          this.saved.emit(banner);
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.onSaveError(error);
        },
      });
  }

  private hydrate(): void {
    const banner = this.banner();
    const now = Date.now();

    this.saveError.set(null);
    this.imageError.set(null);
    this.clearServerErrors();
    this.revokeObjectUrl();
    this.file.set(null);

    if (banner) {
      const internal = banner.link.startsWith('/');
      const openEnded = banner.to >= NO_END_DATE_THRESHOLD;

      this.imageUrl.set(banner.imageUrl);
      this.form.reset({
        title: banner.title,
        alt: banner.alt,
        position: banner.position,
        mode: internal ? 'internal' : 'external',
        internalLink: internal ? banner.link : '/products',
        externalLink: internal ? '' : banner.link,
        from: toDateInput(banner.from),
        to: toDateInput(openEnded ? now + 14 * DAY : banner.to),
        noEndDate: openEnded,
        isActive: banner.isActive,
      });

      return;
    }

    this.imageUrl.set('');
    this.form.reset({
      title: '',
      alt: '',
      position: 'home-top',
      mode: 'internal',
      internalLink: '/products',
      externalLink: '',
      from: toDateInput(now),
      to: toDateInput(now + 14 * DAY),
      noEndDate: false,
      isActive: false,
    });
  }

  private toInput(imageUrl: string): BannerInput {
    const value = this.form.getRawValue();

    return {
      title: value.title.trim(),
      alt: value.alt.trim(),
      imageUrl,
      link: value.mode === 'internal' ? value.internalLink.trim() : value.externalLink.trim(),
      position: value.position,
      from: toMillis(value.from, false),
      to: value.noEndDate ? BANNER_NO_END_DATE : toMillis(value.to, true),
      isActive: value.isActive,
    };
  }

  private onSaveError(error: unknown): void {
    if (error instanceof ApiError && error.fields) {
      for (const [field, messages] of Object.entries(error.fields)) {
        const control = this.form.get(field);

        if (control && messages.length > 0) {
          control.setErrors({ server: messages[0] });
          control.markAsTouched();
        }
      }

      return;
    }

    this.saveError.set(
      error instanceof ApiError ? error.message : 'ذخیرهٔ بنر ناموفق بود. دوباره تلاش کن.',
    );
  }

  private clearServerErrors(): void {
    for (const control of Object.values(this.form.controls)) {
      if (control.errors?.['server']) {
        const errors = { ...control.errors };
        delete errors['server'];
        control.setErrors(Object.keys(errors).length > 0 ? errors : null);
      }
    }
  }

  private revokeObjectUrl(): void {
    const url = this.objectUrl();

    if (url !== '') {
      URL.revokeObjectURL(url);
      this.objectUrl.set('');
    }
  }
}
