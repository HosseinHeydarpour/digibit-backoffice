import { Component } from '@angular/core';
import type { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { APP_DOWNLOAD_FALLBACK_URL, APP_DOWNLOAD_MANIFEST_URL, AppDownload } from './app-download';

@Component({
  imports: [AppDownload],
  template: `<app-app-download />`,
})
class FullHost {}

@Component({
  imports: [AppDownload],
  template: `<app-app-download variant="compact" />`,
})
class CompactHost {}

function mount<T>(host: Type<T>): ComponentFixture<T> {
  TestBed.configureTestingModule({ imports: [host] });
  const fixture = TestBed.createComponent(host);
  fixture.detectChanges();
  return fixture;
}

function stubFetch(response: { ok: boolean; json?: () => Promise<unknown> }): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(response as Response)),
  );
}

async function settleManifest(fixture: ComponentFixture<unknown>): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
}

describe('AppDownload', () => {
  beforeEach(() => {
    stubFetch({ ok: false });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the full login link with the stable fallback URL and download attribute', () => {
    const fixture = mount(FullHost);
    const link = fixture.nativeElement.querySelector('a[data-app-download]') as HTMLAnchorElement;

    expect(link).toBeTruthy();
    expect(link.getAttribute('href')).toBe(APP_DOWNLOAD_FALLBACK_URL);
    expect(link.hasAttribute('download')).toBe(true);
    expect(link.textContent).toContain('دانلود اپلیکیشن اندروید');
    expect(link.textContent).not.toContain('نسخه');
  });

  it('renders the compact topbar icon only with an accessible name and touch target', () => {
    const fixture = mount(CompactHost);
    const link = fixture.nativeElement.querySelector('a[data-app-download]') as HTMLAnchorElement;

    expect(link.getAttribute('aria-label')).toBe('دانلود اپلیکیشن اندروید');
    expect(link.getAttribute('title')).toBe('دانلود اپلیکیشن اندروید');
    expect(link.getAttribute('href')).toBe(APP_DOWNLOAD_FALLBACK_URL);
    expect(link.textContent?.trim()).toBe('');
    expect(link.querySelector('.pi-download')?.getAttribute('aria-hidden')).toBe('true');
    expect(link.classList.contains('max-sm:h-11')).toBe(true);
    expect(link.classList.contains('max-sm:w-11')).toBe(true);
  });

  it('reads the published version and download URL from the manifest without caching', async () => {
    stubFetch({
      ok: true,
      json: () =>
        Promise.resolve({
          versionName: '1.1.0',
          url: '/downloads/android/digibit-android-1.1.0.apk',
        }),
    });
    const fixture = mount(FullHost);
    await settleManifest(fixture);

    const link = fixture.nativeElement.querySelector('a[data-app-download]') as HTMLAnchorElement;
    expect(fetch).toHaveBeenCalledWith(APP_DOWNLOAD_MANIFEST_URL, { cache: 'no-store' });
    expect(link.getAttribute('href')).toBe('/downloads/android/digibit-android-1.1.0.apk');
    expect(link.textContent).toContain('نسخه ۱.۱.۰');
  });

  it('exposes the version in the compact link accessible name', async () => {
    stubFetch({
      ok: true,
      json: () => Promise.resolve({ versionName: '1.1.0', url: '/downloads/android/latest.apk' }),
    });
    const fixture = mount(CompactHost);
    await settleManifest(fixture);

    const link = fixture.nativeElement.querySelector('a[data-app-download]') as HTMLAnchorElement;
    expect(link.getAttribute('aria-label')).toBe('دانلود اپلیکیشن اندروید نسخه 1.1.0');
  });

  it('keeps the fallback link when the manifest is missing or carries an unsafe URL', async () => {
    stubFetch({
      ok: true,
      json: () => Promise.resolve({ versionName: '2.0.0', url: 'javascript:alert(1)' }),
    });
    const fixture = mount(FullHost);
    await settleManifest(fixture);

    const link = fixture.nativeElement.querySelector('a[data-app-download]') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe(APP_DOWNLOAD_FALLBACK_URL);
    expect(link.textContent).toContain('نسخه ۲.۰.۰');
  });

  it('ignores an unavailable manifest and stays usable', async () => {
    stubFetch({ ok: false });
    const fixture = mount(FullHost);
    await settleManifest(fixture);

    const link = fixture.nativeElement.querySelector('a[data-app-download]') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe(APP_DOWNLOAD_FALLBACK_URL);
    expect(link.hasAttribute('download')).toBe(true);
  });
});
