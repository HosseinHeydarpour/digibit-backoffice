import { ComponentFixture, TestBed } from '@angular/core/testing';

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
    expect(component.src()).toBe('https://site.test/?v=0');

    fixture.componentRef.setInput('refreshKey', 2);
    fixture.detectChanges();
    expect(component.src()).toBe('https://site.test/?v=2');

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
});
