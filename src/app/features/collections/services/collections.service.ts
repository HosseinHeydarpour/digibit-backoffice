// src/app/features/collections/services/collections.service.ts
//
// The collections API surface (BO-CL-01). Every call goes through ApiService,
// so the auth header, error normalisation and timeout stay in one place.
//
// The admin path is `/admin/collections` because BE-CL-05..08 define it there;
// the public `/collections/{id}/products` belongs to the storefront and is not
// read by this feature.
//
// TRACE — «پیشنهادهای ویژه» is opened for editing:
//   1. `get(id)` → `GET /admin/collections/{id}` with conditions and items.
//   2. A manual save then calls `setItems(id, productIds)` with the ordered
//      array; the server renumbers `displayOrder` 1..N.
//   3. An automatic save sends `conditions` + `match` inside the PUT, and
//      `preview()` answers the count and ten samples without writing anything.

import { Injectable, inject } from '@angular/core';
import { ApiService } from '@core/services/api';
import type { EntityId, Page } from '@shared/models';
import { Observable, map } from 'rxjs';

import type {
  Collection,
  CollectionCondition,
  CollectionInput,
  CollectionListItem,
  CollectionMatch,
  CollectionPreview,
  CollectionProduct,
  CollectionQuery,
} from '../models/collection.model';

const COLLECTIONS_PATH = '/admin/collections';

@Injectable({ providedIn: 'root' })
export class CollectionsService {
  private readonly api = inject(ApiService);

  /** `GET /admin/collections` — filtered and paged. */
  list(query: CollectionQuery = {}): Observable<Page<CollectionListItem>> {
    return this.api.getPage<CollectionListItem>(COLLECTIONS_PATH, {
      q: query.query,
      type: query.type,
      isActive: query.isActive,
      page: query.page,
      pageSize: query.pageSize,
    });
  }

  /** `GET /admin/collections/:id` — the full record with items/conditions. */
  get(id: EntityId): Observable<Collection> {
    return this.api.get<Collection>(`${COLLECTIONS_PATH}/${encodeURIComponent(id)}`);
  }

  create(input: CollectionInput): Observable<Collection> {
    return this.api.post<Collection>(COLLECTIONS_PATH, input);
  }

  update(id: EntityId, input: CollectionInput): Observable<Collection> {
    return this.api.put<Collection>(`${COLLECTIONS_PATH}/${encodeURIComponent(id)}`, input);
  }

  remove(id: EntityId): Observable<void> {
    return this.api.delete<void>(`${COLLECTIONS_PATH}/${encodeURIComponent(id)}`);
  }

  /** `PUT /admin/collections/:id/items` — the whole ordered array. */
  setItems(id: EntityId, productIds: readonly EntityId[]): Observable<Collection> {
    return this.api.put<Collection>(`${COLLECTIONS_PATH}/${encodeURIComponent(id)}/items`, {
      productIds,
    });
  }

  /** `POST /admin/collections/preview` — nothing is written. */
  preview(
    conditions: readonly CollectionCondition[],
    match: CollectionMatch,
  ): Observable<CollectionPreview> {
    return this.api
      .post<{
        count: number;
        items: readonly { id: EntityId; name: string; minPrice?: number }[];
      }>(`${COLLECTIONS_PATH}/preview`, { conditions, match })
      .pipe(
        map((answer) => ({
          count: answer.count,
          // The backend answers product cards (`minPrice`); the panel only
          // needs the name and a price for the sample chips.
          products: answer.items.map((item) => ({
            id: item.id,
            name: item.name,
            price: item.minPrice ?? 0,
            status: 'published',
          })),
        })),
      );
  }

  /**
   * The manual picker's source: published products from the admin catalogue.
   *
   * `pageSize: 100` matches the collection limit, so the picker can offer every
   * product a manual collection may legally hold without paging. A bigger
   * catalogue needs a server-side search, which the endpoint already supports
   * through `query`.
   */
  productCatalogue(query = ''): Observable<readonly CollectionProduct[]> {
    return this.api
      .getPage<CollectionProduct>('/products', {
        query,
        status: 'published',
        page: 1,
        pageSize: 100,
      })
      .pipe(map((page: Page<CollectionProduct>) => page.items));
  }

  /** Every active collection, for the carousel and promotion pickers. */
  activeOptions(): Observable<readonly CollectionListItem[]> {
    return this.list({ isActive: true, page: 1, pageSize: 100 }).pipe(map((page) => page.items));
  }
}
