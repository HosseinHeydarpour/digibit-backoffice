import { provideRouter } from '@angular/router';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';

import type { PaymentDetail } from '../models/payment.model';

import { PaymentDetailPage } from './payment-detail';
import { PAYMENT_DETAIL_ERROR } from './payment-detail.resolver';

const PAYMENT: PaymentDetail = {
  id: 'p-1',
  orderId: 'o-1',
  orderCode: 'DB-140512-0042',
  orderStatus: 'Paid',
  orderTotal: 1_250_000,
  authority: 'A0000000000000000000000000000wwOGYpd',
  amount: 1_250_000,
  gatewayAmountRial: 12_500_000,
  status: 'Verified',
  referenceId: '201',
  gatewayCode: 100,
  gatewayMessage: 'Verified',
  cardPan: '502229******5995',
  cardHash: null,
  fee: 1000,
  feeType: 'Merchant',
  attempts: 2,
  createdAt: 1_766_000_000_000,
  verifiedAt: 1_766_000_060_000,
  lastCheckedAt: 1_766_000_120_000,
  lastError: null,
  refundReference: null,
  refundedAt: null,
};

const meta: Meta<PaymentDetailPage> = {
  title: 'Features/Payments/Detail',
  component: PaymentDetailPage,
  decorators: [applicationConfig({ providers: [provideRouter([])] })],
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'One transaction (BO-103): status, Toman and Rial amounts, the order link, the gateway code',
          'with its Persian explanation, the masked card, fee, attempts and every timestamp.',
          '',
          '**Never rendered:** the full PAN, the CVV and `cardHash`. The gateway message is plain',
          'text (escaped by Angular), never HTML.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<PaymentDetailPage>;

/** A verified payment: reference, masked card, fee and verification time. */
export const Verified: Story = {
  args: { detail: { payment: PAYMENT } },
};

/** A pending payment: the worker has checked it, the order is still waiting. */
export const Pending: Story = {
  args: {
    detail: {
      payment: {
        ...PAYMENT,
        status: 'Pending',
        referenceId: null,
        verifiedAt: null,
        gatewayCode: null,
        gatewayMessage: null,
        attempts: 1,
      },
    },
  },
};

/** A failed payment with -50: amount mismatch, review needed, never Paid. */
export const Failed: Story = {
  args: {
    detail: {
      payment: {
        ...PAYMENT,
        status: 'Failed',
        gatewayCode: -50,
        gatewayMessage: 'amount mismatch',
        lastError: 'مبلغ verify با مبلغ نشست یکی نیست',
      },
    },
  },
};

/** Refund pending: the manual settlement path and the queue link. */
export const RefundPending: Story = {
  args: {
    detail: {
      payment: {
        ...PAYMENT,
        status: 'RefundPending',
        gatewayCode: -63,
        lastError: 'درخواست عودت پس از ۳۰ دقیقه؛ تسویهٔ دستی',
      },
    },
  },
};

/** A non-404 load failure: the retry block instead of a half-empty detail. */
export const LoadError: Story = {
  args: { detail: { error: PAYMENT_DETAIL_ERROR } },
};
