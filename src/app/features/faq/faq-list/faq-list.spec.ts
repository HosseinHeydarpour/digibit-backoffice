import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { FaqItem } from '../models/faq.model';
import { FaqService } from '../services/faq.service';

import { FaqList } from './faq-list';

const ROWS: readonly FaqItem[] = [
  {
    id: 'f1',
    category: 'عمومی',
    question: 'چطور سفارش را پیگیری کنم؟',
    answer: 'از بخش سفارش‌های من.',
    displayOrder: 1,
    isActive: true,
  },
  {
    id: 'f2',
    category: 'ارسال',
    question: 'هزینه ارسال چقدر است؟',
    answer: 'در مرحله تسویه مشخص می‌شود.',
    displayOrder: 2,
    isActive: false,
  },
];

class FaqServiceStub {
  rows: readonly FaqItem[] = ROWS;

  hang = false;

  failWith: string | null = null;

  list(): Observable<FaqItem[]> {
    if (this.hang) return NEVER;

    return this.failWith === null
      ? of([...this.rows])
      : throwError(() => new Error(this.failWith ?? 'failed'));
  }

  create = vi.fn((input: { question: string }) => of({ ...ROWS[0], ...input }));
  update = vi.fn((_id: string, input: { question: string }) => of({ ...ROWS[0], ...input }));
  remove = vi.fn(() => of(undefined));
}

async function settle(fixture: ComponentFixture<FaqList>): Promise<void> {
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('FaqList (UI-006)', () => {
  let fixture: ComponentFixture<FaqList>;
  let component: FaqList;
  let service: FaqServiceStub;
  let toast: { success: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    service = new FaqServiceStub();
    toast = { success: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [FaqList],
      providers: [
        { provide: FaqService, useValue: service },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmService, useValue: { confirm: vi.fn().mockResolvedValue(true) } },
        { provide: PERMISSIONS, useValue: signal(['content.view', 'content.manage']) },
      ],
    }).compileComponents();
  });

  async function mount(): Promise<void> {
    fixture = TestBed.createComponent(FaqList);
    component = fixture.componentInstance;
    await settle(fixture);
  }

  it('renders every FAQ with its category and active state', async () => {
    await mount();
    const text = fixture.nativeElement.textContent;

    expect(fixture.nativeElement.querySelectorAll('[data-faq-id]').length).toBe(2);
    expect(text).toContain('چطور سفارش را پیگیری کنم؟');
    expect(text).toContain('ارسال');
    expect(text).toContain('غیرفعال');
  });

  it('creates a new question through the dialog', async () => {
    await mount();

    component.openCreate();
    component.form.setValue({
      category: 'پرداخت',
      question: 'پرداخت آنلاین امن است؟',
      answer: 'بله، از درگاه بانکی.',
      displayOrder: 3,
      isActive: true,
    });
    component.save();
    await settle(fixture);

    expect(service.create).toHaveBeenCalledWith({
      category: 'پرداخت',
      question: 'پرداخت آنلاین امن است؟',
      answer: 'بله، از درگاه بانکی.',
      displayOrder: 3,
      isActive: true,
    });
    expect(toast.success).toHaveBeenCalledWith('سوال اضافه شد.');
    expect(component.dialogOpen()).toBe(false);
  });

  it('refuses a question without an answer', async () => {
    await mount();

    component.openCreate();
    component.form.controls.question.setValue('بدون پاسخ');
    component.save();

    expect(service.create).not.toHaveBeenCalled();
    expect(component.formError()).toContain('کامل');
  });

  it('deletes after the confirmation', async () => {
    await mount();

    await component.remove(ROWS[1]);
    await settle(fixture);

    expect(service.remove).toHaveBeenCalledWith('f2');
    expect(toast.success).toHaveBeenCalledWith('سوال حذف شد.');
  });

  it('hides the write controls without content.manage', async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [FaqList],
      providers: [
        { provide: FaqService, useValue: service },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmService, useValue: { confirm: vi.fn() } },
        { provide: PERMISSIONS, useValue: signal(['content.view']) },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FaqList);
    await settle(fixture);

    expect(fixture.nativeElement.querySelector('[data-create-faq]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-edit-faq]')).toBeNull();
  });

  it('recovers from a failed fetch', async () => {
    service.failWith = 'boom';

    fixture = TestBed.createComponent(FaqList);
    component = fixture.componentInstance;
    await settle(fixture);

    expect(fixture.nativeElement.textContent).toContain('دریافت سوال‌ها ناموفق بود');

    service.failWith = null;
    (fixture.nativeElement.querySelector('app-error-state button') as HTMLButtonElement).click();
    await settle(fixture);

    expect(fixture.nativeElement.querySelectorAll('[data-faq-id]').length).toBe(2);
  });
});
