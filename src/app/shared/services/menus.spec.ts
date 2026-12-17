import { TestBed } from '@angular/core/testing';
import { ApiService } from '@core/services/api';
import { of } from 'rxjs';

import { MenusService } from './menus';

function layoutFixture() {
  return {
    header: { items: [] },
    footer: {
      columns: [],
      texts: { hours: '', aboutTitle: '', aboutBody: '', copyright: '', credit: '' },
    },
  };
}

describe('MenusService', () => {
  it('reads, saves and loads targets from the expected endpoints', () => {
    const layout = layoutFixture();
    const api = {
      get: vi.fn().mockReturnValue(of(layout)),
      put: vi.fn().mockReturnValue(of(layout)),
    };

    TestBed.configureTestingModule({
      providers: [MenusService, { provide: ApiService, useValue: api }],
    });

    const service = TestBed.inject(MenusService);

    service.get().subscribe();
    service.save(layout).subscribe();
    service.linkTargets().subscribe();

    expect(api.get).toHaveBeenNthCalledWith(1, '/admin/menus');
    expect(api.put).toHaveBeenCalledWith('/admin/menus', layout);
    expect(api.get).toHaveBeenNthCalledWith(2, '/admin/banners/link-targets');
  });
});
