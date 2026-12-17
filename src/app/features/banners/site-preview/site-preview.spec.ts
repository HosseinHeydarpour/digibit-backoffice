import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PreviewBridgeService } from '../preview-bridge/preview-bridge';
import { PreviewRefreshService } from '../preview-refresh';

import { PreviewState } from './preview-state';
import { SitePreview } from './site-preview';

describe('SitePreview (BO-UI-04)', () => {
  let fixture: ComponentFixture<SitePreview>;
  let component: SitePreview;
  let state: PreviewState;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SitePreview],
      providers: [PreviewState],
    }).compileComponents();

    fixture = TestBed.createComponent(SitePreview);
    fixture.componentRef.setInput('baseUrl', 'https://site.test');
    component = fixture.componentInstance;
    state = TestBed.inject(PreviewState);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('builds the src from the shared page state and the refresh version', () => {
    expect(component.src()).toBe('https://site.test/?v=0&preview=1');

    state.setPage('/products');
    TestBed.inject(PreviewRefreshService).refresh();
    fixture.detectChanges();

    expect(component.src()).toBe('https://site.test/products?v=1&preview=1');
  });

  it('changes the frame width with the shared device state', () => {
    state.setDevice('mobile');
    fixture.detectChanges();
    expect(component.frameClass()).toContain('w-[390px]');

    state.setDevice('tablet');
    fixture.detectChanges();
    expect(component.frameClass()).toContain('w-[768px]');

    state.setDevice('desktop');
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
      { id: '1', type: 'slider', title: null, subtitle: null, isVisible: true },
      {
        id: '2',
        type: 'blog',
        title: 'تازه',
        subtitle: 'زیرتیتر تازه',
        isVisible: false,
      },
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
        {
          id: '1',
          type: 'slider',
          title: null,
          subtitle: null,
          isVisible: true,
        },
        {
          id: '2',
          type: 'blog',
          title: 'تازه',
          subtitle: 'زیرتیتر تازه',
          isVisible: false,
        },
      ],
      selectedId: '2',
      editable: true,
    });
    expect(send).toHaveBeenCalledWith({ type: 'select', id: '2' });
  });

  it('sends the editable footer texts with the layout once the frame is ready', () => {
    const bridge = TestBed.inject(PreviewBridgeService);
    const send = vi.spyOn(bridge, 'send');
    const frame = fixture.nativeElement.querySelector('iframe') as HTMLIFrameElement;
    const footerTexts = {
      hours: 'ساعت پاسخگویی',
      aboutTitle: 'عنوان',
      aboutBody: 'متن',
      copyright: 'کپی‌رایت',
      credit: 'طراحی',
    };

    fixture.componentRef.setInput('footerTexts', footerTexts);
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

    expect(send).toHaveBeenCalledWith(expect.objectContaining({ type: 'layout', footerTexts }));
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
});
