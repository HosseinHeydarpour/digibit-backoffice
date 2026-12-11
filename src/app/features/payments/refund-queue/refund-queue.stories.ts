import { AfterViewInit, Component, ViewChild, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { RefundQueueItem } from '../models/payment.model';
import { PaymentsService } from '../services/payments.service';

import { RefundQueue } from './refund-queue';

const ROWS: readonly RefundQueueItem[] = [
  {
    id: 'p-1',
    orderId: 'o-1',
    orderCode: 'DB-140512-0042',
    amount: 1_250_000,
    authority: 'A0000000000000000000000000000wwOGYpd',
    referenceId: '201',
    gatewayCode: -63,
    lastError: 'درخواست عودت پس از ۳۰ دقیقه؛ تسویهٔ دستی',
    verifiedAt: 1_766_000_000_000,
  },
  {
    id: 'p-2',
    orderId: 'o-2',
    orderCode: 'DB-140512-0043',
    amount: 800_000,
    authority: 'A0000000000000000000000000000second',
    referenceId: '202',
    gatewayCode: -60,
    lastError: 'ریورس درگاه ممکن نشد؛ نیازمند تسویهٔ دستی',
    verifiedAt: 1_765_000_000_000,
  },
];

class PaymentsServiceStub {
  constructor(
    private readonly rows: readonly RefundQueueItem[] = ROWS,
    private readonly failure = false,
    private readonly hang = false,
  ) {}

  refunds(): Observable<readonly RefundQueueItem[]> {
    if (this.hang) {
      return NEVER;
    }

    return this.failure ? throwError(() => new Error('offline')) : of(this.rows);
  }

  completeRefund() {
    return of({ status: 'Refunded', orderStatus: 'Refunded', message: 'عودت تایید شد.' });
  }
}

/** Opens the confirmation dialog for the first row, so the story shows the form. */
@Component({
  selector: 'app-refund-queue-dialog-host',
  imports: [RefundQueue],
  template: '<app-refund-queue />',
})
class DialogHost implements AfterViewInit {
  @ViewChild(RefundQueue) queue!: RefundQueue;

  ngAfterViewInit(): void {
    this.queue.openConfirm(ROWS[0]!);
  }
}

const meta: Meta<RefundQueue> = {
  title: 'Features/Payments/Refunds',
  component: RefundQueue,
  decorators: [
    applicationConfig({
      providers: [
        provideRouter([]),
        { provide: PERMISSIONS, useValue: signal(['payments.view', 'payments.manage']) },
      ],
    }),
  ],
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'The manual refund queue (BO-105). The endpoint answers only RefundPending rows; the page',
          'filters that set in memory and confirms the actual bank transfer with a mandatory',
          'reference. The row leaves the queue only after the server agrees, and a second',
          'confirmation answers 409.',
          '',
          '**This is not a status edit.** A refund without a bank reference is exactly what the',
          'task forbids, so the confirm form cannot submit empty.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<RefundQueue>;

function story(stub: PaymentsServiceStub): Story {
  return {
    render: () => ({
      template: '<app-refund-queue />',
      moduleMetadata: {
        providers: [{ provide: PaymentsService, useValue: stub }],
      },
    }),
  };
}

/** Two payments waiting for finance, each with the reason it did not reverse. */
export const Default: Story = story(new PaymentsServiceStub());

/** No payment is waiting for manual settlement. */
export const Empty: Story = story(new PaymentsServiceStub([]));

/** The queue is loading. */
export const Loading: Story = story(new PaymentsServiceStub(ROWS, false, true));

/** The queue request failed; retry keeps the page. */
export const LoadError: Story = story(new PaymentsServiceStub([], true));

/** The confirmation form: mandatory reference, optional note, explicit warning. */
export const ConfirmDialog: Story = {
  render: () => ({
    template: '<app-refund-queue-dialog-host />',
    moduleMetadata: {
      imports: [DialogHost],
      providers: [{ provide: PaymentsService, useValue: new PaymentsServiceStub() }],
    },
  }),
};
