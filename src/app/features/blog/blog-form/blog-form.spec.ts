import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ToastService } from '@core/services/toast';
import type { Page } from '@shared/models';
import { resolveAssetUrl } from '@shared/pipes/asset-url.pipe';
import { Observable, of } from 'rxjs';

import type { BlogCategory, BlogMediaAsset, BlogPost } from '../models/blog.model';
import { BlogService } from '../services/blog.service';

import { BlogForm } from './blog-form';

// The first mount pays Quill's dynamic import in jsdom.
vi.setConfig({ testTimeout: 15_000 });

const CATEGORY: BlogCategory = {
  id: 'c1',
  name: 'راهنما',
  slug: 'guide',
  displayOrder: 1,
  isActive: true,
  postCount: 0,
};

const MEDIA: BlogMediaAsset = {
  id: 'm1',
  fileName: 'cover.jpg',
  url: '/media/cover.jpg',
  alt: 'کاور',
  title: null,
  width: 1200,
  height: 675,
  createdAt: Date.now(),
};

function post(overrides: Partial<BlogPost> = {}): BlogPost {
  return {
    id: 'p1',
    title: 'راهنمای خرید لپ‌تاپ',
    slug: 'laptop-guide',
    summary: 'خلاصه',
    coverImageUrl: '/media/cover.jpg',
    authorName: 'مدیر',
    status: 'draft',
    effectiveStatus: 'draft',
    publishedAtUtc: null,
    createdAt: Date.now(),
    updatedAt: null,
    category: { id: 'c1', name: 'راهنما', slug: 'guide' },
    commentsPending: 0,
    contentHtml: '<p>متن</p>',
    coverMediaAssetId: 'm1',
    categoryId: 'c1',
    seoTitle: '',
    seoDescription: '',
    readingMinutes: 1,
    rowVersion: '1',
    ...overrides,
  };
}

class BlogServiceStub {
  created: unknown[] = [];

  updated: unknown[] = [];

  createdCategories: unknown[] = [];

  categories(): Observable<BlogCategory[]> {
    return of([CATEGORY]);
  }

  createCategory(input: unknown): Observable<BlogCategory> {
    this.createdCategories.push(input);
    return of({
      id: 'c2',
      name: 'اخبار',
      slug: 'akhbar',
      displayOrder: 2,
      isActive: true,
      postCount: 0,
    });
  }

  media(): Observable<Page<BlogMediaAsset>> {
    return of({ items: [MEDIA], total: 1, page: 1, pageSize: 24 });
  }

  get(): Observable<BlogPost> {
    return of(post());
  }

  create(input: unknown): Observable<BlogPost> {
    this.created.push(input);
    return of(post({ id: 'new' }));
  }

  update(id: string, input: unknown): Observable<BlogPost> {
    this.updated.push({ id, input });
    return of(post());
  }

  uploadMedia(): Observable<BlogMediaAsset> {
    return of(MEDIA);
  }
}

