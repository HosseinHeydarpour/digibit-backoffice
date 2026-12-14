// src/app/features/payments/payments.routes.ts
//
// The payments module's routes (BO-102..BO-106). `app.routes.ts` keeps one
// `loadChildren` pointer and the module owns its pages, resolvers and `data`.
//
// Every page declares the SAME `payments.view` grant the sidebar item carries,
// and `permissionGuard` sends a direct URL without it to `/forbidden`; the
// parent `canMatch` in `app.routes.ts` refuses to download the chunk at all.

import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';

import { PaymentDetailPage } from './payment-detail/payment-detail';
import { paymentDetailResolver } from './payment-detail/payment-detail.resolver';
import { PaymentHealthPage } from './payment-health/payment-health';
import { PaymentList } from './payment-list/payment-list';
import { RefundQueue } from './refund-queue/refund-queue';

/** One spelling of the module permission — same string as `menu.ts`. */
export const PAYMENTS_PERMISSION = 'payments.view';

/**
 * Refunds are their own grant: the backend gates every refund endpoint on
 * `payments.refund`, so a finance role holding only that must see the queue,
 * and a `payments.manage` role must not see a button the API will refuse.
 */
export const PAYMENTS_REFUND_PERMISSION = 'payments.refund';

export const PAYMENTS_ROUTES: Routes = [
  {
    path: '',
    component: PaymentList,
    title: 'پرداخت‌ها',
    canActivate: [permissionGuard],
    data: {
      title: 'پرداخت‌ها',
      breadcrumb: 'پرداخت‌ها',
      permission: PAYMENTS_PERMISSION,
    },
  },
  {
    path: 'refunds',
    component: RefundQueue,
    title: 'صف عودت',
    canActivate: [permissionGuard],
    data: {
      title: 'صف عودت',
      breadcrumb: 'صف عودت',
      permission: PAYMENTS_REFUND_PERMISSION,
    },
  },
  {
    path: 'health',
    component: PaymentHealthPage,
    title: 'سلامت درگاه',
    canActivate: [permissionGuard],
    data: {
      title: 'سلامت درگاه',
      breadcrumb: 'سلامت درگاه',
      permission: PAYMENTS_PERMISSION,
    },
  },
  {
    path: ':id',
    component: PaymentDetailPage,
    title: 'جزئیات تراکنش',
    canActivate: [permissionGuard],
    runGuardsAndResolvers: 'always',
    resolve: { detail: paymentDetailResolver },
    data: {
      title: 'جزئیات تراکنش',
      breadcrumb: 'جزئیات تراکنش',
      permission: PAYMENTS_PERMISSION,
    },
  },
];
