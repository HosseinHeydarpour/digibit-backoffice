import { signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import type { ParamMap } from '@angular/router';
import { ChatRealtime } from '@core/services/chat-realtime';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import type { ChatConversationListItem, ChatMessage } from '@shared/models/chat.model';
import { BehaviorSubject, of } from 'rxjs';

import { ChatService } from '../services/chat.service';

import { ChatList } from './chat-list';

const ITEM: ChatConversationListItem = {
  id: 'c1',
  customerId: null,
  customerName: 'مریم تست',
  customerPhone: null,
  isGuest: true,
  lastMessagePreview: 'سلام',
  lastMessageAt: '2026-12-17T10:00:00Z',
  hasUnreadByAdmin: true,
  createdAt: '2026-12-17T09:00:00Z',
};

class ChatServiceStub {
  queries: [string, boolean, number, number][] = [];

  items: ChatConversationListItem[] = [ITEM];

  total = 1;

  widgetConfig = vi.fn(() =>
    of({ isOnline: false, iconUrl: '/media/icon.webp', promptText: 'سلام! پیام بدهید' }),
  );

  updatePrompt = vi.fn((promptText: string) => of({ promptText: promptText.trim() || null }));

  uploadIcon = vi.fn(() => of({ iconUrl: '/media/new.webp' }));

  removeIcon = vi.fn(() => of(undefined));

  remove = vi.fn((id: string) => {
    this.items = this.items.filter((item) => item.id !== id);
    this.total = this.items.length;
    return of(undefined);
  });

  removeMany = vi.fn((ids: readonly string[]) => {
    this.items = this.items.filter((item) => !ids.includes(item.id));
    this.total = this.items.length;
    return of({ deleted: ids.length });
  });

  removeAll = vi.fn(() => {
    const deleted = this.total;
    this.items = [];
    this.total = 0;
    return of({ deleted });
  });

  list(query: string, unreadOnly: boolean, page: number, pageSize: number) {
    this.queries.push([query, unreadOnly, page, pageSize]);

    return of({
      items: [...this.items],
      total: this.total,
      page,
      pageSize,
    });
  }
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

async function settle(fixture: ComponentFixture<ChatList>): Promise<void> {
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('ChatList', () => {
  let fixture: ComponentFixture<ChatList>;
  let component: ChatList;
  let service: ChatServiceStub;
  let realtime: RealtimeStub;
  let confirm: { confirm: ReturnType<typeof vi.fn> };
  let toast: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };
  let queryParams: BehaviorSubject<ParamMap>;
  let navigate: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    service = new ChatServiceStub();
    realtime = new RealtimeStub();
    confirm = { confirm: vi.fn().mockResolvedValue(true) };
    toast = { success: vi.fn(), error: vi.fn() };
    queryParams = new BehaviorSubject<ParamMap>(convertToParamMap({}));

    await TestBed.configureTestingModule({
      imports: [ChatList],
      providers: [
        provideRouter([]),
        { provide: ChatService, useValue: service },
        { provide: ChatRealtime, useValue: realtime },
        { provide: ConfirmService, useValue: confirm },
        { provide: ToastService, useValue: toast },
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: queryParams.asObservable(),
            snapshot: { queryParamMap: queryParams.value },
          },
        },
      ],
    }).compileComponents();

    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  async function mount(): Promise<void> {
    fixture = TestBed.createComponent(ChatList);
    component = fixture.componentInstance;
    await settle(fixture);
  }

  it('reads query, unread and page from the URL and loads once', async () => {
    queryParams.next(convertToParamMap({ q: 'مریم', unread: '1', page: '2' }));
    await mount();

    expect(service.queries).toEqual([['مریم', true, 2, 20]]);
    expect(fixture.nativeElement.textContent).toContain('مریم تست');
    expect(component.searchText).toBe('مریم');
  });

  it('debounces search into the URL and resets the page', async () => {
    await mount();
    vi.useFakeTimers();

    try {
      component.onSearch('  علی  ');
      vi.advanceTimersByTime(300);

      expect(navigate).toHaveBeenCalledWith(
        [],
        expect.objectContaining({
          queryParams: { q: 'علی', unread: null, page: null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        }),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('writes the unread filter and page number to the URL', async () => {
    await mount();

    component.setUnread(true);
    expect(navigate).toHaveBeenLastCalledWith(
      [],
      expect.objectContaining({
        queryParams: { q: null, unread: '1', page: null },
      }),
    );

    queryParams.next(convertToParamMap({ unread: '1' }));
    await settle(fixture);
    service.total = 45;
    queryParams.next(convertToParamMap({ unread: '1' }));
    await settle(fixture);
    component.total.set(45);
    component.goToPage(2);

    expect(navigate).toHaveBeenLastCalledWith(
      [],
      expect.objectContaining({
        queryParams: { q: null, unread: '1', page: '2' },
      }),
    );
  });

  it('shows a filtered empty state with a clear button', async () => {
    queryParams.next(convertToParamMap({ q: 'هیچ‌کس', unread: '1' }));
    service.items = [];
    await mount();

    expect(fixture.nativeElement.textContent).toContain('گفتگویی با این فیلتر پیدا نشد');
    const clear = fixture.nativeElement.querySelector(
      'app-empty-state button',
    ) as HTMLButtonElement;
    expect(clear).toBeTruthy();
    clear.click();
    await settle(fixture);

    expect(component.searchText).toBe('');
    expect(navigate).toHaveBeenLastCalledWith(
      [],
      expect.objectContaining({
        queryParams: { q: null, unread: null, page: null },
      }),
    );
  });

  it('closes the settings dialog and returns focus to its trigger', async () => {
    await mount();
    const trigger = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.includes('تنظیمات ویجت'))!;
    trigger.focus();
    component.openSettings();
    await settle(fixture);

    expect(component.settingsOpen()).toBe(true);
    expect(service.widgetConfig).toHaveBeenCalled();

    component.onSettingsVisibility(false);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(component.settingsOpen()).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  it('loads, saves and resets the widget prompt text', async () => {
    await mount();
    component.openSettings();
    await settle(fixture);
    expect(component.promptText()).toBe('سلام! پیام بدهید');
    expect(component.promptDraft()).toBe('سلام! پیام بدهید');
    expect(component.promptDirty()).toBe(false);

    component.onPromptChange('  سلام! سوال دارید؟  ');
    expect(component.promptDirty()).toBe(true);
    component.savePrompt();
    expect(service.updatePrompt).toHaveBeenCalledWith('سلام! سوال دارید؟');
    await settle(fixture);
    expect(component.promptText()).toBe('سلام! سوال دارید؟');
    expect(component.promptDraft()).toBe('سلام! سوال دارید؟');
    expect(component.promptSaving()).toBe(false);
    expect(toast.success).toHaveBeenLastCalledWith('متن پیام چت ذخیره شد.');

    component.resetPrompt();
    expect(service.updatePrompt).toHaveBeenLastCalledWith('');
    await settle(fixture);
    expect(component.promptText()).toBeNull();
    expect(component.promptDraft()).toBe('');
    expect(toast.success).toHaveBeenLastCalledWith('پیام پیش‌فرض چت برگشت.');
  });

  it('selects visible conversations and deletes the selected batch after confirmation', async () => {
    service.items = [
      ITEM,
      {
        ...ITEM,
        id: 'c2',
        customerName: 'علی رضایی',
        isGuest: false,
      },
    ];
    service.total = 2;
    await mount();

    component.toggleSelected('c1', true);
    expect(component.selectedCount()).toBe(1);
    expect(component.allVisibleSelected()).toBe(false);
    component.toggleSelectAll(true);
    expect(component.allVisibleSelected()).toBe(true);
    expect(component.selectedCount()).toBe(2);

    confirm.confirm.mockResolvedValueOnce(false);
    await component.deleteSelected();
    expect(service.removeMany).not.toHaveBeenCalled();

    confirm.confirm.mockResolvedValueOnce(true);
    await component.deleteSelected();
    await settle(fixture);

    expect(confirm.confirm).toHaveBeenLastCalledWith(
      expect.objectContaining({ acceptLabel: 'حذف انتخاب‌شده‌ها', danger: true }),
    );
    expect(service.removeMany).toHaveBeenCalledWith(['c1', 'c2']);
    expect(component.selectedCount()).toBe(0);
    expect(toast.success).toHaveBeenLastCalledWith('گفتگوهای انتخاب‌شده حذف شدند.');
    expect(realtime.refreshUnread).toHaveBeenCalled();
  });

  it('deletes one conversation and all conversations after confirmation', async () => {
    await mount();

    confirm.confirm.mockResolvedValueOnce(false);
    await component.deleteOne(ITEM);
    expect(service.remove).not.toHaveBeenCalled();

    confirm.confirm.mockResolvedValueOnce(true);
    await component.deleteOne(ITEM);
    await settle(fixture);
    expect(service.remove).toHaveBeenCalledWith('c1');
    expect(toast.success).toHaveBeenLastCalledWith('گفتگو حذف شد.');

    service.items = [ITEM];
    service.total = 1;
    await settle(fixture);
    confirm.confirm.mockResolvedValueOnce(true);
    await component.deleteAll();
    await settle(fixture);
    expect(service.removeAll).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenLastCalledWith('همهٔ گفتگوها حذف شدند.');
  });

  it('asks for confirmation before removing the custom icon', async () => {
    await mount();
    component.openSettings();
    await settle(fixture);
    expect(component.iconUrl()).toBe('/media/icon.webp');

    confirm.confirm.mockResolvedValueOnce(false);
    await component.removeIcon();
    expect(service.removeIcon).not.toHaveBeenCalled();

    confirm.confirm.mockResolvedValueOnce(true);
    await component.removeIcon();
    expect(service.removeIcon).toHaveBeenCalledTimes(1);
    expect(component.iconUrl()).toBeNull();
    expect(toast.success).toHaveBeenCalled();
  });
});
