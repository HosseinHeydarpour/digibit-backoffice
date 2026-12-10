import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { firstValueFrom } from 'rxjs';

import { PromotionsService } from './promotions.service';

const BASE = `${environment.API_BASE_URL}/admin/promotions`;

const API_ROW = {
  id: 'p1',
  name: 'بهاره',
  kind: 'percentage',
  value: 15,
  appliesTo: 'all',
  startsAt: '2026-05-01T00:00:00+00:00',
  endsAt: null,
  isActive: true,
  collectionCount: 0,
  createdAt: '2026-04-01T10:00:00+00:00',
  updatedAt: '2026-04-02T10:00:00+00:00',
};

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

    request.flush({ items: [API_ROW], total: 11, page: 2, pageSize: 10 });

    const page = await promise;
    expect(page.total).toBe(11);
    expect(page.items[0].name).toBe('بهاره');
    expect(page.items[0].startsAt).toBe(Date.parse('2026-05-01T00:00:00+00:00'));
  });

  it('reads one promotion and flattens its target collections', async () => {
    const promise = firstValueFrom(service.get('p1'));

    const request = http.expectOne(`${BASE}/p1`);
    request.flush({
      ...API_ROW,
      collections: [{ collectionId: 'c1', name: 'ویژه', type: 'manual' }],
    });

    const promotion = await promise;
    expect(promotion.collectionIds).toEqual(['c1']);
    expect(promotion.endsAt).toBeNull();
  });

  it('creates with ISO dates and the nested collections shape', async () => {
    const promise = firstValueFrom(
      service.create({
        name: 'بهاره',
        kind: 'percentage',
        value: 15,
        appliesTo: 'collections',
        startsAt: new Date(2026, 4, 1).getTime(),
        endsAt: new Date(2026, 4, 31, 23, 59, 59, 999).getTime(),
        isActive: true,
        collectionIds: ['c1'],
      }),
    );

    const request = http.expectOne(BASE);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toMatchObject({
      name: 'بهاره',
      kind: 'percentage',
      value: 15,
      appliesTo: 'collections',
      isActive: true,
      collections: [{ collectionId: 'c1' }],
    });
    expect(request.request.body.startsAt).toBe(new Date(2026, 4, 1).toISOString());
    expect(request.request.body.endsAt).toBe(new Date(2026, 4, 31, 23, 59, 59, 999).toISOString());

    request.flush({
      promotion: { ...API_ROW, collections: [{ collectionId: 'c1' }] },
      overlaps: 2,
    });

    const written = await promise;
    expect(written.overlapCount).toBe(2);
    expect(written.collectionIds).toEqual(['c1']);
  });

  it('updates through the same mapper and keeps the overlap count', async () => {
    const promise = firstValueFrom(
      service.update('p1', {
        name: 'بهاره',
        kind: 'percentage',
        value: 10,
        appliesTo: 'all',
        startsAt: null,
        endsAt: null,
        isActive: true,
        collectionIds: [],
      }),
    );

    const request = http.expectOne(`${BASE}/p1`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toMatchObject({ collections: [], startsAt: null });

    request.flush({ promotion: API_ROW, overlaps: 0 });

    expect((await promise).overlapCount).toBe(0);
  });

  it('deletes a promotion', async () => {
    const promise = firstValueFrom(service.remove('p1'));

    const request = http.expectOne(`${BASE}/p1`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });

    await expect(promise).resolves.toBeNull();
  });

  it('maps the overlap report from total/items to count/products', async () => {
    const promise = firstValueFrom(service.overlaps());

    const request = http.expectOne(`${BASE}/overlaps`);
    expect(request.request.method).toBe('GET');
    request.flush({
      total: 1,
      items: [
        {
          productId: 'pr1',
          productName: 'هدفون',
          promotions: [{ id: 'p1', name: 'بهاره' }],
        },
      ],
    });

    const answer = await promise;
    expect(answer.count).toBe(1);
    expect(answer.products[0]).toMatchObject({ id: 'pr1', name: 'هدفون' });
  });

  it('asks only for active collections in the scope picker', async () => {
    const promise = firstValueFrom(service.activeCollections());

    const request = http.expectOne(
      (candidate) =>
        candidate.url === `${environment.API_BASE_URL}/admin/collections` &&
        candidate.params.get('isActive') === 'true' &&
        candidate.params.get('pageSize') === '100',
    );

    request.flush({ items: [{ id: 'c1', name: 'ویژه', type: 'manual' }], total: 1 });

    expect((await promise)[0].name).toBe('ویژه');
  });
});
