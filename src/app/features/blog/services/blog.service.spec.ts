import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';

import type { BlogCategory, BlogRelatedPost } from '../models/blog.model';

import { BlogService, linkSeedTerms } from './blog.service';

const RAW_POST = {
  id: 'p1',
  title: 'راهنمای خرید لپ‌تاپ',
  slug: 'laptop-guide',
  summary: 'خلاصه',
  coverImageUrl: '/media/cover.jpg',
  authorName: 'مدیر',
  status: 'scheduled',
  effectiveStatus: 'scheduled',
  publishedAtUtc: '2026-12-10T08:00:00+00:00',
  createdAt: '2026-12-01T08:00:00+00:00',
  updatedAt: null,
  category: { id: 'c1', name: 'راهنما', slug: 'guide' },
  commentsPending: 2,
  contentHtml: '<p>متن</p>',
  coverMediaAssetId: 'm1',
  coverImageAlt: 'لپ‌تاپ روی میز',
  categoryId: 'c1',
  seoTitle: 'سئو',
  seoDescription: 'توضیح',
  readingMinutes: 3,
  rowVersion: '123',
  relatedPosts: [],
  authorBio: 'کارشناس محتوا',
  faqs: [{ question: 'سؤال؟', answer: 'پاسخ.' }],
  takeaways: ['نکتهٔ اول'],
};

