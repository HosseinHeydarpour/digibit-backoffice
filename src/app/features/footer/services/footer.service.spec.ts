import { TestBed } from '@angular/core/testing';
import { ApiService } from '@core/services/api';
import { of } from 'rxjs';

import { FooterService } from './footer.service';

describe('FooterService', () => {
  it('reads, saves and loads targets from the expected endpoints', () => {
    const api = {
      get: vi.fn().mockReturnValue(of({ columns: [] })),
      put: vi.fn().mockReturnValue(of({ columns: [] })),
    };

    TestBed.configureTestingModule({
      providers: [FooterService, { provide: ApiService, useValue: api }],
    });

    const service = TestBed.inject(FooterService);
    const layout = { columns: [] };

    service.get().subscribe();
    service.save(layout).subscribe();
    service.linkTargets().subscribe();

    expect(api.get).toHaveBeenNthCalledWith(1, '/admin/footer');
    expect(api.put).toHaveBeenCalledWith('/admin/footer', layout);
    expect(api.get).toHaveBeenNthCalledWith(2, '/admin/banners/link-targets');
  });
});
