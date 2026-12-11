import type { Provider } from '@angular/core';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { PaymentListItem, PaymentPage } from '../models/payment.model';
import { PaymentsService } from '../services/payments.service';

import { PaymentList } from './payment-list';

const ROWS: readonly PaymentListItem[] = [
  {
    id: 'p-1',
    orderId: 'o-1',
    orderCode: 'DB-140512-0042',
    authority: 'A0000000000000000000000000000wwOGYpd',
    amount: 1_250_000,
    gatewayAmountRial: 12_500_000,
    status: 'Verified',
    referenceId: '201',
    gatewayCode: 100,
    cardPan: '502229******5995',
    fee: 1000,
    feeType: 'Merchant',
    attempts: 1,
    createdAt: 1_766_000_000_000,
    verifiedAt: 1_766_000_060_000,
    lastCheckedAt: null,
    lastError: null,
  },
  {
    id: 'p-2',
    orderId: 'o-2',
    orderCode: 'DB-140512-0043',
    authority: 'A0000000000000000000000000000second',
    amount: 800_000,
    gatewayAmountRial: 8_000_000,
    status: 'Pending',
    referenceId: null,
    gatewayCode: null,
    cardPan: null,
    fee: 0,
    feeType: null,
    attempts: 2,
    createdAt: 1_765_999_000_000,
    verifiedAt: null,
    lastCheckedAt: 1_765_999_120_000,
    lastError: null,
  },
  {
    id: 'p-3',
    orderId: 'o-3',
    orderCode: 'DB-140512-0044',
    authority: 'A0000000000000000000000000000third',
    amount: 450_000,
    gatewayAmountRial: 4_500_000,
    status: 'RefundPending',
    referenceId: '203',
    gatewayCode: -60,
    cardPan: '502229******5995',
    fee: 0,
    feeType: 'Merchant',
    attempts: 3,
    createdAt: 1_765_000_000_000,
    verifiedAt: 1_765_000_300_000,
    lastCheckedAt: 1_765_500_000_000,
    lastError: 'ریورس درگاه ممکن نشد؛ نیازمند تسویهٔ دستی',
  },
];

class PaymentsServiceStub {
  constructor(
    private readonly rows: readonly PaymentListItem[] = ROWS,
    private readonly failure = false,
    private readonly hang = false,
  ) {}

  list(): Observable<PaymentPage> {
    if (this.hang) {
      return NEVER;
    }

    if (this.failure) {
      return throwError(() => new Error('offline'));
    }

    return of({ items: [...this.rows], total: this.rows.length, page: 1, pageSize: 20 });
  }
}

const meta: Meta<PaymentList> = {
  title: 'Features/Payments/List',
  component: PaymentList,
  decorators: [applicationConfig({ providers: [provideRouter([])] })],
  parameters: {
    docs: {
      description: {
        component: [
          'The transaction list (BO-102). Filters, paging and the CSV export share ONE URL state,',
          'so a shared link and the downloaded file cannot disagree about what is on screen.',
          '',
          '**Statuses are PascalCase** (`Verified`, not `verified`) because the backend filters on',
          'the stored value. **Amounts are Toman** — the ×10 Rial value is only for the gateway.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<PaymentList>;

function story(stub: PaymentsServiceStub, extraProviders: Provider[] = []): Story {
  return {
    render: () => ({
      template: '<app-payment-list />',
      moduleMetadata: {
        providers: [{ provide: PaymentsService, useValue: stub }, ...extraProviders],
      },
    }),
  };
}

/** Three rows across the states a support agent actually sees. */
export const Default: Story = story(new PaymentsServiceStub());

/** The first paint: no answer yet, so the table skeleton stands in. */
export const Loading: Story = story(new PaymentsServiceStub(ROWS, false, true));

/** The endpoint failed: the error block with a retry, never an empty table. */
export const LoadError: Story = story(new PaymentsServiceStub([], true));

/** A shop with no payments yet. */
export const Empty: Story = story(new PaymentsServiceStub([]));

/** A filter that matched nothing: the message offers «پاک کردن فیلترها». */
export const FilteredEmpty: Story = story(new PaymentsServiceStub([]), [
  {
    provide: ActivatedRoute,
    useValue: {
      snapshot: { queryParamMap: convertToParamMap({ status: 'Pending' }) },
      queryParamMap: of(convertToParamMap({ status: 'Pending' })),
    },
  },
]);
