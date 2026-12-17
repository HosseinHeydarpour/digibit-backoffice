# چک‌لیست QA ادیتور چیدمان شبیه شاپیفای — BO-TS-02/04

> تاریخ: ۱۰ دسامبر ۲۰۲۶ — ۱۹ آذر ۱۴۰۵
> محیط: Angular روی `http://localhost:4200`؛ بک‌اند توسعه روی `http://localhost:5072`
> مرورگر: Chromium (Playwright). Firefox در این محیط نصب نبود.
> دامنه: صفحهٔ `/banners` بعد از حذف PageHeader و تب‌ها، drawer سکشن‌ها،
> تنظیمات سکشن، drawer بنرها و تمام‌صفحه.

## چطور دوباره اجرا کنیم

1. بک‌اند: `dotnet run --project src/Digibit.Api --urls http://localhost:5072`
2. پنل: `npm start` و ورود با `admin@digibit.local` / `Admin@12345`
3. صفحه: `/banners` (بدون `?tab=`).
4. عرض‌ها را در DevTools عوض کن و
   `document.documentElement.scrollWidth - window.innerWidth` را اندازه بگیر؛ باید صفر
   باشد.
5. برای درگ، دستهٔ ردیف را با ماوس بگیر، کمی حرکت بده، `Escape` بزن و رها کن؛
   ترتیب باید برنگردد. همین حرکت بدون `Escape` باید ترتیب را عوض کند و پس از
   «ذخیره» با reload بماند.

## نتیجهٔ کوتاه

- صفحه در ۳۲۰، ۳۷۵، ۷۶۸ و ۱۲۸۰ هیچ سرریز افقی ندارد.
- هیچ PageHeader و tablist و تبی در DOM نیست؛ بنرها فقط از drawer اسلایدر باز می‌شوند.
- در ۳۷۵ ستون سکشن‌ها drawer می‌شود و هیچ کنترل لمسی زیر ۴۴px در نوار بالا نیست.
- ذخیره فقط با تغییر معتبر روشن می‌شود؛ خطای ۴۲۲ پیام بالای ادیتور می‌گذارد و
  پیش‌نویس را نگه می‌دارد.
- درگ ماوس، Escape وسط درگ، دکمه‌های بالا/پایین، ذخیره/reload و بازگردانی تأییدشده
  در مرورگر سبز است.
- drawer بنرها باز می‌شود، نوشتن بنر پیش‌نمایش را تازه می‌کند و پیش‌نویس چیدمان را
  دست نمی‌زند.
- تمام‌صفحه کل ویوپورت را می‌گیرد، `body` قفل می‌شود و Escape هر دو را برمی‌گرداند.
- Dark mode با کلید تم پنل بررسی شد؛ رنگ‌ها از توکن‌های پروژه می‌آیند.

## ماتریس چیدمان

| عرض  | وضعیت ستون سکشن‌ها | سرریز افقی | یادداشت                                            |
| ---- | ------------------ | ---------- | -------------------------------------------------- |
| ۳۲۰  | drawer             | ۰          | نوار بالا دو ردیفه؛ کنترل‌های اضافی با اسکرول افقی |
| ۳۷۵  | drawer             | ۰          | هدف لمسی همهٔ کنترل‌های نوار بالا ۴۴px             |
| ۷۶۸  | drawer             | ۰          | همان چیدمان موبایل با فضای بیشتر                   |
| ۱۲۸۰ | ستون ثابت ۳۴۰px    | ۰          | سه ناحیه کامل: نوار بالا، لیست، پیش‌نمایش          |

- [x] سرریز افقی صفحه در هر چهار عرض صفر است (`scrollWidth - innerWidth = 0`).
- [x] در ۳۷۵ دکمهٔ «سکشن‌ها» drawer را باز می‌کند و لیست داخل آن است.
- [x] هیچ دکمه/لینک/انتخابگر نوار بالا زیر ۴۴×۴۴ نیست (اندازه‌گیری DOM).
- [x] ردیف‌های لیست در موبایل `max-sm:h-11 max-sm:w-11` دارند و دکمهٔ افزودن
      `max-sm:min-h-11` است.
- [x] دارک‌مود: کارت‌ها و ردیف‌ها تیره و متن سفید؛ نمونه‌ها در اسکرین‌شات
      `shopify-dark.png`.
