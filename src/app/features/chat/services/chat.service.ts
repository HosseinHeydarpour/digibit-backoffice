import { Injectable, inject } from '@angular/core';
import { ApiService } from '@core/services/api';
import type {
  ChatConversationDetail,
  ChatConversationPage,
  ChatMessage,
  ChatWidgetConfig,
} from '@shared/models/chat.model';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly api = inject(ApiService);

  list(
    query: string,
    unreadOnly: boolean,
    page: number,
    pageSize = 20,
  ): Observable<ChatConversationPage> {
    return this.api.get<ChatConversationPage>('/chat/conversations', {
      query: query.trim() || undefined,
      unread: unreadOnly ? true : undefined,
      page,
      pageSize,
    });
  }

  get(id: string, before?: string, limit = 50): Observable<ChatConversationDetail> {
    return this.api.get<ChatConversationDetail>(`/chat/conversations/${encodeURIComponent(id)}`, {
      before: before || undefined,
      limit,
    });
  }

  send(id: string, body: string): Observable<ChatMessage> {
    return this.api.post<ChatMessage>(`/chat/conversations/${encodeURIComponent(id)}/messages`, {
      body,
    });
  }

  upload(id: string, file: File, caption?: string): Observable<ChatMessage> {
    const body = new FormData();
    body.append('file', file);

    if (caption && caption.trim()) {
      body.append('caption', caption.trim());
    }

    return this.api.post<ChatMessage>(
      `/chat/conversations/${encodeURIComponent(id)}/attachments`,
      body,
    );
  }

  markRead(id: string): Observable<void> {
    return this.api.post<void>(`/chat/conversations/${encodeURIComponent(id)}/read`, {});
  }

  remove(id: string): Observable<void> {
    return this.api.delete<void>(`/chat/conversations/${encodeURIComponent(id)}`);
  }

  removeMany(ids: readonly string[]): Observable<{ deleted: number }> {
    return this.api.post<{ deleted: number }>('/chat/conversations/bulk-delete', { ids });
  }

  removeAll(): Observable<{ deleted: number }> {
    return this.api.delete<{ deleted: number }>('/chat/conversations');
  }

  widgetConfig(): Observable<ChatWidgetConfig> {
    return this.api.get<ChatWidgetConfig>('/chat/widget');
  }

  uploadIcon(file: File): Observable<{ iconUrl: string }> {
    const body = new FormData();
    body.append('file', file);
    return this.api.post<{ iconUrl: string }>('/admin/settings/chat-icon', body);
  }

  removeIcon(): Observable<void> {
    return this.api.delete<void>('/admin/settings/chat-icon');
  }

  updatePrompt(promptText: string): Observable<{ promptText: string | null }> {
    return this.api.put<{ promptText: string | null }>('/admin/settings/chat-prompt', {
      promptText: promptText.trim() || null,
    });
  }
}
