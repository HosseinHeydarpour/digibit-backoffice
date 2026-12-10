import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { BlogPending } from '@core/services/blog-pending';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import type { Page } from '@shared/models';
import { Observable, of } from 'rxjs';

import type { BlogComment } from '../models/blog.model';
import { BlogService } from '../services/blog.service';

import { BlogComments } from './blog-comments';

const PENDING: BlogComment = {
  id: 'k1',
  postId: 'p1',
  post: { title: 'مقاله', slug: 'article' },
  authorName: 'علی رضایی',
  authorEmail: 'ali@example.com',
  body: '<script>alert(1)</script>',
  status: 'pending',
  adminReply: null,
  repliedAtUtc: null,
  createdAt: Date.now(),
};

class BlogServiceStub {
  rows: readonly BlogComment[] = [PENDING];

  queries: unknown[] = [];

  approved: string[] = [];

  rejected: string[] = [];

  replies: { id: string; text: string }[] = [];

  list(): Observable<Page<never>> {
    return of({ items: [], total: 0, page: 1, pageSize: 100 });
  }

  comments(query: unknown): Observable<Page<BlogComment>> {
    this.queries.push(query);
    return of({
      items: [...this.rows],
      total: this.rows.length,
      page: 1,
      pageSize: 10,
    });
  }

  approveComment(id: string): Observable<unknown> {
    this.approved.push(id);
    return of({});
  }

  rejectComment(id: string): Observable<unknown> {
    this.rejected.push(id);
    return of({});
  }

  replyToComment(id: string, text: string): Observable<unknown> {
    this.replies.push({ id, text });
    return of({});
  }
}

describe('BlogComments (BO-L13)', () => {
  let fixture: ComponentFixture<BlogComments>;
  let component: BlogComments;
  let service: BlogServiceStub;
  let pending: { refresh: ReturnType<typeof vi.fn> };

  async function mount(): Promise<void> {
    service = new BlogServiceStub();
    pending = { refresh: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [BlogComments],
      providers: [
        provideRouter([]),
        { provide: BlogService, useValue: service },
        { provide: BlogPending, useValue: pending },
        { provide: ToastService, useValue: { success: vi.fn() } },
        { provide: ConfirmService, useValue: { confirm: vi.fn().mockResolvedValue(true) } },
        { provide: PERMISSIONS, useValue: signal(['blog.view', 'blog.manage']) },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BlogComments);
    component = fixture.componentInstance;
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('opens on the pending queue', async () => {
    await mount();

    expect(service.queries[0]).toMatchObject({ status: 'pending', page: 1 });
    expect(fixture.nativeElement.textContent).toContain('علی رضایی');
  });

  it('shows a comment body as text, never as markup', async () => {
    await mount();

    expect(fixture.nativeElement.querySelector('script')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('<script>alert(1)</script>');
  });

  it('approves optimistically and refreshes the badge', async () => {
    await mount();

    await component.approve(PENDING);

    expect(service.approved).toEqual(['k1']);
    expect(pending.refresh).toHaveBeenCalled();
  });

  it('rejects and removes the row from the public queue', async () => {
    await mount();

    component.reject(PENDING);

    expect(service.rejected).toEqual(['k1']);
    expect(pending.refresh).toHaveBeenCalled();
  });

  it('only replies to an approved comment', async () => {
    await mount();
    component.openReply(PENDING);

    expect(component.replying()).toBeNull();

    const approved = { ...PENDING, status: 'approved' as const };
    service.rows = [approved];
    component.retry();
    await fixture.whenStable();
    component.openReply(approved);
    component.replyText.setValue('ممنون');
    component.saveReply();

    expect(service.replies).toEqual([{ id: 'k1', text: 'ممنون' }]);
  });
});
