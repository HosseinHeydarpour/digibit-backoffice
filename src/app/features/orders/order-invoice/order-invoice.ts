import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import type { SafeHtml } from '@angular/platform-browser';
import { DomSanitizer } from '@angular/platform-browser';
import { environment } from '@env/environment';
import { PersianDatePipe } from '@shared/pipes/persian-date.pipe';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { TomanPipe } from '@shared/pipes/toman.pipe';
import * as QRCode from 'qrcode';

import type { Order } from '../models/order.model';

const ONES = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه'];
const TEENS = [
  'ده',
  'یازده',
  'دوازده',
  'سیزده',
  'چهارده',
  'پانزده',
  'شانزده',
  'هفده',
  'هجده',
  'نوزده',
];
const TENS = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
const HUNDREDS = ['', 'صد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];
const SCALES = ['', 'هزار', 'میلیون', 'میلیارد', 'تریلیون'];

function threeDigits(value: number): string {
  const parts: string[] = [];
  const hundreds = Math.floor(value / 100);
  const rest = value % 100;

  if (hundreds > 0) {
    parts.push(HUNDREDS[hundreds]);
  }

  if (rest >= 10 && rest < 20) {
    parts.push(TEENS[rest - 10]);
  } else {
    const tens = Math.floor(rest / 10);
    const ones = rest % 10;
    if (tens > 0) {
      parts.push(TENS[tens]);
    }
    if (ones > 0) {
      parts.push(ONES[ones]);
    }
  }

  return parts.join(' و ');
}

/** Spells a Toman total in Persian words for the invoice footer. */
export function tomanInWords(amount: number): string {
  const value = Math.trunc(Math.abs(amount));
  if (!Number.isFinite(amount)) {
    return '';
  }
  if (value === 0) {
    return 'صفر تومان';
  }

  const groups: string[] = [];
  let remaining = value;
  let scaleIndex = 0;
  while (remaining > 0) {
    const group = remaining % 1000;
    if (group > 0) {
      const scale = SCALES[scaleIndex] ?? '';
      const words = threeDigits(group);
      groups.push(scale ? `${words} ${scale}` : words);
    }
    remaining = Math.floor(remaining / 1000);
    scaleIndex += 1;
  }

  groups.reverse();
  const text = groups.join(' و ');
  return amount < 0 ? `منفی ${text} تومان` : `${text} تومان`;
}

/**
 * The printable invoice (BO-H06), matching the Arino seller-panel invoice:
 * store header, invoice meta, seller/buyer blocks, items table, totals, a QR
 * code for order tracking and the amount in words. `.invoice-print` is the
 * only element the print stylesheet leaves visible.
 */
@Component({
  selector: 'app-order-invoice',
  imports: [PersianDatePipe, PersianDigitsPipe, TomanPipe],
  template: `
    <article
      class="invoice-print mx-auto max-w-[920px] bg-white px-8 py-8 text-gray-900 sm:px-10"
      dir="rtl"
    >
      <header
        class="flex flex-col gap-5 border-b border-gray-400 pb-5 sm:flex-row sm:items-start sm:justify-between"
      >
        <div class="text-start text-[11px] leading-6 text-gray-600">
          <p class="mb-1 text-xl font-extrabold leading-8 text-[#c2410c]">
            {{ sellerName }}
          </p>
          <p>فروشگاه آنلاین لوازم دیجیتال</p>
          <p>
            وب‌سایت: <span dir="ltr">{{ siteHost }}</span>
          </p>
          <p>پشتیبانی آنلاین از طریق سایت</p>
        </div>
        <div class="text-end text-[11px] leading-6 text-gray-600">
          <h2 class="mb-1 text-2xl font-extrabold leading-tight text-gray-900">فاکتور فروش</h2>
          <p>
            شماره فاکتور: <span dir="ltr" class="font-mono">{{ order().code }}</span>
          </p>
          <p>تاریخ صدور: {{ order().createdAt | persianDate }}</p>
          <p>زمان: {{ invoiceTime() }}</p>
        </div>
      </header>

      @if (order().status === 'cancelled' || order().status === 'returned') {
        <p
          class="mx-auto mt-4 w-fit rounded border-2 border-red-600 px-5 py-1 text-sm font-extrabold text-red-600"
        >
          {{ order().status === 'cancelled' ? 'لغو شده' : 'مرجوع شده' }}
        </p>
      }

      <section
        class="grid grid-cols-1 gap-5 border-b border-gray-200 py-5 text-xs leading-7 text-gray-600 sm:grid-cols-2"
      >
        <div>
          <p class="font-bold text-gray-900">فروشنده:</p>
          <p class="font-bold text-gray-800">{{ sellerName }}</p>
          <p>درگاه پرداخت: {{ paymentGateway() }}</p>
          <p>
            وب‌سایت: <span dir="ltr">{{ siteHost }}</span>
          </p>
        </div>
        <div>
          <p class="font-bold text-gray-900">مشتری:</p>
          <p class="font-bold text-gray-800">{{ order().address.fullName }}</p>
          <p>
            تلفن: <span dir="ltr">{{ order().address.phone | persianDigits }}</span>
          </p>
          <p>آدرس: {{ customerAddress() }}</p>
        </div>
      </section>

      <div class="mt-4 overflow-x-auto">
        <table class="w-full border-collapse text-xs">
          <thead>
            <tr class="bg-gray-100 text-gray-700">
              <th class="px-3 py-2.5 text-start font-bold">محصول</th>
              <th class="px-3 py-2.5 text-center font-bold">قیمت واحد</th>
              <th class="px-3 py-2.5 text-center font-bold">تعداد</th>
              <th class="px-3 py-2.5 text-center font-bold">مبلغ کل</th>
            </tr>
          </thead>
          <tbody>
            @for (item of order().items; track item.id) {
              <tr class="border-b border-gray-100">
                <td class="px-3 py-3.5 align-middle">
                  <div class="flex items-center gap-3">
                    @if (item.productImage) {
                      <img
                        [src]="item.productImage"
                        [alt]="item.productName"
                        width="44"
                        height="44"
                        class="h-11 w-11 shrink-0 rounded-full border border-gray-200 object-cover"
                      />
                    } @else {
                      <span
                        class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-gray-100 text-gray-400"
                        aria-hidden="true"
                      >
                        <i class="pi pi-box text-sm"></i>
                      </span>
                    }
                    <span class="min-w-0">
                      <span class="block font-bold leading-6 text-gray-800">{{
                        item.productName
                      }}</span>
                      @if (item.variantName) {
                        <span class="block text-[11px] text-gray-500">{{ item.variantName }}</span>
                      }
                    </span>
                  </div>
                </td>
                <td class="px-3 py-3.5 text-center align-middle whitespace-nowrap">
                  {{ item.unitPrice | toman }}
                </td>
                <td class="px-3 py-3.5 text-center align-middle">
                  {{ item.quantity | persianDigits }}
                </td>
                <td class="px-3 py-3.5 text-center align-middle whitespace-nowrap">
                  {{ item.totalPrice | toman }}
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <section
        class="grid grid-cols-1 items-center gap-6 py-5 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]"
      >
        <div class="w-full max-w-[400px] text-xs">
          <div class="flex items-center justify-between gap-4 border-b border-gray-100 py-2">
            <span class="font-bold text-gray-700">جمع کل:</span>
            <span>{{ order().subtotal | toman }}</span>
          </div>
          <div class="flex items-center justify-between gap-4 border-b border-gray-100 py-2">
            <span class="font-bold text-gray-700">تخفیف:</span>
            @if (order().discount > 0) {
              <span class="font-bold text-red-600">-{{ order().discount | toman }}</span>
            } @else {
              <span class="text-gray-500">۰ تومان</span>
            }
          </div>
          <div class="flex items-center justify-between gap-4 border-b border-gray-100 py-2">
            <span class="font-bold text-gray-700">هزینه ارسال:</span>
            <span>{{
              order().shippingCost === 0 ? 'رایگان' : (order().shippingCost | toman)
            }}</span>
          </div>
          <div class="mt-1 flex items-center justify-between gap-4 border-t-2 border-gray-500 pt-3">
            <span class="text-sm font-extrabold text-gray-800">مبلغ قابل پرداخت:</span>
            <span class="text-base font-extrabold text-[#c2410c]">{{ order().total | toman }}</span>
          </div>
        </div>

        <div class="invoice-qr flex flex-col items-center justify-center gap-2 text-center">
          @if (qrSvg()) {
            <span
              class="block h-[132px] w-[132px]"
              [innerHTML]="qrSvg()"
              role="img"
              aria-label="کد QR پیگیری سفارش"
            ></span>
          } @else {
            <span class="block h-[132px] w-[132px] rounded bg-gray-50" aria-hidden="true"></span>
          }
          <p class="text-[11px] leading-6 text-gray-500">برای پیگیری سفارش اسکن کنید</p>
        </div>
      </section>

      <footer class="border-t border-gray-200 pt-4 text-center text-[11px] leading-6 text-gray-500">
        <p>مبلغ به حروف: {{ amountInWords() }}</p>
        <p>مهلت بازگشت کالا: ۷ روز کاری • شرایط بازگشت کالا مطابق قوانین فروشگاه</p>
      </footer>
    </article>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderInvoice {
  readonly order = input.required<Order>();
  readonly qrSvg = signal<SafeHtml>('');
  readonly sellerName = 'فروشگاه دیجی بیت شاپ';

  private readonly siteUrl = environment.SITE_URL.replace(/\/+$/, '');
  readonly siteHost = this.siteUrl.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  private readonly sanitizer = inject(DomSanitizer);

  constructor() {
    effect(() => {
      const order = this.order();
      const trackingUrl = `${this.siteUrl}/orders/track/${order.id}`;

      QRCode.toString(trackingUrl, {
        type: 'svg',
        margin: 0,
        width: 132,
        color: { dark: '#111827', light: '#ffffff' },
      })
        .then((svg) => this.qrSvg.set(this.sanitizer.bypassSecurityTrustHtml(svg)))
        .catch(() => this.qrSvg.set(''));
    });
  }

  invoiceTime(): string {
    return new Intl.DateTimeFormat('fa-IR', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Tehran',
    }).format(new Date(this.order().createdAt));
  }

  amountInWords(): string {
    return tomanInWords(this.order().total);
  }

  paymentGateway(): string {
    const gateway = this.order().payment.gateway?.trim();
    switch (gateway?.toLowerCase()) {
      case 'zarinpal':
        return 'زرین‌پال';
      case 'simulator':
        return 'پرداخت آزمایشی';
      case 'manual':
        return 'پرداخت دستی';
      default:
        return (
          gateway ||
          (this.order().payment.paidAt !== null ? this.order().payment.method : 'پرداخت نشده')
        );
    }
  }

  customerAddress(): string {
    const { province, city, address } = this.order().address;
    let line = (address ?? '').trim();
    const cityName = (city ?? '').trim();
    const provinceName = (province ?? '').trim();

    if (cityName && !line.includes(cityName)) {
      line = line ? `${cityName}، ${line}` : cityName;
    }
    if (provinceName && !line.includes(provinceName)) {
      line = line ? `${provinceName}، ${line}` : provinceName;
    }

    return line || '-';
  }
}
