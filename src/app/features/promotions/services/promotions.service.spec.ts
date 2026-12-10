import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { firstValueFrom } from 'rxjs';

import { PromotionsService } from './promotions.service';

const BASE = `${environment.API_BASE_URL}/admin/promotions`;

describe('PromotionsService (BO-PR-01)', () => {
  let service: PromotionsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(PromotionsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists with the query, the active filter and paging', async () => {
    const promise = firstValueFrom(
      service.list({ query: 'بهاره', isActive: false, page: 2, pageSize: 10 }),
    );

    const request = http.expectOne(
      (candidate) =>
        candidate.url === BASE &&
        candidate.params.get('q') === 'بهاره' &&
        candidate.params.get('isActive') === 'false' &&
        candidate.params.get('page') === '2',
    );
    expect(request.request.method).toBe('GET');

    request.flush({
      data: [{ id: '1', name: 'بهاره', value: 10 }],
      meta: { page: 2, pageSize: 10, total: 11 },
    });

    const page = await promise;
    expect(page.total).toBe(11);
    expect(page.items[0].name).toBe('بهاره');
  });

  it('reads one promotion with its collections', async () => {
    const promise = firstValueFrom(service.get('p1'));

    const request = http.expectOne(`${BASE}/p1`);
    request.flush({ data: { id: 'p1', name: 'بهاره', collectionIds: ['c1'] } });

    expect((await promise).collectionIds).toEqual(['c1']);
  });

  it('creates and updates with the same body', async () => {
    const input = {
      name: 'بهاره',
      kind: 'percentage' as const,
      value: 15,
      appliesTo: 'collections' as const,
      startsAt: null,
      endsAt: null,
      isActive: true,
      collectionIds: ['c1'],
    };

    const created = firstValueFrom(service.create(input));
    const post = http.expectOne(BASE);
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual(input);
    post.flush({ data: { id: 'p1', name: 'بهاره' } });
    await created;

    const updated = firstValueFrom(service.update('p1', input));
    const put = http.expectOne(`${BASE}/p1`);
    expect(put.request.method).toBe('PUT');
    put.flush({ data: { id: 'p1', name: 'بهاره' } });
    await updated;
  });

  it('deletes a promotion', async () => {
    const promise = firstValueFrom(service.remove('p1'));

    const request = http.expectOne(`${BASE}/p1`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });

    await expect(promise).resolves.toBeNull();
  });

  it('reads the overlap report', async () => {
    const promise = firstValueFrom(service.overlaps());

    const request = http.expectOne(`${BASE}/overlaps`);
    expect(request.request.method).toBe('GET');
    request.flush({
      data: {
        count: 1,
        products: [{ id: 'pr1', name: 'هدفون', promotions: [{ id: 'p1', name: 'بهاره' }] }],
      },
    });

    expect((await promise).products[0].name).toBe('هدفون');
  });

  it('asks only for active collections in the scope picker', async () => {
    const promise = firstValueFrom(service.activeCollections());

    const request = http.expectOne(
      (candidate) =>
        candidate.url === `${environment.API_BASE_URL}/admin/collections` &&
        candidate.params.get('isActive') === 'true' &&
        candidate.params.get('pageSize') === '100',
    );

    request.flush({
      data: [{ id: 'c1', name: 'ویژه', type: 'manual' }],
      meta: { page: 1, pageSize: 100, total: 1 },
    });

    expect((await promise)[0].name).toBe('ویژه');
  });
});
