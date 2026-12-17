import { signal } from '@angular/core';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { ChatRealtime } from '@core/services/chat-realtime';
import type { ChatConversationDetail, ChatMessage } from '@shared/models/chat.model';
import { applicationConfig, type Meta, type StoryObj } from '@storybook/angular';
import { BehaviorSubject, of } from 'rxjs';

import { ChatService } from '../services/chat.service';

import { ChatThread } from './chat-thread';

const MESSAGES: ChatMessage[] = [
  {
    id: 'm1',
    conversationId: 'c1',
    sender: 'customer',
    senderName: 'مهمان',
    body: 'سلام، این مدل رنگی که فرستادم موجوده؟',
    createdAt: '2026-12-17T10:00:00Z',
    attachment: null,
  },
  {
    id: 'm2',
    conversationId: 'c1',
    sender: 'customer',
    senderName: 'مهمان',
    body: 'عکس محصول',
    createdAt: '2026-12-17T10:01:00Z',
    attachment: {
      id: 'a1',
      fileName: 'product.png',
      contentType: 'image/webp',
      size: 48_000,
      kind: 'image',
      width: 800,
      height: 800,
      url: '/assets/images/product/mobile-1.png',
    },
  },
  {
    id: 'm3',
    conversationId: 'c1',
    sender: 'admin',
    senderName: 'پشتیبانی دیجی‌بیت',
    body: 'سلام! بله موجود است، همین الان برایتان ثبت می‌کنم.',
    createdAt: '2026-12-17T10:05:00Z',
    attachment: null,
  },
];

const DETAIL: ChatConversationDetail = {
  conversation: {
    id: 'c1',
    customerId: null,
    hasUnreadByAdmin: true,
    createdAt: '2026-12-17T09:55:00Z',
    lastMessageAt: '2026-12-17T10:05:00Z',
  },
  customer: null,
  messages: MESSAGES,
  nextBefore: 'm1',
};

class ChatServiceStub {
  get() {
    return of({ ...DETAIL, messages: [], nextBefore: null });
  }

  send(_id: string, body: string) {
    return of({
      ...MESSAGES[2],
      id: 'm-new',
      body,
    });
  }

  upload(_id: string, _file: File, caption?: string) {
    return of({ ...MESSAGES[2], id: 'm-file', body: caption ?? '' });
  }

  markRead() {
    return of(undefined);
  }
}

class RealtimeStub {
  readonly unread = signal(1);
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

const route = {
  paramMap: new BehaviorSubject(convertToParamMap({ id: 'c1' })).asObservable(),
  snapshot: { paramMap: convertToParamMap({ id: 'c1' }) },
};

const meta: Meta<ChatThread> = {
  title: 'Features/Chat/Thread',
  component: ChatThread,
  tags: ['autodocs'],
  decorators: [
    applicationConfig({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        { provide: ChatRealtime, useValue: new RealtimeStub() },
      ],
    }),
  ],
  parameters: {
    docs: {
      description: {
        component: [
          'One live chat conversation: customer/agent bubbles with attachments, older-message paging,',
          'read marking and a composer that accepts text and one file.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<ChatThread>;

export const Default: Story = {
  render: () => ({
    template: '<app-chat-thread [detailResult]="detailResult" />',
    props: { detailResult: { detail: DETAIL } },
    moduleMetadata: {
      providers: [
        { provide: ChatService, useValue: new ChatServiceStub() },
        { provide: ActivatedRoute, useValue: route },
      ],
    },
  }),
};

export const Empty: Story = {
  render: () => ({
    template: '<app-chat-thread [detailResult]="detailResult" />',
    props: {
      detailResult: {
        detail: {
          ...DETAIL,
          messages: [],
          nextBefore: null,
        },
      },
    },
    moduleMetadata: {
      providers: [
        { provide: ChatService, useValue: new ChatServiceStub() },
        { provide: ActivatedRoute, useValue: route },
      ],
    },
  }),
};

export const Loading: Story = {
  render: () => ({
    template: '<app-chat-thread [detailResult]="detailResult" />',
    props: { detailResult: null },
    moduleMetadata: {
      providers: [
        { provide: ChatService, useValue: new ChatServiceStub() },
        { provide: ActivatedRoute, useValue: route },
      ],
    },
  }),
};

export const ErrorState: Story = {
  render: () => ({
    template: '<app-chat-thread [detailResult]="detailResult" />',
    props: { detailResult: { error: 'بارگذاری گفتگو ناموفق بود.' } },
    moduleMetadata: {
      providers: [
        { provide: ChatService, useValue: new ChatServiceStub() },
        { provide: ActivatedRoute, useValue: route },
      ],
    },
  }),
};
