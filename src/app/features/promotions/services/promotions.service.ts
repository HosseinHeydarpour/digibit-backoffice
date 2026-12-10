// src/app/features/promotions/services/promotions.service.ts
//
// The automatic-discount API (BO-PR-01). Every call goes through ApiService.
//
// TRACE — «جشنوارهٔ بهاره» is saved:
//   1. The form sends `POST /admin/promotions` with the amount, the window and
//      the target collection ids.
//   2. The server repeats BE-PR-03's validation and returns the row, including
//      `overlapCount` when another active promotion also covers a product.
//   3. The list refetches and `/admin/promotions/overlaps` fills the warning
//      badge. A warning never blocks the save.

import { Injectable, inject } from '@angular/core';
import { ApiService } from '@core/services/api';
import type { EntityId, Page } from '@shared/models';
import { Observable, map } from 'rxjs';

import type {
  Promotion,
  PromotionCollectionOption,
  PromotionInput,
  PromotionListItem,
  PromotionOverlap,
  PromotionQuery,
} from '../models/promotion.model';

const PROMOTIONS_PATH = '/admin/promotions';

@Injectable({ providedIn: 'root' })
export class PromotionsService {
  private readonly api = inject(ApiService);

  /** `GET /admin/promotions` — filtered and paged. */
  list(query: PromotionQuery = {}): Observable<Page<PromotionListItem>> {
    return this.api.getPage<PromotionListItem>(PROMOTIONS_PATH, {
      q: query.query,
      isActive: query.isActive,
      page: query.page,
      pageSize: query.pageSize,
    });
  }

  /** `GET /admin/promotions/:id` — the row plus its target collection ids. */
  get(id: EntityId): Observable<Promotion> {
    return this.api.get<Promotion>(`${PROMOTIONS_PATH}/${encodeURIComponent(id)}`);
  }

  create(input: PromotionInput): Observable<Promotion> {
    return this.api.post<Promotion>(PROMOTIONS_PATH, input);
  }

  update(id: EntityId, input: PromotionInput): Observable<Promotion> {
    return this.api.put<Promotion>(`${PROMOTIONS_PATH}/${encodeURIComponent(id)}`, input);
  }

  remove(id: EntityId): Observable<void> {
    return this.api.delete<void>(`${PROMOTIONS_PATH}/${encodeURIComponent(id)}`);
  }

  /**
   * `GET /admin/promotions/overlaps` — products covered by more than one active
   * promotion. Informational only: the server still applies the best single one.
   */
  overlaps(): Observable<PromotionOverlap> {
    return this.api.get<PromotionOverlap>(`${PROMOTIONS_PATH}/overlaps`);
  }

  /** Every active collection, for the «collections» scope picker. */
  activeCollections(): Observable<readonly PromotionCollectionOption[]> {
    return this.api
      .getPage<PromotionCollectionOption>('/admin/collections', {
        isActive: true,
        page: 1,
        pageSize: 100,
      })
      .pipe(map((page) => page.items));
  }
}
