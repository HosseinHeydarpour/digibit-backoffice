import { AfterViewInit, Component, ViewChild, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { BlogPending } from '@core/services/blog-pending';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import type { Page } from '@shared/models';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { NEVER, Observable, of } from 'rxjs';

import { BlogCategories } from './blog-categories/blog-categories';
import { BlogComments } from './blog-comments/blog-comments';
import { BlogForm } from './blog-form/blog-form';
import type { BlogPostEditResult } from './blog-form/blog-post.resolver';
import { BlogList } from './blog-list/blog-list';
import type {
  BlogCategory,
  BlogComment,
  BlogLinkTarget,
  BlogMediaAsset,
  BlogPost,
  BlogPostListItem,
} from './models/blog.model';
import { BlogService } from './services/blog.service';

const COVER =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675">' +
      '<rect width="1200" height="675" fill="#334155"/>' +
      '<text x="600" y="355" font-family="sans-serif" font-size="48" fill="#f8fafc" text-anchor="middle">Digibit Blog</text>' +
      '</svg>',
  );

const CATEGORY: BlogCategory = {
  id: 'c1',
  name: 'راهنمای خرید',
  slug: 'buying-guide',
  displayOrder: 1,
  isActive: true,
  postCount: 2,
};

const ROW: BlogPostListItem = {
  id: 'p1',
  title: 'راهنمای انتخاب لپ‌تاپ مناسب برای کار و دانشگاه',
  slug: 'laptop-buying-guide',
  summary: 'چند نکتهٔ کلیدی که پیش از خرید لپ‌تاپ باید بدانید.',
  coverImageUrl: COVER,
  authorName: 'مدیر دیجی‌بیت',
  status: 'published',
  seoTitle: 'راهنمای خرید لپ‌تاپ | دیجی‌بیت',
  seoDescription: 'نکته‌های خرید لپ‌تاپ برای کاربران ایرانی.',
  effectiveStatus: 'published',
  publishedAtUtc: 1_765_000_000_000,
  createdAt: 1_764_900_000_000,
  updatedAt: null,
  category: { id: 'c1', name: 'راهنمای خرید', slug: 'buying-guide' },
  commentsPending: 2,
};

const DRAFT: BlogPostListItem = {
  ...ROW,
  id: 'p2',
  title: 'هفت اشتباه رایج در نگهداری باتری',
  slug: 'battery-mistakes',
  status: 'draft',
  effectiveStatus: 'draft',
  publishedAtUtc: null,
  seoTitle: '',
  seoDescription: '',
  commentsPending: 0,
};

const DETAIL: BlogPost = {
  ...ROW,
  contentHtml:
    '<p>مقدمهٔ مقاله.</p><h2>پردازنده</h2><p>پردازندهٔ مناسب کار خود را انتخاب کنید.</p>',
  coverMediaAssetId: 'm1',
  coverImageAlt: 'لپ‌تاپ روی میز',
  categoryId: 'c1',
  seoTitle: 'راهنمای خرید لپ‌تاپ | وبلاگ دیجی‌بیت',
  seoDescription: 'نکات مهم خرید لپ‌تاپ',
  readingMinutes: 4,
  rowVersion: '42',
  relatedPosts: [{ id: DRAFT.id, title: DRAFT.title, slug: DRAFT.slug, status: DRAFT.status }],
  authorBio: 'کارشناس باتری و لوازم جانبی',
  faqs: [
    { question: 'باتری CR2016 با CR2025 چه تفاوتی دارد؟', answer: 'ضخامت و ظرفیت متفاوت است.' },
  ],
  takeaways: ['ضخامت را قبل از خرید بررسی کنید.', 'ولتاژ هر دو ۳ ولت است.'],
};

const COMMENT: BlogComment = {
  id: 'k1',
  postId: 'p1',
  post: { title: ROW.title, slug: ROW.slug },
  authorName: 'مریم احمدی',
  authorEmail: 'maryam@example.com',
  body: 'خیلی کمک کرد؛ ممنون از توضیحات کامل.',
  status: 'pending',
  adminReply: null,
  repliedAtUtc: null,
  createdAt: 1_765_100_000_000,
};

