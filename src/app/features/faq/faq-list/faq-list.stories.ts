import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { NEVER, Observable, of, throwError } from 'rxjs';

import type { FaqItem } from '../models/faq.model';
import { FaqService } from '../services/faq.service';

import { FaqList } from './faq-list';

const ROWS: readonly FaqItem[] = [
  {
    id: 'f1',
    category: 'عمومی',
    question: 'چطور می‌توانم سفارشم را پیگیری کنم؟',
    answer: 'از بخش «سفارش‌های من» در حساب کاربری، وضعیت و تایم‌لاین سفارش را می‌بینید.',
    displayOrder: 1,
    isActive: true,
  },
  {
    id: 'f2',
    category: 'ارسال',
    question: 'هزینه ارسال چقدر است؟',
    answer: 'هزینه و بازه تحویل در مرحله تسویه، بعد از انتخاب روش ارسال، نمایش داده می‌شود.',
    displayOrder: 2,
    isActive: true,
  },
  {
    id: 'f3',
    category: 'بازگشت کالا',
    question: 'آیا امکان بازگشت کالا وجود دارد؟',
    answer: 'تا ۷ روز پس از تحویل، در صورت سالم بودن کالا.',
    displayOrder: 3,
    isActive: false,
  },
];

class StaticFaqService implements Pick<FaqService, 'list'> {
  list(): Observable<FaqItem[]> {
    return of([...ROWS]);
  }
}

class FlakyFaqService implements Pick<FaqService, 'list'> {
  private failed = false;

  list(): Observable<FaqItem[]> {
    if (this.failed) return of([...ROWS]);

    this.failed = true;

    return throwError(() => new Error('offline'));
  }
}

const meta: Meta<FaqList> = {
  title: 'Features/Faq',
  component: FaqList,
  decorators: [
    applicationConfig({
      providers: [
        provideRouter([]),
        { provide: PERMISSIONS, useValue: signal(['content.view', 'content.manage']) },
        { provide: ToastService, useValue: { success: () => undefined, warning: () => undefined } },
        { provide: ConfirmService, useValue: { confirm: async () => true } },
      ],
    }),
  ],
  parameters: {
    docs: {
      description: {
        component: [
          'FAQ CMS (UI-006): the rows the storefront /faq page actually shows. Category,',
          'question, answer, display order and an active switch; deleting asks first.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<FaqList>;

/** The list with two active questions and one hidden. */
export const Default: Story = {
  render: () => ({
    template: '<app-faq-list />',
    moduleMetadata: {
      providers: [{ provide: FaqService, useValue: new StaticFaqService() }],
    },
  }),
};

/** First paint: skeleton cards. */
export const Loading: Story = {
  render: () => ({
    template: '<app-faq-list />',
    moduleMetadata: {
      providers: [{ provide: FaqService, useValue: { list: () => NEVER } }],
    },
  }),
};

/** No question yet; the create button is the way out. */
export const Empty: Story = {
  render: () => ({
    template: '<app-faq-list />',
    moduleMetadata: {
      providers: [{ provide: FaqService, useValue: { list: () => of([]) } }],
    },
  }),
};

/** The fetch rejected; retry answers. */
export const RequestFailed: Story = {
  render: () => ({
    template: '<app-faq-list />',
    moduleMetadata: {
      providers: [{ provide: FaqService, useValue: new FlakyFaqService() }],
    },
  }),
};
