/** `GET /system-health` — the three services the panel reports on (UI-014). */
export interface SystemHealth {
  readonly api: string;
  readonly database: string;
  readonly media: string;
  readonly checkedAt: number;
}

/** One row of `GET /audit`. */
export interface AuditEntry {
  readonly id: string;
  readonly action: string;
  readonly entity: string;
  readonly entityId: string | null;
  readonly userId: string | null;
  readonly data: string | null;
  readonly createdAt: number;
}

/** One row of `GET /outbox`; `error` is set by the last failed attempt. */
export interface OutboxMessage {
  readonly id: string;
  readonly type: string;
  readonly payload: string;
  readonly status: string;
  readonly attempts: number;
  readonly createdAt: number;
  readonly nextRetryAt: number | null;
  readonly processedAt: number | null;
  readonly sentAt: number | null;
  readonly error: string | null;
}
