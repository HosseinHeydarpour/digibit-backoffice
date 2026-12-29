import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import type { FormArray, FormGroup } from '@angular/forms';
import { of } from 'rxjs';

import {
  createVariantArray,
  createVariantGroup,
  imageArrayOf,
  variantImageUrls,
} from '../product-variants/variant-form';
import type { VariantSeed } from '../product-variants/variant-form';
import { ProductsService } from '../services/products.service';

import { ProductVariantGallery } from './variant-gallery';

describe('ProductVariantGallery', () => {
  let fixture: ComponentFixture<ProductVariantGallery>;
  let component: ProductVariantGallery;
  let variants: FormArray<FormGroup>;
  let uploaded: File[];

  beforeEach(async () => {
    uploaded = [];

    await TestBed.configureTestingModule({
      imports: [ProductVariantGallery],
      providers: [
        {
          provide: ProductsService,
          useValue: {
            uploadMedia: (file: File) => {
              uploaded.push(file);
              return of(`/media/${uploaded.length}.webp`);
            },
          },
        },
      ],
    }).compileComponents();
  });

  function mount(seeds: readonly VariantSeed[]): void {
    const fb = new FormBuilder();
    variants = createVariantArray(fb);

    for (const seed of seeds) {
      variants.push(createVariantGroup(fb, { basePrice: 1_000_000, seed }));
    }

    fixture = TestBed.createComponent(ProductVariantGallery);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('variants', variants);
    fixture.detectChanges();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('section defaults to the first variant and switches on click', () => {
    mount([
      { sku: 'SKU-1', imageUrls: ['/media/one.webp'] },
      { sku: 'SKU-2', imageUrls: ['/media/two.webp'] },
    ]);

    expect(component.activeIndex()).toBe(0);
    expect(fixture.nativeElement.querySelectorAll('[data-variant-gallery-tab]').length).toBe(2);
    expect(text()).toContain('تصاویر واریانت ۱');
    expect(text()).toContain('SKU-1');
    expect(text()).toContain('تصویر اصلی');
    expect(fixture.nativeElement.querySelectorAll('[data-alt-input]').length).toBe(1);

    (
      fixture.nativeElement.querySelector('[data-variant-gallery-tab="1"]') as HTMLButtonElement
    ).click();
    fixture.detectChanges();

    expect(component.activeIndex()).toBe(1);
    expect(text()).toContain('تصاویر واریانت ۲');
    expect(text()).toContain('SKU-2');
  });

  it('marks a variant without an image and reports the required error', () => {
    mount([{ sku: 'SKU-1' }]);

    expect(variants.at(0).get('imageUrls')?.hasError('requiredImage')).toBe(true);
    expect(fixture.nativeElement.querySelector('[data-variant-image-required]')).toBeTruthy();
    expect(text()).toContain('بدون تصویر');
    expect(fixture.nativeElement.querySelector('[data-variant-image-card]')).toBeNull();
  });

  it('opens a lightbox on image click and steps through the variant images', () => {
    mount([
      {
        sku: 'SKU-1',
        imageUrls: ['/media/one.webp', '/media/two.webp'],
      },
    ]);

    expect(component.lightboxOpen()).toBe(false);
    expect(fixture.nativeElement.querySelectorAll('[data-variant-image-open]').length).toBe(2);

    (
      fixture.nativeElement.querySelectorAll('[data-variant-image-open]')[1] as HTMLButtonElement
    ).click();
    fixture.detectChanges();

    expect(component.lightboxOpen()).toBe(true);
    expect(component.lightboxIndex()).toBe(1);
    expect(component.lightboxImage()).toBe('/media/two.webp');
    expect(component.lightboxHeader()).toContain('تصویر ۲ واریانت ۱');

    component.stepLightbox(1);
    expect(component.lightboxIndex()).toBe(0);
    expect(component.lightboxImage()).toBe('/media/one.webp');

    component.stepLightbox(-1);
    expect(component.lightboxIndex()).toBe(1);
  });

  it('uploads several accepted images, WebP included, into the selected variant', async () => {
    mount([{ sku: 'SKU-1' }]);

    await component.addFiles([
      new File([new Uint8Array(20)], 'front.png', { type: 'image/png' }),
      new File([new Uint8Array(20)], 'back.webp', { type: 'image/webp' }),
    ]);
    fixture.detectChanges();

    const images = imageArrayOf(variants.at(0));

    expect(uploaded.map((file) => file.name)).toEqual(['front.png', 'back.webp']);
    expect(images?.controls.map((control) => control.get('url')?.value)).toEqual([
      '/media/1.webp',
      '/media/2.webp',
    ]);
    expect(images?.controls.map((control) => control.get('alt')?.value)).toEqual(['', '']);
    expect(images?.valid).toBe(true);
    expect(fixture.nativeElement.querySelectorAll('[data-variant-image-card]').length).toBe(2);
    expect(text()).toContain('۲ تصویر');
  });

  it('rejects an unsupported file, keeps accepted siblings and never leaves a variant imageless', async () => {
    mount([{ sku: 'SKU-1' }]);

    await component.addFiles([
      new File([new Uint8Array(20)], 'anim.gif', { type: 'image/gif' }),
      new File([new Uint8Array(20)], 'front.jpg', { type: 'image/jpeg' }),
    ]);
    fixture.detectChanges();

    expect(uploaded.map((file) => file.name)).toEqual(['front.jpg']);
    expect(text()).toContain('یک تصویر PNG، JPG یا WebP نیست');

    const remove = fixture.nativeElement.querySelector(
      '[data-remove-variant-image]',
    ) as HTMLButtonElement;
    remove.click();
    fixture.detectChanges();

    expect(imageArrayOf(variants.at(0))?.length).toBe(0);
    expect(variants.at(0).get('imageUrls')?.hasError('requiredImage')).toBe(true);
    expect(fixture.nativeElement.querySelector('[data-variant-image-required]')).toBeTruthy();
  });

  it('edits each image alt, falls back to a default alt, and keeps the alt with its image', () => {
    mount([
      {
        sku: 'SKU-1',
        imageUrls: ['/media/one.webp', '/media/two.webp'],
        imageAlts: ['جلو هدفون', ''],
      },
    ]);

    const cards = fixture.nativeElement.querySelectorAll('[data-variant-image-card]');
    const firstInput = cards[0].querySelector('[data-alt-input]') as HTMLInputElement;
    const secondInput = cards[1].querySelector('[data-alt-input]') as HTMLInputElement;

    expect(firstInput.value).toBe('جلو هدفون');
    expect(cards[0].querySelector('img')?.getAttribute('alt')).toBe('جلو هدفون');
    expect(cards[1].querySelector('img')?.getAttribute('alt')).toBe('واریانت ۱ - تصویر ۲');

    secondInput.value = 'پشت هدفون';
    secondInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const images = imageArrayOf(variants.at(0));
    expect(images?.at(1).get('alt')?.value).toBe('پشت هدفون');
    expect(cards[1].querySelector('img')?.getAttribute('alt')).toBe('پشت هدفون');
  });

  it('makes a chosen image primary and reorders images with the arrow buttons', () => {
    mount([
      {
        sku: 'SKU-1',
        imageUrls: ['/media/one.webp', '/media/two.webp', '/media/three.webp'],
      },
    ]);

    const cards = () =>
      Array.from(
        fixture.nativeElement.querySelectorAll(
          '[data-variant-image-card]',
        ) as NodeListOf<HTMLElement>,
      );

    expect((cards()[0].querySelector('[data-make-primary]') as HTMLButtonElement).disabled).toBe(
      true,
    );

    (cards()[2].querySelector('[data-make-primary]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(variantImageUrls(variants.at(0))).toEqual([
      '/media/three.webp',
      '/media/one.webp',
      '/media/two.webp',
    ]);
    expect(cards()[0].querySelector('[data-variant-primary-badge]')).toBeTruthy();
    expect(cards()[0].querySelector('img')?.getAttribute('alt')).toContain('تصویر ۱');

    (cards()[1].querySelector('[data-move-up]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(variantImageUrls(variants.at(0))).toEqual([
      '/media/one.webp',
      '/media/three.webp',
      '/media/two.webp',
    ]);

    (cards()[1].querySelector('[data-move-down]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(variantImageUrls(variants.at(0))).toEqual([
      '/media/one.webp',
      '/media/two.webp',
      '/media/three.webp',
    ]);
  });

  it('shows the empty guide and emits goToVariants when there is no variant', () => {
    mount([]);
    const emitted: number[] = [];
    component.goToVariants.subscribe(() => emitted.push(1));

    expect(fixture.nativeElement.querySelector('[data-variant-gallery-empty]')).toBeTruthy();
    (fixture.nativeElement.querySelector('[data-go-to-variants]') as HTMLButtonElement).click();

    expect(emitted).toEqual([1]);
  });
});