describe('BlogForm (BO-L10/L11)', () => {
  let fixture: ComponentFixture<BlogForm>;
  let component: BlogForm;
  let service: BlogServiceStub;

  async function mount(edit: { post: BlogPost } | null = null): Promise<void> {
    service = new BlogServiceStub();

    await TestBed.configureTestingModule({
      imports: [BlogForm],
      providers: [
        provideRouter([]),
        { provide: BlogService, useValue: service },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
        { provide: PERMISSIONS, useValue: signal(['blog.view', 'blog.manage', 'blog.publish']) },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BlogForm);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('edit', edit);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('builds the slug from the title until the slug is edited by hand', async () => {
    await mount();

    component.form.controls.title.setValue('راهنمای خرید لپ‌تاپ');
    expect(component.form.controls.slug.value).toBe('rahnmay-khryd-laptop');

    component.form.controls.slug.setValue('custom-slug');
    component.form.controls.title.setValue('راهنمای خرید هدفون');
    expect(component.form.controls.slug.value).toBe('custom-slug');
  });

  it('hydrates the edit form before the first paint', async () => {
    await mount({ post: post({ title: 'مقالهٔ ذخیره‌شده', slug: 'saved' }) });

    expect(component.form.controls.title.value).toBe('مقالهٔ ذخیره‌شده');
    expect(component.form.controls.slug.value).toBe('saved');
    expect(component.coverMediaAssetId()).toBe('m1');
    expect(component.hasUnsavedChanges()).toBe(false);
  });

  it('refuses to publish without a cover, category or body', async () => {
    await mount();
    component.form.setValue({
      title: 'راهنمای خرید لپ‌تاپ',
      slug: 'guide',
      summary: '',
      contentHtml: '<p>متن کافی برای انتشار یک مقالهٔ کامل.</p>',
      categoryId: 'c1',
      seoTitle: '',
      seoDescription: '',
    });

    expect(component.publishBlockerMessage()).toContain('کاور');
    component.coverMediaAssetId.set('m1');
    expect(component.publishBlockerMessage()).toBeNull();
  });

  it('saves a draft with the draft status', async () => {
    await mount();
    component.form.setValue({
      title: 'راهنمای خرید لپ‌تاپ',
      slug: 'guide',
      summary: 'خلاصه',
      contentHtml: '<p>متن</p>',
      categoryId: 'c1',
      seoTitle: '',
      seoDescription: '',
    });

    component.saveDraft();

    expect((service.created[0] as { status: string }).status).toBe('draft');
  });

  it('keeps a published article published when saving the form', async () => {
    await mount({
      post: post({ status: 'published', effectiveStatus: 'published', publishedAtUtc: Date.now() }),
    });

    component.saveDraft();

    expect(
      (service.updated[0] as { input: { status: string; publishedAtUtc: string | null } }).input
        .status,
    ).toBe('published');
  });

  it('publishing a scheduled article now moves its date to now', async () => {
    await mount({
      post: post({
        status: 'scheduled',
        effectiveStatus: 'scheduled',
        publishedAtUtc: Date.now() + 86_400_000,
      }),
    });

    component.publishNow();

    const input = (service.updated[0] as { input: { status: string; publishedAtUtc: string } })
      .input;

    expect(input.status).toBe('published');
    expect(new Date(input.publishedAtUtc).getTime()).toBeLessThanOrEqual(Date.now() + 1_000);
  });

  it('keeps the typed values when the form is invalid', async () => {
    await mount();
    component.form.controls.title.setValue('کم');
    component.saveDraft();

    expect(service.created).toEqual([]);
    expect(component.saveError()).toContain('اصلاح');
    expect(component.form.controls.title.value).toBe('کم');
  });

  it('resolves the cover image against the API origin', async () => {
    await mount({ post: post() });

    const cover = fixture.nativeElement.querySelector(
      'img[alt="کاور مقاله"]',
    ) as HTMLImageElement | null;

    expect(cover).not.toBeNull();
    expect(cover?.getAttribute('src')).toBe(resolveAssetUrl('/media/cover.jpg'));
  });

  it('resolves media-library thumbnails against the API origin', async () => {
    await mount();
    component.openMedia();
    await fixture.whenStable();
    fixture.detectChanges();

    const thumb = [...document.querySelectorAll('.p-dialog img')].find(
      (image) => image.getAttribute('alt') === 'کاور',
    ) as HTMLImageElement | undefined;

    expect(thumb?.getAttribute('src')).toBe(resolveAssetUrl('/media/cover.jpg'));
  });

  it('creates a category inline and selects it on the article', async () => {
    await mount();
    component.openCategoryDialog();
    component.categoryForm.controls.name.setValue('اخبار');

    expect(component.categoryForm.controls.slug.value).toBe('akhbar');

    component.saveCategory();
    await fixture.whenStable();

    expect(service.createdCategories).toHaveLength(1);
    expect(component.form.controls.categoryId.value).toBe('c2');
    expect(component.categories().some((category) => category.id === 'c2')).toBe(true);
    expect(component.categoryDialogOpen()).toBe(false);
  });

  it('uploads an inline image and inserts its server URL', async () => {
    await mount();

    const insertEmbed = vi.fn();
    const setSelection = vi.fn();
    component.onEditorInit({
      editor: {
        getModule: () => ({ addHandler: vi.fn() }),
        getSelection: () => ({ index: 2, length: 0 }),
        getLength: () => 10,
        insertEmbed,
        setSelection,
      },
    });

    const file = new File(['x'], 'x.png', { type: 'image/png' });
    const input = { files: [file], value: 'x.png' } as unknown as HTMLInputElement;
    component.uploadInlineImage({ target: input } as unknown as Event);
    await fixture.whenStable();

    expect(insertEmbed).toHaveBeenCalledWith(
      2,
      'image',
      expect.stringContaining('/media/cover.jpg'),
      'user',
    );
    expect(setSelection).toHaveBeenCalledWith(3, 0, 'user');
  });
});
