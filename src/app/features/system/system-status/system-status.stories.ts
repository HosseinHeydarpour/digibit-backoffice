import { provideRouter } from '@angular/router';
import { ToastService } from '@core/services/toast';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { NEVER, of } from 'rxjs';

import type { AuditEntry, OutboxMessage } from '../models/system.model';
import { SystemService } from '../services/system.service';

import { SystemStatus } from './system-status';

const AUDIT: readonly AuditEntry[] = [
  {
    id: 'a1',
    action: 'product.update',
    entity: 'Product',
    entityId: '9f2c',
    userId: 'u1',
    data: '{"price":2100000,"stock":4}',
    createdAt: 1_728_000_000_000,
  },
  {
    id: 'a2',
    action: 'order.status',
    entity: 'Order',
    entityId: 'ORD-14023',
    userId: 'u1',
    data: '{"status":"Shipped"}',
    createdAt: 1_727_990_000_000,
  },
];

const OUTBOX: readonly OutboxMessage[] = [
  {
    id: 'o1',
    type: 'email',
    payload: '{"to":"buyer@example.com","template":"order-shipped"}',
    status: 'Pending',
    attempts: 2,
    createdAt: 1_728_000_000_000,
    nextRetryAt: 1_728_000_600_000,
    processedAt: null,
    sentAt: null,
    error: 'SMTP timeout after 30s',
  },
];

const SERVICE = {
  health: () => of({ api: 'live', database: 'ready', media: 'ready', checkedAt: Date.now() }),
  audit: () => of(AUDIT),
  outbox: () => of({ items: OUTBOX, total: 1 }),
  processOutbox: () => of({ processed: 1 }),
};

const meta: Meta<SystemStatus> = {
  title: 'Features/System',
  component: SystemStatus,
  decorators: [
    applicationConfig({
      providers: [
        provideRouter([]),
        { provide: ToastService, useValue: { success: () => undefined } },
        { provide: SystemService, useValue: SERVICE },
      ],
    }),
  ],
  parameters: {
    docs: {
      description: {
        component: [
          'System status (UI-013/UI-014): the API/database/MinIO readiness card, the audit',
          'trail with a text filter, and the outbound queue with its last error and a run-now',
          'action. The outbox retry is the same dispatcher the background worker runs.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<SystemStatus>;

/** A healthy system, two audit rows and one stuck email. */
export const Default: Story = {};

/** First paint: the health cards and both lists are skeletons. */
export const Loading: Story = {
  render: () => ({
    template: '<app-system-status />',
    moduleMetadata: {
      providers: [
        {
          provide: SystemService,
          useValue: { health: () => NEVER, audit: () => NEVER, outbox: () => NEVER },
        },
      ],
    },
  }),
};

/** A degraded database answers `down`, with no audit or queue rows. */
export const Degraded: Story = {
  render: () => ({
    template: '<app-system-status />',
    moduleMetadata: {
      providers: [
        {
          provide: SystemService,
          useValue: {
            health: () =>
              of({ api: 'live', database: 'down', media: 'ready', checkedAt: Date.now() }),
            audit: () => of([]),
            outbox: () => of({ items: [], total: 0 }),
          },
        },
      ],
    },
  }),
};
