import { Injectable, inject } from '@angular/core';
import { ApiService } from '@core/services/api';
import { Observable, map } from 'rxjs';

import type { AuditEntry, OutboxMessage, SystemHealth } from '../models/system.model';

function millis(value: string | number | null): number | null {
  if (value === null || value === '') return null;

  return typeof value === 'number' ? value : Date.parse(value) || 0;
}

/**
 * System observability (UI-013, UI-014): the audit trail, the outbound queue and
 * the service readiness card. All three are gated on `admins.manage` by the API.
 */
@Injectable({ providedIn: 'root' })
export class SystemService {
  private readonly api = inject(ApiService);

  health(): Observable<SystemHealth> {
    return this.api
      .get<Omit<SystemHealth, 'checkedAt'> & { checkedAt: string | number }>('/system-health')
      .pipe(map((row) => ({ ...row, checkedAt: millis(row.checkedAt) ?? 0 })));
  }

  audit(): Observable<readonly AuditEntry[]> {
    type Raw = Omit<AuditEntry, 'createdAt'> & { createdAt: string | number };

    return this.api.get<{ items: Raw[] }>('/audit').pipe(
      map((answer) =>
        answer.items.map((row) => ({
          ...row,
          createdAt: millis(row.createdAt) ?? 0,
        })),
      ),
    );
  }

  outbox(processed: boolean): Observable<{ items: readonly OutboxMessage[]; total: number }> {
    type Raw = Omit<OutboxMessage, 'createdAt' | 'nextRetryAt' | 'processedAt' | 'sentAt'> & {
      createdAt: string | number;
      nextRetryAt: string | number | null;
      processedAt: string | number | null;
      sentAt: string | number | null;
    };

    return this.api.get<{ items: Raw[]; total: number }>('/outbox', { processed }).pipe(
      map((answer) => ({
        total: answer.total,
        items: answer.items.map((row) => ({
          ...row,
          createdAt: millis(row.createdAt) ?? 0,
          nextRetryAt: millis(row.nextRetryAt),
          processedAt: millis(row.processedAt),
          sentAt: millis(row.sentAt),
        })),
      })),
    );
  }

  processOutbox(): Observable<{ processed: number }> {
    return this.api.post<{ processed: number }>('/outbox/process', {});
  }
}
