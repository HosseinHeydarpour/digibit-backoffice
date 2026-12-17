import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { firstValueFrom } from 'rxjs';

import type { HomeLayout } from '../models/home-section.model';

import { HomeLayoutService } from './home-layout.service';

const LAYOUT: HomeLayout = {
  sections: [
    {
      id: '1',
      type: 'slider',
      title: null,
      subtitle: null,
      isVisible: true,
      order: 1,
      config: null,
    },
  ],
};

describe('HomeLayoutService (BO-L24)', () => {
  let service: HomeLayoutService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(HomeLayoutService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the whole layout', async () => {
    const promise = firstValueFrom(service.get());

    const request = http.expectOne(`${environment.API_BASE_URL}/home/layout`);
    expect(request.request.method).toBe('GET');

    request.flush(LAYOUT);

    expect((await promise).sections[0].type).toBe('slider');
  });

  it('saves the whole ordered layout in one PUT', async () => {
    const input = {
      sections: [
        {
          id: '1',
          type: 'slider' as const,
          title: null,
          subtitle: null,
          isVisible: false,
          config: null,
        },
      ],
    };

    const promise = firstValueFrom(service.save(input));

    const request = http.expectOne(`${environment.API_BASE_URL}/home/layout`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(input);

    request.flush(LAYOUT);

    expect((await promise).sections).toHaveLength(1);
  });

  it('resets through its own POST', async () => {
    const promise = firstValueFrom(service.reset());

    const request = http.expectOne(`${environment.API_BASE_URL}/home/layout/reset`);
    expect(request.request.method).toBe('POST');

    request.flush(LAYOUT);

    expect((await promise).sections).toHaveLength(1);
  });
});
