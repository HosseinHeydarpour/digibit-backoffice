import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ToastService } from '@core/services/toast';
import { of, throwError } from 'rxjs';

import type { AuditEntry, OutboxMessage, SystemHealth } from '../models/system.model';
import { SystemService } from '../services/system.service';

import { SystemStatus } from './system-status';

const HEALTH: SystemHealth = {
  api: 'live',
  database: 'ready',
  media: 'ready',
  checkedAt: 1_728_000_000_000,
};

const AUDIT: readonly AuditEntry[] = [
  {
    id: 'a1',
    action: 'product.update',
    entity: 'Product',
    entityId: 'p1',
    userId: 'u1',
    data: '{"price":100}',
    createdAt: 1_728_000_000_000,
  },
  {
    id: 'a2',
    action: 'ticket.status',
    entity: 'Ticket',
    entityId: 't1',
    userId: 'u1',
    data: '{"status":"closed"}',
    createdAt: 1_728_000_100_000,
  },
];

const OUTBOX: readonly OutboxMessage[] = [
  {
    id: 'o1',
    type: 'email',
    payload: '{"to":"a@b.c"}',
    status: 'Pending',
    attempts: 2,
    createdAt: 1_728_000_000_000,
    nextRetryAt: null,
    processedAt: null,
    sentAt: null,
    error: 'SMTP timeout',
  },
];

class SystemServiceStub {
  health = vi.fn(() => of(HEALTH));
  audit = vi.fn(() => of(AUDIT));
  outbox = vi.fn(() => of({ items: OUTBOX, total: 1 }));
  processOutbox = vi.fn(() => of({ processed: 1 }));
}

async function settle(fixture: ComponentFixture<SystemStatus>): Promise<void> {
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('SystemStatus (UI-013, UI-014)', () => {
  let fixture: ComponentFixture<SystemStatus>;
  let service: SystemServiceStub;

  beforeEach(async () => {
    service = new SystemServiceStub();

    await TestBed.configureTestingModule({
      imports: [SystemStatus],
      providers: [
        { provide: SystemService, useValue: service },
        { provide: ToastService, useValue: { success: vi.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SystemStatus);
    await settle(fixture);
  });

  it('renders the three service cards and the audit rows', () => {
    const text = fixture.nativeElement.textContent;

    expect(text).toContain('دیتابیس');
    expect(text).toContain('MinIO');
    expect(fixture.nativeElement.querySelectorAll('[data-audit-id]').length).toBe(2);
  });

  it('filters the audit trail by text', () => {
    const component = fixture.componentInstance;
    component.auditQuery.setValue('ticket');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('[data-audit-id]').length).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('ticket.status');
  });

  it('shows an outbox error and runs the queue', () => {
    const component = fixture.componentInstance;

    expect(fixture.nativeElement.textContent).toContain('SMTP timeout');

    component.processNow();

    expect(service.processOutbox).toHaveBeenCalled();
  });

  it('switches to processed messages', () => {
    const component = fixture.componentInstance;
    component.toggleProcessed(true);

    expect(service.outbox).toHaveBeenLastCalledWith(true);
  });

  it('keeps the page usable when health fails', async () => {
    TestBed.resetTestingModule();
    const failing = new SystemServiceStub();
    failing.health = vi.fn(() => throwError(() => new Error('offline')));

    await TestBed.configureTestingModule({
      imports: [SystemStatus],
      providers: [
        { provide: SystemService, useValue: failing },
        { provide: ToastService, useValue: { success: vi.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SystemStatus);
    await settle(fixture);

    expect(fixture.nativeElement.textContent).toContain('وضعیت سرویس‌ها دریافت نشد');
    expect(fixture.nativeElement.querySelectorAll('[data-audit-id]').length).toBe(2);
  });
});
