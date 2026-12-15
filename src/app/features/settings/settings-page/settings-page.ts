import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import type { AbstractControl, ValidationErrors } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { ErrorState } from '@shared/components/error-state/error-state';
import { FormField } from '@shared/components/form-field/form-field';
import { PageHeader } from '@shared/components/page-header/page-header';
import { LoadingDirective } from '@shared/directives/loading.directive';
import { ApiError } from '@shared/models';
import type { SelectOption } from '@shared/models';
import { AssetUrlPipe } from '@shared/pipes/asset-url.pipe';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { ButtonDirective } from 'primeng/button';
import { InputNumber } from 'primeng/inputnumber';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { Textarea } from 'primeng/textarea';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { catchError, forkJoin, map, of, switchMap, throwError } from 'rxjs';
import type { Observable } from 'rxjs';

import { LocationPicker } from '../location-picker/location-picker';
import type {
  PaymentGateway,
  Settings,
  SettingsUpdate,
  SmsProvider,
} from '../models/settings.model';
import { SettingsService } from '../services/settings.service';

type SettingsTab = 'store' | 'location' | 'payment' | 'sms' | 'seo';

const TABS: readonly SettingsTab[] = ['store', 'location', 'payment', 'sms', 'seo'];

/**
 * The strip's copy. Kept apart from `TABS` because the ids are also the
 * validation set (`tabFromUrl`, `save`) and the URL values — the labels and
 * icons are presentation only.
 */
const TAB_META: Readonly<Record<SettingsTab, { label: string; icon: string }>> = {
  store: { label: 'اطلاعات فروشگاه', icon: 'pi pi-shop' },
  location: { label: 'موقعیت مکانی', icon: 'pi pi-map-marker' },
  payment: { label: 'درگاه پرداخت', icon: 'pi pi-credit-card' },
  sms: { label: 'پیامک', icon: 'pi pi-comment' },
  seo: { label: 'سئو', icon: 'pi pi-search' },
};

const URL_PATTERN = /^https?:\/\/\S+$/;
const PHONE_PATTERN = /^09\d{9}$/;
const POSTAL_PATTERN = /^\d{10}$/;

/** The gateway's merchant id is a canonical 36-character UUID (US-D08/SEC-32). */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The merchant id, trimmed before the pattern. A value copied from the gateway
 * panel often carries a leading or trailing space; the payload trims it anyway,
 * so the validator must not reject what the save would send.
 */
function uuidValidator(control: AbstractControl): ValidationErrors | null {
  const value = typeof control.value === 'string' ? control.value.trim() : '';

  return UUID_PATTERN.test(value) ? null : { pattern: true };
}

/** One select row; the two unimplemented gateways stay visible but disabled (US-D08). */
interface GatewayOption {
  readonly label: string;
  readonly value: PaymentGateway;
  readonly disabled: boolean;
  readonly reason?: string;
}

/** The store logo and the OG image share the brand/banner limits (PNG/JPG/WebP, 2 MB). */
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const IMAGE_MAX = 2 * 1024 * 1024;

/** One rule for both pickers; the server repeats the limits. */
function imageFileError(file: File, label: string): string | null {
  if (!IMAGE_TYPES.includes(file.type)) {
    return 'فقط تصویر PNG، JPG یا WebP مجاز است.';
  }

  if (file.size > IMAGE_MAX) {
    return `حجم ${label} نباید بیشتر از ۲ مگابایت باشد.`;
  }

  return null;
}

/**
 * A failed `POST /media`. The picked file stays in the form, so «ذخیرهٔ همه» is
 * the retry — no second upload button.
 */
class ImageUploadError extends Error {
  constructor(readonly fileName: string) {
    super('image upload failed');
  }
}

function tabFromUrl(value: string | null): SettingsTab {
  return TABS.includes(value as SettingsTab) ? (value as SettingsTab) : 'store';
}

