import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { firstValueFrom } from 'rxjs';

import { SectionLookupService } from './section-lookup.service';

describe('SectionLookupService (BO-L36)', () => {
  let service: SectionLookupService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(SectionLookupService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the category list', async () => {
    const promise = firstValueFrom(service.categories());

    const request = http.expectOne(`${environment.API_BASE_URL}/categories`);
    expect(request.request.method).toBe('GET');

    request.flush([{ id: '1', name: 'لوازم برقی' }]);

    expect((await promise)[0].name).toBe('لوازم برقی');
  });

  it('asks only for active collections, for the carousel picker', async () => {
    const promise = firstValueFrom(service.activeCollections());

    const request = http.expectOne(
      (candidate) =>
        candidate.url === `${environment.API_BASE_URL}/admin/collections` &&
        candidate.params.get('isActive') === 'true' &&
        candidate.params.get('pageSize') === '100',
    );
    expect(request.request.method).toBe('GET');

    request.flush({
      data: [{ id: 'col-1', name: 'پیشنهادها', type: 'manual' }],
      meta: { page: 1, pageSize: 100, total: 1 },
    });

    expect((await promise)[0].name).toBe('پیشنهادها');
  });
});
