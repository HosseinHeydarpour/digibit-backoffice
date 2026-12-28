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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { LoadingBlock } from '@shared/components/loading-block/loading-block';
import { PageHeader } from '@shared/components/page-header/page-header';
import { StatCard } from '@shared/components/stat-card/stat-card';
import { LoadingDirective } from '@shared/directives/loading.directive';
import { ApiError } from '@shared/models';
import type { Page, SelectOption } from '@shared/models';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { ButtonDirective } from 'primeng/button';
import { Paginator } from 'primeng/paginator';
import type { PaginatorState } from 'primeng/paginator';
import { Select } from 'primeng/select';
import { BehaviorSubject, catchError, combineLatest, forkJoin, of, switchMap, tap } from 'rxjs';

import type {
  TrafficOverview,
  TrafficPageSize,
  TrafficQueryState,
  TrafficRange,
  TrafficSessionRow,
} from '../models/traffic.model';
import { TrafficService } from '../services/traffic.service';
import {
  TRAFFIC_LABELS,
  formatTehranDateTime,
  formatTrafficAverage,
  formatTrafficDuration,
  trafficDeviceLabel,
  trafficPageTypeLabel,
  trafficSourceLabel,
} from '../traffic-display';
import {
  DEFAULT_TRAFFIC_QUERY,
  TRAFFIC_PAGE_SIZES,
  trafficQueryEqual,
  trafficQueryFromParams,
  trafficQueryToRouterParams,
} from '../traffic-query';

type TrafficPageState = 'loading' | 'error' | 'empty' | 'data';

interface TrafficPageData {
  readonly overview: TrafficOverview;
  readonly sessions: Page<TrafficSessionRow>;
}

/**
 * Visitors page — `/traffic`. Reads the first-party tracking endpoints and keeps
 * range, filters and paging in the URL, so refresh, shared links and browser
 * Back/Forward restore the exact same request. The four visual states share one
 * signal: error, loading, empty or data.
 */
