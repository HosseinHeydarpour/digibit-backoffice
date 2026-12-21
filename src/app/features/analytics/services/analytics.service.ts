import { Injectable, inject } from '@angular/core';
import { ApiService } from '@core/services/api';
import { Observable } from 'rxjs';

import type { AnalyticsOverview, AnalyticsRange } from '../models/analytics.model';

/** Reads the GA4 reporting overview that the server proxies from Google. */
@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly api = inject(ApiService);

  overview(range: AnalyticsRange): Observable<AnalyticsOverview> {
    return this.api.get<AnalyticsOverview>('/analytics/overview', { range });
  }
}