- [x] نوار بالا در موبایل دو ردیفه است: ردیف اول عنوان و ذخیره/بازگردانی، ردیف دوم
      صفحه/دستگاه/رفرش/تب جدید/تمام‌صفحه. ردیف کنترل‌ها در ۳۲۰ کمی اسکرول افقی دارد
      تا همهٔ کنترل‌ها بدون کوچک‌شدن زیر ۴۴px بمانند؛ سرریز خود صفحه صفر است.

## پیش‌نمایش و تمام‌صفحه

- [x] تغییر صفحهٔ پیش‌نمایش، `src` قاب را عوض می‌کند (خانه/محصولات/وبلاگ).
- [x] تغییر دستگاه، عرض قاب را به `w-[768px]` (تبلت) و `w-[390px]` (موبایل) می‌برد.
- [x] رفرش، `v=` تازه می‌گذارد و قاب بدون reload صفحه عوض می‌شود.
- [x] دکمهٔ تمام‌صفحه ریشهٔ ادیتور را `fixed inset-0 z-50` می‌کند و
      `document.body.style.overflow` می‌شود `hidden`.
- [x] Escape از تمام‌صفحه خارج می‌کند و overflow را برمی‌گرداند؛ iframe دوباره ساخته
      نمی‌شود، پس handshake و دستگاه می‌مانند.
- [x] پیام fallback وقتی bridge جواب نمی‌دهد زیر قاب دیده می‌شود.

## ذخیره، خطا و بازگردانی

- [x] چیدمان تمیز: دکمهٔ «ذخیره» غیرفعال و badge «ذخیره‌نشده» غایب است.
- [x] تغییر نمایش یا ترتیب: ذخیره فعال و badge ظاهر می‌شود؛ بدون کلیک، هیچ درخواستی
      نمی‌رود.
- [x] ذخیره: یک `PUT /home/layout`، toast موفقیت، دکمه دوباره غیرفعال.
- [x] reload بعد از ذخیره: ترتیب جدید از سرور برمی‌گردد.
- [x] خطای ۴۲۲: پیام فیلد بالای ادیتور، پیش‌نویس و دکمهٔ «تلاش دوباره» می‌مانند.
- [x] «بازگردانی»: دیالوگ تأیید با جملهٔ حذف کاروسل‌های سفارشی؛ انصراف no-op است.
      تأیید، ۱۱ نوع پیش‌فرض را برمی‌گرداند، پیش‌نمایش را تازه می‌کند و ذخیره را خاموش
      می‌کند.
- [x] گارد خروج: با پیش‌نویس، `beforeunload` جلوی ترک را می‌گیرد؛ بعد از ذخیره/ریست
      آزاد می‌شود. گارد مسیر هم در `banners.routes.spec.ts` پین شده است.

## درگ و کیبورد

- [x] درگ با ماوس ردیف اول به زیر ردیف سوم: ترتیب عوض شد، ذخیره فعال شد و پس از ذخیره
      و reload ماند.
- [x] درگ با `Escape` وسط حرکت: ردیف سر جایش برگشت، ترتیب و `dirty` عوض نشدند.
- [x] دکمه‌های بالا/پایین: ردیف اول «بالا» و ردیف آخر «پایین» غیرفعال‌اند؛ Enter روی
      دکمهٔ پایین ترتیب را عوض و ذخیره را فعال می‌کند.
- [x] دکمهٔ چشم، `isVisible` را عوض می‌کند و دراfت را dirty می‌کند.
- [ ] درگ لمسی روی گوشی واقعی اجرا نشد؛ فقط Chromium دسکتاپ. برای بستن: همان سناریو
      روی یک گوشی واقعی یا دستگاه لمسی emulated با لمس واقعی.

## تنظیمات سکشن و drawer بنرها

- [x] کلیک ردیف، تنظیمات همان سکشن را باز می‌کند؛ بازگشت فقط انتخاب را پاک می‌کند و
      پیش‌نویس می‌ماند.
- [x] تیتر ثابت خالی به `null` می‌رود؛ تیتر سفارشی خالی ذخیره را غیرفعال می‌کند.
- [x] «مدیریت اسلایدها» فقط در تنظیمات `slider` دیده می‌شود.
- [x] دکمه، drawer بنرها را با همان `BannerGrid` باز می‌کند؛ یک نسخه در DOM.
- [x] سوییچ یک بنر در drawer نوشت و پیش‌نمایش تازه شد؛ بعد از بستن drawer، ذخیرهٔ
      چیدمان همچنان غیرفعال بود، یعنی پیش‌نویس دست نخورد.
