import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ToastService } from '@core/services/toast';

import type { PaymentDetail } from '../models/payment.model';

import { PaymentDetailPage } from './payment-detail';
import { PAYMENT_DETAIL_ERROR } from './payment-detail.resolver';
import type { PaymentDetailResult } from './payment-detail.resolver';

const PAYMENT: PaymentDetail = {
  id: 'p-1',
  orderId: 'o-1',
  orderCode: 'DB-140512-0042',
  orderStatus: 'Paid',
  orderTotal: 1_250_000,
  authority: 'A0000000000000000000000000000wwOGYpd',
  amount: 1_250_000,
  gatewayAmountRial: 12_500_000,
  status: 'Verified',
  referenceId: '201',
  gatewayCode: 100,
  gatewayMessage: 'Verified',
  cardPan: '502229******5995',
  cardHash: '1EBE3EBEBE35C7EC0F8D6EE4F2F859107A87822CA179BC9528767EA7B5489B69',
  fee: 1000,
  feeType: 'Merchant',
  attempts: 2,
  createdAt: 1_766_000_000_000,
  verifiedAt: 1_766_000_060_000,
  lastCheckedAt: 1_766_000_120_000,
  lastError: null,
  refundReference: null,
  refundedAt: null,
};

async function mount(result: PaymentDetailResult | null): Promise<{
  fixture: ComponentFixture<PaymentDetailPage>;
  component: PaymentDetailPage;
  toast: { success: ReturnType<typeof vi.fn> };
}> {
  const toast = { success: vi.fn() };

  await TestBed.configureTestingModule({
    imports: [PaymentDetailPage],
    providers: [
      { provide: ToastService, useValue: toast },
      provideRouter([{ path: '**', children: [] }]),
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(PaymentDetailPage);
  fixture.componentRef.setInput('detail', result);
  await fixture.whenStable();
  fixture.detectChanges();

  return { fixture, component: fixture.componentInstance, toast };
}

describe('PaymentDetailPage (BO-103)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders every operational field of a verified payment', async () => {
    const { fixture } = await mount({ payment: PAYMENT });
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('تاییدشده');
    expect(text).toContain('DB-140512-0042');
    expect(text).toContain('502229******5995');
    expect(text).toContain('201');
    expect(text).toContain('زرین‌پال');
    expect(text).toContain('۲'); // attempts
    expect(text).toContain('Verified');
    expect(text).toContain('فروشنده');
  });

  it('prints the Toman amount and the Rial amount with explicit labels', async () => {
    const { fixture } = await mount({ payment: PAYMENT });
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('مبلغ تراکنش (تومان)');
    expect(text).toContain('مبلغ ارسالی به درگاه (ریال)');
    expect(text).toContain('۱۲۵۰۰۰۰۰');
  });

  it('never renders the card hash', async () => {
    const { fixture } = await mount({ payment: PAYMENT });

    expect(fixture.nativeElement.textContent).not.toContain(PAYMENT.cardHash);
  });

  it('shows the last-check time and the pending callout for a Pending payment', async () => {
    const { fixture } = await mount({
      payment: { ...PAYMENT, status: 'Pending', referenceId: null, verifiedAt: null },
    });

    expect(fixture.nativeElement.querySelector('[data-pending-callout]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('هنوز تایید نشده');
    expect(fixture.nativeElement.querySelector('[data-refund-pending-callout]')).toBeNull();
  });

  it('explains -50 as an amount mismatch and never as success', async () => {
    const { fixture } = await mount({
      payment: {
        ...PAYMENT,
        status: 'Failed',
        gatewayCode: -50,
        gatewayMessage: 'amount mismatch',
      },
    });

    const copy = fixture.nativeElement.querySelector('[data-gateway-code-copy]');

    expect(copy.textContent).toContain('اختلاف مبلغ');
    expect(copy.textContent).not.toContain('موفق');
  });

  it('links a RefundPending payment to the refund queue', async () => {
    const { fixture } = await mount({
      payment: { ...PAYMENT, status: 'RefundPending' },
    });

    const callout = fixture.nativeElement.querySelector('[data-refund-pending-callout]');

    expect(callout).not.toBeNull();
    expect(callout.textContent).toContain('صف عودت');
    expect(callout.querySelector('a[href="/payments/refunds"]')).not.toBeNull();
  });

  it('prints «ثبت نشده» for a missing reference without throwing', async () => {
    const { fixture } = await mount({ payment: { ...PAYMENT, referenceId: null } });

    expect(fixture.nativeElement.textContent).toContain('ثبت نشده');
    expect(fixture.nativeElement.querySelector('[data-copy-reference]')).toBeNull();
  });

  it('copies the reference through navigator.clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const { fixture, component, toast } = await mount({ payment: PAYMENT });

    component.copyReference('201');
    await Promise.resolve();

    expect(writeText).toHaveBeenCalledWith('201');
    expect(toast.success).toHaveBeenCalledWith('شمارهٔ ارجاع کپی شد.');
    expect(fixture.nativeElement.querySelector('[data-copy-reference]')).not.toBeNull();
  });

  it('stays quiet when both clipboard paths fail', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('blocked')) },
      configurable: true,
    });
    Object.defineProperty(document, 'execCommand', {
      value: vi.fn().mockReturnValue(false),
      configurable: true,
    });
    const { component, toast } = await mount({ payment: PAYMENT });

    component.copyReference('201');
    await Promise.resolve();
    await Promise.resolve();

    expect(toast.success).not.toHaveBeenCalled();
  });

  it('renders a script-like gateway message as text, never as markup', async () => {
    const { fixture } = await mount({
      payment: { ...PAYMENT, gatewayMessage: '<script>alert(1)</script> پیام درگاه' },
    });
    const message = fixture.nativeElement.querySelector('[data-gateway-message]');

    expect(message.textContent).toContain('<script>alert(1)</script>');
    expect(message.querySelector('script')).toBeNull();
  });

  it('puts the full long message in the title and inside a bounded block', async () => {
    const long = 'x'.repeat(600);
    const { fixture } = await mount({ payment: { ...PAYMENT, gatewayMessage: long } });
    const message = fixture.nativeElement.querySelector('[data-gateway-message]');

    expect(message.getAttribute('title')).toBe(long);
    expect(message.className).toContain('max-h-40');
    expect(message.className).toContain('break-words');
  });

  it('renders the retry block for a failed load and re-navigates on retry', async () => {
    const { fixture, component } = await mount({ error: PAYMENT_DETAIL_ERROR });
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    expect(fixture.nativeElement.textContent).toContain(PAYMENT_DETAIL_ERROR);

    component.reload();

    expect(navigate).toHaveBeenCalledWith(router.url, { onSameUrlNavigation: 'reload' });
  });

  it('links the payment to its order', async () => {
    const { fixture } = await mount({ payment: PAYMENT });

    expect(fixture.nativeElement.querySelector('a[href="/orders/o-1"]')).not.toBeNull();
  });

  it('copies through the textarea fallback when the clipboard API is missing', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    Object.defineProperty(document, 'execCommand', {
      value: vi.fn().mockReturnValue(true),
      configurable: true,
    });
    const { component, toast } = await mount({ payment: PAYMENT });

    component.copyReference('201');

    expect(toast.success).toHaveBeenCalledWith('شمارهٔ ارجاع کپی شد.');
  });

  it('labels the expired state in Persian', async () => {
    const { fixture } = await mount({ payment: { ...PAYMENT, status: 'Expired' } });

    expect(fixture.nativeElement.textContent).toContain('منقضی');
  });

  it('labels the refunded state in Persian', async () => {
    const { fixture } = await mount({ payment: { ...PAYMENT, status: 'Refunded' } });

    expect(fixture.nativeElement.textContent).toContain('عودت‌شده');
  });

  it('prints «ثبت نشده» for a missing card mask', async () => {
    const { fixture } = await mount({ payment: { ...PAYMENT, cardPan: null } });

    expect(fixture.nativeElement.textContent).toContain('ثبت نشده');
  });

  it('prints a calm sentence when the gateway left no message', async () => {
    const { fixture } = await mount({ payment: { ...PAYMENT, gatewayMessage: null } });

    expect(fixture.nativeElement.textContent).toContain('پیامی از درگاه ثبت نشده است.');
  });
});