const MEDIA: BlogMediaAsset = {
  id: 'm1',
  fileName: 'blog-1.jpg',
  url: COVER,
  alt: 'لپ‌تاپ روی میز',
  title: null,
  width: 1200,
  height: 675,
  createdAt: 1_765_000_000_000,
};

class BlogServiceStub {
  readonly rows: readonly BlogPostListItem[] = [ROW, DRAFT];

  constructor(
    private readonly rowsOverride: readonly BlogPostListItem[] | null = null,
    private readonly hang = false,
  ) {}

  list(): Observable<Page<BlogPostListItem>> {
    if (this.hang) {
      return NEVER;
    }

    const rows = this.rowsOverride ?? this.rows;

    return of({ items: [...rows], total: rows.length, page: 1, pageSize: 10 });
  }

  get(): Observable<BlogPost> {
    return of(DETAIL);
  }

  create(): Observable<BlogPost> {
    return of(DETAIL);
  }

  update(): Observable<BlogPost> {
    return of(DETAIL);
  }

  remove(): Observable<void> {
    return of(undefined);
  }

  publish(): Observable<unknown> {
    return of({});
  }

  unpublish(): Observable<unknown> {
    return of({});
  }

  schedule(): Observable<unknown> {
    return of({});
  }

  categories(): Observable<BlogCategory[]> {
    return of([CATEGORY]);
  }

  createCategory(): Observable<BlogCategory> {
    return of(CATEGORY);
  }

  updateCategory(): Observable<BlogCategory> {
    return of(CATEGORY);
  }

  removeCategory(): Observable<void> {
    return of(undefined);
  }

  comments(): Observable<Page<BlogComment>> {
    return of({ items: [COMMENT], total: 1, page: 1, pageSize: 10 });
  }

  pendingComments(): Observable<number> {
    return of(2);
  }

  approveComment(): Observable<unknown> {
    return of({});
  }

  rejectComment(): Observable<unknown> {
    return of({});
  }

  replyToComment(): Observable<unknown> {
    return of({});
  }

  media(): Observable<Page<BlogMediaAsset>> {
    return of({ items: [MEDIA], total: 1, page: 1, pageSize: 24 });
  }

  uploadMedia(): Observable<BlogMediaAsset> {
    return of(MEDIA);
  }

  searchLinkTargets(): Observable<readonly BlogLinkTarget[]> {
    return of([
      { id: 'pr1', label: 'باتری سکه‌ای', url: '/product/coin-battery', kind: 'product' },
      { id: 'c1', label: 'راهنمای خرید', url: '/category/guide', kind: 'category' },
      { id: 'p9', label: 'مقالهٔ نمونه', url: '/blog/sample-post', kind: 'post' },
    ]);
  }

  suggestLinkTargets(): Observable<readonly BlogLinkTarget[]> {
    return of([
      { id: 'pr1', label: 'باتری سکه‌ای', url: '/product/coin-battery', kind: 'product' },
    ]);
  }

  searchProducts(): Observable<readonly { id: string; label: string; slug: string }[]> {
    return of([{ id: 'pr1', label: 'باتری سکه‌ای CR2016', slug: 'coin-battery' }]);
  }

  siteUrl(slug: string): string {
    return `http://localhost:5072/blog/${slug}`;
  }
}

@Component({
  selector: 'story-blog-form-edit',
  imports: [BlogForm],
  template: '<app-blog-form [edit]="edit" />',
})
class BlogFormEditHost {
  readonly edit: BlogPostEditResult = { post: DETAIL };
}

@Component({
  selector: 'story-blog-category-dialog',
  imports: [BlogForm],
  template: '<app-blog-form />',
})
class BlogCategoryDialogHost implements AfterViewInit {
  @ViewChild(BlogForm) private form?: BlogForm;

