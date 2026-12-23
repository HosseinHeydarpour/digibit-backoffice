import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import type { Page } from '@shared/models';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { ContactMessage } from '../models/contact.model';
import { ContactsService } from '../services/contacts.service';

import { ContactsList } from './contacts-list';

const ROWS: readonly ContactMessage[] = [
  {
    id: 'c1',
    trackingCode: 'DB-C1A2B3C4',
    name: 'مریم',
    email: 'maryam@example.com',
    phone: '09120000000',
    subject: 'پیگیری سفارش',
    body: 'سفارش من کجاست؟',
    isRead: false,
    readAt: null,
    createdAt: 1_728_000_000_000,
  },
  {
    id: 'c2',
    trackingCode: 'DB-C2D4E5F6',
    name: 'رضا',
    email: 'reza@example.com',
    phone: '',
    subject: 'پیشنهاد',
    body: 'یک پیشنهاد دارم.',
    isRead: true,
    readAt: 1_728_000_100_000,
    createdAt: 1_728_000_000_000,
  },
];

class ContactsServiceStub {
  rows: readonly ContactMessage[] = ROWS;

  hang = false;

  failWith: string | null = null;

  list(): Observable<Page<ContactMessage>> {
    if (this.hang) return NEVER;

    return this.failWith === null
      ? of({ items: [...this.rows], total: this.rows.length, page: 1, pageSize: 10 })
      : throwError(() => new Error(this.failWith ?? 'failed'));
  }

  unreadCount(): Observable<number> {
    return of(this.rows.filter((row) => !row.isRead).length);
  }

  setRead = vi.fn(() => of({}));
  remove = vi.fn(() => of(undefined));
}

async function settle(fixture: ComponentFixture<ContactsList>): Promise<void> {
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('ContactsList (UI-009)', () => {
  let fixture: ComponentFixture<ContactsList>;
  let component: ContactsList;
  let service: ContactsServiceStub;

  beforeEach(async () => {
    service = new ContactsServiceStub();

    await TestBed.configureTestingModule({
      imports: [ContactsList],
      providers: [
        { provide: ContactsService, useValue: service },
        { provide: ToastService, useValue: { success: vi.fn() } },
        { provide: ConfirmService, useValue: { confirm: vi.fn().mockResolvedValue(true) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ContactsList);
    component = fixture.componentInstance;
    await settle(fixture);
  });

  it('lists every message and shows the unread badge', () => {
    const text = fixture.nativeElement.textContent;

    expect(fixture.nativeElement.querySelectorAll('[data-contact-id]').length).toBe(2);
    expect(
      fixture.nativeElement.querySelector('[data-contact-tracking-code]')?.textContent,
    ).toContain('DB-C1A2B3C4');
    expect(text).toContain('پیگیری سفارش');
    expect(fixture.nativeElement.querySelector('[data-unread-badge]')).toBeTruthy();
  });

  it('marks a message read when it is opened', () => {
    component.open(ROWS[0]);

    expect(service.setRead).toHaveBeenCalledWith('c1', true);
    expect(component.selected()?.isRead).toBe(true);
  });

  it('toggles the read flag from the dialog', () => {
    component.open(ROWS[1]);
    component.toggleRead(ROWS[1]);

    expect(service.setRead).toHaveBeenCalledWith('c2', false);
    expect(component.selected()?.isRead).toBe(false);
  });

  it('deletes after the confirmation', async () => {
    await component.remove(ROWS[0]);

    expect(service.remove).toHaveBeenCalledWith('c1');
  });

  it('shows the skeleton while loading and recovers from an error', async () => {
    TestBed.resetTestingModule();
    const hanging = new ContactsServiceStub();
    hanging.hang = true;

    await TestBed.configureTestingModule({
      imports: [ContactsList],
      providers: [
        { provide: ContactsService, useValue: hanging },
        { provide: ToastService, useValue: { success: vi.fn() } },
        { provide: ConfirmService, useValue: { confirm: vi.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ContactsList);
    await settle(fixture);
    expect(fixture.nativeElement.querySelector('[aria-busy="true"]')).toBeTruthy();

    TestBed.resetTestingModule();
    const flaky = new ContactsServiceStub();
    flaky.failWith = 'boom';

    await TestBed.configureTestingModule({
      imports: [ContactsList],
      providers: [
        { provide: ContactsService, useValue: flaky },
        { provide: ToastService, useValue: { success: vi.fn() } },
        { provide: ConfirmService, useValue: { confirm: vi.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ContactsList);
    await settle(fixture);
    expect(fixture.nativeElement.textContent).toContain('دریافت پیام‌های تماس ناموفق بود');

    flaky.failWith = null;
    (fixture.nativeElement.querySelector('app-error-state button') as HTMLButtonElement).click();
    await settle(fixture);

    expect(fixture.nativeElement.querySelectorAll('[data-contact-id]').length).toBe(2);
  });
});
