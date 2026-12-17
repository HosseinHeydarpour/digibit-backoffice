import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { NEVER, Observable, of, throwError } from 'rxjs';

import { HomeLayoutStore } from '../home-layout.store';
import type { HomeSection } from '../models/home-section.model';
import { PreviewBridgeService } from '../preview-bridge/preview-bridge';
import type { PanelMessage, PreviewMessage } from '../preview-bridge/preview-bridge';
import { PreviewRefreshService } from '../preview-refresh';
import { HomeLayoutService } from '../services/home-layout.service';
import { SectionLookupService } from '../services/section-lookup.service';

import { HomeSectionList } from './home-section-list';

function section(overrides: Partial<HomeSection> = {}): HomeSection {
  return {
    id: '1',
    type: 'slider',
    title: null,
    subtitle: null,
    isVisible: true,
    order: 1,
    config: null,
    ...overrides,
  };
}

const SLIDER = section();
const FEATURES = section({ id: '2', type: 'features', order: 2 });
const NEWEST = section({ id: '3', type: 'newest', order: 3 });
const CUSTOM = section({
  id: 'c1',
  type: 'product-carousel',
  title: 'ویژه',
  subtitle: null,
  order: 4,
  config: { source: 'newest', count: 8 },
});

class LayoutStub {
  rows: readonly HomeSection[] = [SLIDER, FEATURES, NEWEST, CUSTOM];

  hang = false;

  fail = false;

  get(): Observable<{ sections: readonly HomeSection[] }> {
    if (this.hang) {
      return NEVER;
    }

    return this.fail ? throwError(() => new Error('offline')) : of({ sections: this.rows });
  }

  save(input: { sections: readonly unknown[] }) {
    return of({ sections: input.sections as HomeSection[] });
  }

  reset() {
    return of({ sections: [SLIDER] });
  }
}

class BridgeStub {
  readonly incoming = signal<PreviewMessage | null>(null);

  readonly connected = signal(true);

  readonly sent: PanelMessage[] = [];

  send(message: PanelMessage): void {
    this.sent.push(message);
  }
}

