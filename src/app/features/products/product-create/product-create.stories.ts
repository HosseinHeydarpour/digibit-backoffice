import { AfterViewInit, Component, input, viewChild } from '@angular/core';
import { FormBuilder } from '@angular/forms';
import { provideRouter } from '@angular/router';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { of } from 'rxjs';

import type { Product, ProductBrandOption, ProductCategoryOption } from '../models/product.model';
import { createImageGroup } from '../product-gallery/gallery-form';
import { createVariantGroup } from '../product-variants/variant-form';
import { ProductsService } from '../services/products.service';

import { ProductCreate } from './product-create';

const CATEGORIES: readonly ProductCategoryOption[] = [
  { id: '3', name: 'لوازم برقی', parentId: null },
  { id: '4', name: 'صوتی', parentId: '3' },
  { id: '5', name: 'نمایشگر', parentId: '3' },
];

const BRANDS: readonly ProductBrandOption[] = [
  { id: '5', name: 'سونی', logo: null },
  { id: '6', name: 'ریزر', logo: null },
  { id: '7', name: 'ال‌جی', logo: null },
];

/** What the story's stub answers to `POST /products`; only the id is read. */
const CREATED: Product = {
  id: '42',
  name: 'هدفون سونی',
  slug: 'hdfon-sony',
  sku: 'SONY-WH1000-BLK',
  categoryId: '3',
  categoryName: 'لوازم برقی',
  brandId: null,
  brandName: null,
  shortDescription: '',
  description: '',
  price: 2_100_000,
  stock: 0,
  lowStockThreshold: 5,
  status: 'draft',
  images: [],
  variants: [],
  createdAt: 1_729_152_000_000,
};

/** The create page only reads the two lookup lists; the real endpoints are stubbed here. */
class CreateProductsService implements Pick<
  ProductsService,
  'categories' | 'brands' | 'create' | 'checkSlug'
> {
  categories() {
    return of(CATEGORIES);
  }

  brands() {
    return of(BRANDS);
  }

  create() {
    return of(CREATED);
  }

  /** BO-F16: a free slug, unless the story asks for the taken state. */
  checkSlug(slug: string) {
    return of({ available: true, suggestion: slug });
  }
}

