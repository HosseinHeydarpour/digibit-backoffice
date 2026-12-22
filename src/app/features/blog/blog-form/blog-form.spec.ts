import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ToastService } from '@core/services/toast';
import type { Page } from '@shared/models';
import { resolveAssetUrl } from '@shared/pipes/asset-url.pipe';
import { Observable, of } from 'rxjs';

import type {
  BlogCategory,
  BlogLinkTarget,
  BlogMediaAsset,
  BlogPost,
  BlogPostListItem,
  BlogRelatedPost,
} from '../models/blog.model';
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

const RELATED: BlogRelatedPost[] = [
  { id: 'p2', title: 'مقالهٔ مرتبط', slug: 'related', status: 'published' },
  { id: 'p3', title: 'مقالهٔ دیگر', slug: 'other', status: 'draft' },
];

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
    coverImageAlt: 'لپ‌تاپ روی میز',
    categoryId: 'c1',
    seoTitle: '',
    seoDescription: '',
    readingMinutes: 1,
    rowVersion: '1',
    relatedPosts: [],
    authorBio: '',
    faqs: [],
    takeaways: [],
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

  list(): Observable<Page<BlogPostListItem>> {
    return of({
      items: [post({ id: 'p1' }), post({ id: 'p2' })],
      total: 2,
      page: 1,
      pageSize: 20,
    });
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

  searchLinkTargets(): Observable<readonly BlogLinkTarget[]> {
    return of([
      { id: 'pr1', label: 'محصول نمونه', url: '/product/sample', kind: 'product' },
      { id: 'c1', label: 'دسته نمونه', url: '/category/guide', kind: 'category' },
      { id: 'p9', label: 'مقاله نمونه', url: '/blog/sample-post', kind: 'post' },
    ]);
  }

  suggestLinkTargets(): Observable<readonly BlogLinkTarget[]> {
    return of([
      { id: 'pr2', label: 'باتری سکه‌ای', url: '/product/coin-battery', kind: 'product' },
    ]);
  }

  searchProducts(): Observable<readonly { id: string; label: string; slug: string }[]> {
    return of([{ id: 'pr1', label: 'باتری سکه‌ای CR2016', slug: 'coin-battery' }]);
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
      coverImageAlt: '',
      relatedPostIds: [],
      authorName: '',
      authorBio: '',
      takeaways: '',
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
      coverImageAlt: '',
      relatedPostIds: [],
      authorName: '',
      authorBio: '',
      takeaways: '',
    });

    component.saveDraft();

    expect((service.created[0] as { status: string }).status).toBe('draft');
    expect((service.created[0] as { relatedPostIds: string[] }).relatedPostIds).toEqual([]);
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
      'img[data-blog-cover]',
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

  it('hydrates related posts in edit mode', async () => {
    await mount({ post: post({ relatedPosts: RELATED }) });

    expect(component.relatedPosts()).toEqual(RELATED);
    expect(component.form.controls.relatedPostIds.value).toEqual(['p2', 'p3']);
  });

  it('caps related posts at six and ignores duplicates and the article itself', async () => {
    await mount({ post: post({ id: 'p1' }) });

    const posts = Array.from({ length: 7 }, (_, index) => ({
      id: `r${index}`,
      title: `مرتبط ${index}`,
      slug: `related-${index}`,
      status: 'draft' as const,
    }));

    posts.forEach((item) => component.addRelated(item));
    expect(component.relatedPosts()).toHaveLength(6);

    component.addRelated(posts[0]);
    component.addRelated({ id: 'p1', title: 'خودش', slug: 'self', status: 'draft' });

    expect(component.relatedPosts()).toHaveLength(6);
    expect(component.form.controls.relatedPostIds.value).toEqual(
      posts.slice(0, 6).map((item) => item.id),
    );
  });

  it('reorders and removes related posts and keeps the ids in step', async () => {
    await mount();
    RELATED.forEach((item) => component.addRelated(item));
    component.addRelated({ id: 'p4', title: 'مقالهٔ چهارم', slug: 'fourth', status: 'draft' });

    component.moveRelated({ index: 0, direction: 1 });
    expect(component.relatedPosts().map((item) => item.id)).toEqual(['p3', 'p2', 'p4']);

    component.removeRelated('p3');
    expect(component.relatedPosts().map((item) => item.id)).toEqual(['p2', 'p4']);
    expect(component.form.controls.relatedPostIds.value).toEqual(['p2', 'p4']);
  });

  it('never suggests the article itself when searching', async () => {
    await mount({ post: post({ id: 'p1' }) });
    vi.useFakeTimers();

    try {
      component.searchRelated('');
      await vi.advanceTimersByTimeAsync(300);

      expect(component.relatedSuggestions().map((item) => item.id)).toEqual(['p2']);
    } finally {
      vi.useRealTimers();
    }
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

  it('asks for alt text, then uploads the inline image and inserts it with dimensions', async () => {
    await mount();

    const insertEmbed = vi.fn();
    const formatText = vi.fn();
    const setSelection = vi.fn();
    component.onEditorInit({
      editor: {
        getModule: () => ({ addHandler: vi.fn() }),
        getSelection: () => ({ index: 2, length: 0 }),
        getLength: () => 10,
        insertEmbed,
        formatText,
        setSelection,
      },
    });

    const file = new File(['x'], 'x.png', { type: 'image/png' });
    const input = { files: [file], value: 'x.png' } as unknown as HTMLInputElement;
    component.uploadInlineImage({ target: input } as unknown as Event);

    expect(component.inlineAltOpen()).toBe(true);
    expect(insertEmbed).not.toHaveBeenCalled();

    component.inlineAlt.setValue('باتری سکه‌ای روی میز');
    component.confirmInlineImage();
    await fixture.whenStable();

    expect(insertEmbed).toHaveBeenCalledWith(
      2,
      'image',
      expect.stringContaining('/media/cover.jpg'),
      'user',
    );
    expect(formatText).toHaveBeenCalledWith(
      2,
      1,
      { alt: 'باتری سکه‌ای روی میز', width: '1200', height: '675' },
      'user',
    );
    expect(setSelection).toHaveBeenCalledWith(3, 0, 'user');
    expect(component.inlineAltOpen()).toBe(false);
  });

  it('does not upload an inline image without alt text', async () => {
    await mount();

    const upload = vi.spyOn(service, 'uploadMedia');
    component.onEditorInit({
      editor: {
        getModule: () => ({ addHandler: vi.fn() }),
        getSelection: () => ({ index: 0, length: 0 }),
        getLength: () => 1,
        insertEmbed: vi.fn(),
        formatText: vi.fn(),
        setSelection: vi.fn(),
      },
    });

    const file = new File(['x'], 'x.png', { type: 'image/png' });
    const input = { files: [file], value: 'x.png' } as unknown as HTMLInputElement;
    component.uploadInlineImage({ target: input } as unknown as Event);
    component.inlineAlt.setValue('   ');
    component.confirmInlineImage();

    expect(component.inlineAltOpen()).toBe(true);
    expect(upload).not.toHaveBeenCalled();
  });

  it('undoes and redoes through Quill history', async () => {
    await mount();

    const undo = vi.fn();
    const redo = vi.fn();
    component.onEditorInit({
      editor: {
        history: { undo, redo },
        getModule: () => ({ addHandler: vi.fn() }),
        getSelection: () => null,
        getLength: () => 0,
        insertEmbed: vi.fn(),
        setSelection: vi.fn(),
      },
    });

    component.undo();
    component.redo();

    expect(undo).toHaveBeenCalledOnce();
    expect(redo).toHaveBeenCalledOnce();
  });

  it('searches internal link targets and inserts the chosen link', async () => {
    await mount();

    const insertText = vi.fn();
    const deleteText = vi.fn();
    const setSelection = vi.fn();
    const editor = {
      getModule: () => ({ addHandler: vi.fn() }),
      getSelection: () => ({ index: 1, length: 0 }),
      getLength: () => 5,
      getText: () => '',
      insertEmbed: vi.fn(),
      insertText,
      deleteText,
      formatText: vi.fn(),
      setSelection,
    };
    component.onEditorInit({ editor });

    component.openLinkDialog();
    expect(component.linkDialogOpen()).toBe(true);

    component.linkSearch.setValue('نمونه');
    await new Promise((resolve) => setTimeout(resolve, 300));
    await fixture.whenStable();

    expect(component.linkResults().length).toBeGreaterThan(0);

    // The real Quill instance may finish initialising while the debounce waits.
    component.onEditorInit({ editor });

    component.insertLink({
      id: 'pr1',
      label: 'محصول نمونه',
      url: '/product/sample',
      kind: 'product',
    });

    expect(deleteText).not.toHaveBeenCalled();
    expect(insertText).toHaveBeenCalledWith(1, 'محصول نمونه', { link: '/product/sample' }, 'user');
    expect(setSelection).toHaveBeenCalledWith(1 + 'محصول نمونه'.length, 0, 'user');
    expect(component.linkDialogOpen()).toBe(false);
  });

  it('inserts and edits a table', async () => {
    await mount();

    const table = {
      insertTable: vi.fn(),
      insertRowBelow: vi.fn(),
      insertColumnRight: vi.fn(),
      deleteRow: vi.fn(),
      deleteColumn: vi.fn(),
      deleteTable: vi.fn(),
      getTable: vi.fn(),
    };
    const setSelection = vi.fn();

    component.onEditorInit({
      editor: {
        getModule: ((name: string) =>
          name === 'table' ? table : { addHandler: vi.fn() }) as never,
        getSelection: () => ({ index: 2, length: 0 }),
        getLength: () => 10,
        insertEmbed: vi.fn(),
        setSelection,
      },
    });

    component.form.controls.contentHtml.setValue('<p>متن</p>');
    expect(component.hasTable()).toBe(false);

    component.insertTable();
    expect(setSelection).toHaveBeenCalledWith(2, 0, 'user');
    expect(table.insertTable).toHaveBeenCalledWith(3, 3);

    component.form.controls.contentHtml.setValue(
      '<p>متن</p><table><tbody><tr><td>الف</td></tr></tbody></table>',
    );
    expect(component.hasTable()).toBe(true);

    component.insertRowBelow();
    component.insertColumnRight();
    component.deleteRow();
    component.deleteColumn();
    component.deleteTable();

    expect(table.insertRowBelow).toHaveBeenCalledOnce();
    expect(table.insertColumnRight).toHaveBeenCalledOnce();
    expect(table.deleteRow).toHaveBeenCalledOnce();
    expect(table.deleteColumn).toHaveBeenCalledOnce();
    expect(table.deleteTable).toHaveBeenCalledOnce();
  });

  it('P10: moves the header picker name from its wrapper to its button', async () => {
    await mount();

    const picker = document.createElement('span');
    picker.className = 'ql-picker ql-header';
    picker.setAttribute('aria-label', 'سطح عنوان');
    const pickerLabel = document.createElement('span');
    pickerLabel.className = 'ql-picker-label';
    picker.appendChild(pickerLabel);
    const container = document.createElement('div');
    container.appendChild(picker);

    component.onEditorInit({
      editor: {
        getModule: () => ({ addHandler: vi.fn(), container }),
        getSelection: () => null,
        getLength: () => 0,
        insertEmbed: vi.fn(),
        setSelection: vi.fn(),
      },
    });

    expect(picker.hasAttribute('aria-label')).toBe(false);
    expect(pickerLabel.getAttribute('aria-label')).toBe('سطح عنوان');
  });

  // ─── U-11 · cover alt ─────────────────────────────────────────────────────

  it('U-11: hydrates the saved alt, previews it and sends it trimmed', async () => {
    await mount({ post: post({ coverImageAlt: 'لپ‌تاپ روی میز' }) });

    expect(component.form.controls.coverImageAlt.value).toBe('لپ‌تاپ روی میز');

    const cover = fixture.nativeElement.querySelector('img[data-blog-cover]') as HTMLImageElement;

    expect(cover.getAttribute('alt')).toBe('لپ‌تاپ روی میز');

    component.form.controls.coverImageAlt.setValue('  لپ‌تاپ روشن  ');
    component.saveDraft();

    expect((service.updated[0] as { input: { coverImageAlt: string } }).input.coverImageAlt).toBe(
      'لپ‌تاپ روشن',
    );
  });

  it('U-11: an empty alt clears the stored value', async () => {
    await mount({ post: post({ coverImageAlt: 'قبلی' }) });

    component.form.controls.coverImageAlt.setValue('   ');
    component.saveDraft();

    expect((service.updated[0] as { input: { coverImageAlt: string } }).input.coverImageAlt).toBe(
      '',
    );
  });

  it('U-11: 201 characters refuse the save with the cap in Persian digits', async () => {
    await mount({ post: post() });
    component.form.controls.coverImageAlt.setValue('x'.repeat(201));

    component.saveDraft();
    fixture.detectChanges();

    expect(service.updated).toHaveLength(0);
    expect(component.fieldError('coverImageAlt')).toContain('۲۰۰');
    expect(
      fixture.nativeElement.querySelector('#blog-cover-alt').getAttribute('aria-invalid'),
    ).toBe('true');
  });

  // ─── content blocks, FAQ, author, image alt ────────────────────────────────

  it('hydrates author, takeaways and FAQs from the saved article', async () => {
    await mount({
      post: post({
        authorName: 'سارا محمدی',
        authorBio: 'کارشناس محتوا',
        faqs: [{ question: 'سؤال؟', answer: 'پاسخ.' }],
        takeaways: ['نکتهٔ اول', 'نکتهٔ دوم'],
      }),
    });

    expect(component.form.controls.authorName.value).toBe('سارا محمدی');
    expect(component.form.controls.authorBio.value).toBe('کارشناس محتوا');
    expect(component.form.controls.takeaways.value).toBe('نکتهٔ اول\nنکتهٔ دوم');
    expect(component.faqs()).toEqual([{ question: 'سؤال؟', answer: 'پاسخ.' }]);
  });

  it('saves trimmed FAQs, key points and author fields with the article', async () => {
    await mount();
    component.form.patchValue({
      title: 'راهنمای خرید باتری',
      slug: 'battery-guide',
      contentHtml: '<p>متن کامل مقاله برای انتشار.</p>',
      categoryId: 'c1',
      authorName: ' سارا محمدی ',
      authorBio: ' کارشناس محتوا ',
      takeaways: ' نکتهٔ اول \n\n نکتهٔ دوم ',
    });
    component.addFaq();
    component.setFaqField(0, 'question', ' سؤال اول؟ ');
    component.setFaqField(0, 'answer', ' پاسخ اول. ');

    component.saveDraft();

    const input = service.created[0] as {
      authorName: string;
      authorBio: string;
      faqs: unknown;
      takeaways: unknown;
    };

    expect(input.authorName).toBe('سارا محمدی');
    expect(input.authorBio).toBe('کارشناس محتوا');
    expect(input.faqs).toEqual([{ question: 'سؤال اول؟', answer: 'پاسخ اول.' }]);
    expect(input.takeaways).toEqual(['نکتهٔ اول', 'نکتهٔ دوم']);
  });

  it('refuses to save an FAQ row with a question and no answer', async () => {
    await mount();
    component.form.patchValue({
      title: 'راهنمای خرید باتری',
      slug: 'battery-guide',
      contentHtml: '<p>متن کامل مقاله برای انتشار.</p>',
      categoryId: 'c1',
    });
    component.addFaq();
    component.setFaqField(0, 'question', 'بدون پاسخ');

    component.saveDraft();

    expect(service.created).toHaveLength(0);
    expect(component.faqError()).toContain('هم سؤال و هم پاسخ');
    expect(component.saveError()).toContain('هم سؤال و هم پاسخ');
  });

  it('refuses more than five key points', async () => {
    await mount();
    component.form.patchValue({
      title: 'راهنمای خرید باتری',
      slug: 'battery-guide',
      contentHtml: '<p>متن کامل مقاله برای انتشار.</p>',
      categoryId: 'c1',
      takeaways: 'یک\nدو\nسه\nچهار\nپنج\nشش',
    });

    component.saveDraft();

    expect(service.created).toHaveLength(0);
    expect(component.saveError()).toContain('۵');
  });

  it('inserts note, CTA and product blocks as their own paragraphs', async () => {
    await mount();
    const insertText = vi.fn();
    const setSelection = vi.fn();

    component.onEditorInit({
      editor: {
        getModule: () => ({ addHandler: vi.fn() }),
        getSelection: () => ({ index: 4, length: 0 }),
        getLength: () => 10,
        getText: () => 'x',
        insertEmbed: vi.fn(),
        insertText,
        setSelection,
      },
    });

    component.insertNote();
    expect(insertText).toHaveBeenLastCalledWith(
      4,
      '\n[note]متن نکته را اینجا بنویسید.[/note]\n',
      {},
      'user',
    );

    component.insertCta();
    expect(insertText).toHaveBeenLastCalledWith(
      4,
      '\n[cta]متن دعوت به اقدام را اینجا بنویسید.[/cta]\n',
      {},
      'user',
    );

    component.openProductDialog();
    expect(component.productDialogOpen()).toBe(true);
    expect(component.productResults().length).toBe(1);

    component.insertProduct(component.productResults()[0]);
    expect(insertText).toHaveBeenLastCalledWith(4, '\n[product:coin-battery]\n', {}, 'user');
    expect(component.productDialogOpen()).toBe(false);
  });

  it('lists inline images and saves edited alt text with escaping', async () => {
    await mount({
      post: post({
        contentHtml: '<p><img src="/media/a.jpg" alt="قدیمی"></p><p><img src="/media/b.jpg"></p>',
      }),
    });

    component.openImageAltDialog();
    expect(component.imageAltDialogOpen()).toBe(true);
    expect(component.imageAltRows()).toEqual([
      { src: '/media/a.jpg', alt: 'قدیمی' },
      { src: '/media/b.jpg', alt: '' },
    ]);

    component.setImageAlt(0, 'متن "جدید" & <تست>');
    component.setImageAlt(1, 'تصویر دوم');
    component.saveImageAlts();

    expect(component.form.controls.contentHtml.value).toBe(
      '<p><img src="/media/a.jpg" alt="متن &quot;جدید&quot; &amp; &lt;تست&gt;"></p><p><img src="/media/b.jpg" alt="تصویر دوم"></p>',
    );
    expect(component.imageAltDialogOpen()).toBe(false);
  });

  it('inserts a caption marker after an inline image when a caption is typed', async () => {
    await mount();
    const insertEmbed = vi.fn();
    const formatText = vi.fn();
    const insertText = vi.fn();
    const setSelection = vi.fn();

    component.onEditorInit({
      editor: {
        getModule: () => ({ addHandler: vi.fn() }),
        getSelection: () => ({ index: 2, length: 0 }),
        getLength: () => 10,
        insertEmbed,
        formatText,
        insertText,
        setSelection,
      },
    });

    const file = new File(['x'], 'x.png', { type: 'image/png' });
    const input = { files: [file], value: 'x.png' } as unknown as HTMLInputElement;
    component.uploadInlineImage({ target: input } as unknown as Event);
    component.inlineAlt.setValue('باتری روی میز');
    component.inlineCaption.setValue('مقایسهٔ ضخامت');
    component.confirmInlineImage();
    await fixture.whenStable();

    const marker = '\n[caption]مقایسهٔ ضخامت[/caption]';
    expect(insertText).toHaveBeenCalledWith(3, marker, {}, 'user');
    expect(setSelection).toHaveBeenCalledWith(3 + marker.length, 0, 'user');
    expect(component.inlineAltOpen()).toBe(false);
  });

  it('turns block shortcodes into readable preview content', async () => {
    await mount();
    component.form.controls.contentHtml.setValue(
      '<p>[note]متن نکته[/note]</p><p>[cta]متن اقدام[/cta]</p><p>[caption]زیرنویس[/caption]</p><p>[product:coin-battery]</p>',
    );

    const preview = component.previewHtml();
    expect(preview).toContain('<strong>نکته:</strong> متن نکته');
    expect(preview).toContain('<strong>دعوت به اقدام:</strong> متن اقدام');
    expect(preview).toContain('<em>زیرنویس: زیرنویس</em>');
    expect(preview).toContain('<strong>کارت محصول:</strong> coin-battery');
  });

  it('loads automatic internal-link suggestions from the title and body links', async () => {
    await mount({
      post: post({
        title: 'راهنمای باتری CR2016',
        summary: 'تفاوت باتری‌ها',
        contentHtml: '<p><a href="/product/coin-battery">قبلی</a></p>',
      }),
    });
    const spy = vi.spyOn(service, 'suggestLinkTargets');

    component.openLinkDialog();
    await fixture.whenStable();

    expect(spy).toHaveBeenCalledWith(expect.stringContaining('CR2016'), ['/product/coin-battery']);
    expect(component.linkSuggestions().map((item) => item.url)).toEqual(['/product/coin-battery']);
  });
});
