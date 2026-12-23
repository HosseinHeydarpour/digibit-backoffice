import { provideRouter } from '@angular/router';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import type { Page } from '@shared/models';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { ContactMessage } from '../models/contact.model';
import { ContactsService } from '../services/contacts.service';

import { ContactsList } from './contacts-list';

const ROWS: readonly ContactMessage[] = [
  {
    id: 'c1',
    trackingCode: 'DB-A1B2C3D4',
    name: 'مریم حسینی',
    email: 'maryam@example.com',
    phone: '09121022222',
    subject: 'پیگیری سفارش',
    body: 'سفارش من چند روز است که در حال پردازش است؛ لطفاً پیگیری کنید.',
    isRead: false,
    readAt: null,
    createdAt: 1_728_000_000_000,
  },
  {
    id: 'c2',
    trackingCode: 'DB-A2B3C4D5',
    name: 'رضا کریمی',
    email: 'reza@example.com',
    phone: '09123334444',
    subject: 'پیشنهاد همکاری',
    body: 'برای فروش محصولات دیجیتال پیشنهادی دارم.',
    isRead: true,
    readAt: 1_728_000_100_000,
    createdAt: 1_727_900_000_000,
  },
];

class StaticContactsService {
  list(): Observable<Page<ContactMessage>> {
    return of({ items: [...ROWS], total: ROWS.length, page: 1, pageSize: 10 });
  }

  unreadCount(): Observable<number> {
    return of(1);
  }
}

class FlakyContactsService {
  private failed = false;

  list(): Observable<Page<ContactMessage>> {
    if (this.failed) return of({ items: [...ROWS], total: ROWS.length, page: 1, pageSize: 10 });

    this.failed = true;

    return throwError(() => new Error('offline'));
  }

  unreadCount(): Observable<number> {
    return of(1);
  }
}

const meta: Meta<ContactsList> = {
  title: 'Features/Contacts',
  component: ContactsList,
  decorators: [
    applicationConfig({
      providers: [
        provideRouter([]),
        { provide: ToastService, useValue: { success: () => undefined } },
        { provide: ConfirmService, useValue: { confirm: async () => true } },
      ],
    }),
  ],
  parameters: {
    docs: {
      description: {
        component: [
          'Contact inbox (UI-009): every message from the public contact form, newest first.',
          'Opening one marks it read on the server; the unread count is a separate request, so it',
          'stays correct even when the visible page was filtered.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<ContactsList>;

/** One unread and one read message. */
export const Default: Story = {
  render: () => ({
    template: '<app-contacts-list />',
    moduleMetadata: {
      providers: [{ provide: ContactsService, useValue: new StaticContactsService() }],
    },
  }),
};

/** First paint: skeleton cards. */
export const Loading: Story = {
  render: () => ({
    template: '<app-contacts-list />',
    moduleMetadata: {
      providers: [
        {
          provide: ContactsService,
          useValue: { list: () => NEVER, unreadCount: () => NEVER },
        },
      ],
    },
  }),
};

/** Nothing received yet. */
export const Empty: Story = {
  render: () => ({
    template: '<app-contacts-list />',
    moduleMetadata: {
      providers: [
        {
          provide: ContactsService,
          useValue: {
            list: () => of({ items: [], total: 0, page: 1, pageSize: 10 }),
            unreadCount: () => of(0),
          },
        },
      ],
    },
  }),
};

/** The fetch rejected; retry answers. */
export const RequestFailed: Story = {
  render: () => ({
    template: '<app-contacts-list />',
    moduleMetadata: {
      providers: [{ provide: ContactsService, useValue: new FlakyContactsService() }],
    },
  }),
};
