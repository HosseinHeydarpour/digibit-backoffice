import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { ApiError } from '@shared/models';
import { Subject, NEVER, of, throwError } from 'rxjs';

import type { Settings, SettingsUpdate } from '../models/settings.model';
import { SettingsService } from '../services/settings.service';

import { SettingsPage } from './settings-page';

const ENAMAD_URL = 'https://trustseal.enamad.ir/?id=9234670&Code=uxRDGtOjUY6yiB4ZDcPH8ru09iA3NGeN';
const ENAMAD_SNIPPET = `<a referrerpolicy='origin' target='_blank' href='${ENAMAD_URL}'><img referrerpolicy='origin' src='https://trustseal.enamad.ir/logo.aspx?id=9234670&Code=uxRDGtOjUY6yiB4ZDcPH8ru09iA3NGeN' alt='' style='cursor:pointer'></a>`;

const SEED: Settings = {
  store: {
    name: 'دیجی‌بیت مارکت',
    description: 'فروشگاه',
    phone: '09121234567',
    email: 'info@digibit.market',
    province: 'تهران',
    city: 'تهران',
    postalCode: '1234567890',
    address: 'ولیعصر',
    logoUrl: '',
    enamadUrl: '',
    instagram: '',
    telegram: '',
    whatsapp: '',
  },
  location: {
    latitude: 35.6892,
    longitude: 51.389,
  },
  payment: {
    gateway: 'zarinpal',
    merchantId: '11111111-1111-4111-8111-111111111111',
    merchantKeyMasked: '•••• 6789',
    hasMerchantKey: true,
    sandbox: true,
  },
  sms: {
    provider: 'kavenegar',
    sender: '10008663',
    apiKeyMasked: '•••• 4321',
    hasApiKey: true,
    otpTemplate: 'کد ورود: {code}',
    otpTemplateId: null,
  },
  seo: { metaTitle: 'عنوان', metaDescription: 'توضیح', keywords: ['الف', 'ب'], ogImage: '' },
};

class SettingsServiceStub {
  result: Settings = structuredClone(SEED) as Settings;

  save$: Subject<Settings> = new Subject<Settings>();

  saved: SettingsUpdate | null = null;

  failSave: unknown = null;

  get() {
    return of(structuredClone(this.result) as Settings);
  }

  save(update: SettingsUpdate) {
    this.saved = update;

    if (this.failSave) {
      return throwError(() => this.failSave);
    }

    return this.save$;
  }

  testSms() {
    return of({ message: 'پیامک آزمایشی ارسال شد.' });
  }

  uploadLogo() {
    return of({ url: '/mock/logo.png' });
  }
}

