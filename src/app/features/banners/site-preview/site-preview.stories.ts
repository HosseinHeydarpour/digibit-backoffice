import { Component, inject } from '@angular/core';
import { signal } from '@angular/core';
import type { Meta, StoryObj } from '@storybook/angular';
import { applicationConfig } from '@storybook/angular';

import { PreviewBridgeService } from '../preview-bridge/preview-bridge';
import type { PreviewMessage } from '../preview-bridge/preview-bridge';

import { PreviewState } from './preview-state';
import { SitePreview } from './site-preview';

/**
 * A handshaken bridge with no network behind it: the story proves the frame
 * renders the editor state without a running storefront (BO-ED-08).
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
  { id: '1', type: 'slider' as const, title: null, subtitle: null, isVisible: true },
  {
    id: '2',
    type: 'blog' as const,
    title: 'تازه‌ها',
    subtitle: 'آخرین نوشته‌ها',
    isVisible: false,
  },
];

@Component({
  selector: 'app-mobile-preview-host',
  imports: [SitePreview],
  template: '<div class="h-[70vh]"><app-site-preview baseUrl="https://example.com" /></div>',
})
class MobilePreviewHost {
  constructor() {
    inject(PreviewState).setDevice('mobile');
  }
}

@Component({
  selector: 'app-tablet-preview-host',
  imports: [SitePreview],
  template: '<div class="h-[70vh]"><app-site-preview baseUrl="https://example.com" /></div>',
})
class TabletPreviewHost {
  constructor() {
    inject(PreviewState).setDevice('tablet');
  }
}

const meta: Meta<SitePreview> = {
  title: 'Features/Banners/SitePreview',
  component: SitePreview,
  tags: ['autodocs'],
  decorators: [
    applicationConfig({
      providers: [{ provide: PreviewState, useClass: PreviewState }],
    }),
  ],
  args: { baseUrl: 'https://example.com' },
};

export default meta;
type Story = StoryObj<SitePreview>;

/** The desktop frame, filling the area the editor gives it. */
export const Default: Story = {
  render: (args) => ({
    props: args,
    template: '<div class="h-[70vh]"><app-site-preview [baseUrl]="baseUrl" /></div>',
  }),
};

/** The same frame at a phone width, driven by the shared device state. */
export const MobileViewport: Story = {
  render: () => ({
    template: '<app-mobile-preview-host />',
    moduleMetadata: { imports: [MobilePreviewHost] },
  }),
};

/** The tablet width. */
export const TabletViewport: Story = {
  render: () => ({
    template: '<app-tablet-preview-host />',
    moduleMetadata: { imports: [TabletPreviewHost] },
  }),
};

/** An unreachable origin keeps the skeleton visible until the hint appears. */
export const Loading: Story = {
  args: { baseUrl: 'https://example.invalid' },
  render: (args) => ({
    props: args,
    template: '<div class="h-[70vh]"><app-site-preview [baseUrl]="baseUrl" /></div>',
  }),
};

/** A handshaken frame with a selected and a hidden section in the editor state. */
export const EditorConnected: Story = {
  render: (args) => ({
    props: { ...args, sections: SECTIONS, selectedId: '2', editable: true },
    template: `
      <div class="h-[70vh]">
        <app-site-preview
          [baseUrl]="baseUrl"
          [sections]="sections"
          [selectedId]="selectedId"
          [editable]="editable"
        />
      </div>
    `,
    moduleMetadata: {
      providers: [{ provide: PreviewBridgeService, useValue: new ConnectedBridge() }],
    },
  }),
};
