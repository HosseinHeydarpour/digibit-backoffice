import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import type { Meta, StoryObj } from '@storybook/angular';

import { createVariantArray, createVariantGroup } from '../product-variants/variant-form';
import type { VariantSeed } from '../product-variants/variant-form';

import { ProductVariantGallery } from './variant-gallery';

@Component({
  selector: 'app-variant-gallery-story',
  imports: [ReactiveFormsModule, ProductVariantGallery],
  template: `
    <form
      [formGroup]="form"
      (submit)="$event.preventDefault()"
      class="mx-auto w-full max-w-5xl p-4"
    >
      <app-product-variant-gallery [variants]="variants" [(selectedIndex)]="selectedIndex" />
    </form>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class VariantGalleryStory implements OnInit {
  readonly rows = input<readonly VariantSeed[]>([]);

  readonly selectedIndex = signal(0);

  private readonly fb = inject(FormBuilder);

  readonly variants = createVariantArray(this.fb);

  readonly form = this.fb.group({ variants: this.variants });

  ngOnInit(): void {
    for (const seed of this.rows()) {
      this.variants.push(createVariantGroup(this.fb, { basePrice: 1_000_000, seed }));
    }
  }
}

const meta: Meta<VariantGalleryStory> = {
  title: 'Features/Products/Variant Gallery',
  component: VariantGalleryStory,
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: [
          'Variant image manager in the gallery tab. It shows one selector per variant,',
          'defaults to the first variant, and uploads PNG/JPG/WebP images into the selected',
          "variant's `imageUrls` list. Every variant must keep at least one image, and the",
          'first image is the one the storefront uses as the variant main photo.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<VariantGalleryStory>;

export const Default: Story = {
  args: {
    rows: [
      {
        sku: 'SONY-WH1000-BLK',
        imageUrls: ['/mock/products/sony-1.jpg', '/mock/products/sony-2.jpg'],
      },
      { sku: 'SONY-WH1000-WHT', imageUrls: ['/mock/products/sony-white.jpg'] },
    ],
  },
};

export const MissingImage: Story = {
  args: {
    rows: [{ sku: 'SONY-WH1000-BLK' }, { sku: 'SONY-WH1000-WHT', imageUrls: ['/mock/p.jpg'] }],
  },
};

export const Empty: Story = { args: { rows: [] } };
