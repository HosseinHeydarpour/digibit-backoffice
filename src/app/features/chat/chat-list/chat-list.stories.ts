import { signal } from '@angular/core';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { ChatRealtime } from '@core/services/chat-realtime';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import type { ChatConversationListItem, ChatMessage } from '@shared/models/chat.model';
import { applicationConfig, type Meta, type StoryObj } from '@storybook/angular';
import { BehaviorSubject, NEVER, of, throwError } from 'rxjs';

import { ChatService } from '../services/chat.service';

import { ChatList } from './chat-list';

const ROWS: ChatConversationListItem[] = [
  {
    id: 'c1',
    customerId: null,
    customerName: 'مریم احمدی',
    customerPhone: null,
    isGuest: true,
    lastMessagePreview: 'سلام، این محصول موجوده؟',
    lastMessageAt: '2026-12-17T10:15:00Z',
    hasUnreadByAdmin: true,
    createdAt: '2026-12-17T10:00:00Z',
  },
  {
    id: 'c2',
    customerId: 'u2',
    customerName: 'علی رضایی',
    customerPhone: '09121234567',
    isGuest: false,
    lastMessagePreview: '[تصویر]',
    lastMessageAt: '2026-12-17T09:40:00Z',
    hasUnreadByAdmin: false,
    createdAt: '2026-12-16T18:00:00Z',
  },
];

class ChatServiceStub {
  items: ChatConversationListItem[] = ROWS;
  total = ROWS.length;
  fail = false;
  hang = false;

  list() {
    if (this.hang) {
      return NEVER;
    }

    return this.fail
      ? throwError(() => new Error('offline'))
      : of({ items: [...this.items], total: this.total, page: 1, pageSize: 20 });
  }

  widgetConfig() {
    return of({
      isOnline: true,
      iconUrl: '/media/chat-icon.webp',
      promptText: 'سلام! سوالی دارید؟ همین‌جا پیام بدهید',
    });
  }

  updatePrompt(promptText: string) {
    return of({ promptText: promptText.trim() || null });
  }

  uploadIcon() {
    return of({ iconUrl: '/media/chat-icon.webp' });
  }

  removeIcon() {
    return of(undefined);
  }

  remove() {
    return of(undefined);
  }

  removeMany() {
    return of({ deleted: 1 });
  }

  removeAll() {
    return of({ deleted: 2 });
  }
}

class RealtimeStub {
  readonly unread = signal(2);
  readonly selfOnline = signal(true);
  readonly storefrontOnline = signal(true);
  readonly presencePending = signal(false);
  readonly conversationsVersion = signal(0);
  readonly lastMessage = signal<ChatMessage | null>(null);
  refreshUnread = () => undefined;
  refreshPresence = () => undefined;
  setPresence = () => undefined;
  bumpConversations = () => undefined;
}

function queryRoute(params: Record<string, string>) {
  const query = new BehaviorSubject(convertToParamMap(params));

  return {
    queryParamMap: query.asObservable(),
    snapshot: { queryParamMap: query.value },
  };
}

const meta: Meta<ChatList> = {
  title: 'Features/Chat/Inbox',
  component: ChatList,
  tags: ['autodocs'],
  decorators: [
    applicationConfig({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        { provide: ChatRealtime, useValue: new RealtimeStub() },
        { provide: ToastService, useValue: { success: () => undefined, error: () => undefined } },
        { provide: ConfirmService, useValue: { confirm: async () => true } },
      ],
    }),
  ],
  parameters: {
    docs: {
      description: {
        component: [
          'The live chat inbox: online/offline toggle, search, unread filter, URL-backed paging,',
          'single/bulk/all conversation deletion and the widget settings dialog for the teaser',
          'prompt text and launcher icon. Rows show guest/customer identity and the last message.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<ChatList>;

export const Default: Story = {
  render: () => ({
    template: '<app-chat-list />',
    moduleMetadata: {
      providers: [
        { provide: ChatService, useValue: new ChatServiceStub() },
        { provide: ActivatedRoute, useValue: queryRoute({}) },
      ],
    },
  }),
};

export const Loading: Story = {
  render: () => {
    const service = new ChatServiceStub();
    service.hang = true;

    return {
      template: '<app-chat-list />',
      moduleMetadata: {
        providers: [
          { provide: ChatService, useValue: service },
          { provide: ActivatedRoute, useValue: queryRoute({}) },
        ],
      },
    };
  },
};

export const Empty: Story = {
  render: () => {
    const service = new ChatServiceStub();
    service.items = [];
    service.total = 0;

    return {
      template: '<app-chat-list />',
      moduleMetadata: {
        providers: [
          { provide: ChatService, useValue: service },
          { provide: ActivatedRoute, useValue: queryRoute({}) },
        ],
      },
    };
  },
};

export const FilteredEmpty: Story = {
  render: () => {
    const service = new ChatServiceStub();
    service.items = [];
    service.total = 0;

    return {
      template: '<app-chat-list />',
      moduleMetadata: {
        providers: [
          { provide: ChatService, useValue: service },
          { provide: ActivatedRoute, useValue: queryRoute({ q: 'ناموجود', unread: '1' }) },
        ],
      },
    };
  },
};

export const ErrorState: Story = {
  render: () => {
    const service = new ChatServiceStub();
    service.fail = true;

    return {
      template: '<app-chat-list />',
      moduleMetadata: {
        providers: [
          { provide: ChatService, useValue: service },
          { provide: ActivatedRoute, useValue: queryRoute({}) },
        ],
      },
    };
  },
};
