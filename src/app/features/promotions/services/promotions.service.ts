// src/app/features/promotions/services/promotions.service.ts
//
// The automatic-discount API (BO-PR-01). Every call goes through ApiService.
//
// THE WIRE SHAPE IS NOT THE UI SHAPE
// ----------------------------------
// The backend stores `DateTimeOffset`, so its JSON carries ISO strings; the
// panel works in UTC millis (ARCHITECTURE.md §5) and its datepicker needs that
// number. It also names the targets `collections: [{ collectionId }]` while the
// form thinks in `collectionIds`. The four mappers below are the ONLY place
// those two shapes meet; no component ever sees an ISO string or a nested
// collection row.

import { Injectable, inject } from '@angular/core';
import { ApiService } from '@core/services/api';
import type { EntityId, Page } from '@shared/models';
import { Observable, map } from 'rxjs';

import type {
  Promotion,
  PromotionAppliesTo,
  PromotionCollectionOption,
  PromotionInput,
  PromotionKind,
  PromotionListItem,
  PromotionOverlap,
  PromotionQuery,
} from '../models/promotion.model';

const PROMOTIONS_PATH = '/admin/promotions';

interface ApiCollection {
  readonly collectionId: EntityId;
  readonly name?: string;
  readonly type?: string;
}

interface ApiPromotion {
  readonly id: EntityId;
  readonly name: string;
  readonly kind: PromotionKind;
  readonly value: number;
  readonly appliesTo: PromotionAppliesTo;
  readonly startsAt: string | null;
  readonly endsAt: string | null;
  readonly isActive: boolean;
  readonly collectionCount?: number;
  readonly collections?: readonly ApiCollection[];
  readonly createdAt?: string;
  readonly updatedAt?: string;
}

interface ApiOverlap {
  readonly total: number;
  readonly items: readonly {
    readonly productId: EntityId;
    readonly productName: string;
    readonly promotions: readonly { readonly id: EntityId; readonly name: string }[];
  }[];
}

interface ApiSaveResponse {
  readonly promotion: ApiPromotion;
  readonly overlaps: number;
}

function millis(value: string | null | undefined): number | null {
  if (value === null || value === undefined) {
    return null;
  }

  const time = Date.parse(value);

  return Number.isNaN(time) ? null : time;
}

function toListItem(row: ApiPromotion): PromotionListItem {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    value: Number(row.value),
    appliesTo: row.appliesTo,
    startsAt: millis(row.startsAt),
    endsAt: millis(row.endsAt),
    isActive: row.isActive,
    collectionCount: row.collectionCount ?? 0,
    updatedAt: millis(row.updatedAt) ?? 0,
  };
}

function toPromotion(row: ApiPromotion, overlapCount?: number): Promotion {
  const collectionIds = (row.collections ?? []).map((collection) => collection.collectionId);

  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    value: Number(row.value),
    appliesTo: row.appliesTo,
    startsAt: millis(row.startsAt),
    endsAt: millis(row.endsAt),
    isActive: row.isActive,
    collectionIds,
    createdAt: millis(row.createdAt) ?? 0,
    updatedAt: millis(row.updatedAt) ?? 0,
    ...(overlapCount === undefined ? {} : { overlapCount }),
  };
}

/** The one outgoing translation: millis → ISO, `collectionIds` → `collections`. */
function toApiInput(input: PromotionInput): object {
  return {
    name: input.name,
    kind: input.kind,
    value: input.value,
    appliesTo: input.appliesTo,
    startsAt: input.startsAt === null ? null : new Date(input.startsAt).toISOString(),
    endsAt: input.endsAt === null ? null : new Date(input.endsAt).toISOString(),
    isActive: input.isActive,
    collections: input.collectionIds.map((collectionId) => ({ collectionId })),
  };
}

@Injectable({ providedIn: 'root' })
export class PromotionsService {
  private readonly api = inject(ApiService);

  /** `GET /admin/promotions` — filtered and paged. */
  list(query: PromotionQuery = {}): Observable<Page<PromotionListItem>> {
    return this.api
      .getPage<ApiPromotion>(PROMOTIONS_PATH, {
        q: query.query,
        isActive: query.isActive,
        page: query.page,
        pageSize: query.pageSize,
      })
      .pipe(
        map((page) => ({
          ...page,
          items: page.items.map((row) => toListItem(row)),
        })),
      );
  }

  /** `GET /admin/promotions/:id` — the row plus its target collections. */
  get(id: EntityId): Observable<Promotion> {
    return this.api
      .get<ApiPromotion>(`${PROMOTIONS_PATH}/${encodeURIComponent(id)}`)
      .pipe(map((row) => toPromotion(row)));
  }

  /** The save answers the row plus the current overlap count, not a page. */
  create(input: PromotionInput): Observable<Promotion> {
    return this.api
      .post<ApiSaveResponse>(PROMOTIONS_PATH, toApiInput(input))
      .pipe(map((answer) => toPromotion(answer.promotion, answer.overlaps)));
  }

  update(id: EntityId, input: PromotionInput): Observable<Promotion> {
    return this.api
      .put<ApiSaveResponse>(`${PROMOTIONS_PATH}/${encodeURIComponent(id)}`, toApiInput(input))
      .pipe(map((answer) => toPromotion(answer.promotion, answer.overlaps)));
  }

  remove(id: EntityId): Observable<void> {
    return this.api.delete<void>(`${PROMOTIONS_PATH}/${encodeURIComponent(id)}`);
  }

  /**
   * `GET /admin/promotions/overlaps` — products covered by more than one active
   * promotion. Informational only: the server still applies the best single one.
   */
  overlaps(): Observable<PromotionOverlap> {
    return this.api.get<ApiOverlap>(`${PROMOTIONS_PATH}/overlaps`).pipe(
      map((answer) => ({
        count: answer.total,
        products: answer.items.map((item) => ({
          id: item.productId,
          name: item.productName,
          promotions: item.promotions,
        })),
      })),
    );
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