@Component({
  selector: 'app-traffic-page',
  imports: [
    FormsModule,
    RouterLink,
    PageHeader,
    ErrorState,
    EmptyState,
    LoadingBlock,
    StatCard,
    PersianDigitsPipe,
    ButtonDirective,
    LoadingDirective,
    Select,
    Paginator,
  ],
  templateUrl: './traffic-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrafficPage {
  private readonly traffic = inject(TrafficService);

  private readonly route = inject(ActivatedRoute);

  private readonly router = inject(Router);

  private readonly destroyRef = inject(DestroyRef);

  private readonly reload$ = new BehaviorSubject<void>(undefined);

  private readonly query$: BehaviorSubject<TrafficQueryState>;

  readonly query = signal<TrafficQueryState>(DEFAULT_TRAFFIC_QUERY);

  readonly data = signal<TrafficPageData | null>(null);

  readonly loading = signal(true);

  readonly fetching = signal(false);

  readonly error = signal<string | null>(null);

  readonly rangeOptions: SelectOption<TrafficRange>[];

  readonly sourceOptions: SelectOption<string>[];

  readonly deviceOptions: SelectOption<string>[];

  readonly browserOptions: SelectOption<string>[];

  readonly hasActiveFilters = computed(() => {
    const query = this.query();
    return Boolean(query.source || query.device || query.browser);
  });

  readonly state = computed<TrafficPageState>(() => {
    if (this.error()) {
      return 'error';
    }

    const data = this.data();
    if (this.loading() || data === null) {
      return 'loading';
    }

    if (
      data.sessions.total === 0 &&
      data.overview.totals.sessions === 0 &&
      data.overview.totals.pageViews === 0
    ) {
      return 'empty';
    }

    return 'data';
  });

  readonly updatedAtLabel = computed(() => {
    const data = this.data();
    return data ? formatTehranDateTime(data.overview.generatedAt) : '';
  });

  get pageSizeOptions(): TrafficPageSize[] {
    return [...TRAFFIC_PAGE_SIZES];
  }

  constructor() {
    const initial = trafficQueryFromParams(this.route.snapshot.queryParamMap);
    this.query.set(initial);
    this.query$ = new BehaviorSubject(initial);

    this.rangeOptions = [
      { label: TRAFFIC_LABELS.range.today, value: 'today' },
      { label: TRAFFIC_LABELS.range['7d'], value: '7d' },
      { label: TRAFFIC_LABELS.range['30d'], value: '30d' },
    ];
    this.sourceOptions = [
      { label: 'همهٔ منابع', value: '' },
      { label: TRAFFIC_LABELS.source['torob'], value: 'torob' },
      { label: TRAFFIC_LABELS.source['google_organic'], value: 'google_organic' },
      { label: TRAFFIC_LABELS.source['google_ads'], value: 'google_ads' },
      { label: TRAFFIC_LABELS.source['direct'], value: 'direct' },
      { label: TRAFFIC_LABELS.source['referral'], value: 'referral' },
    ];
    this.deviceOptions = [
      { label: 'همهٔ دستگاه‌ها', value: '' },
      { label: TRAFFIC_LABELS.device['mobile'], value: 'mobile' },
      { label: TRAFFIC_LABELS.device['tablet'], value: 'tablet' },
      { label: TRAFFIC_LABELS.device['desktop'], value: 'desktop' },
      { label: TRAFFIC_LABELS.device['unknown'], value: 'unknown' },
    ];
    this.browserOptions = [
      { label: 'همهٔ مرورگرها', value: '' },
      { label: 'Chrome', value: 'Chrome' },
      { label: 'Safari', value: 'Safari' },
      { label: 'Firefox', value: 'Firefox' },
      { label: 'Edge', value: 'Edge' },
      { label: 'Opera', value: 'Opera' },
      { label: 'Samsung Internet', value: 'Samsung Internet' },
    ];

    // Browser Back/Forward changes the query params without going through
    // writeQuery; mirror them into the fetch stream. Our own navigations already
    // updated the signal, so the comparator makes them a no-op.
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const next = trafficQueryFromParams(params);
      if (!trafficQueryEqual(next, this.query())) {
        this.query.set(next);
        this.query$.next(next);
      }
    });

    combineLatest([this.reload$, this.query$])
      .pipe(
        tap(() => {
          this.error.set(null);
          if (this.data() === null) {
            this.loading.set(true);
          } else {
            this.fetching.set(true);
          }
        }),
        switchMap(([, query]) =>
          forkJoin({
            overview: this.traffic.overview(query.range),
            sessions: this.traffic.sessions({
              range: query.range,
              source: query.source || undefined,
              device: query.device || undefined,
              browser: query.browser || undefined,
              page: query.page,
              pageSize: query.pageSize,
            }),
          }).pipe(
            catchError((failure: unknown) =>
              of({
                message:
                  failure instanceof ApiError
                    ? failure.message
                    : 'دریافت آمار بازدیدکنندگان ناموفق بود.',
              }),
            ),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => {
        if ('message' in result) {
          this.data.set(null);
          this.error.set(result.message);
        } else {
          this.data.set(result);
          this.error.set(null);
        }

        this.loading.set(false);
        this.fetching.set(false);
      });
  }

  setRange(range: TrafficRange): void {
    this.writeQuery({ ...this.query(), range, page: 1 });
  }

  setSource(source: string | null | undefined): void {
    this.writeQuery({ ...this.query(), source: (source ?? '').trim(), page: 1 });
  }

  setDevice(device: string | null | undefined): void {
    this.writeQuery({ ...this.query(), device: (device ?? '').trim(), page: 1 });
  }

  setBrowser(browser: string | null | undefined): void {
    this.writeQuery({ ...this.query(), browser: (browser ?? '').trim(), page: 1 });
  }

  clearFilters(): void {
    this.writeQuery({ ...this.query(), source: '', device: '', browser: '', page: 1 });
  }

  onPageChange(event: PaginatorState): void {
    const current = this.query();
    const rows = TRAFFIC_PAGE_SIZES.includes(event.rows as TrafficPageSize)
      ? (event.rows as TrafficPageSize)
      : current.pageSize;
    const page = Math.max(1, Math.floor((event.first ?? 0) / rows) + 1);

    this.writeQuery({ ...current, page, pageSize: rows });
  }

  retry(): void {
    this.reload$.next();
  }

  openSession(id: string): void {
    void this.router.navigate(['/traffic', id]);
  }

  sourceLabel(source: string, referrerHost: string | null = null): string {
    return trafficSourceLabel(source, referrerHost);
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

  average(value: number): string {
    return formatTrafficAverage(value);
  }

  private writeQuery(next: TrafficQueryState): void {
    if (trafficQueryEqual(next, this.query())) {
      return;
    }

    this.query.set(next);
    this.query$.next(next);

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: trafficQueryToRouterParams(next),
      queryParamsHandling: '',
      replaceUrl: true,
    });
  }
}
