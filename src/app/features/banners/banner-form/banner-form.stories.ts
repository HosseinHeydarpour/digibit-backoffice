import type { Meta, StoryObj } from '@storybook/angular';

import type { Banner } from '../models/banner.model';

import { BannerForm } from './banner-form';

const DAY = 86_400_000;
const NO_END = Date.UTC(9999, 11, 31, 23, 59, 59, 999);

const BANNER: Banner = {
  id: '1',
  title: 'تخفیف پاییزه',
  alt: 'بنر تخفیف پاییزه',
  imageUrl: '/mock/banner-1.jpg',
  link: '/products',
  position: 'home-top',
  order: 1,
  from: Date.now() - 5 * DAY,
  to: Date.now() + 5 * DAY,
  isActive: true,
};

const meta: Meta<BannerForm> = {
  title: 'Features/Banners/BannerForm',
  component: BannerForm,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'Create/edit a banner (BO-L02/L03/L05). The position select carries a real',
          'screenshot of the storefront so «اسلایدر بالا»، «تبلیغات میانه — اول/دوم» and',
          '«بنر زیر برندها» are not four abstract words.',
          '',
          '**Dates.** The API requires an end date. «بدون تاریخ پایان» hides the field and',
          'sends the last day of 9999, which the storefront filter treats as never expiring;',
          'the form recognises the same value when editing. The picker floats over the',
          'dialog instead of growing it, so opening the calendar does not jump the dialog.',
        ].join('\n'),
      },
    },
  },
};

export default meta;
type Story = StoryObj<BannerForm>;

/** Create: empty form with the top slider selected and a 14-day window. */
export const Create: Story = {
  args: { banner: null },
};

/** Edit: hydrated from an existing banner. */
export const Edit: Story = {
  args: { banner: BANNER },
};

/** Edit an open-ended banner: the end-date field is replaced by the toggle. */
export const OpenEnded: Story = {
  args: { banner: { ...BANNER, to: NO_END } },
};

/** Edit the full-width slot under the brands row. */
export const BottomBanner: Story = {
  args: { banner: { ...BANNER, position: 'home-bottom', title: 'بنر زیر برندها' } },
};
