import { TestBed } from '@angular/core/testing';

import type { Order } from '../models/order.model';

import { OrderInvoice, tomanInWords } from './order-invoice';

const ORDER: Order = {
  id: '7',
  code: 'ORD-14006',
  customerId: '3',
  customerName: 'مریم حسینی',
  status: 'delivered',
  total: 1_575_000,
  itemCount: 1,
  createdAt: 1_729_152_000_000,
  items: [
    {
      id: 'i1',
      productId: 'p1',
      productName: 'فلش مموری',
      productImage: null,
      variantName: '۶۴ گیگ',
      quantity: 2,
      unitPrice: 850_000,
      totalPrice: 1_700_000,
    },
  ],
  subtotal: 1_700_000,
  discount: 125_000,
  shippingCost: 0,
  shippingMethod: 'ارسال رایگان',
  address: {
    fullName: 'مریم حسینی',
    phone: '09121022222',
    province: 'اصفهان',
    city: 'اصفهان',
    postalCode: '1100000000',
    address: 'خیابان ولیعصر',
  },
  payment: {
    method: 'پرداخت آنلاین',
    gateway: 'زرین‌پال',
    trackingCode: '202600007919',
    paidAt: 1_729_152_000_000,
    status: 'Verified',
    gatewayCode: 100,
    cardPanMasked: '502229******5995',
    fee: 0,
    attempts: 1,
    lastCheckedAt: null,
    lastError: null,
  },
  statusHistory: [],
};

describe('OrderInvoice (BO-H06)', () => {
  async function render(order: Order): Promise<HTMLElement> {
    await TestBed.configureTestingModule({ imports: [OrderInvoice] }).compileComponents();
    const fixture = TestBed.createComponent(OrderInvoice);
    fixture.componentRef.setInput('order', order);
    fixture.detectChanges();

    return fixture.nativeElement as HTMLElement;
  }

  it('prints the seller-panel invoice with seller, customer, gateway, totals and words', async () => {
    const element = await render(ORDER);

    expect(element.textContent).toContain('فروشگاه دیجی بیت شاپ');
    expect(element.textContent).toContain('فاکتور فروش');
    expect(element.textContent).toContain('ORD-14006');
    expect(element.textContent).toContain('مریم حسینی');
    expect(element.textContent).toContain('زرین‌پال');
    expect(element.textContent).toContain('۱٬۵۷۵٬۰۰۰');
    expect(element.textContent).toContain('رایگان');
    expect(element.textContent).toContain('یک میلیون و پانصد و هفتاد و پنج هزار تومان');
    expect(element.textContent).not.toContain('فروشگاه آرینو');
    expect(element.querySelector('.invoice-print')).toBeTruthy();
    expect(element.querySelector('.invoice-qr')).toBeTruthy();
  });

  it('maps the gateway slug and avoids repeating the city in the address', async () => {
    const element = await render({
      ...ORDER,
      payment: { ...ORDER.payment, gateway: 'zarinpal' },
      address: {
        ...ORDER.address,
        province: 'فارس',
        city: 'شیراز',
        address: 'شیراز، شهرک گلستان، کوچه ۹',
      },
    });

    expect(element.textContent).toContain('زرین‌پال');
    expect(element.textContent).toContain('آدرس: فارس، شیراز، شهرک گلستان، کوچه ۹');
  });

  it('stamps a cancelled order', async () => {
    const element = await render({ ...ORDER, status: 'cancelled' });
    expect(element.textContent).toContain('لغو شده');
  });

  it('stamps a returned order', async () => {
    const element = await render({ ...ORDER, status: 'returned' });
    expect(element.textContent).toContain('مرجوع شده');
  });

  it('prints zero discount and a paid shipping cost', async () => {
    const element = await render({
      ...ORDER,
      discount: 0,
      shippingCost: 150_000,
      total: 1_850_000,
      items: [{ ...ORDER.items[0], productImage: 'https://example.test/photo.webp' }],
    });

    expect(element.textContent).toContain('۰ تومان');
    expect(element.textContent).toContain('۱۵۰٬۰۰۰');
    expect(element.querySelector('img[alt="فلش مموری"]')).toBeTruthy();
  });
});

describe('tomanInWords', () => {
  it.each([
    [0, 'صفر تومان'],
    [1000, 'یک هزار تومان'],
    [15, 'پانزده تومان'],
    [21, 'بیست و یک تومان'],
    [2_500_000_000, 'دو میلیارد و پانصد میلیون تومان'],
    [-2500, 'منفی دو هزار و پانصد تومان'],
  ])('spells %i in Persian words', (amount, expected) => {
    expect(tomanInWords(amount)).toBe(expected);
  });

  it('rounds decimal input and rejects non-finite values', () => {
    expect(tomanInWords(1200.9)).toBe('یک هزار و دویست تومان');
    expect(tomanInWords(Number.NaN)).toBe('');
  });
});
