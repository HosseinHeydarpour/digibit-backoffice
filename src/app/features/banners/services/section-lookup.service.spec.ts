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

  it('reads the brand list', async () => {
    const promise = firstValueFrom(service.brands());

    const request = http.expectOne(`${environment.API_BASE_URL}/brands`);
    expect(request.request.method).toBe('GET');

    request.flush([{ id: '1', name: 'سونی' }]);

    expect((await promise)[0].name).toBe('سونی');
  });
});