  ngAfterViewInit(): void {
    this.form?.openCategoryDialog();
  }
}

@Component({
  selector: 'story-blog-product-dialog',
  imports: [BlogForm],
  template: '<app-blog-form />',
})
class BlogProductDialogHost implements AfterViewInit {
  @ViewChild(BlogForm) private form?: BlogForm;

  ngAfterViewInit(): void {
    this.form?.openProductDialog();
  }
}

const meta: Meta<BlogList> = {
  title: 'Features/Blog',
  component: BlogList,
  decorators: [
    applicationConfig({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        { provide: BlogPending, useValue: { count: signal(2), refresh: () => undefined } },
        {
          provide: ToastService,
          useValue: { success: () => undefined, error: () => undefined },
        },
        { provide: ConfirmService, useValue: { confirm: async () => true } },
        {
          provide: PERMISSIONS,
          useValue: signal(['blog.view', 'blog.manage', 'blog.publish']),
        },
      ],
    }),
  ],
  parameters: {
    docs: {
      description: {
        component: [
          'Article management (BO-L09..L13): a URL-driven list, one create/edit form with',
          'a Quill body and a media-library cover, category ordering, and the comment queue.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<BlogList>;

/** Two rows: a published article and a draft, with the pending-comment badge. */
export const List: Story = {
  render: () => ({
    template: '<app-blog-list />',
    moduleMetadata: { providers: [{ provide: BlogService, useValue: new BlogServiceStub() }] },
  }),
};

/** The first paint: five skeleton rows. */
export const ListLoading: Story = {
  render: () => ({
    template: '<app-blog-list />',
    moduleMetadata: {
      providers: [{ provide: BlogService, useValue: new BlogServiceStub(null, true) }],
    },
  }),
};

/** A shop with no articles yet — the empty state offers the first one. */
export const ListEmpty: Story = {
  render: () => ({
    template: '<app-blog-list />',
    moduleMetadata: {
      providers: [{ provide: BlogService, useValue: new BlogServiceStub([]) }],
    },
  }),
};

/** The create form: an empty slug fills in from the title. */
export const FormCreate: Story = {
  render: () => ({
    template: '<app-blog-form />',
    moduleMetadata: {
      imports: [BlogForm],
      providers: [{ provide: BlogService, useValue: new BlogServiceStub() }],
    },
  }),
};

/** The inline category dialog, opened over the article form. */
export const FormCategoryDialog: Story = {
  render: () => ({
    template: '<story-blog-category-dialog />',
    moduleMetadata: {
      imports: [BlogCategoryDialogHost],
      providers: [{ provide: BlogService, useValue: new BlogServiceStub() }],
    },
  }),
};

/** The product-card picker: search a product and insert its live card shortcode. */
export const FormProductDialog: Story = {
  render: () => ({
    template: '<story-blog-product-dialog />',
    moduleMetadata: {
      imports: [BlogProductDialogHost],
      providers: [{ provide: BlogService, useValue: new BlogServiceStub() }],
    },
  }),
};

/** Edit mode: the resolver's record hydrates every field before the first paint. */
export const FormEdit: Story = {
  render: () => ({
    template: '<story-blog-form-edit />',
    moduleMetadata: {
      imports: [BlogFormEditHost],
      providers: [{ provide: BlogService, useValue: new BlogServiceStub() }],
    },
  }),
};

/** Categories in display order; delete is disabled for the one that has articles. */
export const Categories: Story = {
  render: () => ({
    template: '<app-blog-categories />',
    moduleMetadata: {
      imports: [BlogCategories],
      providers: [{ provide: BlogService, useValue: new BlogServiceStub() }],
    },
  }),
};

/** The moderation queue opens on «در انتظار تأیید». */
export const Comments: Story = {
  render: () => ({
    template: '<app-blog-comments />',
    moduleMetadata: {
      imports: [BlogComments],
      providers: [{ provide: BlogService, useValue: new BlogServiceStub() }],
    },
  }),
};
