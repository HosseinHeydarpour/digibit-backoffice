import { signal } from '@angular/core';
import type { Meta, StoryObj } from '@storybook/angular';

import { PreviewBridgeService } from '../preview-bridge/preview-bridge';
import type { PreviewMessage } from '../preview-bridge/preview-bridge';

import { SitePreview } from './site-preview';

/**
 * A handshaken bridge with no network behind it: the story proves the panel
 * renders its editor state without a running storefront (BO-ED-08).
 */
class ConnectedBridge implements Pick<
  PreviewBridgeService,
  'connected' | 'incoming' | 'send' | 'connect' | 'disconnect'
> {
  readonly connected = signal(true);

  readonly incoming = signal<PreviewMessage | null>(null);

  send(): void {
    // The frame is not really there; the story only needs the panel side.
  }

  connect(): void {
    // Always connected in the story.
  }

  disconnect(): void {
    // The story owns no listener.
  }
}

const SECTIONS = [
  { id: '1', type: 'slider' as const, title: null, isVisible: true },
  { id: '2', type: 'blog' as const, title: 'تازه‌ها', isVisible: false },
];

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

/** The full-screen mode: the frame owns the available height inside the host. */
export const Fullscreen: Story = {
  args: { baseUrl: 'https://example.com' },
  render: (args) => ({
    props: { ...args, fullscreen: true },
    template: `
      <div class="h-[80vh]">
        <app-site-preview [baseUrl]="baseUrl" [fullscreen]="fullscreen" />
      </div>
    `,
  }),
};

/** A handshaken frame with a selected and a hidden section in the editor state. */
export const EditorConnected: Story = {
  render: (args) => ({
    props: { ...args, sections: SECTIONS, selectedId: '2', editable: true },
    template: `
      <app-site-preview
        [baseUrl]="baseUrl"
        [sections]="sections"
        [selectedId]="selectedId"
        [editable]="editable"
      />
    `,
    moduleMetadata: {
      providers: [{ provide: PreviewBridgeService, useValue: new ConnectedBridge() }],
    },
  }),
};
