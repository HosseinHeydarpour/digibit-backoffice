import { inject } from '@angular/core';
import { RedirectCommand, Router } from '@angular/router';
import type { ResolveFn } from '@angular/router';
import { ApiError } from '@shared/models';
import { firstValueFrom } from 'rxjs';

import type { TrafficSessionDetail } from '../models/traffic.model';
import { TrafficService } from '../services/traffic.service';

/** What the detail route hands the page: a session or a sentence to show. */
export type TrafficSessionDetailResult =
  { readonly session: TrafficSessionDetail } | { readonly error: string };

/** Message shown when loading the session failed for any reason other than 404. */
export const TRAFFIC_SESSION_DETAIL_ERROR = 'دریافت جزئیات نشست ناموفق بود.';

/**
 * Loads one session before the detail page activates. A missing session
 * redirects to the 404 catch-all; any other failure returns an error wrapper so
 * the page renders its own retry block instead of cancelling navigation.
 */
export const sessionDetailResolver: ResolveFn<TrafficSessionDetailResult> = async (route) => {
  const traffic = inject(TrafficService);
  const router = inject(Router);
  const id = route.paramMap.get('id') ?? '';

  try {
    return { session: await firstValueFrom(traffic.session(id)) };
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status === 404) {
      return new RedirectCommand(router.parseUrl('/404'));
    }

    return { error: TRAFFIC_SESSION_DETAIL_ERROR };
  }
};