- [x] بدون `content.manage`: دکمه‌های افزودن/درگ/چشم/ذخیره/بازگردانی/حذف رندر
      نمی‌شوند یا غیرفعال‌اند؛ خواندن باقی می‌ماند.

## پوشش ۴۰ تست کیس

| TC  | شاهد                                                                       |
| --- | -------------------------------------------------------------------------- |
| 01  | `banners-page.spec` — «renders the three regions…» + مرورگر ۱۲۸۰           |
| 02  | همان تست — نبود `app-page-header`، `role=tablist` و متن «بنرها»            |
| 03  | `banners-page.spec` — «changes the iframe page and device…»                |
| 04  | `site-preview.spec` — «changes the frame width…» + تست صفحه                |
| 05  | `banners-page.spec` — «refreshes the frame with a new cache buster»        |
| 06  | `banners-page.spec` — «keeps save disabled on a clean layout…»             |
| 07  | `home-section-list.spec` — drop + `banners-page.spec` فعال‌شدن ذخیره       |
| 08  | `home-layout.spec` — «builds the save payload…»                            |
| 09  | `home-layout.store.spec` — «sends the ordered payload once…»               |
| 10  | `home-layout.store.spec` — «keeps the draft and the message…»              |
| 11  | `banners-page.spec` — «shows a 422 message above the editor…»              |
| 12  | `banners-page.spec` — «resets only after the confirmation» (متن دیالوگ)    |
| 13  | `home-layout.store.spec` — «resets after the page confirms…»               |
| 14  | `banners-page.spec` — «shows the list loading state…»                      |
| 15  | `home-section-list.spec` — «retries after a failed load»                   |
| 16  | `home-section-list.spec` — «shows the empty state…»                        |
| 17  | `home-section-list.spec` — «renders the rows with the type badge…»         |
| 18  | `home-section-list.spec` — «toggles visibility without sending a request»  |
| 19  | `home-section-list.spec` — «drops a row…» + درگ مرورگر                     |
| 20  | `home-section-list.spec` — «moves with the buttons and disables the edges» |
| 21  | `home-section-list.spec` — «cancels a drag with Escape…» + مرورگر          |
| 22  | `home-section-list.spec` — «selects a row, opens settings…»                |
| 23  | همان تست — بازگشت پیش‌نویس را نگه می‌دارد                                  |
| 24  | `home-section-settings.spec` — «writes the title into the store…»          |
| 25  | `home-section-settings.spec` — «keeps an empty fixed title as null…»       |
| 26  | `home-section-settings.spec` — «shows مدیریت اسلایدها only for the slider» |
| 27  | `banners-page.spec` — «opens the banner drawer…» + مرورگر                  |
| 28  | همان تست — بستن drawer و ماندن `dirty`                                     |
| 29  | `banner-grid.spec` — «refreshes the preview after a save» + سوییچ مرورگر   |
| 30  | `home-section-list.spec` — «adds a carousel at the end…»                   |
| 31  | `home-section-list.spec` — «deletes a custom carousel after confirmation»  |
| 32  | تست‌های read-only صفحه/لیست/تنظیمات                                        |
| 33  | `banners-page.spec` — «opens the sections in a drawer on a phone» + مرورگر |
| 34  | ماتریس مرورگر — ۳۲۰ با سرریز صفر                                           |
| 35  | اندازه‌گیری DOM — هیچ هدف زیر ۴۴px در نوار بالا؛ کلاس‌های `max-sm` در لیست |
| 36  | اسکرین‌شات `shopify-dark.png` و توکن‌های `dark:`                           |
| 37  | `banners-page.spec` — «toggles full screen…» + مرورگر                      |
| 38  | همان تست — Escape و بازگشت `overflow`                                      |
| 39  | `banners-page.spec` — «asks before leaving…» + `banners.routes.spec`       |
| 40  | `build-storybook` سبز؛ shell/list/settings/drawer/fullscreen در کاتالوگ    |

## اسکرین‌شات‌ها

