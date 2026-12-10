import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { firstValueFrom } from 'rxjs';

import { CollectionsService } from './collections.service';

const BASE = `${environment.API_BASE_URL}/admin/collections`;

describe('CollectionsService (BO-CL-01)', () => {
  let service: CollectionsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(CollectionsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists collections with the query, type and paging', async () => {
    const promise = firstValueFrom(
      service.list({ query: 'ویژه', type: 'manual', isActive: false, page: 2, pageSize: 10 }),
    );

    const request = http.expectOne(
      (candidate) =>
        candidate.url === BASE &&
        candidate.params.get('q') === 'ویژه' &&
        candidate.params.get('type') === 'manual' &&
        candidate.params.get('isActive') === 'false' &&
        candidate.params.get('page') === '2',
    );
    expect(request.request.method).toBe('GET');

    request.flush({
      data: [{ id: '1', name: 'ویژه', type: 'manual', productCount: 3 }],
      meta: { page: 2, pageSize: 10, total: 11 },
    });

    const page = await promise;
    expect(page.total).toBe(11);
    expect(page.items[0].name).toBe('ویژه');
  });

  it('reads one collection with its conditions and items', async () => {
    const promise = firstValueFrom(service.get('c1'));

    const request = http.expectOne(`${BASE}/c1`);
    expect(request.request.method).toBe('GET');
    request.flush({ data: { id: 'c1', name: 'ویژه', items: [] } });

    expect((await promise).id).toBe('c1');
  });

  it('creates and updates with the same body', async () => {
    const input = {
      name: 'ویژه',
      slug: 'vizhe',
      type: 'manual' as const,
      match: 'all' as const,
      sort: 'manual' as const,
      isActive: true,
      conditions: [],
    };

    const created = firstValueFrom(service.create(input));
    const post = http.expectOne(BASE);
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual(input);
    post.flush({ data: { id: 'c1', name: 'ویژه' } });
    await created;

    const updated = firstValueFrom(service.update('c1', input));
    const put = http.expectOne(`${BASE}/c1`);
    expect(put.request.method).toBe('PUT');
    put.flush({ data: { id: 'c1', name: 'ویژه' } });
    await updated;
  });

  it('deletes a collection', async () => {
    const promise = firstValueFrom(service.remove('c1'));

    const request = http.expectOne(`${BASE}/c1`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });

    await expect(promise).resolves.toBeNull();
  });

  it('sends the whole ordered product array', async () => {
    const promise = firstValueFrom(service.setItems('c1', ['p2', 'p1']));

    const request = http.expectOne(`${BASE}/c1/items`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ productIds: ['p2', 'p1'] });

    request.flush({ data: { id: 'c1' } });
    await promise;
  });

  it('previews conditions without writing and reads product cards', async () => {
    const promise = firstValueFrom(
      service.preview([{ field: 'brand', operator: 'is', value: 'b1' }], 'all'),
    );

    const request = http.expectOne(`${BASE}/preview`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      conditions: [{ field: 'brand', operator: 'is', value: 'b1' }],
      match: 'all',
    });

    request.flush({
      count: 12,
      items: [{ id: 'p1', name: 'هدفون', minPrice: 3200000 }],
    });

    const answer = await promise;
    expect(answer.count).toBe(12);
    expect(answer.products[0]).toMatchObject({ id: 'p1', name: 'هدفون', price: 3200000 });
  });

  it('asks the catalogue for published products only', async () => {
    const promise = firstValueFrom(service.productCatalogue('سونی'));

    const request = http.expectOne(
      (candidate) =>
        candidate.url === `${environment.API_BASE_URL}/products` &&
        candidate.params.get('query') === 'سونی' &&
        candidate.params.get('status') === 'published' &&
        candidate.params.get('pageSize') === '100',
    );

    request.flush({
      data: [{ id: 'p1', name: 'هدفون', price: 1000, status: 'published' }],
      meta: { page: 1, pageSize: 100, total: 1 },
    });

    expect((await promise)[0].name).toBe('هدفون');
  });

  it('reads active collections only for the carousel and promotion pickers', async () => {
    const promise = firstValueFrom(service.activeOptions());

    const request = http.expectOne(
      (candidate) =>
        candidate.url === BASE &&
        candidate.params.get('isActive') === 'true' &&
        candidate.params.get('pageSize') === '100',
    );

    request.flush({
      data: [{ id: 'c1', name: 'ویژه' }],
      meta: { page: 1, pageSize: 100, total: 1 },
    });

    expect((await promise)[0].name).toBe('ویژه');
  });
});
