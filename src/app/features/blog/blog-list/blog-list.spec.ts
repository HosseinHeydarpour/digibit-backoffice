import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import type { Page } from '@shared/models';
import { Observable, of } from 'rxjs';

import type { BlogCategory, BlogPostListItem } from '../models/blog.model';
import { BlogService } from '../services/blog.service';

import { BlogList } from './blog-list';

const POST: BlogPostListItem = {
  id: 'p1',
  title: 'راهنمای خرید لپ‌تاپ',
  slug: 'laptop-guide',
  summary: 'خلاصه',
  coverImageUrl: '/media/cover.jpg',
  authorName: 'مدیر',
  status: 'published',
  seoTitle: 'عنوان سئوی مقاله',
  seoDescription: 'توضیح سئوی مقاله',
  effectiveStatus: 'published',
  publishedAtUtc: Date.now() - 86_400_000,
  createdAt: Date.now() - 172_800_000,
  updatedAt: null,
  category: { id: 'c1', name: 'راهنما', slug: 'guide' },
  commentsPending: 2,
};

const CATEGORY: BlogCategory = {
  id: 'c1',
  name: 'راهنما',
  slug: 'guide',
  displayOrder: 1,
  isActive: true,
  postCount: 1,
};

class BlogServiceStub {
  rows: readonly BlogPostListItem[] = [POST];

  page: Page<BlogPostListItem> = { items: [...this.rows], total: 1, page: 1, pageSize: 10 };

  fail = false;

  removeCalls: string[] = [];

  publishCalls: string[] = [];

  list(): Observable<Page<BlogPostListItem>> {
    if (this.fail) {
      return new Observable((subscriber) => subscriber.error(new Error('failed')));
    }

    return of({ ...this.page, items: [...this.page.items] });
  }

  categories(): Observable<BlogCategory[]> {
    return of([CATEGORY]);
  }

  remove(id: string): Observable<void> {
    this.removeCalls.push(id);
    return of(undefined);
  }

  publish(id: string): Observable<unknown> {
    this.publishCalls.push(id);
    return of({});
  }

  unpublish(): Observable<unknown> {
    return of({});
  }

  siteUrl(slug: string): string {
    return `http://site/blog/${slug}`;
  }
}

function routeStub() {
  return {
    queryParamMap: of(convertToParamMap({})),
    snapshot: { queryParamMap: convertToParamMap({}) },
  };
}

describe('BlogList (BO-L09)', () => {
  let fixture: ComponentFixture<BlogList>;
  let component: BlogList;
  let service: BlogServiceStub;
  let toast: { success: ReturnType<typeof vi.fn> };
  let confirm: { confirm: ReturnType<typeof vi.fn> };

  async function mount(permissions: readonly string[] = ['blog.view']): Promise<void> {
    service = new BlogServiceStub();
    toast = { success: vi.fn() };
    confirm = { confirm: vi.fn().mockResolvedValue(true) };

    await TestBed.configureTestingModule({
      imports: [BlogList],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: routeStub() },
        { provide: BlogService, useValue: service },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmService, useValue: confirm },
        { provide: PERMISSIONS, useValue: signal(permissions) },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BlogList);
    component = fixture.componentInstance;
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('renders the article row with its category, status and pending comments', async () => {
    await mount(['blog.view', 'blog.manage', 'blog.publish']);
    const text = fixture.nativeElement.textContent;

    expect(text).toContain('راهنمای خرید لپ‌تاپ');
    expect(text).toContain('راهنما');
    expect(text).toContain('منتشرشده');
    expect(text).toContain('۲');
    expect(component.total()).toBe(1);
  });

  it('flags an article with an empty SEO title or description (U-09)', async () => {
    await mount(['blog.view']);
    service.page = {
      items: [{ ...POST, seoTitle: '', seoDescription: 'توضیح سئو' }],
      total: 1,
      page: 1,
      pageSize: 10,
    };
    component.retry();
    await fixture.whenStable();
    fixture.detectChanges();

    const chips = fixture.nativeElement.querySelectorAll('[data-blog-seo-health]');
    expect(chips.length).toBeGreaterThan(0);
    expect(chips[0].textContent).toContain('سئو ناقص');
  });

  it('shows no SEO chip when both SEO fields are filled', async () => {
    await mount(['blog.view']);

    expect(fixture.nativeElement.querySelector('[data-blog-seo-health]')).toBeNull();
  });

  it('hides the write actions without blog.manage', async () => {
    await mount(['blog.view']);

    expect(fixture.nativeElement.querySelector('[aria-label="ویرایش مقاله"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[aria-label="حذف مقاله"]')).toBeNull();
    expect(component.canManage()).toBe(false);
  });

  it('shows the shop-empty state only when nothing is stored', async () => {
    await mount();
    service.page = { items: [], total: 0, page: 1, pageSize: 10 };
    component.retry();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('هنوز مقاله‌ای ثبت نشده');
  });

  it('asks before deleting and calls the service only after a yes', async () => {
    await mount(['blog.view', 'blog.manage']);

    await component.remove(POST);
    expect(service.removeCalls).toEqual(['p1']);
    expect(toast.success).toHaveBeenCalled();
  });

  it('does not delete when the confirmation is declined', async () => {
    await mount(['blog.view', 'blog.manage']);
    confirm.confirm.mockResolvedValue(false);

    await component.remove(POST);

    expect(service.removeCalls).toEqual([]);
  });

  it('refuses to publish without blog.publish', async () => {
    await mount(['blog.view', 'blog.manage']);

    await component.togglePublish(POST);

    expect(service.publishCalls).toEqual([]);
  });
});
