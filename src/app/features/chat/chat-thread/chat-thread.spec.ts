import { signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { ChatRealtime } from '@core/services/chat-realtime';
import type { ChatConversationDetail, ChatMessage } from '@shared/models/chat.model';
import { BehaviorSubject, of } from 'rxjs';

import { ChatService } from '../services/chat.service';

import { ChatThread } from './chat-thread';
import { CHAT_THREAD_ERROR } from './chat-thread.resolver';

const MESSAGE: ChatMessage = {
  id: 'm2',
  conversationId: 'c1',
  sender: 'customer',
  senderName: 'مهمان',
  body: 'سلام از سایت',
  createdAt: '2026-12-17T10:00:00Z',
  attachment: null,
};

const OLDER: ChatMessage = {
  ...MESSAGE,
  id: 'm1',
  body: 'پیام قدیمی‌تر',
  createdAt: '2026-12-17T09:00:00Z',
};

const DETAIL: ChatConversationDetail = {
  conversation: {
    id: 'c1',
    customerId: null,
    hasUnreadByAdmin: true,
    createdAt: '2026-12-17T09:00:00Z',
    lastMessageAt: '2026-12-17T10:00:00Z',
  },
  customer: null,
  messages: [MESSAGE],
  nextBefore: 'm1',
};

class ChatServiceStub {
  markRead = vi.fn(() => of(undefined));

  get = vi.fn(() => of({ ...DETAIL, messages: [OLDER], nextBefore: null }));

  send = vi.fn((_id: string, body: string) =>
    of({ ...MESSAGE, id: 'm3', sender: 'admin' as const, senderName: 'پشتیبانی', body }),
  );

  upload = vi.fn((_id: string, _file: File, caption?: string) =>
    of({
      ...MESSAGE,
      id: 'm4',
      sender: 'admin' as const,
      senderName: 'پشتیبانی',
      body: caption ?? '',
    }),
  );
}

class RealtimeStub {
  readonly unread = signal(0);
  readonly selfOnline = signal(false);
  readonly storefrontOnline = signal(false);
  readonly presencePending = signal(false);
  readonly conversationsVersion = signal(0);
  readonly lastMessage = signal<ChatMessage | null>(null);
  refreshUnread = vi.fn();
  refreshPresence = vi.fn();
  setPresence = vi.fn();
  bumpConversations = vi.fn();
}

async function settle(fixture: ComponentFixture<ChatThread>): Promise<void> {
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('ChatThread', () => {
  let fixture: ComponentFixture<ChatThread>;
  let component: ChatThread;
  let service: ChatServiceStub;
  let realtime: RealtimeStub;
  let navigateByUrl: ReturnType<typeof vi.fn>;
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  beforeEach(async () => {
    service = new ChatServiceStub();
    realtime = new RealtimeStub();
    navigateByUrl = vi.fn().mockResolvedValue(true);
    params = new BehaviorSubject(convertToParamMap({ id: 'c1' }));

    await TestBed.configureTestingModule({
      imports: [ChatThread],
      providers: [
        { provide: ChatService, useValue: service },
        { provide: ChatRealtime, useValue: realtime },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: params.asObservable(), snapshot: { paramMap: params.value } },
        },
        { provide: Router, useValue: { navigateByUrl, url: '/chat/c1' } },
      ],
    }).compileComponents();
  });

  async function mount(result: unknown = { detail: DETAIL }): Promise<void> {
    fixture = TestBed.createComponent(ChatThread);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('detailResult', result);
    await settle(fixture);
  }

  it('renders the resolved conversation and marks it read', async () => {
    await mount();

    expect(fixture.nativeElement.textContent).toContain('سلام از سایت');
    expect(fixture.nativeElement.textContent).toContain('مهمان');
    expect(service.markRead).toHaveBeenCalledWith('c1');
    expect(realtime.refreshUnread).toHaveBeenCalled();
  });

  it('shows the resolver error and retries the same URL through the router', async () => {
    await mount({ error: CHAT_THREAD_ERROR });

    expect(fixture.nativeElement.textContent).toContain(CHAT_THREAD_ERROR);
    const retry = fixture.nativeElement.querySelector(
      'app-error-state button',
    ) as HTMLButtonElement;
    retry.click();
    await settle(fixture);

    expect(navigateByUrl).toHaveBeenCalledWith('/chat/c1', { onSameUrlNavigation: 'reload' });
  });

  it('appends a live message for the open conversation and marks it read', async () => {
    await mount();
    service.markRead.mockClear();

    realtime.lastMessage.set({
      ...MESSAGE,
      id: 'live-1',
      sender: 'customer',
      body: 'پیام زنده',
    });
    await settle(fixture);

    expect(fixture.nativeElement.textContent).toContain('پیام زنده');
    expect(service.markRead).toHaveBeenCalledWith('c1');
  });

  it('sends a text reply and clears the draft', async () => {
    await mount();
    component.onDraftChange('پاسخ پشتیبانی');
    component.send();
    await settle(fixture);

    expect(service.send).toHaveBeenCalledWith('c1', 'پاسخ پشتیبانی');
    expect(component.draft()).toBe('');
    expect(fixture.nativeElement.textContent).toContain('پاسخ پشتیبانی');
  });

  it('validates attachment type and uploads a valid file with its caption', async () => {
    await mount();
    const bad = new File(['x'], 'virus.exe', { type: 'application/octet-stream' });
    component.onFileSelected({ target: { files: [bad], value: '' } } as unknown as Event);
    expect(component.selectedFile()).toBeNull();
    expect(component.sendError()).toBe('این نوع فایل مجاز نیست.');

    const image = new File(['x'], 'photo.png', { type: 'image/png' });
    component.onFileSelected({ target: { files: [image], value: '' } } as unknown as Event);
    expect(component.selectedFileName()).toBe('photo.png');
    component.onDraftChange('عکس محصول');
    component.send();
    await settle(fixture);

    expect(service.upload).toHaveBeenCalledWith('c1', image, 'عکس محصول');
  });

  it('loads older messages and updates the cursor', async () => {
    await mount();
    component.loadOlder();
    await settle(fixture);

    expect(service.get).toHaveBeenCalledWith('c1', 'm1');
    expect(component.nextBefore()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('پیام قدیمی‌تر');
  });
});
