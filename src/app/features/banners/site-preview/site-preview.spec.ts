import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PreviewBridgeService } from '../preview-bridge/preview-bridge';

import { SitePreview } from './site-preview';

describe('SitePreview', () => {
  let fixture: ComponentFixture<SitePreview>;
  let component: SitePreview;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SitePreview] }).compileComponents();
    fixture = TestBed.createComponent(SitePreview);
    fixture.componentRef.setInput('baseUrl', 'https://site.test');
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('builds the src from the page and the refresh key', () => {
    expect(component.src()).toBe('https://site.test/?v=0&preview=1');

    fixture.componentRef.setInput('refreshKey', 2);
    fixture.detectChanges();
    expect(component.src()).toBe('https://site.test/?v=2&preview=1');

    component.onPageChange('/products');
    fixture.detectChanges();
    expect(component.src()).toBe('https://site.test/products?v=2');
  });

  it('changes the frame width with the device', () => {
    component.onDeviceChange('mobile');
    fixture.detectChanges();
    expect(component.frameClass()).toContain('w-[390px]');

    component.onDeviceChange('tablet');
    fixture.detectChanges();
    expect(component.frameClass()).toContain('w-[768px]');

    component.onDeviceChange('desktop');
    fixture.detectChanges();
    expect(component.frameClass()).toContain('w-full');
  });

  it('hides the skeleton when the iframe loads', () => {
    expect(component.loading()).toBe(true);
    expect(fixture.nativeElement.querySelector('[role="status"]')).not.toBeNull();

    component.onLoad();
    fixture.detectChanges();

    expect(component.loading()).toBe(false);
    expect(fixture.nativeElement.querySelector('[role="status"]')).toBeNull();
  });

  it('keeps the refresh control reachable on a phone', () => {
    const refresh = fixture.nativeElement.querySelector('button');

    expect(refresh.className).toContain('max-sm:min-h-11');
  });

  it('points the bridge at the frame and says hello on load', () => {
    const bridge = TestBed.inject(PreviewBridgeService);
    const connect = vi.spyOn(bridge, 'connect');
    const send = vi.spyOn(bridge, 'send');

    component.onLoad();

    expect(connect).toHaveBeenCalledTimes(1);
    expect(connect.mock.calls[0][1]).toBe('https://site.test');
    expect(send).toHaveBeenCalledWith({ type: 'ready' });
  });

  it('sends the layout and the selection once the frame is ready', () => {
    const bridge = TestBed.inject(PreviewBridgeService);
    const send = vi.spyOn(bridge, 'send');
    const frame = fixture.nativeElement.querySelector('iframe') as HTMLIFrameElement;

    fixture.componentRef.setInput('sections', [
      { id: '1', type: 'slider', title: null, isVisible: true },
      { id: '2', type: 'blog', title: 'تازه', isVisible: false },
    ]);
    fixture.componentRef.setInput('selectedId', '2');
    fixture.componentRef.setInput('editable', true);
    fixture.detectChanges();

    component.onLoad();
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { type: 'ready' },
        origin: 'https://site.test',
        source: frame.contentWindow,
      }),
    );
    fixture.detectChanges();

    expect(bridge.connected()).toBe(true);
    expect(send).toHaveBeenCalledWith({
      type: 'layout',
      sections: [
        { id: '1', type: 'slider', title: null, isVisible: true },
        { id: '2', type: 'blog', title: 'تازه', isVisible: false },
      ],
      selectedId: '2',
      editable: true,
    });
    expect(send).toHaveBeenCalledWith({ type: 'select', id: '2' });
  });

  it('shows the fallback hint when the frame never handshakes', () => {
    vi.useFakeTimers();

    component.onLoad();
    vi.advanceTimersByTime(4000);
    fixture.detectChanges();

    expect(component.bridgeTimedOut()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('ویرایش داخل پیش‌نمایش وصل نشد');

    vi.useRealTimers();
  });

  it('emits the full-screen toggle from the toolbar', () => {
    const emitted = vi.fn();
    component.fullscreenToggle.subscribe(emitted);

    const button = fixture.nativeElement.querySelector(
      '[data-toggle-fullscreen]',
    ) as HTMLButtonElement;
    button.click();

    expect(emitted).toHaveBeenCalledTimes(1);
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });

  it('lets the frame fill its host in full screen', () => {
    fixture.componentRef.setInput('fullscreen', true);
    fixture.detectChanges();

    const frame = fixture.nativeElement.querySelector('iframe') as HTMLIFrameElement;

    expect(component.frameClass()).toContain('flex-1');
    expect(frame.className).toContain('h-full');
  });
});
