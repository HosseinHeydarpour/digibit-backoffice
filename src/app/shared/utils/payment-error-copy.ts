// src/app/shared/utils/payment-error-copy.ts
//
// The ONLY place a ZarinPal code becomes a Persian sentence. Two features read
// it (the payments module and the order detail page), so it sits in `shared/`.
// The official table is in
// `tasks and arc/payments/ZARINPAL-PAYMENT-GUIDE.html` §5; an unknown code is
// never guessed — it says so and points at the raw message.
//
// Severity is meaningful: `success` for 100/101, `warning` for a temporary or
// reviewable state, `error` for a configuration/payment failure.

export type PaymentErrorSeverity = 'success' | 'warning' | 'error';

export interface PaymentErrorCopy {
  readonly title: string;
  readonly body: string;
  readonly severity: PaymentErrorSeverity;
}

const COPY: Readonly<Record<number, PaymentErrorCopy>> = {
  100: {
    title: 'موفق',
    body: 'درگاه درخواست را پذیرفت. تایید نهایی با verify انجام شده است.',
    severity: 'success',
  },
  101: {
    title: 'قبلاً تایید شده',
    body: 'این تراکنش پیش‌تر verify شده است؛ همان موفقیت ۱۰۰ است و نباید دوباره سفارش را تغییر دهد.',
    severity: 'success',
  },
  [-9]: {
    title: 'خطای اعتبارسنجی',
    body: 'یکی از فیلدهای درخواست (مرچنت، callback، توضیح یا مبلغ) معتبر نیست. پرداخت ساخته نشده است.',
    severity: 'error',
  },
  [-10]: {
    title: 'ترمینال یا مرچنت نامعتبر',
    body: 'مرچنت کد یا آی‌پی پذیرنده اشتباه است. تا اصلاح تنظیمات، پرداخت آنلاین را متوقف کن.',
    severity: 'error',
  },
  [-11]: {
    title: 'درگاه غیرفعال',
    body: 'ترمینال در زرین‌پال فعال نیست. با پشتیبانی درگاه تماس بگیر.',
    severity: 'error',
  },
  [-12]: {
    title: 'تلاش زیاد',
    body: 'تعداد درخواست‌ها در بازهٔ کوتاه زیاد بوده است. کمی بعد دوباره تلاش کن؛ حلقه نزن.',
    severity: 'warning',
  },
  [-13]: {
    title: 'محدودیت تراکنش درگاه',
    body: 'سقف یا محدودیت ترمینال پر شده است. تا رفع محدودیت، پرداخت جدید نساز.',
    severity: 'error',
  },
  [-14]: {
    title: 'عدم تطابق دامنهٔ کال‌بک',
    body: 'دامنهٔ callback با دامنهٔ ثبت‌شده در درگاه یکی نیست. PublicBaseUrl در تنظیمات سرور را بررسی کن.',
    severity: 'error',
  },
  [-15]: {
    title: 'درگاه تعلیق شده',
    body: 'ترمینال تعلیق است. پرداخت آنلاین را کامل متوقف و به پشتیبانی درگاه اطلاع بده.',
    severity: 'error',
  },
  [-16]: {
    title: 'سطح تایید پایین',
    body: 'سطح احراز هویت درگاه کمتر از حد لازم است. تکمیل مدارک لازم است.',
    severity: 'error',
  },
  [-17]: {
    title: 'محدودیت سطح آبی',
    body: 'ترمینال در سطح محدودشده است. با پشتیبانی زرین‌پال پیگیری کن.',
    severity: 'error',
  },
  [-18]: {
    title: 'عدم تطابق دامنهٔ referrer',
    body: 'referrer_id در جای مجاز استفاده نشده است. این پارامتر در این پروژه ارسال نمی‌شود.',
    severity: 'error',
  },
  [-19]: {
    title: 'تراکنش ممنوع',
    body: 'تراکنش برای این ترمینال ممنوع شده است. پرداخت را متوقف و با پشتیبانی درگاه تماس بگیر.',
    severity: 'error',
  },
  [-31]: {
    title: 'کد ناشناخته',
    body: 'این کد در جدول رسمی نیست. برای هیچ کد ناشناخته‌ای معنا حدس نزن؛ تراکنش را Pending نگه دار و با inquiry و پشتیبانی پیگیری کن.',
    severity: 'warning',
  },
  [-40]: {
    title: 'پارامتر اضافهٔ نامعتبر',
    body: 'بدنهٔ درخواست پارامتری دارد که درگاه نمی‌پذیرد. بدنه را بازبینی کن.',
    severity: 'error',
  },
  [-41]: {
    title: 'مبلغ بیش از سقف',
    body: 'مبلغ از سقف ۱۰۰ میلیون تومان بیشتر است. مبلغ را قبل از تماس با درگاه بررسی کن.',
    severity: 'error',
  },
  [-50]: {
    title: 'اختلاف مبلغ',
    body: 'مبلغ verify با مبلغ نشست یکی نیست؛ پول ممکن است گرفته شده باشد. پرداخت را دستی تطبیق بده و هرگز Paid نکن.',
    severity: 'warning',
  },
  [-51]: {
    title: 'پرداخت ناتمام',
    body: 'نشست فعالِ پرداخت‌شده‌ای نیست؛ کاربر پرداخت را کامل نکرده است. سفارش در انتظار می‌ماند.',
    severity: 'warning',
  },
  [-52]: {
    title: 'خطای موقت درگاه',
    body: 'خطای غیرمنتظرهٔ زرین‌پال. با فاصله دوباره تلاش کن؛ بعد از چند بار بررسی دستی لازم است.',
    severity: 'warning',
  },
  [-53]: {
    title: 'تراکنش مال این مرچنت نیست',
    body: 'مرچنت عوض شده یا Authority از درگاه دیگری است. این خطای پیکربندی است؛ پرداخت را تایید نکن.',
    severity: 'error',
  },
  [-54]: {
    title: 'Authority نامعتبر',
    body: 'تراکنش پیدا نشد؛ رشته دستکاری شده یا وجود ندارد. پرداخت را Failed نگه دار.',
    severity: 'error',
  },
  [-55]: {
    title: 'پرداخت دستی پیدا نشد',
    body: 'این کد مربوط به پرداخت‌های manual است و در مسیر آنلاین نباید رخ دهد. نتیجه را در حال بررسی نگه دار.',
    severity: 'warning',
  },
  [-60]: {
    title: 'بانک ریورس نمی‌دهد',
    body: 'ریورس ممکن نشد؛ درخواست به صف تسویهٔ دستی (RefundPending) می‌رود.',
    severity: 'warning',
  },
  [-61]: {
    title: 'ریورس ناموفق یا تکراری',
    body: 'تراکنش موفق نیست یا قبلاً ریورس شده است. وضعیت را با inquiry تطبیق بده و دوباره reverse نزن.',
    severity: 'warning',
  },
  [-62]: {
    title: 'آی‌پی درگاه ثبت نشده',
    body: 'آی‌پی سرور در تنظیمات زرین‌پال ثبت نیست؛ تا ثبت نشدن، reverse کار نمی‌کند.',
    severity: 'error',
  },
  [-63]: {
    title: 'بیش از ۳۰ دقیقه',
    body: 'پنجرهٔ ریورس گذشته است. مسیر درست، صف عودت دستی و تایید واریز است.',
    severity: 'warning',
  },
};

/** The Persian explanation for a gateway code, or `null` when no code exists. */
export function paymentErrorCopy(code: number | null): PaymentErrorCopy | null {
  if (code === null) {
    return null;
  }

  return (
    COPY[code] ?? {
      title: 'کد خارج از جدول',
      body: 'این کد در جدول رسمی زرین‌پال نیست. معنا را حدس نزن؛ پاسخ خام را نگه دار و با inquiry و پشتیبانی پیگیری کن.',
      severity: 'warning',
    }
  );
}

/** `Merchant` / `Payer` → the side that paid the fee. */
export function feePayerLabel(feeType: string | null): string {
  if (feeType === 'Merchant') {
    return 'فروشنده';
  }

  if (feeType === 'Payer') {
    return 'پرداخت‌کننده';
  }

  return 'نامشخص';
}
