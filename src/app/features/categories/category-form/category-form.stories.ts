import { AfterViewInit, Component, viewChild } from '@angular/core';
import type { Meta, StoryObj } from '@storybook/angular';
import { applicationConfig } from '@storybook/angular';
import type { Observable } from 'rxjs';
import { of } from 'rxjs';

import type { CategoryInput, CategoryNode } from '../models/category.model';
import { CategoriesService } from '../services/categories.service';

import { CategoryForm } from './category-form';

const ROOT: CategoryNode = {
  id: 'c-1',
  parentId: null,
  name: 'لوازم تحریر',
  slug: 'stationery',
  icon: 'pi pi-pen-to-square',
  image: '/assets/images/category/digitall.png',
  imageAlt: 'قفسهٔ لوازم تحریر',
  order: 1,
  isActive: true,
  description: 'دفتر و نوشت‌افزار',
  seoTitle: 'لوازم تحریر | دیجی‌بیت',
  seoDescription: 'دفتر، خودکار و نوشت‌افزار اداری با ارسال سریع.',
  productCount: 12,
  children: [],
};

/** The form only posts; the story never leaves the dialog. */
class StaticCategoriesService implements Pick<CategoriesService, 'create' | 'update'> {
  create(dto: CategoryInput): Observable<CategoryNode> {
    return of({ ...ROOT, ...dto, id: 'c-new' });
  }

  update(_id: string, dto: CategoryInput): Observable<CategoryNode> {
    return of({ ...ROOT, ...dto });
  }
}

const meta: Meta<CategoryForm> = {
  title: 'Features/Categories/Form',
  component: CategoryForm,
  tags: ['autodocs'],
  decorators: [
    applicationConfig({
      providers: [{ provide: CategoriesService, useValue: new StaticCategoriesService() }],
    }),
  ],
  parameters: {
    docs: {
      description: {
        component: [
          "The create/edit category form (BO-G02), rendered inside the tree page's dialog.",
          '',
          '**The slug follows the name until it is edited by hand.** Typing a Persian name calls the',
          'shared `slugify` (`لوازم تحریر` → `accessories-stationery`); a manual edit stops the sync.',
          '',
          '**Duplicate names are per level.** The form receives the whole tree and compares the',
          "selected parent's children, so a child may repeat a root's name. A server 422 maps under its field.",
          '',
          '**Only three levels are allowed.** The parent select lists roots and depth-2 categories with',
          'their full path, and never offers a slot that would create a fourth level.',
          '',
          '**U-08 adds the two SEO fields.** «عنوان سئو» and «توضیح سئو» sit in a card under the',
          'description, each with a live, deliberately approximate counter and a Google-style preview.',
          'Green to 60/155, amber to the 70/160 hard caps, red past them. A save past a cap is refused',
          'at the field: the dialog marks the control, sets its message and moves focus there.',
          'Empty is valid: the storefront then keeps the title and description it already generates.',
          'Search measures pixels, not characters, so the count is an estimate; a server 400 whose',
          '`fields` name `seoTitle`/`seoDescription` lands under that field.',
          '',
          '**U-11 adds the image alt.** «متن جایگزین تصویر» sits under the image card with a 200-character',
          'counter; empty stores null and the storefront renders the tile with an empty alt, because the',
          'category name is already printed beside it. The preview image announces exactly the saved alt,',
          'so what the panel shows is what the site will read.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<CategoryForm>;

/** Creating a new root category. */
export const Create: Story = {
  args: { category: null, tree: [ROOT] },
};

/** Editing an existing category: every field is prefilled. */
export const Edit: Story = {
  args: { category: ROOT, tree: [ROOT] },
};

/**
 * The SEO fields and the image alt past their hard caps (U-08/U-11).
 *
 * Both SEO counters are red and carry the short words «بیش از سقف», the alt
 * counter is red, all three controls carry the local `maxlength` error, and
 * pressing «ذخیره» shows the message and focuses the title. The empty case is
 * `Create`, where every field is blank and the preview shows its fallbacks.
 */
@Component({
  selector: 'app-category-seo-over-limit-story',
  imports: [CategoryForm],
  template: '<app-category-form [tree]="tree" />',
})
class SeoOverLimitHost implements AfterViewInit {
  readonly tree = [ROOT];

  private readonly form = viewChild.required(CategoryForm);

  ngAfterViewInit(): void {
    this.form().form.patchValue({
      seoTitle: 'ع'.repeat(71),
      seoDescription: 'ت'.repeat(161),
      imageAlt: 'ب'.repeat(201),
    });
    this.form().form.controls.seoTitle.markAsTouched();
    this.form().form.controls.seoDescription.markAsTouched();
    this.form().form.controls.imageAlt.markAsTouched();
  }
}

export const SeoOverLimit: Story = {
  render: () => ({
    template: '<app-category-seo-over-limit-story />',
    moduleMetadata: { imports: [SeoOverLimitHost] },
  }),
};
