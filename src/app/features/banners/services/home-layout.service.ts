// src/app/features/banners/services/home-layout.service.ts
//
// The home layout API (BO-L24). The admin endpoint returns the whole ordered
// layout, so the service is three calls and no mapping: the wire shape is the
// model.
//
// TRACE — saving after hiding «تخفیف ویژه» and moving «برندها» to the top:
//   1. The page builds `{ sections: [...] }` with the array order as the order.
//   2. `PUT /home/layout` replaces the layout, renumbers 1..N and invalidates
//      the storefront's `/home` cache server-side.
//   3. The response is the same shape as GET, so the page replaces its baseline
//      with it and the save bar goes clean.

import { Injectable, inject } from '@angular/core';
import { ApiService } from '@core/services/api';
import { Observable } from 'rxjs';

import type { HomeLayout, HomeLayoutInput } from '../models/home-section.model';

const LAYOUT_PATH = '/home/layout';

@Injectable({ providedIn: 'root' })
export class HomeLayoutService {
  private readonly api = inject(ApiService);

  /** `GET /home/layout` → every section, including hidden ones, in order. */
  get(): Observable<HomeLayout> {
    return this.api.get<HomeLayout>(LAYOUT_PATH);
  }

  /** `PUT /home/layout` → the saved layout, renumbered by the server. */
  save(input: HomeLayoutInput): Observable<HomeLayout> {
    return this.api.put<HomeLayout>(LAYOUT_PATH, input);
  }

  /**
   * `POST /home/layout/reset` → the eleven fixed sections in their default
   * order, visible, with every custom carousel removed.
   */
  reset(): Observable<HomeLayout> {
    return this.api.post<HomeLayout>(`${LAYOUT_PATH}/reset`, {});
  }
}