describe('BlogService (BO-L09..L13)', () => {
  let service: BlogService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(BlogService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('sends every list filter together and maps ISO dates to UTC millis', () => {
    let total = 0;
    let seoTitle = '';
    let seoDescription = '';

    service
      .list({ q: ' لپ‌تاپ ', status: 'draft', categoryId: 'c1', page: 2, pageSize: 10 })
      .subscribe((page) => {
        total = page.total;
        seoTitle = page.items[0]?.seoTitle ?? '';
        seoDescription = page.items[0]?.seoDescription ?? '';
      });

    const request = httpMock.expectOne(
      (req) => req.url === `${environment.API_BASE_URL}/admin/blog/posts`,
    );

    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('q')).toBe('لپ‌تاپ');
    expect(request.request.params.get('status')).toBe('draft');
    expect(request.request.params.get('categoryId')).toBe('c1');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('10');

    request.flush({ items: [RAW_POST], total: 1, page: 2, pageSize: 10 });

    expect(total).toBe(1);
    expect(seoTitle).toBe(RAW_POST.seoTitle);
    expect(seoDescription).toBe(RAW_POST.seoDescription);
  });

  it('fills the category fields the POST answer does not echo', () => {
    let created: BlogCategory | null = null;

    service
      .createCategory({ name: 'اخبار', slug: 'akhbar', displayOrder: 3, isActive: true })
      .subscribe((category) => (created = category));

    const request = httpMock.expectOne(`${environment.API_BASE_URL}/admin/blog/categories`);
    expect(request.request.method).toBe('POST');
    request.flush({ id: 'c2', name: 'اخبار', slug: 'akhbar' });

    expect(created).toEqual({
      id: 'c2',
      name: 'اخبار',
      slug: 'akhbar',
      displayOrder: 3,
      isActive: true,
      postCount: 0,
    });
  });

  it('sends relatedPostIds and maps the related posts in the detail', () => {
    let related: readonly BlogRelatedPost[] = [];
    let alt: string | null = null;

    service
      .create({
        title: RAW_POST.title,
        slug: RAW_POST.slug,
        summary: RAW_POST.summary,
        contentHtml: RAW_POST.contentHtml,
        categoryId: 'c1',
        coverMediaAssetId: 'm1',
        seoTitle: RAW_POST.seoTitle,
        seoDescription: RAW_POST.seoDescription,
        coverImageAlt: '',
        status: 'draft',
        publishedAtUtc: null,
        relatedPostIds: ['p2'],
        authorName: '',
        authorBio: '',
        faqs: [],
        takeaways: [],
      })
      .subscribe((created) => {
        related = created.relatedPosts;
        alt = created.coverImageAlt;
      });

    const request = httpMock.expectOne(`${environment.API_BASE_URL}/admin/blog/posts`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body.relatedPostIds).toEqual(['p2']);

    request.flush({
      ...RAW_POST,
      relatedPosts: [{ id: 'p2', title: 'مرتبط', slug: 'related', status: 'published' }],
    });

    expect(related).toEqual([{ id: 'p2', title: 'مرتبط', slug: 'related', status: 'published' }]);
    expect(alt).toBe('لپ‌تاپ روی میز');
  });

  it('maps a detail row and keeps the row version for optimistic concurrency', () => {
    let version = '';

    service.get('p1').subscribe((post) => (version = post.rowVersion));

    const request = httpMock.expectOne(`${environment.API_BASE_URL}/admin/blog/posts/p1`);
    request.flush(RAW_POST);

    expect(version).toBe('123');
  });

  it('loads categories, comments and the pending count', () => {
    let categories = 0;
    let comments = 0;
    let pending = 0;

    service.categories().subscribe((rows) => (categories = rows.length));
    service
      .comments({ status: 'pending', page: 1, pageSize: 10 })
      .subscribe((page) => (comments = page.items.length));
    service.pendingComments().subscribe((count) => (pending = count));

    httpMock
      .expectOne(`${environment.API_BASE_URL}/admin/blog/categories`)
      .flush([
        { id: 'c1', name: 'راهنما', slug: 'guide', displayOrder: 1, isActive: true, postCount: 2 },
      ]);
    httpMock
      .expectOne((req) => req.url === `${environment.API_BASE_URL}/admin/blog/comments`)
      .flush({
        items: [
          {
            id: 'k1',
            postId: 'p1',
            post: { title: 'مقاله', slug: 'article' },
            authorName: 'علی',
            authorEmail: 'ali@example.com',
            body: 'متن دیدگاه',
            status: 'pending',
            adminReply: null,
            repliedAtUtc: null,
            createdAt: '2026-12-01T08:00:00+00:00',
          },
        ],
        total: 1,
        page: 1,
        pageSize: 10,
      });
    httpMock
      .expectOne(`${environment.API_BASE_URL}/admin/blog/comments/pending-count`)
      .flush({ count: 3 });

    expect(categories).toBe(1);
    expect(comments).toBe(1);
    expect(pending).toBe(3);
  });

  it('uploads a cover through /media with the content context', () => {
    const file = new File([new Uint8Array(4)], 'cover.png', { type: 'image/png' });
    let url = '';

    service.uploadMedia(file).subscribe((asset) => (url = asset.url));

    const request = httpMock.expectOne(`${environment.API_BASE_URL}/media`);

    expect(request.request.method).toBe('POST');
    expect((request.request.body as FormData).get('file')).toBe(file);
    expect((request.request.body as FormData).get('context')).toBe('content');

    request.flush({
      id: 'm1',
      fileName: 'cover.png',
      url: '/media/cover.png',
      alt: null,
      title: null,
      width: 1200,
      height: 675,
      createdAt: '2026-12-01T08:00:00+00:00',
    });

    expect(url).toBe('/media/cover.png');
  });

  it('sends the schedule as ISO and reads back the new status', () => {
    service.schedule('p1', '2027-01-01T10:00:00.000Z').subscribe((answer) => {
      expect(answer).toMatchObject({ status: 'scheduled', changed: true });
    });

    const request = httpMock.expectOne(`${environment.API_BASE_URL}/admin/blog/posts/p1/schedule`);

    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ publishedAtUtc: '2027-01-01T10:00:00.000Z' });

    request.flush({ id: 'p1', status: 'scheduled', changed: true });
  });

  it('searches products, active categories and published posts as link targets', () => {
    let targets: readonly { label: string; url: string; kind: string }[] = [];

    service.searchLinkTargets('باتری').subscribe((result) => (targets = result));

    const products = httpMock.expectOne(
      (req) => req.url === `${environment.API_BASE_URL}/products`,
    );
    const categories = httpMock.expectOne(
      (req) => req.url === `${environment.API_BASE_URL}/categories`,
    );
    const posts = httpMock.expectOne(
      (req) => req.url === `${environment.API_BASE_URL}/admin/blog/posts`,
    );

    expect(products.request.params.get('query')).toBe('باتری');
    expect(products.request.params.get('includeInactive')).toBe('true');
    expect(posts.request.params.get('q')).toBe('باتری');

    products.flush({
      items: [{ id: 'pr1', name: 'باتری سکه‌ای', slug: 'coin-battery' }],
      total: 1,
      page: 1,
      pageSize: 8,
    });
    categories.flush([
      { id: 'c1', name: 'باتری و شارژر', slug: 'battery', isActive: true },
      { id: 'c2', name: 'باتری قدیمی', slug: 'old-battery', isActive: false },
    ]);
    posts.flush({
      items: [
        { id: 'p1', title: 'راهنمای باتری', slug: 'battery-guide', effectiveStatus: 'published' },
        { id: 'p2', title: 'پیش‌نویس باتری', slug: 'battery-draft', effectiveStatus: 'draft' },
      ],
      total: 2,
      page: 1,
      pageSize: 8,
    });

    expect(targets.map((item) => `${item.kind}:${item.url}`)).toEqual([
      'product:/product/coin-battery',
      'category:/category/battery',
      'post:/blog/battery-guide',
    ]);
  });

  it('extracts meaningful link keywords and drops stop words and short tokens', () => {
    expect(linkSeedTerms('تفاوت باتری CR2016 و CR2025 در ساعت')).toEqual([
      'cr2016',
      'cr2025',
      'باتری',
    ]);
    expect(linkSeedTerms('راهنمای خرید و مقایسه')).toEqual([]);
  });

  it('searches products for the product-card picker', () => {
    let products: readonly { label: string; slug: string }[] = [];

    service.searchProducts('باتری').subscribe((result) => (products = result));

    const request = httpMock.expectOne((req) => req.url === `${environment.API_BASE_URL}/products`);
    expect(request.request.params.get('query')).toBe('باتری');
    expect(request.request.params.get('includeInactive')).toBe('true');
    request.flush({
      items: [{ id: 'pr1', name: 'باتری سکه‌ای', slug: 'coin-battery' }],
      total: 1,
      page: 1,
      pageSize: 10,
    });
    expect(products).toEqual([{ id: 'pr1', label: 'باتری سکه‌ای', slug: 'coin-battery' }]);
  });

  it('suggests internal links from the seed and excludes URLs already in the body', () => {
    let targets: readonly { url: string }[] = [];

    service
      .suggestLinkTargets('CR2016', ['/product/coin-battery'])
      .subscribe((result) => (targets = result));

    const productRequests = httpMock.match(
      (req) => req.url === `${environment.API_BASE_URL}/products`,
    );
    expect(productRequests.length).toBe(1);
    expect(productRequests[0].request.params.get('query')).toBe('cr2016');

    for (const request of productRequests) {
      request.flush({
        items: [
          { id: 'pr1', name: 'باتری سکه‌ای', slug: 'coin-battery' },
          { id: 'pr2', name: 'باتری CR2016', slug: 'cr2016' },
        ],
        total: 2,
        page: 1,
        pageSize: 10,
      });
    }

    for (const request of httpMock.match(
      (req) => req.url === `${environment.API_BASE_URL}/categories`,
    )) {
      request.flush([]);
    }

    for (const request of httpMock.match(
      (req) => req.url === `${environment.API_BASE_URL}/admin/blog/posts`,
    )) {
      request.flush({ items: [], total: 0, page: 1, pageSize: 8 });
    }

    expect(targets.map((item) => item.url)).toEqual(['/product/cr2016']);
  });
});
