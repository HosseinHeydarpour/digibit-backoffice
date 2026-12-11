// src/app/features/payments/payment-detail/payment-detail.resolver.ts
//
// The detail page's loader (BO-103 tc 2). Same contract as the order detail:
// the page binds a complete record on first paint, a failed load is a WRAPPER
// (`{ payment } | { error }`) so the page can render a retry, a 404 becomes a
// `RedirectCommand('/404')` so a missing id never shows an empty page, and
// retry works because the route declares `runGuardsAndResolvers: 'always'`.
//
// TRACE — `/payments/00000000-0000-0000-0000-000000000000`:
//   1. `GET /admin/payments/{id}` answers 404.
//   2. `ApiService` normalises it to `ApiError { status: 404 }`.
//   3. This resolver returns `RedirectCommand('/404')`; the catch-all page
//      renders instead of a detail page pretending the payment exists.

import { inject } from '@angular/core';
import { RedirectCommand, Router } from '@angular/router';
import type { ResolveFn } from '@angular/router';
import { ApiError } from '@shared/models';
import { firstValueFrom } from 'rxjs';

import type { PaymentDetail } from '../models/payment.model';
import { PaymentsService } from '../services/payments.service';

/** What the detail route hands the page: a payment or a sentence to show. */
export type PaymentDetailResult = { readonly payment: PaymentDetail } | { readonly error: string };

/** The message the error block prints for any non-404 failure. */
export const PAYMENT_DETAIL_ERROR = 'دریافت اطلاعات تراکنش ناموفق بود.';

export const paymentDetailResolver: ResolveFn<PaymentDetailResult> = async (route) => {
  const payments = inject(PaymentsService);
  const router = inject(Router);
  const id = route.paramMap.get('id') ?? '';

  try {
    return { payment: await firstValueFrom(payments.get(id)) };
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status === 404) {
      return new RedirectCommand(router.parseUrl('/404'));
    }

    return { error: PAYMENT_DETAIL_ERROR };
  }
};