const meta: Meta<ProductCreate> = {
  title: 'Features/Products/Create',
  component: ProductCreate,
  tags: ['autodocs'],
  decorators: [
    applicationConfig({
      providers: [
        provideRouter([]),
        { provide: ProductsService, useValue: new CreateProductsService() },
      ],
    }),
  ],
  parameters: {
    docs: {
      description: {
        component: [
          'Products create page (BO-F07). Five tabs share one `FormGroup`: main info,',
          'variants, gallery, inventory and purchase price/profit. The variants tab is the real BO-F10 editor',
          '(add, duplicate, remove with confirmation, per-row attributes and stock); the',
          "gallery tab manages each variant's required images; inventory edits stock and the low-stock",
          'threshold; the purchase tab stores the admin-only purchase price and shows the live profit',
          'against the cheapest effective variant price the storefront displays.',
          '',
          'The name→slug sync is `slugify` in `product-slug.ts`; the route uses',
          '`unsavedProductChangesGuard` to ask before leaving a dirty form. The real POST is',
          'BO-F13, so «ذخیره» validates and reports the missing fields without navigating.',
          '',
          '**BO-F08** moves the rules into `product-validators.ts`: trimmed name length, ASCII slug,',
          'positive price and non-negative stock, with Persian messages shown only after touch.',
          '`applyServerErrors({ slug: […] })` maps an F13 API envelope onto the matching control.',
          '',
          '**BO-F10** replaces the variants placeholder with `ProductVariantEditor` +',
          '`ProductVariantRow`. Each row is its own `FormGroup`; SKU/price/stock/attributes live',
          'there. A duplicate SKU is flagged on every colliding row, the first row takes the base',
          'price, and removal goes through the shared confirmation dialog.',
          '',
          '**BO-F09** turns the category/brand selects into searchable PrimeNG selects. The category',
          'lookup is cached in `ProductLookupsService` and each option carries a full path',
          '(`لوازم برقی / صوتی`); brand options show a small logo or an initial fallback. Loading and',
          'failure each have their own state, with a per-field retry.',
          '',
          '**BO-F12 makes inventory a derived number.** Once the product has variant rows its total',
          'is their sum, the field locks and «خلاصهٔ موجودی» prints the same number, the threshold and',
          'where it came from. «وضعیت موجودی» is computed by `stockLevel()` — the function the list',
          'uses for its badge — instead of a manual available/out-of-stock toggle.',
          '',
          '**BO-F13 submits for real.** `toCreateProductDto()` builds the POST body, both save buttons',
          'bind `submitting` through `pLoading` (spinner + native `disabled`), and the three answers',
          'have three endings: 201 → success toast + edit page, 422 → the message lands on its field',
          'and its tab opens, anything else → a «تلاش دوباره» banner with the form untouched.',
          '',
          '**BO-F14 is the same form in edit mode.** The route resolves the product first, the `edit`',
          'input hydrates all four tabs before the first paint, and saving PUTs to the same id and',
          'stays on the page. A missing id redirects to the 404 page; a failed load shows a retry',
          'block instead of an empty wizard that could create a duplicate.',
          '',
          '**BO-F16 checks the slug while it is typed.** 400 ms after the last keystroke the form asks',
          '`/products/slug-check` (with `excludeId` in edit mode), prints «آزاد است» or the conflict',
          'plus a one-click alternative, previews the public URL and copies it with one button.',
          '',
          '**U-08 adds the two SEO fields.** «عنوان سئو» and «توضیح سئو» sit in a card at the bottom of',
          'the main tab, each with a live, deliberately approximate counter and a Google-style preview.',
          'Green to 60/155, amber to the 70/160 hard caps, red past them. A save past a cap is refused',
          'at the field: the page opens «اطلاعات اصلی», marks the control, toasts the reason and moves',
          'focus there, because the save button may have been pressed from «موجودی» two tabs away.',
          'Empty is valid: the storefront then keeps the title and description it already generates.',
          'The SEARCH engine measures pixels, so the count is an',
          'estimate; a server 400 whose `fields` name `seoTitle`/`seoDescription` lands under that field.',
          '',
          '**U-09 adds the publish checklist.** «سلامت سئو» sits under the SEO card and answers four',
          'questions from the form alone: a brand, 80 description characters (tags stripped, then',
          'trimmed, like the server), one image with alt text, and both meta fields. Every row prints',
          '«درست» or «نیاز به کار» beside its text and icon, so colour is never the only signal, and',
          'the summary reads «آماده انتشار» or «N مورد مانده». It is read-only: it never blocks a save.',
          '',
          '**A save with status «منتشر شده» and an open warning asks first (U-09).** The same short',
          'confirm the list uses names what is incomplete («توضیح کوتاه»، «تصویر بدون متن جایگزین»،',
          '«سئو ناقص»). «خیر» sends nothing and leaves the form exactly as typed; the brand is not in',
          'that list because the server refuses it with a 422 and a message under the field.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<ProductCreate>;

/**
 * Opens on the «موجودی» tab with two variant rows already in place.
 *
 * A story cannot click its way there: the tab strip only moves forward over a
 * VALID main tab, and an empty form blocks it. The host fills the three required
 * fields, adds the variants and then calls the page's own `selectTab`, which is
 * the same method the tab button calls.
 */
@Component({
  selector: 'app-inventory-story',
  imports: [ProductCreate],
  template: '<app-product-create />',
})
class InventoryHost implements AfterViewInit {
  private readonly page = viewChild.required(ProductCreate);

  ngAfterViewInit(): void {
    const page = this.page();
    const fb = new FormBuilder();

    page.form.patchValue({ name: 'هدفون سونی', categoryId: '3', price: 2_100_000 });
    page.variants.push(
      createVariantGroup(fb, {
        basePrice: 2_100_000,
        seed: { sku: 'SONY-BLK', stock: 4, imageUrls: ['/images/products/7-variant.jpg'] },
      }),
    );
    page.variants.push(
      createVariantGroup(fb, {
        basePrice: 2_100_000,
        seed: { sku: 'SONY-WHT', stock: 6, imageUrls: ['/images/products/7-variant-white.jpg'] },
      }),
    );
    page.selectTab('inventory');
  }
}

export const Default: Story = {};

/** A saved product the edit story hands the form through its `edit` input. */
const SAVED_PRODUCT: Product = {
  ...CREATED,
  id: '7',
  name: 'هدفون بی‌سیم سونی WH-1000XM5',
  slug: 'sony-wh1000xm5',
  sku: 'SONY-WH1000-BLK',
  seoTitle: 'هدفون سونی WH-1000XM5 | دیجی‌بیت',
  seoDescription: 'هدفون بی‌سیم با حذف نویز فعال، ۳۰ ساعت باتری و ارسال سریع.',
  purchasePrice: 1_500_000,
  stock: 4,
  lowStockThreshold: 5,
  variants: [
    {
      id: 'v-1',
      sku: 'SONY-BLK',
      attributes: { رنگ: 'مشکی' },
      price: 2_100_000,
      stock: 4,
      imageUrl: '/images/products/7-variant.jpg',
      imageUrls: ['/images/products/7-variant.jpg'],
    },
  ],
  images: [
    { id: 'img-1', url: '/images/products/7-1.jpg', alt: 'هدفون سونی', isPrimary: true, order: 1 },
  ],
};

/**
 * The same form in edit mode (BO-F14).
 *
 * The only difference is the resolved `edit` input: the page hydrates every tab
 * from it, renames itself «ویرایش محصول», and saves with `PUT /products/:id`
 * instead of POST. No extra component, which is why the story lives beside the
 * create one.
 */
export const Edit: Story = {
  args: { edit: { product: SAVED_PRODUCT } },
};

/**
 * The inventory tab derived from the variant rows (BO-F12 tc 4/9).
 *
 * The stock input is read-only and shows 10 — the sum of 4 + 6 — the source line
 * says «واریانت‌ها», and the status pill reads «موجود» because 10 is above the
 * threshold of 5. Typing a different «آستانهٔ کم‌موجودی» (say 10) flips the pill
 * to «کم‌موجودی» without touching the number.
 */
export const Inventory: Story = {
  render: () => ({
    template: '<app-inventory-story />',
    moduleMetadata: { imports: [InventoryHost] },
  }),
};

/**
 * Opens on «قیمت خرید و سود» with a purchase price filled.
 *
 * Two variants sell at 2,100,000 and 1,900,000 (discounted), so the site price
 * is 1,900,000; a 1,500,000 purchase cost yields 400,000 profit and 27%.
 * Clearing the purchase field swaps the numbers for the «قیمت خرید را وارد کنید» hint.
 */
@Component({
  selector: 'app-purchase-story',
  imports: [ProductCreate],
  template: '<app-product-create />',
})
class PurchaseHost implements AfterViewInit {
  private readonly page = viewChild.required(ProductCreate);

  ngAfterViewInit(): void {
    const page = this.page();
    const fb = new FormBuilder();

    page.form.patchValue({
      name: 'هدفون سونی',
      categoryId: '3',
      price: 2_100_000,
      purchasePrice: 1_500_000,
    });
    page.variants.push(
      createVariantGroup(fb, {
        basePrice: 2_100_000,
        seed: { sku: 'SONY-BLK', stock: 4, imageUrls: ['/images/products/7-variant.jpg'] },
      }),
    );
    page.variants.push(
      createVariantGroup(fb, {
        basePrice: 2_100_000,
        seed: {
          sku: 'SONY-WHT',
          price: 2_100_000,
          discountPrice: 1_900_000,
          stock: 6,
          imageUrls: ['/images/products/7-variant-white.jpg'],
        },
      }),
    );
    page.selectTab('purchase');
  }
}

export const PurchaseProfit: Story = {
  render: () => ({
    template: '<app-purchase-story />',
    moduleMetadata: { imports: [PurchaseHost] },
  }),
};

/**
 * The SEO fields past their hard caps (U-08).
 *
 * Both counters are red and carry the short words «بیش از سقف», both controls
 * carry the local `maxlength` error, and pressing save opens this tab, shows the
 * toast and moves focus to the title. The empty case is the `Default` story,
 * where both fields are blank and the preview shows the fallback sentences.
 */
@Component({
  selector: 'app-seo-over-limit-story',
  imports: [ProductCreate],
  template: '<app-product-create />',
})
class SeoOverLimitHost implements AfterViewInit {
  private readonly page = viewChild.required(ProductCreate);

  ngAfterViewInit(): void {
    const page = this.page();

    page.form.patchValue({
      name: 'هدفون سونی',
      categoryId: '3',
      price: 2_100_000,
      seoTitle: 'ع'.repeat(71),
      seoDescription: 'ت'.repeat(161),
    });
    page.form.controls.seoTitle.markAsTouched();
    page.form.controls.seoDescription.markAsTouched();
  }
}

export const SeoOverLimit: Story = {
  render: () => ({
    template: '<app-seo-over-limit-story />',
    moduleMetadata: { imports: [SeoOverLimitHost] },
  }),
};

/**
 * Fills the main tab so the checklist has something to read (U-09).
 *
 * The basic fields stay valid either way; `complete` answers the brand, the
 * description, one image alt and both meta fields, which is what turns the
 * summary from «۳ مورد مانده» into «آماده انتشار».
 */
@Component({
  selector: 'app-seo-health-story',
  imports: [ProductCreate],
  template: '<app-product-create />',
})
class SeoHealthHost implements AfterViewInit {
  private readonly page = viewChild.required(ProductCreate);

  readonly complete = input(false);

  ngAfterViewInit(): void {
    const page = this.page();

    page.form.patchValue({
      name: 'هدفون سونی',
      categoryId: '3',
      price: 2_100_000,
      brandId: '5',
    });

    if (!this.complete()) {
      return;
    }

    page.form.patchValue({
      description: 'د'.repeat(80),
      seoTitle: 'هدفون سونی WH-1000XM5 | دیجی‌بیت',
      seoDescription: 'حذف نویز فعال و ۳۰ ساعت باتری.',
    });
    page.images.push(
      createImageGroup(new FormBuilder(), {
        url: '/images/products/7-1.jpg',
        alt: 'هدفون سونی',
      }),
    );
  }
}

/**
 * A product that is still missing three of the four rows.
 *
 * The brand is answered, the description is empty, the gallery has no image and
 * both meta fields are blank, so the summary says «۳ مورد مانده».
 */
export const SeoHealthIncomplete: Story = {
  render: () => ({
    template: '<app-seo-health-story />',
    moduleMetadata: { imports: [SeoHealthHost] },
  }),
};

/** The same product once every row is answered: «آماده انتشار». */
export const SeoHealthComplete: Story = {
  render: () => ({
    template: '<app-seo-health-story [complete]="true" />',
    moduleMetadata: { imports: [SeoHealthHost] },
  }),
};
