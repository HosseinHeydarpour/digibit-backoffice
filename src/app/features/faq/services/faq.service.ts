import { Injectable, inject } from '@angular/core';
import { ApiService } from '@core/services/api';
import { Observable, map } from 'rxjs';

import type { FaqInput, FaqItem } from '../models/faq.model';

const ADMIN_FAQ_PATH = '/admin/faq';

/**
 * The FAQ CMS API (UI-006).
 *
 * `/admin/faq` answers a plain array (no page envelope), so this service maps
 * the body straight through. The storefront reads the same rows through the
 * public `/faq` endpoint, which is why editing a ContentPage called `faq` never
 * changed the page the customer sees.
 */
@Injectable({ providedIn: 'root' })
export class FaqService {
  private readonly api = inject(ApiService);

  list(): Observable<FaqItem[]> {
    return this.api.get<FaqItem[]>(ADMIN_FAQ_PATH);
  }

  create(input: FaqInput): Observable<FaqItem> {
    return this.api.post<FaqItem>(ADMIN_FAQ_PATH, input);
  }

  update(id: string, input: FaqInput): Observable<FaqItem> {
    return this.api.put<FaqItem>(`${ADMIN_FAQ_PATH}/${encodeURIComponent(id)}`, input);
  }

  remove(id: string): Observable<void> {
    return this.api
      .delete<unknown>(`${ADMIN_FAQ_PATH}/${encodeURIComponent(id)}`)
      .pipe(map(() => undefined));
  }
}
