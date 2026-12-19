import { Meta, StoryObj } from '@storybook/angular';

import { AppDownload } from './app-download';

const meta: Meta<AppDownload> = {
  title: 'Shared/AppDownload',
  component: AppDownload,
  tags: ['autodocs'],
  argTypes: {
    variant: { control: 'inline-radio', options: ['full', 'compact'] },
  },
  parameters: {
    docs: {
      description: {
        component: [
          'Download link for the Android support app, shown on the login card and as an icon in the topbar.',
          '',
          '**Use case** — reach for it wherever an admin needs to install or update the Android app from the',
          'panel without asking for a separate file link. Use `full` on the login card and `compact` inside',
          'dense toolbars. Do not use it as a generic file download button for other files.',
          '',
          '**How to use** — `<app-app-download />` renders the full button; `variant="compact"` renders the',
          'icon-only topbar link with a complete accessible name. No inputs or callbacks are required.',
          '',
          '**Logic** — the link always targets the stable `/downloads/android/digibit-android-latest.apk` URL,',
          'so publishing a new APK replaces the file on the server and every panel offers it without a rebuild.',
          'On load it reads `/downloads/android/latest.json` with `cache: no-store` to display the published',
          'version; a missing or malformed manifest leaves the fallback link working. Only URLs starting with',
          '`/downloads/android/` are accepted from the manifest.',
        ].join('\n'),
      },
    },
  },
};
export default meta;
type Story = StoryObj<AppDownload>;

/** Full-width login card link; the version appears when the manifest is reachable. */
export const Full: Story = {
  args: { variant: 'full' },
  parameters: { layout: 'padded' },
};

/** Compact icon-only topbar link, shown inside a topbar-like strip. */
export const Compact: Story = {
  args: { variant: 'compact' },
  render: () => ({
    template: `
      <div class="flex h-16 items-center justify-end gap-3 border-b border-gray-200 bg-white px-4 dark:border-gray-700 dark:bg-card-dark">
        <app-app-download variant="compact" />
      </div>
    `,
    moduleMetadata: { imports: [AppDownload] },
  }),
  parameters: { layout: 'fullscreen' },
};