async function settle(fixture: ComponentFixture<SettingsPage>): Promise<void> {
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('SettingsPage (BO-M01..M07)', () => {
  let fixture: ComponentFixture<SettingsPage>;
  let component: SettingsPage;
  let service: SettingsServiceStub;
  let confirm: ReturnType<typeof vi.fn>;
  let navigate: ReturnType<typeof vi.fn>;
  let toast: { success: ReturnType<typeof vi.fn> };

  beforeAll(() => {
    // PrimeNG overlays (select, inputnumber) probe ResizeObserver; jsdom has none.
    if (typeof window !== 'undefined' && !('ResizeObserver' in window)) {
      (window as unknown as Record<string, unknown>)['ResizeObserver'] = class ResizeObserver {
        observe(): void {
          /* no-op */
        }
        unobserve(): void {
          /* no-op */
        }
        disconnect(): void {
          /* no-op */
        }
      };
    }
  });

  async function setup(query: Record<string, string> = {}, result?: Settings): Promise<void> {
    confirm = vi.fn().mockResolvedValue(true);
    navigate = vi.fn().mockResolvedValue(true);
    toast = { success: vi.fn() };
    service = new SettingsServiceStub();

    if (result) {
      service.result = structuredClone(result) as Settings;
    }

    await TestBed.configureTestingModule({
      imports: [SettingsPage],
      providers: [
        { provide: SettingsService, useValue: service },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmService, useValue: { confirm } },
        { provide: PERMISSIONS, useValue: signal(['settings.write']) },
        {
          provide: Router,
          useValue: { navigate, events: NEVER, routerState: { root: { firstChild: null } } },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: convertToParamMap(query) },
            queryParamMap: of(convertToParamMap(query)),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SettingsPage);
    component = fixture.componentInstance;
    await settle(fixture);
  }

  it('renders the five tabs and hydrates the store form', async () => {
    await setup();

    expect(fixture.nativeElement.querySelectorAll('[role="tab"]')).toHaveLength(5);
    expect(component.storeForm.controls.name.value).toBe('دیجی‌بیت مارکت');
    expect(component.merchantKeyMasked()).toBe('•••• 6789');
  });

  it('hydrates the location form and maps a picked point into its controls', async () => {
    await setup({ tab: 'location' });

    expect(component.locationForm.controls.latitude.value).toBe(35.6892);
    expect(component.locationForm.controls.longitude.value).toBe(51.389);

    component.onMapPicked({ latitude: 29.575312, longitude: 52.480246 });

    expect(component.locationForm.controls.latitude.value).toBe(29.575312);
    expect(component.locationForm.controls.longitude.value).toBe(52.480246);
    expect(component.locationForm.dirty).toBe(true);
    expect(component.canSave()).toBe(true);
  });

  it('sends the picked location with the settings update', async () => {
    await setup({ tab: 'location' });

    component.onMapPicked({ latitude: 29.575312, longitude: 52.480246 });
    component.save();
    service.save$.next(structuredClone(SEED) as Settings);

    const sent = service.saved as SettingsUpdate;

    expect(sent.location).toEqual({
      latitude: 29.575312,
      longitude: 52.480246,
    });
  });

  it('opens the tab named in the URL', async () => {
    await setup({ tab: 'payment' });

    expect(component.activeTab()).toBe('payment');
  });

  it('falls back to the store tab for an unknown value', async () => {
    await setup({ tab: 'nope' });

    expect(component.activeTab()).toBe('store');
  });

  it('keeps the forms when the tab changes and mirrors it into the URL', async () => {
    await setup();

    component.storeForm.controls.name.setValue('نام تازه');
    component.onTabChange('seo');
    await settle(fixture);

    expect(component.storeForm.controls.name.value).toBe('نام تازه');
    expect(component.activeTab()).toBe('seo');
    expect(navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: { tab: 'seo' }, replaceUrl: true }),
    );
  });

  it('asks before leaving a dirty tab and stays when refused', async () => {
    await setup();

    component.storeForm.controls.name.setValue('نام تازه');
    component.storeForm.markAsDirty();
    confirm.mockResolvedValue(false);
    component.onTabChange('payment');
    await settle(fixture);

    expect(confirm).toHaveBeenCalled();
    expect(component.activeTab()).toBe('store');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('counts dirty groups and disables save until something changes', async () => {
    await setup();

    expect(component.dirtyCount()).toBe(0);
    expect(component.canSave()).toBe(false);

    component.storeForm.controls.name.setValue('نام تازه');
    component.storeForm.markAsDirty();
    component.smsForm.controls.sender.setValue('2000');
    component.smsForm.markAsDirty();

    expect(component.dirtyCount()).toBe(2);
    expect(component.canSave()).toBe(true);
  });

  it('saves every group in one request and clears the dirty state', async () => {
    await setup();

    component.storeForm.controls.name.setValue('نام تازه');
    component.storeForm.markAsDirty();
    component.paymentForm.controls.sandbox.setValue(false);
    component.paymentForm.markAsDirty();
    component.save();
    service.save$.next(structuredClone(SEED) as Settings);
    await settle(fixture);

    const sent = service.saved as SettingsUpdate;

    expect(sent.store.name).toBe('نام تازه');
    expect(sent.payment.sandbox).toBe(false);
    expect(component.dirtyCount()).toBe(0);
    expect(toast.success).toHaveBeenCalled();
  });

  it('saves the SMS.ir template id with the sms group', async () => {
    await setup();

    component.smsForm.controls.provider.setValue('smsir');
    component.smsForm.controls.sender.setValue('500034942490427');
    component.smsForm.controls.otpTemplateId.setValue(717409);
    component.smsForm.markAsDirty();
    component.save();
    service.save$.next(structuredClone(SEED) as Settings);
    await settle(fixture);

    const sent = service.saved as SettingsUpdate;

    expect(sent.sms.provider).toBe('smsir');
    expect(sent.sms.otpTemplateId).toBe(717409);
  });

  it('refuses SMS.ir without a template id', async () => {
    await setup();

    component.smsForm.controls.provider.setValue('smsir');
    component.smsForm.controls.sender.setValue('500034942490427');
    component.smsForm.controls.otpTemplateId.setValue(null);
    component.smsForm.markAsDirty();
    component.save();
    await settle(fixture);

    expect(service.saved).toBeNull();
    expect(component.saveError()).toContain('شناسهٔ قالب');
  });

  it('refuses a Kavenegar template without the code placeholder', async () => {
    await setup();

    component.smsForm.controls.provider.setValue('kavenegar');
    component.smsForm.controls.otpTemplate.setValue('کد ورود');
    component.smsForm.markAsDirty();
    component.save();
    await settle(fixture);

    expect(service.saved).toBeNull();
    expect(component.saveError()).toContain('{code}');
  });

  it('never sends a merchant key for ZarinPal and omits the SMS key when empty', async () => {
    await setup();

    component.storeForm.controls.city.setValue('کرج');
    component.storeForm.markAsDirty();
    component.save();
    service.save$.next(structuredClone(SEED) as Settings);
    await settle(fixture);

    const sent = service.saved as SettingsUpdate;

    expect(sent.payment).not.toHaveProperty('merchantKey');
    expect(sent.sms).not.toHaveProperty('apiKey');
  });

  it('maps a 422 field onto its control and opens that tab', async () => {
    await setup();

    service.failSave = new ApiError('VALIDATION', 'invalid', 422, {
      'store.phone': ['شماره معتبر نیست.'],
    });

    component.storeForm.controls.city.setValue('کرج');
    component.storeForm.markAsDirty();
    component.save();
    await settle(fixture);

    expect(component.storeForm.controls.phone.errors?.['server']).toBe('شماره معتبر نیست.');
    expect(component.dirtyCount()).toBe(1);
  });

  it('keeps the edits when the save fails', async () => {
    await setup();

    service.failSave = new Error('offline');
    component.storeForm.controls.name.setValue('نام تازه');
    component.storeForm.markAsDirty();
    component.save();
    await settle(fixture);

    expect(component.storeForm.controls.name.value).toBe('نام تازه');
    expect(component.saveError()).toBeTruthy();
  });

  it('refuses a logo that is not an allowed image', async () => {
    await setup();

    const input = document.createElement('input');
    const file = new File(['x'], 'doc.pdf', { type: 'application/pdf' });
    Object.defineProperty(input, 'files', { value: [file] });

    component.onLogoSelected({ target: input } as unknown as Event);

    expect(component.logoError()).toContain('PNG');
  });

  it('saves the eNamad link, normalizing a pasted snippet', async () => {
    await setup();

    component.storeForm.controls.enamadUrl.setValue(ENAMAD_SNIPPET);
    component.storeForm.markAsDirty();
    component.save();
    service.save$.next(structuredClone(SEED) as Settings);
    await settle(fixture);

    expect((service.saved as SettingsUpdate).store.enamadUrl).toBe(ENAMAD_URL);
  });

  it('builds the seal preview from the pasted link', async () => {
    await setup();

    component.storeForm.controls.enamadUrl.setValue(ENAMAD_SNIPPET);
    fixture.detectChanges();

    expect(component.enamadSealPreview()).toBe(
      'https://trustseal.enamad.ir/logo.aspx?id=9234670&Code=uxRDGtOjUY6yiB4ZDcPH8ru09iA3NGeN',
    );
  });

  it('refuses a link that is not from trustseal.enamad.ir', async () => {
    await setup();

    component.storeForm.controls.enamadUrl.setValue('https://example.com/?id=1&Code=x');
    component.storeForm.markAsDirty();
    component.save();
    await settle(fixture);

    expect(service.saved).toBeNull();
    expect(component.storeForm.controls.enamadUrl.errors?.['enamad']).toBeTruthy();
    component.storeForm.controls.enamadUrl.markAsTouched();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('trustseal.enamad.ir');
  });

  it('sends a test SMS and reports the answer', async () => {
    await setup();

    component.testSms();
    await settle(fixture);

    expect(toast.success).toHaveBeenCalledWith('پیامک آزمایشی ارسال شد.');
  });

  it('rejects a merchant id that is not a 36-character UUID', async () => {
    await setup();

    component.paymentForm.controls.merchantId.setValue('merchant-1');
    component.paymentForm.markAsDirty();
    component.save();
    await settle(fixture);

    expect(service.saved).toBeNull();
    expect(component.paymentForm.controls.merchantId.errors?.['pattern']).toBeTruthy();
    component.paymentForm.controls.merchantId.markAsTouched();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('UUID ۳۶ کاراکتری');
  });

  it('accepts the canonical UUID the backend stores', async () => {
    await setup();

    component.paymentForm.controls.merchantId.setValue('a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d');
    component.paymentForm.markAsDirty();
    component.save();
    service.save$.next(structuredClone(SEED) as Settings);
    await settle(fixture);

    expect((service.saved as SettingsUpdate).payment.merchantId).toBe(
      'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
    );
  });

  it('leaves only ZarinPal selectable and explains the disabled gateways', async () => {
    await setup();

    const disabled = component.gatewayOptions.filter((option) => option.disabled);

    expect(disabled.map((option) => option.value)).toEqual(['zibal', 'idpay']);
    expect(disabled.every((option) => option.reason?.includes('پیاده‌سازی نشده'))).toBe(true);
    expect(component.gatewayOptions.find((option) => option.value === 'zarinpal')?.disabled).toBe(
      false,
    );
  });

  it('shows no merchant-key input and only the stored mask', async () => {
    await setup({ tab: 'payment' });

    expect(fixture.nativeElement.querySelector('#payment-key')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('•••• 6789');
    expect(fixture.nativeElement.querySelector('[data-payment-key-note]')?.textContent).toContain(
      'زرین‌پال به کلید محرمانه نیاز ندارد',
    );
  });

  it('shows the PublicBaseUrl note as read-only server configuration', async () => {
    await setup({ tab: 'payment' });

    const note = fixture.nativeElement.querySelector('[data-public-base-note]');

    expect(note).not.toBeNull();
    expect(note.textContent).toContain('تنظیمات سرور');
    expect(note.querySelector('input')).toBeNull();
  });

  it('asks before turning sandbox off and keeps the accepted value', async () => {
    await setup();
    const toggle = { writeValue: vi.fn() };

    component.paymentForm.controls.sandbox.setValue(false);
    await component.onSandboxChange(
      false,
      toggle as unknown as Parameters<SettingsPage['onSandboxChange']>[1],
    );

    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({ header: 'خاموش‌کردن حالت آزمایشی' }),
    );
    expect(component.paymentForm.controls.sandbox.value).toBe(false);
  });

  it('puts the sandbox switch back when the confirmation is refused', async () => {
    await setup();
    const toggle = { writeValue: vi.fn() };
    confirm.mockResolvedValue(false);

    component.paymentForm.controls.sandbox.setValue(false);
    await component.onSandboxChange(
      false,
      toggle as unknown as Parameters<SettingsPage['onSandboxChange']>[1],
    );

    expect(component.paymentForm.controls.sandbox.value).toBe(true);
    expect(toggle.writeValue).toHaveBeenCalledWith(true);
  });

  it('puts a 400 payment field error under the matching control', async () => {
    await setup({ tab: 'payment' });

    service.failSave = new ApiError('VALIDATION', 'invalid', 400, {
      'payment.gateway': ['درگاه انتخاب‌شده در این نسخه پیاده‌سازی نشده است.'],
    });

    component.paymentForm.controls.merchantId.setValue('a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d');
    component.paymentForm.markAsDirty();
    component.save();
    await settle(fixture);

    expect(component.paymentForm.controls.gateway.errors?.['server']).toBe(
      'درگاه انتخاب‌شده در این نسخه پیاده‌سازی نشده است.',
    );
    expect(component.activeTab()).toBe('payment');
  });

  it('warns with a danger confirmation when sandbox is turned on', async () => {
    await setup();
    const toggle = { writeValue: vi.fn() };
    const sandboxToggle = toggle as unknown as Parameters<SettingsPage['onSandboxChange']>[1];

    component.paymentForm.controls.sandbox.setValue(false);
    await component.onSandboxChange(false, sandboxToggle);
    component.paymentForm.controls.sandbox.setValue(true);
    await component.onSandboxChange(true, sandboxToggle);

    expect(confirm).toHaveBeenLastCalledWith(
      expect.objectContaining({
        header: 'روشن‌کردن حالت آزمایشی',
        danger: true,
      }),
    );
  });

  it('puts a server sandbox error under the switch area', async () => {
    await setup({ tab: 'payment' });

    service.failSave = new ApiError('VALIDATION', 'invalid', 400, {
      'payment.sandbox': ['حالت سندباکس در محیط تولید مجاز نیست.'],
    });

    component.paymentForm.controls.merchantId.setValue('a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d');
    component.paymentForm.markAsDirty();
    component.save();
    await settle(fixture);

    expect(component.paymentForm.controls.sandbox.errors?.['server']).toBe(
      'حالت سندباکس در محیط تولید مجاز نیست.',
    );
  });

  it('trims the merchant id before sending it', async () => {
    await setup();

    component.paymentForm.controls.merchantId.setValue('  a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d  ');
    component.paymentForm.markAsDirty();
    component.save();
    service.save$.next(structuredClone(SEED) as Settings);
    await settle(fixture);

    expect((service.saved as SettingsUpdate).payment.merchantId).toBe(
      'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
    );
  });

  it('does not print a mask when no merchant key is stored', async () => {
    await setup({ tab: 'payment' }, {
      ...structuredClone(SEED),
      payment: { ...SEED.payment, merchantKeyMasked: '', hasMerchantKey: false },
    } as Settings);

    expect(fixture.nativeElement.textContent).not.toContain('••••');
    expect(fixture.nativeElement.querySelector('[data-payment-key-note]')?.textContent).toContain(
      'زرین‌پال به کلید محرمانه نیاز ندارد',
    );
  });
});
