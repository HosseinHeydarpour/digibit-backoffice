import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ErrorState } from '@shared/components/error-state/error-state';
import { LoadingBlock } from '@shared/components/loading-block/loading-block';
import { PageHeader } from '@shared/components/page-header/page-header';
import { StatCard } from '@shared/components/stat-card/stat-card';
import { ApiError } from '@shared/models';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { ButtonDirective } from 'primeng/button';
import { Select } from 'primeng/select';

import {
  ANALYTICS_RANGE_LABELS,
  countryLabel,
  deviceLabel,
  engagementPercent,
  sourceLabel,
} from '../analytics-display';
import type { AnalyticsOverview, AnalyticsRange } from '../models/analytics.model';
import { AnalyticsService } from '../services/analytics.service';

/**
 * Website traffic overview backed by Google Analytics 4. The menu item and
 * this route are gated by the server's `analytics` feature, so staging keeps
 * them off while production shows real GA4 numbers.
 */
@Component({
  selector: 'app-analytics-page',
  imports: [
    FormsModule,
    PageHeader,
    ErrorState,
    LoadingBlock,
    StatCard,
    PersianDigitsPipe,
    ButtonDirective,
    Select,
  ],
  templateUrl: './analytics-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnalyticsPage {
  private readonly analytics = inject(AnalyticsService);

  private readonly destroyRef = inject(DestroyRef);

  private requestId = 0;

  readonly overview = signal<AnalyticsOverview | null>(null);

  readonly loading = signal(true);

  readonly error = signal<string | null>(null);

  readonly range = signal<AnalyticsRange>('7d');

  readonly rangeOptions: { label: string; value: AnalyticsRange }[] = [
    { label: ANALYTICS_RANGE_LABELS.today, value: 'today' },
    { label: ANALYTICS_RANGE_LABELS['7d'], value: '7d' },
    { label: ANALYTICS_RANGE_LABELS['30d'], value: '30d' },
  ];

  protected readonly rangeLabel = computed(() => ANALYTICS_RANGE_LABELS[this.range()]);

  protected readonly engagementPercent = computed(() =>
    engagementPercent(this.overview()?.totals.engagementRate ?? 0),
  );

  protected readonly updatedAtLabel = computed(() => {
    const data = this.overview();
    if (!data) {
      return '';
    }

    const timestamp = Date.parse(data.generatedAt);
    if (!Number.isFinite(timestamp)) {
      return '';
    }

    return new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit' }).format(
      new Date(timestamp),
    );
  });

  constructor() {
    this.load();
  }

  setRange(range: AnalyticsRange): void {
    this.range.set(range);
    this.load();
  }

  load(): void {
    const requestId = ++this.requestId;
    this.loading.set(true);
    this.error.set(null);

    this.analytics
      .overview(this.range())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          if (requestId !== this.requestId) {
            return;
          }

          this.overview.set(data);
          this.loading.set(false);
        },
        error: (failure: unknown) => {
          if (requestId !== this.requestId) {
            return;
          }

          this.overview.set(null);
          this.loading.set(false);
          this.error.set(
            failure instanceof ApiError ? failure.message : 'دریافت آمار بازدید ناموفق بود.',
          );
        },
      });
  }

  sourceLabel(value: string): string {
    return sourceLabel(value);
  }

  deviceLabel(value: string): string {
    return deviceLabel(value);
  }

  countryLabel(value: string): string {
    return countryLabel(value);
  }
}