/**
 * Store settings — `/settings` (BO-M01..M07).
 *
 * Four tabs, four independent FormGroups, one save: the page is a single
 * transaction, so the bar at the bottom saves every changed group at once and
 * the dirty counter is the sum of the groups.
 *
 * Secrets are write-only. The inputs start EMPTY next to a «•••• 4321» hint;
 * leaving one empty keeps the stored key, typing replaces it, and the response
 * still carries only the mask.
 *
 * Images are a preview until save. Picking the store logo or the OG image only
 * validates the file and shows a `blob:`; «ذخیرهٔ همه» uploads through
 * `POST /media` and the payload carries the returned URL. «حذف» on the OG image
 * sends `''`, never `null`: an empty string is the explicit «clear» value, so
 * the payload shape never depends on the server's null handling.
 *
 * TRACE — changing the store phone and switching tabs:
 *   1. The store form becomes dirty; `dirtyCount` recomputes from its `events`.
 *   2. The tab click asks first («تغییرات ذخیره نشده») and only then writes
 *      `?tab=payment` — the forms themselves are never rebuilt.
 *   3. «ذخیرهٔ همه» sends all four groups (the key fields omitted when empty),
 *      then re-hydrates from the masked answer and clears every dirty flag.
 */
@Component({
  selector: 'app-settings-page',
  imports: [
    AssetUrlPipe,
    ReactiveFormsModule,
    PageHeader,
    FormField,
    LoadingDirective,
    ButtonDirective,
    InputNumber,
    InputText,
    Select,
    Textarea,
    ToggleSwitch,
    ErrorState,
    PersianDigitsPipe,
    LocationPicker,
  ],
  templateUrl: './settings-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsPage {
  private readonly settings = inject(SettingsService);

  private readonly toast = inject(ToastService);

  private readonly confirm = inject(ConfirmService);

  private readonly route = inject(ActivatedRoute);

  private readonly router = inject(Router);

  private readonly destroyRef = inject(DestroyRef);

  readonly activeTab = signal<SettingsTab>(
    tabFromUrl(this.route.snapshot.queryParamMap.get('tab')),
  );

  /** The strip: ids from `TABS`, copy from `TAB_META`. */
  readonly tabs = TABS.map((id) => ({ id, ...TAB_META[id] }));

  readonly loading = signal(true);

  readonly loadError = signal<string | null>(null);

  readonly saving = signal(false);

  readonly saveError = signal<string | null>(null);

  readonly testing = signal(false);

  readonly logoError = signal<string | null>(null);

  /** Bumped by every form event; makes `dirtyCount` recompute on changes. */
  private readonly formEvents = signal(0);

  readonly merchantKeyMasked = signal('');

  readonly hasMerchantKey = signal(false);

  private readonly lastSandbox = signal(false);

  readonly apiKeyMasked = signal('');

  readonly logoUrl = signal('');

  private readonly logoFile = signal<File | null>(null);

  private readonly logoObjectUrl = signal('');

  readonly logoPreview = computed(() => this.logoObjectUrl() || this.logoUrl());

  readonly ogImageUrl = signal('');

  readonly ogImageError = signal<string | null>(null);

  /** Announced once per pick/remove; the live region itself is always mounted. */
  readonly ogNotice = signal('');

  private readonly ogImageFile = signal<File | null>(null);

  private readonly ogImageObjectUrl = signal('');

  readonly ogImagePreview = computed(() => this.ogImageObjectUrl() || this.ogImageUrl());

  /** Focus target after a delete removes the button that had it. */
  private readonly ogInput = viewChild<ElementRef<HTMLInputElement>>('ogInput');

  readonly storeForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(3), Validators.maxLength(60)],
    }),
    description: new FormControl('', { nonNullable: true }),
    phone: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PHONE_PATTERN)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    province: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    city: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    postalCode: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(POSTAL_PATTERN)],
    }),
    address: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    enamadUrl: new FormControl('', { nonNullable: true }),
    instagram: new FormControl('', {
      nonNullable: true,
      validators: [Validators.pattern(URL_PATTERN)],
    }),
    telegram: new FormControl('', {
      nonNullable: true,
      validators: [Validators.pattern(URL_PATTERN)],
    }),
    whatsapp: new FormControl('', {
      nonNullable: true,
      validators: [Validators.pattern(URL_PATTERN)],
    }),
  });

  readonly locationForm = new FormGroup({
    latitude: new FormControl<number | null>(null, {
      validators: [Validators.min(-90), Validators.max(90)],
    }),
    longitude: new FormControl<number | null>(null, {
      validators: [Validators.min(-180), Validators.max(180)],
    }),
  });

  readonly paymentForm = new FormGroup({
    gateway: new FormControl<PaymentGateway>('zarinpal', { nonNullable: true }),
    merchantId: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, uuidValidator],
    }),
    sandbox: new FormControl(false, { nonNullable: true }),
  });

  readonly smsForm = new FormGroup({
    provider: new FormControl<SmsProvider>('kavenegar', { nonNullable: true }),
    sender: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    apiKey: new FormControl('', { nonNullable: true }),
    otpTemplate: new FormControl('', { nonNullable: true }),
    otpTemplateId: new FormControl<number | null>(null),
  });

  /**
   * SEO owns four text inputs; the OG image is a file picker, so it lives in
   * signals (`ogImageUrl`) like the store logo instead of a form control.
   */
  readonly seoForm = new FormGroup({
    metaTitle: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(70)],
    }),
    metaDescription: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(160)],
    }),
    keywords: new FormControl('', { nonNullable: true }),
  });

  get gatewayOptions(): GatewayOption[] {
    return [
      { label: 'زرین‌پال', value: 'zarinpal', disabled: false },
      {
        label: 'زیبال',
        value: 'zibal',
        disabled: true,
        reason: 'در این نسخه پیاده‌سازی نشده است.',
      },
      {
        label: 'آی‌دی‌پی',
        value: 'idpay',
        disabled: true,
        reason: 'در این نسخه پیاده‌سازی نشده است.',
      },
    ];
  }

  get providerOptions(): SelectOption<SmsProvider>[] {
    return [
      { label: 'کاوه‌نگار', value: 'kavenegar' },
      { label: 'SMS.ir', value: 'smsir' },
    ];
  }

  readonly isSmsIr = computed(() => {
    this.formEvents();

    return this.smsForm.controls.provider.value === 'smsir';
  });

  get tabOptions(): readonly SettingsTab[] {
    return TABS;
  }

  readonly dirtyCount = computed(() => {
    this.formEvents();

    return [this.storeForm, this.locationForm, this.paymentForm, this.smsForm, this.seoForm].filter(
      (form) => form.dirty,
    ).length;
  });

  readonly canSave = computed(() => this.dirtyCount() > 0 && !this.saving());

  readonly tabsDirty = computed(() => this.dirtyCount() > 0);

  /** The route's `canDeactivate` guard reads this (BO-M06 tc 3). */
  hasUnsavedChanges(): boolean {
    return this.tabsDirty();
  }

  readonly seoKeywords = computed(() =>
    this.seoForm.controls.keywords.value
      .split(/[,،]/)
      .map((word) => word.trim())
      .filter((word) => word !== ''),
  );

  constructor() {
    for (const form of [
      this.storeForm,
      this.locationForm,
      this.paymentForm,
      this.smsForm,
      this.seoForm,
    ]) {
      form.events
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.formEvents.update((value) => value + 1));
    }

    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => this.activeTab.set(tabFromUrl(params.get('tab'))));

    this.load();

    const onBeforeUnload = (event: BeforeUnloadEvent): void => {
      if (this.tabsDirty()) {
        event.preventDefault();
        event.returnValue = '';
      }
    };

    window.addEventListener('beforeunload', onBeforeUnload);
    this.destroyRef.onDestroy(() => window.removeEventListener('beforeunload', onBeforeUnload));
    this.destroyRef.onDestroy(() => this.revokeLogo());
    this.destroyRef.onDestroy(() => this.revokeOgImage());
  }

  tabInvalid(tab: SettingsTab): boolean {
    return this.formFor(tab).invalid;
  }

  onTabChange(value: string | number | undefined): void {
    const next = tabFromUrl(value === undefined ? null : String(value));

    if (next === this.activeTab()) {
      return;
    }

    void this.goToTab(next);
  }

  async goToTab(next: SettingsTab): Promise<void> {
    if (this.tabsDirty()) {
      const confirmed = await this.confirm.confirm({
        message: 'تغییرات ذخیره نشده‌اند؛ تب عوض شود؟ (تغییرات می‌مانند)',
        header: 'تغییرات ذخیره‌نشده',
        acceptLabel: 'عوض کن',
      });

      if (!confirmed) {
        return;
      }
    }

    this.activeTab.set(next);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: next },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  save(): void {
    if (!this.canSave()) {
      return;
    }

    for (const form of [
      this.storeForm,
      this.locationForm,
      this.paymentForm,
      this.smsForm,
      this.seoForm,
    ]) {
      form.markAllAsTouched();
    }

    this.saveError.set(null);

    for (const form of [
      this.storeForm,
      this.locationForm,
      this.paymentForm,
      this.smsForm,
      this.seoForm,
    ]) {
      for (const control of Object.values(form.controls)) {
        if (control.errors?.['server']) {
          control.setErrors(null);
        }
      }
    }

    const invalidTab = TABS.find((tab) => this.formFor(tab).invalid);

    if (invalidTab) {
      void this.goToTab(invalidTab);
      this.saveError.set('فیلدهای مشخص‌شده را اصلاح کن.');
      return;
    }

    const sms = this.smsForm.getRawValue();

    if (sms.provider === 'kavenegar' && !sms.otpTemplate.includes('{code}')) {
      void this.goToTab('sms');
      this.saveError.set('قالب پیامک ورود کاوه‌نگار باید شامل {code} باشد.');
      return;
    }

    if (sms.provider === 'smsir' && (!sms.otpTemplateId || sms.otpTemplateId <= 0)) {
      void this.goToTab('sms');
      this.saveError.set('شناسهٔ قالب OTP برای SMS.ir الزامی است.');
      return;
    }

    this.saving.set(true);

    forkJoin([this.uploadSelected(this.logoFile()), this.uploadSelected(this.ogImageFile())])
      .pipe(
        switchMap(([logo, og]) => {
          // Keep uploaded URLs as the saved state so a failed PUT retry does not
          // POST the same file to /media a second time.
          if (logo !== null) {
            this.logoUrl.set(logo);
            this.revokeLogo();
            this.logoFile.set(null);
          }

          if (og !== null) {
            this.ogImageUrl.set(og);
            this.revokeOgImage();
            this.ogImageFile.set(null);
          }

          return this.settings.save(this.toUpdate(this.logoUrl(), this.ogImageUrl()));
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (saved) => {
          this.saving.set(false);
          this.hydrate(saved);
          this.toast.success('تنظیمات ذخیره شد.');
        },
        error: (error: unknown) => {
          this.saving.set(false);

          if (error instanceof ImageUploadError) {
            this.saveError.set(
              `بارگذاری «${error.fileName}» ناموفق بود؛ فایل انتخاب‌شده است. «ذخیرهٔ همه» را دوباره بزن.`,
            );
            return;
          }

          this.onSaveError(error);
        },
      });
  }

  private onSaveError(error: unknown): void {
    if (error instanceof ApiError && error.fields) {
      for (const [path, messages] of Object.entries(error.fields)) {
        const [group, name] = path.split('.');
        const control = this.formFor(group as SettingsTab)?.get(name ?? '');

        if (control && messages.length > 0) {
          control.setErrors({ server: messages[0] });
          control.markAsTouched();
        }
      }

      return;
    }

    this.saveError.set(
      error instanceof ApiError ? error.message : 'ذخیرهٔ تنظیمات ناموفق بود؛ تغییرات حفظ شدند.',
    );
  }

  testSms(): void {
    if (this.testing()) {
      return;
    }

    this.testing.set(true);

    this.settings.testSms().subscribe({
      next: (result) => {
        this.testing.set(false);
        this.toast.success(result.message);
      },
      error: () => this.testing.set(false),
    });
  }

  onMapPicked(event: { latitude: number; longitude: number }): void {
    this.locationForm.patchValue(event);
    this.locationForm.markAsDirty();
  }

  /**
   * A sandbox change is a two-step action: the switch writes its own value
   * first, then this handler asks. Refusing calls `writeValue` back, because a
   * one-way form binding alone would leave the knob flipped (BO-G07's trap).
   */
  async onSandboxChange(checked: boolean, toggle: ToggleSwitch): Promise<void> {
    if (checked === this.lastSandbox()) {
      return;
    }

    const confirmed = await this.confirm.confirm({
      header: checked ? 'روشن‌کردن حالت آزمایشی' : 'خاموش‌کردن حالت آزمایشی',
      message: checked
        ? 'در حالت آزمایشی هیچ پرداخت واقعی انجام نمی‌شود. روشن‌کردن آن در محیط تولید مجاز نیست و سرور ذخیره را رد می‌کند. ادامه می‌دهی؟'
        : 'با خاموش‌کردن حالت آزمایشی، پرداخت‌های بعدی واقعی خواهند بود. ادامه می‌دهی؟',
      acceptLabel: checked ? 'روشن کن' : 'خاموش کن',
      danger: checked,
    });

    if (!confirmed) {
      const current = this.lastSandbox();
      this.paymentForm.controls.sandbox.setValue(current);
      toggle.writeValue(current);
      return;
    }

    this.lastSandbox.set(checked);
  }

  onLogoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) {
      return;
    }

    const error = imageFileError(file, 'لوگو');

    if (error !== null) {
      this.logoError.set(error);
      input.value = '';
      return;
    }

    this.revokeLogo();
    this.logoFile.set(file);
    this.logoError.set(null);
    this.logoObjectUrl.set(URL.createObjectURL(file));
    this.storeForm.markAsDirty();
    // Cleared so picking the same file again after «حذف» still fires `change`.
    input.value = '';
  }

  removeLogo(): void {
    this.revokeLogo();
    this.logoFile.set(null);
    this.logoUrl.set('');
    this.logoError.set(null);
    this.storeForm.markAsDirty();
  }

  onOgImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) {
      return;
    }

    const error = imageFileError(file, 'تصویر اشتراک‌گذاری');

    if (error !== null) {
      this.ogImageError.set(error);
      this.ogNotice.set('');
      input.value = '';
      return;
    }

    this.revokeOgImage();
    this.ogImageFile.set(file);
    this.ogImageError.set(null);
    this.ogImageObjectUrl.set(URL.createObjectURL(file));
    this.ogNotice.set('تصویر انتخاب شد؛ برای ذخیره «ذخیرهٔ همه» را بزن.');
    this.seoForm.markAsDirty();
    // Cleared so picking the same file again after «حذف» still fires `change`.
    input.value = '';
  }

  /**
   * Back to the default: an empty string clears the stored image and the server
   * falls back to `SeoOgImage`, then `LogoUrl`. `null` is tolerated now, but
   * `''` is the contract and keeps the payload one shape.
   */
  removeOgImage(): void {
    this.revokeOgImage();
    this.ogImageFile.set(null);
    this.ogImageUrl.set('');
    this.ogImageError.set(null);
    this.ogNotice.set('تصویر حذف شد؛ پیش‌فرض فروشگاه برمی‌گردد. برای ذخیره «ذخیرهٔ همه» را بزن.');
    this.seoForm.markAsDirty();
    this.ogInput()?.nativeElement.focus();
  }

  fieldError(form: FormGroup, name: string): string | null {
    const control = form.get(name);

    if (!control?.touched) {
      return null;
    }

    const server = control.errors?.['server'];

    if (typeof server === 'string') {
      return server;
    }

    const errors = control.errors ?? {};

    if (errors['email']) return 'ایمیل معتبر نیست.';
    if (errors['pattern'] && name === 'merchantId')
      return 'مرچنت کد باید یک UUID ۳۶ کاراکتری باشد.';
    if (errors['pattern'] && name === 'phone') return 'شماره با ۰۹ شروع شود و ۱۱ رقم باشد.';
    if (errors['pattern'] && name === 'postalCode') return 'کد پستی باید ۱۰ رقم باشد.';
    if (errors['pattern']) return 'آدرس باید با http(s):// شروع شود.';
    if (errors['minlength']) return 'حداقل ۳ کاراکتر.';
    if (errors['maxlength'] && name === 'metaTitle') return 'حداکثر ۷۰ کاراکتر.';
    if (errors['maxlength'] && name === 'metaDescription') return 'حداکثر ۱۶۰ کاراکتر.';

    return null;
  }

  private load(): void {
    this.loading.set(true);

    this.settings.get().subscribe({
      next: (settings) => {
        this.loading.set(false);
        this.hydrate(settings);
      },
      error: () => {
        this.loading.set(false);
        this.loadError.set('دریافت تنظیمات ناموفق بود');
      },
    });
  }

  private hydrate(settings: Settings): void {
    this.merchantKeyMasked.set(settings.payment.merchantKeyMasked);
    this.hasMerchantKey.set(settings.payment.hasMerchantKey);
    this.lastSandbox.set(settings.payment.sandbox);
    this.apiKeyMasked.set(settings.sms.apiKeyMasked);
    this.logoUrl.set(settings.store.logoUrl);
    this.revokeLogo();
    this.logoFile.set(null);
    this.ogImageUrl.set(settings.seo.ogImage);
    this.revokeOgImage();
    this.ogImageFile.set(null);
    this.ogNotice.set('');
    this.ogImageError.set(null);

    this.storeForm.reset({
      name: settings.store.name,
      description: settings.store.description,
      phone: settings.store.phone,
      email: settings.store.email,
      province: settings.store.province,
      city: settings.store.city,
      postalCode: settings.store.postalCode,
      address: settings.store.address,
      enamadUrl: settings.store.enamadUrl,
      instagram: settings.store.instagram,
      telegram: settings.store.telegram,
      whatsapp: settings.store.whatsapp,
    });
    this.locationForm.reset({
      latitude: settings.location?.latitude ?? null,
      longitude: settings.location?.longitude ?? null,
    });
    this.paymentForm.reset({
      gateway: settings.payment.gateway,
      merchantId: settings.payment.merchantId,
      sandbox: settings.payment.sandbox,
    });
    this.smsForm.reset({
      provider: settings.sms.provider,
      sender: settings.sms.sender,
      apiKey: '',
      otpTemplate: settings.sms.otpTemplate,
      otpTemplateId: settings.sms.otpTemplateId,
    });
    this.seoForm.reset({
      metaTitle: settings.seo.metaTitle,
      metaDescription: settings.seo.metaDescription,
      keywords: settings.seo.keywords.join('، '),
    });
  }

  private formFor(tab: SettingsTab): FormGroup {
    return {
      store: this.storeForm,
      location: this.locationForm,
      payment: this.paymentForm,
      sms: this.smsForm,
      seo: this.seoForm,
    }[tab];
  }

  private toUpdate(logoUrl: string, ogImageUrl: string): SettingsUpdate {
    const store = this.storeForm.getRawValue();
    const location = this.locationForm.getRawValue();
    const payment = this.paymentForm.getRawValue();
    const sms = this.smsForm.getRawValue();
    const seo = this.seoForm.getRawValue();

    return {
      store: { ...store, logoUrl },
      location: {
        latitude: location.latitude,
        longitude: location.longitude,
      },
      payment: {
        gateway: payment.gateway,
        merchantId: payment.merchantId.trim(),
        sandbox: payment.sandbox,
      },
      sms: {
        provider: sms.provider,
        sender: sms.sender.trim(),
        otpTemplate: sms.otpTemplate.trim(),
        otpTemplateId: sms.otpTemplateId,
        ...(sms.apiKey.trim() === '' ? {} : { apiKey: sms.apiKey.trim() }),
      },
      seo: {
        metaTitle: seo.metaTitle.trim(),
        metaDescription: seo.metaDescription.trim(),
        keywords: this.seoKeywords(),
        // Always a string: «حذف» sends `''`, which the server reads as «clear»
        // and falls back to SeoOgImage then LogoUrl.
        ogImage: ogImageUrl.trim(),
      },
    };
  }

  /** `POST /media` for a picked file, or `null` when the stored URL should stay. */
  private uploadSelected(file: File | null): Observable<string | null> {
    if (!file) {
      return of(null);
    }

    return this.settings.uploadImage(file).pipe(
      map((answer) => answer.url),
      catchError(() => throwError(() => new ImageUploadError(file.name))),
    );
  }

  private revokeLogo(): void {
    const url = this.logoObjectUrl();

    if (url !== '') {
      URL.revokeObjectURL(url);
      this.logoObjectUrl.set('');
    }
  }

  private revokeOgImage(): void {
    const url = this.ogImageObjectUrl();

    if (url !== '') {
      URL.revokeObjectURL(url);
      this.ogImageObjectUrl.set('');
    }
  }
}
