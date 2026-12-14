import { Injectable, inject } from '@angular/core';
import { ApiService } from '@core/services/api';
import type { Page } from '@shared/models';
import { Observable, map } from 'rxjs';

import type { ContactMessage, ContactQuery } from '../models/contact.model';

const CONTACTS_PATH = '/contact-messages';

interface RawContactMessage extends Omit<ContactMessage, 'readAt' | 'createdAt'> {
  readonly readAt: string | number | null;
  readonly createdAt: string | number;
}

interface RawContactPage {
  readonly items: readonly RawContactMessage[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
}

function millis(value: string | number | null): number | null {
  if (value === null || value === '') return null;

  return typeof value === 'number' ? value : Date.parse(value) || 0;
}

function mapMessage(raw: RawContactMessage): ContactMessage {
  return {
    ...raw,
    readAt: millis(raw.readAt),
    createdAt: millis(raw.createdAt) ?? 0,
  };
}

/**
 * Contact inbox (UI-009).
 *
 * The backend answers `{ items, total, page, pageSize }` (not the shared
 * envelope), so the page is mapped here. `contact-messages` is gated on
 * `contacts.manage`, the same grant the catalog has always listed.
 */
@Injectable({ providedIn: 'root' })
export class ContactsService {
  private readonly api = inject(ApiService);

  list(query: ContactQuery = {}): Observable<Page<ContactMessage>> {
    return this.api
      .get<RawContactPage>(CONTACTS_PATH, {
        unreadOnly: query.unreadOnly ? true : undefined,
        query: query.query?.trim(),
        page: query.page,
        pageSize: query.pageSize,
      })
      .pipe(
        map((page) => ({
          items: page.items.map(mapMessage),
          total: page.total,
          page: page.page,
          pageSize: page.pageSize,
        })),
      );
  }

  unreadCount(): Observable<number> {
    return this.api
      .get<{ count: number }>(`${CONTACTS_PATH}/unread-count`)
      .pipe(map((answer) => answer.count));
  }

  setRead(id: string, isRead: boolean): Observable<unknown> {
    return this.api.patch<unknown>(`${CONTACTS_PATH}/${encodeURIComponent(id)}/read`, { isRead });
  }

  remove(id: string): Observable<void> {
    return this.api
      .delete<unknown>(`${CONTACTS_PATH}/${encodeURIComponent(id)}`)
      .pipe(map(() => undefined));
  }
}