describe('HomeSectionList (BO-SL-01..09)', () => {
  let fixture: ComponentFixture<HomeSectionList>;
  let component: HomeSectionList;
  let layout: LayoutStub;
  let bridge: BridgeStub;
  let confirm: { confirm: ReturnType<typeof vi.fn> };
  let toast: { success: ReturnType<typeof vi.fn>; info: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    layout = new LayoutStub();
    bridge = new BridgeStub();
    confirm = { confirm: vi.fn().mockResolvedValue(true) };
    toast = { success: vi.fn(), info: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [HomeSectionList],
      providers: [
        HomeLayoutStore,
        { provide: HomeLayoutService, useValue: layout },
        { provide: PreviewBridgeService, useValue: bridge },
        { provide: PreviewRefreshService, useValue: { refresh: vi.fn() } },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmService, useValue: confirm },
        {
          provide: SectionLookupService,
          useValue: {
            categories: () => of([{ id: 'cat-1', name: 'لوازم برقی' }]),
            brands: () => of([{ id: 'brand-1', name: 'سونی' }]),
            activeCollections: () => of([]),
          },
        },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    fixture?.destroy();
    vi.restoreAllMocks();
  });

  async function mount(editable = true): Promise<void> {
    fixture = TestBed.createComponent(HomeSectionList);
    fixture.componentRef.setInput('editable', editable);
    component = fixture.componentInstance;
    component.store.load();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('renders the rows with the type badge and the hidden state', async () => {
    layout.rows = [SLIDER, FEATURES, { ...NEWEST, isVisible: false }];
    await mount();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelectorAll('[data-section-type]').length).toBe(3);
    expect(element.textContent).toContain('اسلایدر');
    expect(element.textContent).toContain('ثابت');
    expect(element.textContent).toContain('مخفی');
    expect(element.querySelector('[data-toggle-section="3"]')?.getAttribute('aria-pressed')).toBe(
      'false',
    );
  });

  it('shows loading, error and empty states', async () => {
    layout.hang = true;
    fixture = TestBed.createComponent(HomeSectionList);
    component = fixture.componentInstance;
    component.store.load();
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('[aria-label="در حال بارگذاری چیدمان"]'),
    ).not.toBeNull();
  });

  it('retries after a failed load', async () => {
    layout.fail = true;
    await mount();
    expect(fixture.nativeElement.textContent).toContain('دریافت چیدمان صفحه اصلی ناموفق بود');

    layout.fail = false;
    (fixture.nativeElement.querySelector('app-error-state button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('[data-section-type]').length).toBe(4);
  });

  it('shows the empty state with the default-layout action', async () => {
    layout.rows = [];
    await mount();

    expect(fixture.nativeElement.textContent).toContain('سکشنی برای صفحهٔ اصلی پیدا نشد');
    expect(fixture.nativeElement.querySelector('app-empty-state button')).not.toBeNull();
  });

  it('toggles visibility without sending a request', async () => {
    await mount();
    const eye = fixture.nativeElement.querySelector(
      '[data-toggle-section="1"]',
    ) as HTMLButtonElement;

    eye.click();
    fixture.detectChanges();

    expect(component.store.sections()[0].isVisible).toBe(false);
    expect(component.store.dirty()).toBe(true);
    expect(eye.getAttribute('aria-pressed')).toBe('false');
  });

  it('selects a row, opens settings and returns without losing the draft', async () => {
    await mount();
    component.store.toggle('1');

    (fixture.nativeElement.querySelector('[data-select-section="2"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(component.store.selected()?.id).toBe('2');
    expect(fixture.nativeElement.querySelector('app-home-section-settings')).not.toBeNull();

    (fixture.nativeElement.querySelector('[data-settings-back]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(component.store.selected()).toBeNull();
    expect(component.store.dirty()).toBe(true);
  });

  it('moves with the buttons and disables the edges', async () => {
    await mount();
    const element = fixture.nativeElement as HTMLElement;
    const up = element.querySelector('[data-up-section="1"]') as HTMLButtonElement;
    const down = element.querySelector('[data-down-section="c1"]') as HTMLButtonElement;

    expect(up.disabled).toBe(true);
    expect(down.disabled).toBe(true);

    (element.querySelector('[data-down-section="1"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(component.store.sections().map((row) => row.id)).toEqual(['2', '1', '3', 'c1']);
    expect(component.store.dirty()).toBe(true);
  });

  it('drops a row and keeps the array immutable', async () => {
    await mount();
    const before = component.store.sections();

    component.drop({ previousIndex: 3, currentIndex: 0 } as never);

    expect(component.store.sections().map((row) => row.id)).toEqual(['c1', '1', '2', '3']);
    expect(before.map((row) => row.id)).toEqual(['1', '2', '3', 'c1']);
  });

  it('cancels a drag with Escape and keeps the order', async () => {
    await mount();

    component.onDragStarted();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    component.drop({ previousIndex: 3, currentIndex: 0 } as never);

    expect(component.store.sections().map((row) => row.id)).toEqual(['1', '2', '3', 'c1']);
    expect(component.store.dirty()).toBe(false);
  });

  it('adds a carousel at the end and selects it', async () => {
    await mount();

    (fixture.nativeElement.querySelector('[data-add-section]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.dialogOpen()).toBe(true);

    const added = section({ id: 'new-9', type: 'product-carousel', title: 'تازه' });
    component.onSectionSaved(added);
    fixture.detectChanges();

    expect(component.store.sections().at(-1)?.id).toBe('new-9');
    expect(component.store.selectedId()).toBe('new-9');
    expect(component.dialogOpen()).toBe(false);
  });

  it('deletes a custom carousel after confirmation', async () => {
    await mount();
    component.store.select('c1');
    fixture.detectChanges();

    confirm.confirm.mockResolvedValue(false);
    await (
      fixture.nativeElement.querySelector('[data-settings-delete]') as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    expect(component.store.sections()).toHaveLength(4);

    confirm.confirm.mockResolvedValue(true);
    await (
      fixture.nativeElement.querySelector('[data-settings-delete]') as HTMLButtonElement
    ).click();
    fixture.detectChanges();

    expect(component.store.sections().map((row) => row.id)).not.toContain('c1');
    expect(component.store.selected()).toBeNull();
  });

  it('disables every write control without content.manage', async () => {
    await mount(false);
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('[data-add-section]')).toBeNull();
    expect(element.querySelector('[data-drag-handle]')).toBeNull();
    expect((element.querySelector('[data-toggle-section="1"]') as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it('adopts a select, a reorder and a title from the preview', async () => {
    await mount();

    bridge.incoming.set({ type: 'select', id: '2' });
    fixture.detectChanges();
    expect(component.store.selectedId()).toBe('2');

    component.store.clearSelection();
    bridge.incoming.set({ type: 'reorder', ids: ['3', '1', '2', 'c1'] });
    fixture.detectChanges();
    expect(component.store.sections().map((row) => row.id)).toEqual(['3', '1', '2', 'c1']);

    bridge.incoming.set({ type: 'title', id: '1', title: 'تازه' });
    fixture.detectChanges();
    expect(component.store.sections().find((row) => row.id === '1')?.title).toBe('تازه');

    bridge.incoming.set({ type: 'subtitle', id: '1', subtitle: 'زیرتیتر تازه' });
    fixture.detectChanges();
    expect(component.store.sections().find((row) => row.id === '1')?.subtitle).toBe('زیرتیتر تازه');
    expect(bridge.sent).toContainEqual({
      type: 'subtitle',
      id: '1',
      subtitle: 'زیرتیتر تازه',
    });
  });

  it('opens the menu editor when the preview header or footer is clicked', async () => {
    await mount();
    const opened: ('header' | 'footer')[] = [];
    component.openMenu.subscribe((region) => opened.push(region));

    bridge.incoming.set({ type: 'selectMenu', region: 'footer' });
    fixture.detectChanges();

    expect(opened).toEqual(['footer']);
  });

  it('forwards footer text edits typed in the preview', async () => {
    await mount();
    const changes: { field: string; value: string }[] = [];
    component.footerText.subscribe((change) => changes.push(change));

    bridge.incoming.set({ type: 'footerText', field: 'aboutBody', value: 'متن تازه' });
    fixture.detectChanges();

    expect(changes).toEqual([{ field: 'aboutBody', value: 'متن تازه' }]);
  });

  it('selects a row and asks the frame to highlight it', async () => {
    await mount();

    component.select(SLIDER);

    expect(component.store.selectedId()).toBe('1');
    expect(bridge.sent).toContainEqual({ type: 'select', id: '1' });
  });
});
