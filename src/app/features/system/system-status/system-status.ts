import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ToastService } from '@core/services/toast';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { LoadingDirective } from '@shared/directives/loading.directive';
import { PersianDatePipe } from '@shared/pipes/persian-date.pipe';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Tag } from 'primeng/tag';
import { ToggleSwitch } from 'primeng/toggleswitch';

import type { AuditEntry, OutboxMessage, SystemHealth } from '../models/system.model';
import { SystemService } from '../services/system.service';

/**
 * System status — `/system` (UI-013, UI-014).
 *
 * One page, three questions the operator actually asks: is the API/database/media
 * alive, who changed what, and which outbound mail/SMS is stuck. The outbox's
 * "retry" runs the same dispatcher the background worker runs; it is not a
 * per-row button because a row's retry time is owned by the server.
 */
@Component({
  selector: 'app-system-status',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    PageHeader,
    ErrorState,
    LoadingDirective,
    PersianDatePipe,
    PersianDigitsPipe,
    ButtonDirective,
    InputText,
    Tag,
    ToggleSwitch,
  ],
  templateUrl: './system-status.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SystemStatus {
  private readonly system = inject(SystemService);

  private readonly toast = inject(ToastService);

  private readonly destroyRef = inject(DestroyRef);

  readonly health = signal<SystemHealth | null>(null);

  readonly healthError = signal(false);

  readonly audit = signal<readonly AuditEntry[] | null>(null);

  readonly auditError = signal(false);

  readonly outbox = signal<readonly OutboxMessage[] | null>(null);

  readonly outboxError = signal(false);

  readonly outboxTotal = signal(0);

  readonly processed = signal(false);

  readonly processing = signal(false);

  readonly auditQuery = new FormControl('', { nonNullable: true });

  /** The control is not a signal; the computed needs an observable mirror to react. */
  private readonly auditQueryValue = toSignal(this.auditQuery.valueChanges, {
    initialValue: '',
  });

  readonly filteredAudit = computed<readonly AuditEntry[]>(() => {
    const needle = this.auditQueryValue().trim().toLowerCase();
    const rows = this.audit() ?? [];

    if (needle === '') {
      return rows;
    }

    return rows.filter((row) =>
      `${row.action} ${row.entity} ${row.entityId ?? ''} ${row.data ?? ''}`
        .toLowerCase()
        .includes(needle),
    );
  });

  constructor() {
    this.loadHealth();
    this.loadAudit();
    this.loadOutbox();
  }

  loadHealth(): void {
    this.healthError.set(false);

    this.system
      .health()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (health) => this.health.set(health),
        error: () => this.healthError.set(true),
      });
  }

  loadAudit(): void {
    this.auditError.set(false);

    this.system
      .audit()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => this.audit.set(rows),
        error: () => this.auditError.set(true),
      });
  }

  loadOutbox(): void {
    this.outboxError.set(false);

    this.system
      .outbox(this.processed())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (answer) => {
          this.outbox.set(answer.items);
          this.outboxTotal.set(answer.total);
        },
        error: () => this.outboxError.set(true),
      });
  }

  toggleProcessed(value: boolean): void {
    this.processed.set(value);
    this.loadOutbox();
  }

  processNow(): void {
    if (this.processing()) {
      return;
    }

    this.processing.set(true);

    this.system
      .processOutbox()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (answer) => {
          this.processing.set(false);
          this.toast.success(`${answer.processed} پیام پردازش شد.`);
          this.loadOutbox();
        },
        error: () => {
          this.processing.set(false);
          this.outboxError.set(true);
        },
      });
  }

  healthTone(value: string): 'success' | 'danger' | 'warn' {
    return value === 'ready' || value === 'live' ? 'success' : value === 'down' ? 'danger' : 'warn';
  }

  outboxTone(message: OutboxMessage): 'success' | 'warn' | 'danger' {
    if (message.processedAt !== null) {
      return message.error ? 'danger' : 'success';
    }

    return message.error ? 'danger' : 'warn';
  }
}
