import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import type { ChatConversationDetail, ChatMessage } from '@shared/models/chat.model';

import { ChatService } from './chat.service';

const MESSAGE: ChatMessage = {
  id: 'm1',
  conversationId: 'c1',
  sender: 'customer',
  senderName: 'مهمان',
  body: 'سلام',
  createdAt: '2026-12-17T10:00:00Z',
  attachment: null,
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
  nextBefore: null,
};

describe('ChatService', () => {
  let service: ChatService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ChatService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists conversations with trimmed search, unread flag and paging', () => {
    let page: unknown;
    service.list('  مریم  ', true, 2).subscribe((answer) => (page = answer));

    const request = http.expectOne(
      (req) =>
        req.url === `${environment.API_BASE_URL}/chat/conversations` &&
        req.params.get('query') === 'مریم' &&
        req.params.get('unread') === 'true' &&
        req.params.get('page') === '2' &&
        req.params.get('pageSize') === '20',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ items: [], total: 0, page: 2, pageSize: 20 });
    expect(page).toEqual({ items: [], total: 0, page: 2, pageSize: 20 });
  });

  it('omits empty list filters', () => {
    service.list('   ', false, 1).subscribe();

    const request = http.expectOne(
      (req) =>
        req.url === `${environment.API_BASE_URL}/chat/conversations` &&
        !req.params.has('query') &&
        !req.params.has('unread') &&
        req.params.get('page') === '1',
    );
    request.flush({ items: [], total: 0, page: 1, pageSize: 20 });
  });

  it('loads one conversation with an optional older-message cursor', () => {
    let detail: unknown;
    service.get('c1', 'm1', 50).subscribe((answer) => (detail = answer));

    const request = http.expectOne(
      (req) =>
        req.url === `${environment.API_BASE_URL}/chat/conversations/c1` &&
        req.params.get('before') === 'm1' &&
        req.params.get('limit') === '50',
    );
    request.flush(DETAIL);
    expect(detail).toEqual(DETAIL);
  });

  it('sends a reply and marks a conversation read', () => {
    service.send('c1', 'پاسخ').subscribe();
    const send = http.expectOne(`${environment.API_BASE_URL}/chat/conversations/c1/messages`);
    expect(send.request.method).toBe('POST');
    expect(send.request.body).toEqual({ body: 'پاسخ' });
    send.flush(MESSAGE);

    service.markRead('c1').subscribe();
    const read = http.expectOne(`${environment.API_BASE_URL}/chat/conversations/c1/read`);
    expect(read.request.method).toBe('POST');
    read.flush(null);
  });

  it('uploads an attachment with its optional caption', () => {
    const file = new File(['x'], 'photo.png', { type: 'image/png' });
    service.upload('c1', file, '  عکس  ').subscribe();

    const request = http.expectOne(`${environment.API_BASE_URL}/chat/conversations/c1/attachments`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body instanceof FormData).toBe(true);
    expect((request.request.body as FormData).get('file')).toBeInstanceOf(File);
    expect((request.request.body as FormData).get('caption')).toBe('عکس');
    request.flush(MESSAGE);
  });

  it('deletes one conversation, selected conversations and all conversations', () => {
    service.remove('c1').subscribe();
    const single = http.expectOne(`${environment.API_BASE_URL}/chat/conversations/c1`);
    expect(single.request.method).toBe('DELETE');
    single.flush(null);

    let bulkAnswer: { deleted: number } | undefined;
    service.removeMany(['c1', 'c2']).subscribe((answer) => (bulkAnswer = answer));
    const bulk = http.expectOne(`${environment.API_BASE_URL}/chat/conversations/bulk-delete`);
    expect(bulk.request.method).toBe('POST');
    expect(bulk.request.body).toEqual({ ids: ['c1', 'c2'] });
    bulk.flush({ deleted: 2 });
    expect(bulkAnswer).toEqual({ deleted: 2 });

    let allAnswer: { deleted: number } | undefined;
    service.removeAll().subscribe((answer) => (allAnswer = answer));
    const all = http.expectOne(`${environment.API_BASE_URL}/chat/conversations`);
    expect(all.request.method).toBe('DELETE');
    all.flush({ deleted: 3 });
    expect(allAnswer).toEqual({ deleted: 3 });
  });

  it('reads widget config, updates the prompt and manages the icon', () => {
    service.widgetConfig().subscribe();
    const config = http.expectOne(`${environment.API_BASE_URL}/chat/widget`);
    expect(config.request.method).toBe('GET');
    config.flush({ isOnline: true, iconUrl: null, promptText: null });

    service.updatePrompt('  سلام! پیام بدهید  ').subscribe();
    const prompt = http.expectOne(`${environment.API_BASE_URL}/admin/settings/chat-prompt`);
    expect(prompt.request.method).toBe('PUT');
    expect(prompt.request.body).toEqual({ promptText: 'سلام! پیام بدهید' });
    prompt.flush({ promptText: 'سلام! پیام بدهید' });

    service.updatePrompt('   ').subscribe();
    const clear = http.expectOne(`${environment.API_BASE_URL}/admin/settings/chat-prompt`);
    expect(clear.request.method).toBe('PUT');
    expect(clear.request.body).toEqual({ promptText: null });
    clear.flush({ promptText: null });

    const file = new File(['x'], 'icon.png', { type: 'image/png' });
    service.uploadIcon(file).subscribe();
    const upload = http.expectOne(`${environment.API_BASE_URL}/admin/settings/chat-icon`);
    expect(upload.request.method).toBe('POST');
    expect(upload.request.body instanceof FormData).toBe(true);
    upload.flush({ iconUrl: '/media/icon.webp' });

    service.removeIcon().subscribe();
    const remove = http.expectOne(`${environment.API_BASE_URL}/admin/settings/chat-icon`);
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null);
  });
});
