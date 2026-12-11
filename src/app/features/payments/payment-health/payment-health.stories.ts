import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { PaymentHealth } from '../models/payment.model';
import { PaymentsService } from '../services/payments.service';

import { PaymentHealthPage } from './payment-health';

const HEALTH: PaymentHealth = {
  pending2m: 5,
  pending30m: 2,
  refundPending: 3,
  mismatches: 1,
  lastPaymentAt: 1_766_000_000_000,
  workerEnabled: true,
  simulatorEnabled: false,
  sandbox: false,
  configured: true,
};

class PaymentsServiceStub {
  constructor(
    private readonly healthResult: PaymentHealth = HEALTH,
    private readonly failure = false,
    private readonly hang = false,
  ) {}

  health(): Observable<PaymentHealth> {
    if (this.hang) {
      return NEVER;
    }

    return this.failure ? throwError(() => new Error('offline')) : of(this.healthResult);
  }

  reconcile() {
    return of({ reconciled: 4, unverified: 2 });
  }
}

const meta: Meta<PaymentHealthPage> = {
  title: 'Features/Payments/Health',
  component: PaymentHealthPage,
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
          'Gateway health (BO-106): Pending older than 2 and 30 minutes, the refund queue and',
          'amount mismatches, plus the worker/config flags. Each counter links to the list it',
          'describes, and the manual reconcile asks first.',
          '',
          'The page polls once a minute and **stops while the tab is hidden**; PublicBaseUrl is',
          'server configuration and is shown as a note, not a fake field.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<PaymentHealthPage>;

function story(stub: PaymentsServiceStub): Story {
  return {
    render: () => ({
      template: '<app-payment-health />',
      moduleMetadata: {
        providers: [{ provide: PaymentsService, useValue: stub }],
      },
    }),
  };
}

/** Something is waiting: five in the two-minute window, two at the expiry edge. */
export const Default: Story = story(new PaymentsServiceStub());

/** Every counter is zero: the green all-clear line. */
export const AllClear: Story = story(
  new PaymentsServiceStub({
    ...HEALTH,
    pending2m: 0,
    pending30m: 0,
    refundPending: 0,
    mismatches: 0,
  }),
);

/** The worker is off: payments can be stranded; the page says so. */
export const WorkerOff: Story = story(new PaymentsServiceStub({ ...HEALTH, workerEnabled: false }));

/** Sandbox and the simulator on: two separate production warnings. */
export const UnsafeConfig: Story = story(
  new PaymentsServiceStub({ ...HEALTH, sandbox: true, simulatorEnabled: true, configured: false }),
);

/** The first paint: four card skeletons. */
export const Loading: Story = story(new PaymentsServiceStub(HEALTH, false, true));

/** The health endpoint failed before any data arrived. */
export const LoadError: Story = story(new PaymentsServiceStub(HEALTH, true));