در `C:\Users\User\AppData\Local\Temp\opencode\`:

- `shopify-320.png`، `shopify-375-final.png`، `shopify-768.png`، `shopify-1280b.png`
- `shopify-dark.png`
- `shopify-fullscreen.png`
- `shopify-banner-drawer.png`
- `shopify-mobile-drawer.png`

## ایرادهای پیدا و رفع‌شده در همین پاس

- **QA-S1:** CDK 21 برای درگ ماوسی `Escape` را خودش لغو نمی‌کند؛ تست کیس ۲۱ بدون
  کد اضافه رد می‌شد. `HomeSectionList` حالا `cdkDragStarted/Ended` را می‌گیرد، با
  Escape درگ را cancelled می‌کند و `drop()` آن را نادیده می‌گیرد. سناریو در مرورگر
  واقعی و در spec پین شد.
- **QA-S2:** نوار بالای موبایل یک ردیف شلوغ بود و عنوان صفحه دو بار می‌آمد. حالا دو
  ردیف است: عنوان + ذخیره/بازگردانی، و کنترل‌های پیش‌نمایش. هدف‌های لمسی ۴۴px ماندند.
- **QA-S3:** دکمهٔ ذخیره با `[loading]` و `pLoading` هم‌زمان روی حالت تمیز روشن
  می‌شد، چون دایرکتیو `disabled` را از ورودی خودش می‌نویسد. حالا `[loading]` +
  `[disabled]="!canSave()"` است و دلیلش بالای همان دکمه کامنت شده است.

## موارد اجرانشده / ریسک‌ها

1. **درگ لمسی روی گوشی واقعی** اجرا نشد؛ Chromium دسکتاپ با ماوس. برای بستن: یک
   گوشی واقعی یا emulation با رویدادهای لمسی.
2. **Firefox** در این محیط نصب نبود؛ فقط Chromium.
3. نوار کنترل‌های نوار بالا در ۳۲۰ و ۳۷۵ افقی اسکرول می‌شود تا همهٔ کنترل‌ها ۴۴px
   بمانند؛ خود صفحه سرریز ندارد. اگر اسکرول افقی نوار بالا پذیرفته نیست، باید یکی از
   کنترل‌ها در موبایل به منو منتقل شود (تصمیم طراحی، نه باگ).
4. هشدار بودجهٔ اولیهٔ باندل از قبل وجود دارد (`904.63 kB` در برابر آستانهٔ هشدار
   `900 kB`)؛ حجم انتقال `207.03 kB` و زیر هدف ۴۰۰ kB است. این پاس آن را بدتر نکرد.

## پیگیری — فرم بنر

- [x] باز شدن تقویم دیگر دیالوگ را جابه‌جا نمی‌کند: `y` دیالوگ در دسکتاپ ۴۵→۴۵ و در
      موبایل ۴۱→۴۱ ماند؛ پنل `position: fixed` شد و در موبایل بالای فیلد باز شد.
- [x] «بدون تاریخ پایان»: یک بنر فعال با sentinel سال ۹۹۹۹ ساخته شد، در
      `GET /api/v1/banners` عمومی دیده شد، در ویرایش تیکش برگشت و بعد حذف شد.
- [x] راهنمای موقعیت با اسکرین‌شات واقعی فروشگاه (اسلایدر بالا / تبلیغات میانه) اضافه
      شد و با عوض‌کردن موقعیت، تصویر و متنش عوض می‌شود.
- [x] اسکرین‌شات‌ها با بنرهای موقت رنگی گرفته و بنرها بعد از عکس حذف شدند؛ تصویرها در
      `public/banner-guides/` هستند.
- [x] کارت بنر: اکشن‌ها تک‌خطی شدند؛ ویرایش/حذف آیکونی با tooltip و بالا/پایین در سمت
      مقابل. در ۳ ستون (کارت ۲۱۰px)، ۲ ستون (۳۲۴px) و موبایل (۴۴px) بررسی شد.
- [x] موقعیت «بنر زیر برندها» به فرم و فیلتر گرید اضافه شد، با راهنمای تصویری از
      بخش برندها و نوار تمام‌عرض زیر آن. رندر این موقعیت در استورفرانت جداگانه است.

## رگرسیون پایانی

| بررسی                                   | نتیجه                                                        |
| --------------------------------------- | ------------------------------------------------------------ |
| `npm test`                              | سبز — ۱۴۶۲ تست در ۱۶۴ فایل                                   |
| `npm run lint`                          | سبز — همهٔ فایل‌ها                                           |
| `npx tsc -p tsconfig.app.json --noEmit` | سبز                                                          |
| `npm run build`                         | سبز — هشدار بودجهٔ اولیه `904.79 kB`، حجم انتقال `207.09 kB` |
| `npm run build-storybook`               | سبز — کاتالوگ کامل، شامل storyهای جدید shell/settings/drawer |
| `dotnet test`                           | اجرا نشد؛ بک‌اند در این پاس تغییر نکرد                       |
