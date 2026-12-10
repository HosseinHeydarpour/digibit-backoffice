import type { Meta, StoryObj } from '@storybook/angular';

import { SitePreview } from './site-preview';

const meta: Meta<SitePreview> = {
  title: 'Features/Banners/SitePreview',
  component: SitePreview,
  tags: ['autodocs'],
  args: { baseUrl: 'https://example.com' },
};

export default meta;
type Story = StoryObj<SitePreview>;

/** The default desktop frame. */
export const Default: Story = {};

/** The same frame at a phone width, without changing the device select. */
export const MobileViewport: Story = {
  render: (args) => ({
    props: args,
    template: `<div class="mx-auto w-[390px] max-w-full"><app-site-preview [baseUrl]="baseUrl" /></div>`,
  }),
};

/** An unreachable origin keeps the skeleton visible until the hint appears. */
export const Loading: Story = {
  args: { baseUrl: 'https://example.invalid' },
};
