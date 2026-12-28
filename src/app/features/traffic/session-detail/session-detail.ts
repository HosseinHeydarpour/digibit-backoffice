import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ErrorState } from '@shared/components/error-state/error-state';
import { LoadingBlock } from '@shared/components/loading-block/loading-block';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { ButtonDirective } from 'primeng/button';

import type { TrafficSessionRow } from '../models/traffic.model';
import {
  formatTehranDateTime,
  formatTrafficDuration,
  trafficDeviceLabel,
  trafficPageTypeLabel,
  trafficSourceLabel,
} from '../traffic-display';

import type { TrafficSessionDetailResult } from './session-detail.resolver';

/**
 * Session detail page — `/traffic/:id`. The resolver hands the page a complete
 * session or an error wrapper, so the first paint is either the full profile,
 * the ordered page timeline with product names and durations, or the retry
 * block.
 */
@Component({
  selector: 'app-session-detail',
  imports: [PageHeader, ErrorState, LoadingBlock, RouterLink, PersianDigitsPipe, ButtonDirective],
  templateUrl: './session-detail.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SessionDetail {
  private readonly router = inject(Router);

  /** Bound by `withComponentInputBinding()` from `resolve: { detail: … }`. */
  readonly detail = input<TrafficSessionDetailResult | null>(null);

  readonly session = computed(() => {
    const result = this.detail();
    return result && 'session' in result ? result.session : null;
  });

  readonly errorMessage = computed(() => {
    const result = this.detail();
    return result && 'error' in result ? result.error : null;
  });

  retry(): void {
    void this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
  }

  sourceLabel(row: TrafficSessionRow): string {
    return trafficSourceLabel(row.source, row.referrerHost);
  }

  deviceLabel(deviceType: string): string {
    return trafficDeviceLabel(deviceType);
  }

  pageTypeLabel(pageType: string): string {
    return trafficPageTypeLabel(pageType);
  }

  dateTime(value: number): string {
    return formatTehranDateTime(value);
  }

  duration(value: number | null): string {
    return formatTrafficDuration(value);
  }
}
