import { isPreviewMessage, originOf, PreviewBridgeService } from './preview-bridge';

function fakeWindow(): Window {
  return { postMessage: vi.fn() } as unknown as Window;
}

function emit(data: unknown, origin: string, source: Window): void {
  window.dispatchEvent(new MessageEvent('message', { data, origin, source }));
}

describe('PreviewBridgeService', () => {
  let service: PreviewBridgeService;
  let frame: Window;

  beforeEach(() => {
    service = new PreviewBridgeService();
    frame = fakeWindow();
    service.connect(frame, 'https://site.test/some/path');
  });

  afterEach(() => {
    service.disconnect();
  });

  it('derives the target origin from the site url', () => {
    expect(originOf('https://site.test/some/path')).toBe('https://site.test');
    expect(originOf('not a url')).toBeNull();
  });

  it('accepts only structurally valid messages', () => {
    expect(isPreviewMessage({ type: 'ready' })).toBe(true);
    expect(isPreviewMessage({ type: 'select', id: '1' })).toBe(true);
    expect(isPreviewMessage({ type: 'reorder', ids: ['1', '2'] })).toBe(true);
    expect(isPreviewMessage({ type: 'title', id: '1', title: 'تازه' })).toBe(true);
    expect(isPreviewMessage({ type: 'subtitle', id: '1', subtitle: 'زیرتیتر' })).toBe(true);
    expect(isPreviewMessage({ type: 'subtitle', id: '1' })).toBe(false);
    expect(isPreviewMessage({ type: 'selectMenu', region: 'header' })).toBe(true);
    expect(isPreviewMessage({ type: 'selectMenu', region: 'footer' })).toBe(true);
    expect(isPreviewMessage({ type: 'selectMenu', region: 'other' })).toBe(false);
    expect(isPreviewMessage({ type: 'selectMenu' })).toBe(false);
    expect(isPreviewMessage({ type: 'footerText', field: 'aboutBody', value: 'متن' })).toBe(true);
    expect(isPreviewMessage({ type: 'footerText', field: 'hours', value: 'ساعت' })).toBe(true);
    expect(isPreviewMessage({ type: 'footerText', field: 'unknown', value: 'متن' })).toBe(false);
    expect(isPreviewMessage({ type: 'footerText', field: 'aboutBody' })).toBe(false);
    expect(isPreviewMessage({ type: 'footerText', field: 'aboutBody', value: 1 })).toBe(false);
    expect(isPreviewMessage({ type: 'ready', extra: true })).toBe(true);
    expect(isPreviewMessage({ type: 'select' })).toBe(false);
    expect(isPreviewMessage({ type: 'reorder', ids: [1, 2] })).toBe(false);
    expect(isPreviewMessage({ type: 'unknown' })).toBe(false);
    expect(isPreviewMessage('ready')).toBe(false);
    expect(isPreviewMessage(null)).toBe(false);
  });

  it('marks the bridge connected on a ready from the frame', () => {
    expect(service.connected()).toBe(false);

    emit({ type: 'ready' }, 'https://site.test', frame);

    expect(service.connected()).toBe(true);
    expect(service.incoming()?.type).toBe('ready');
  });

  it('drops a message from another origin', () => {
    emit({ type: 'ready' }, 'https://evil.test', frame);
    emit({ type: 'select', id: '1' }, 'https://evil.test', frame);

    expect(service.connected()).toBe(false);
    expect(service.incoming()).toBeNull();
  });

  it('drops a message from another window on the right origin', () => {
    emit({ type: 'ready' }, 'https://site.test', fakeWindow());

    expect(service.connected()).toBe(false);
    expect(service.incoming()).toBeNull();
  });

  it('drops a malformed payload from the right frame', () => {
    emit({ type: 'select' }, 'https://site.test', frame);

    expect(service.incoming()).toBeNull();
  });

  it('posts with the exact target origin, never a wildcard', () => {
    service.send({ type: 'ready' });

    expect(frame.postMessage).toHaveBeenCalledWith({ type: 'ready' }, 'https://site.test');
  });

  it('sends nothing when the site url has no origin', () => {
    const badFrame = fakeWindow();
    service.connect(badFrame, 'not a url');

    service.send({ type: 'ready' });

    expect(badFrame.postMessage).not.toHaveBeenCalled();
  });

  it('resets the handshake when it reconnects', () => {
    emit({ type: 'ready' }, 'https://site.test', frame);
    const next = fakeWindow();

    service.connect(next, 'https://site.test');

    expect(service.connected()).toBe(false);
    expect(service.incoming()).toBeNull();
  });

  it('stops listening after disconnect', () => {
    const unmanaged = new PreviewBridgeService();
    unmanaged.connect(frame, 'https://site.test');
    unmanaged.disconnect();

    emit({ type: 'ready' }, 'https://site.test', frame);

    expect(unmanaged.connected()).toBe(false);
    expect(unmanaged.incoming()).toBeNull();
  });
});
