// src/app/features/banners/services/section-lookup.service.ts
//
// The two lists the carousel dialog needs (BO-L36). The products feature has
// the same two calls, but a feature may not import another feature, so this is
// a deliberate second read of the same public endpoints.

import { Injectable, inject } from '@angular/core';
import { ApiService } from '@core/services/api';
import { Observable, map } from 'rxjs';

import type {
  BrandLookupRow,
  CategoryLookupRow,
  CollectionLookupRow,
} from '../models/section-lookup.model';

const COLLECTIONS_PATH = '/admin/collections';

@Injectable({ providedIn: 'root' })
export class SectionLookupService {
  private readonly api = inject(ApiService);

  /** `GET /categories` → every category, active or not; the dialog filters. */
  categories(): Observable<CategoryLookupRow[]> {
    return this.api.get<CategoryLookupRow[]>('/categories');
  }

  /** `GET /brands` → every brand, active or not. */
  brands(): Observable<BrandLookupRow[]> {
    return this.api.get<BrandLookupRow[]>('/brands');
  }

  /** `GET /admin/collections?isActive=true` → every collection a carousel may use. */
  activeCollections(): Observable<readonly CollectionLookupRow[]> {
    return this.api
      .getPage<CollectionLookupRow>(COLLECTIONS_PATH, {
        isActive: true,
        page: 1,
        pageSize: 100,
      })
      .pipe(map((page) => page.items));
  }
}
