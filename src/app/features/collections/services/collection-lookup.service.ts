// src/app/features/collections/services/collection-lookup.service.ts
//
// The two lists the automatic condition builder needs. Both are public
// catalogue endpoints; the dialog filters inactive rows on render.

import { Injectable, inject } from '@angular/core';
import { ApiService } from '@core/services/api';
import { Observable } from 'rxjs';

import type { CollectionBrandRow, CollectionCategoryRow } from '../collection-lookup';

@Injectable({ providedIn: 'root' })
export class CollectionLookupService {
  private readonly api = inject(ApiService);

  categories(): Observable<CollectionCategoryRow[]> {
    return this.api.get<CollectionCategoryRow[]>('/categories');
  }

  brands(): Observable<CollectionBrandRow[]> {
    return this.api.get<CollectionBrandRow[]>('/brands');
  }
}
