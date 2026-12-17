import type { ToastService } from '@core/services/toast';
import { ApiError } from '@shared/models';
import { NEVER, Observable, of, throwError } from 'rxjs';

import { HomeLayoutStore } from './home-layout.store';
import type { HomeSection } from './models/home-section.model';
import type { PreviewRefreshService } from './preview-refresh';
import type { HomeLayoutService } from './services/home-layout.service';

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

const CUSTOM: HomeSection = section({
  id: 'c1',
  type: 'product-carousel',
  title: 'ویژه',
  subtitle: null,
  order: 2,
  config: { source: 'newest', count: 8 },
});

const LAYOUT = { sections: [section(), CUSTOM] };

class LayoutStub {
  rows: readonly HomeSection[] = LAYOUT.sections;

  failGet = false;

  hang = false;

  saveCalls: { sections: readonly unknown[] }[] = [];

  saveError: unknown = null;

  resetError: unknown = null;

  resetCalls = 0;

  get(): Observable<{ sections: readonly HomeSection[] }> {
    if (this.hang) {
      return NEVER;
    }

    return this.failGet ? throwError(() => new Error('offline')) : of({ sections: this.rows });
  }

  save(input: { sections: readonly unknown[] }) {
    this.saveCalls.push(input);

    if (this.saveError !== null) {
      return throwError(() => this.saveError);
    }

    this.rows = (input.sections as HomeSection[]).map((row, index) => ({
      ...row,
      id: row.id ?? `new-${index}`,
      order: index + 1,
    }));

    return of({ sections: this.rows });
  }

  reset() {
    this.resetCalls++;

    if (this.resetError !== null) {
      return throwError(() => this.resetError);
    }

    this.rows = [section()];

    return of({ sections: this.rows });
  }
}

describe('HomeLayoutStore (BO-UI-02)', () => {
  let layout: LayoutStub;
  let preview: { refresh: ReturnType<typeof vi.fn> };
  let toast: { success: ReturnType<typeof vi.fn> };
  let store: HomeLayoutStore;

  beforeEach(() => {
    layout = new LayoutStub();
    preview = { refresh: vi.fn() };
    toast = { success: vi.fn() };
    store = new HomeLayoutStore(
      layout as unknown as HomeLayoutService,
      preview as unknown as PreviewRefreshService,
      toast as unknown as ToastService,
    );
  });

  function load(): void {
    store.load();
  }

  it('loads the layout and starts clean', () => {
    load();

    expect(store.sections().map((row) => row.id)).toEqual(['1', 'c1']);
    expect(store.viewState()).toBe('data');
    expect(store.dirty()).toBe(false);
    expect(store.canSave()).toBe(false);
  });

  it('shows loading, then an error with a retry', () => {
    layout.hang = true;
    load();
    expect(store.viewState()).toBe('loading');

    layout = new LayoutStub();
    layout.failGet = true;
    store = new HomeLayoutStore(
      layout as unknown as HomeLayoutService,
      preview as unknown as PreviewRefreshService,
      toast as unknown as ToastService,
    );
    load();
    expect(store.viewState()).toBe('error');

    layout.failGet = false;
    store.retry();
    expect(store.viewState()).toBe('data');
  });

  it('marks a move and a toggle dirty without sending a request', () => {
    load();

    store.move(0, 1);
    expect(store.dirty()).toBe(true);
    expect(layout.saveCalls).toHaveLength(0);

    store.toggle('1');
    expect(store.sections().find((row) => row.id === '1')?.isVisible).toBe(false);
  });

  it('keeps the draft valid and allows save after a real change', () => {
    load();
    store.setTitle('1', 'تیتر تازه');
    store.setSubtitle('1', 'زیرتیتر تازه');

    expect(store.dirty()).toBe(true);
    expect(store.valid()).toBe(true);
    expect(store.canSave()).toBe(true);
    expect(store.sections()[0].subtitle).toBe('زیرتیتر تازه');
  });

  it('disables save when a custom carousel has no title or a bad count', () => {
    load();
    store.setTitle('c1', '');

    expect(store.valid()).toBe(false);
    expect(store.canSave()).toBe(false);

    store.setTitle('c1', 'ویژه');
    store.setConfig('c1', { source: 'newest', count: 2 });
    expect(store.valid()).toBe(false);
  });

  it('sends the ordered payload once and replaces the baseline on success', () => {
    load();
    store.move(0, 1);
    store.save();

    expect(layout.saveCalls).toHaveLength(1);
    expect(layout.saveCalls[0].sections.map((row) => (row as HomeSection).id)).toEqual(['c1', '1']);
    expect(store.dirty()).toBe(false);
    expect(store.saving()).toBe(false);
    expect(preview.refresh).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenCalledWith('چیدمان صفحه اصلی ذخیره شد.');
  });

  it('does not send a clean layout', () => {
    load();
    store.save();

    expect(layout.saveCalls).toHaveLength(0);
  });

  it('keeps the draft and the message when a save fails', () => {
    layout.saveError = new ApiError('VALIDATION', 'چیدمان معتبر نیست.', 422, {
      'sections[0].title': ['عنوان کاروسل باید بین ۱ تا ۶۰ کاراکتر باشد.'],
    });
    load();
    store.setTitle('1', 'تازه');
    store.save();

    expect(store.dirty()).toBe(true);
    expect(store.saveError()).toBe('عنوان کاروسل باید بین ۱ تا ۶۰ کاراکتر باشد.');
    expect(store.saving()).toBe(false);
  });

  it('resets after the page confirms and refreshes the preview', () => {
    load();
    store.select('c1');
    store.reset();

    expect(layout.resetCalls).toBe(1);
    expect(store.sections()).toHaveLength(1);
    expect(store.selectedId()).toBeNull();
    expect(store.dirty()).toBe(false);
    expect(preview.refresh).toHaveBeenCalledTimes(1);
  });

  it('adds a custom carousel at the end and selects it', () => {
    load();
    const added = section({ id: 'new-9', type: 'product-carousel', title: 'تازه' });

    store.add(added);

    expect(store.sections().at(-1)?.id).toBe('new-9');
    expect(store.selectedId()).toBe('new-9');
    expect(store.dirty()).toBe(true);
  });

  it('removes only a custom carousel and clears its selection', () => {
    load();
    store.select('c1');

    store.removeCustom('1');
    expect(store.sections()).toHaveLength(2);

    store.removeCustom('c1');
    expect(store.sections().map((row) => row.id)).toEqual(['1']);
    expect(store.selectedId()).toBeNull();
  });

  it('applies a reorder only when the ids describe the rows', () => {
    load();

    store.reorder(['c1', '1']);
    expect(store.sections().map((row) => row.id)).toEqual(['c1', '1']);

    store.reorder(['c1']);
    expect(store.sections().map((row) => row.id)).toEqual(['c1', '1']);
  });

  it('tracks the selection and the unsaved guard flag', () => {
    load();
    store.select('1');
    expect(store.selected()?.id).toBe('1');

    store.setTitle('1', 'تازه');
    expect(store.hasUnsavedChanges()).toBe(true);

    store.clearSelection();
    expect(store.selected()).toBeNull();
  });
});
