/* eslint-disable @angular-eslint/prefer-inject -- the spec instantiates this store with plain stubs, without a TestBed. */
import { Injectable, computed, signal } from '@angular/core';
import { ToastService } from '@core/services/toast';
import { ApiError } from '@shared/models';
import type { EntityId } from '@shared/models';

import {
  hiddenSectionCount,
  isCustomSection,
  isLayoutDirty,
  isSectionValid,
  moveSection,
  removeSection,
  setSectionConfig,
  setSectionSubtitle,
  setSectionTitle,
  setSectionVisibility,
  toSavePayload,
} from './home-layout';
import type { HomeSection, HomeSectionConfig, HomeLayoutInput } from './models/home-section.model';
import { PreviewRefreshService } from './preview-refresh';
import { HomeLayoutService } from './services/home-layout.service';

export type LayoutView = 'loading' | 'error' | 'empty' | 'data';

/**
 * The draft layout behind the editor (BO-UI-02).
 *
 * Provided on `BannersPage`, so every draft and selection dies with the page.
 * The server answer is the baseline: `dirty` compares the two, `save()` replaces
 * the baseline only after the PUT succeeds, and every write operation is pure
 * array replacement so a spec can drive the store without a TestBed.
 */
@Injectable()
export class HomeLayoutStore {
  constructor(
    private readonly layout: HomeLayoutService,
    private readonly preview: PreviewRefreshService,
    private readonly toast: ToastService,
  ) {}

  /** The last server answer; `null` until the first successful load. */
  private readonly baseline = signal<readonly HomeSection[] | null>(null);

  readonly sections = signal<readonly HomeSection[]>([]);

  readonly selectedId = signal<EntityId | null>(null);

  readonly loading = signal(false);

  readonly saving = signal(false);

  readonly resetting = signal(false);

  readonly loadError = signal<string | null>(null);

  readonly saveError = signal<string | null>(null);

  readonly selected = computed(
    () => this.sections().find((section) => section.id === this.selectedId()) ?? null,
  );

  readonly dirty = computed(() => isLayoutDirty(this.baseline(), this.sections()));

  readonly valid = computed(() => this.sections().every((section) => isSectionValid(section)));

  readonly canSave = computed(
    () => this.dirty() && this.valid() && !this.saving() && !this.resetting(),
  );

  readonly hiddenCount = computed(() => hiddenSectionCount(this.sections()));

  readonly viewState = computed<LayoutView>(() => {
    if (this.loadError() !== null) {
      return 'error';
    }

    if (this.baseline() === null || this.loading()) {
      return 'loading';
    }

    return this.sections().length === 0 ? 'empty' : 'data';
  });

  load(): void {
    if (this.loading()) {
      return;
    }

    this.loading.set(true);
    this.loadError.set(null);

    this.layout.get().subscribe({
      next: (layout) => {
        this.baseline.set(layout.sections);
        this.sections.set(layout.sections);
        this.keepSelection();
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.loadError.set('دریافت چیدمان صفحه اصلی ناموفق بود');
      },
    });
  }

  retry(): void {
    this.load();
  }

  select(id: EntityId | null): void {
    this.selectedId.set(id);
  }

  clearSelection(): void {
    this.selectedId.set(null);
  }

  /** A local reorder; the PUT happens only in `save()`. */
  move(from: number, to: number): void {
    this.sections.set(moveSection(this.sections(), from, to));
  }

  moveBy(index: number, delta: -1 | 1): void {
    this.move(index, index + delta);
  }

  /**
   * A drop inside the iframe sends the id order. The array is only replaced when
   * the ids describe exactly the rows on screen, so a stale message cannot
   * delete a section from the draft.
   */
  reorder(ids: readonly string[]): void {
    const rows = this.sections();

    if (ids.length !== rows.length) {
      return;
    }

    const byId = new Map(rows.map((row) => [String(row.id), row]));
    const next: HomeSection[] = [];

    for (const id of ids) {
      const row = byId.get(id);

      if (row === undefined || next.includes(row)) {
        return;
      }

      next.push(row);
    }

    this.sections.set(next);
  }

  toggle(id: EntityId): void {
    const section = this.sections().find((row) => row.id === id);

    if (section === undefined) {
      return;
    }

    this.sections.set(setSectionVisibility(this.sections(), id, !section.isVisible));
  }

  setTitle(id: EntityId, title: string): void {
    this.sections.set(setSectionTitle(this.sections(), id, title));
  }

  setSubtitle(id: EntityId, subtitle: string): void {
    this.sections.set(setSectionSubtitle(this.sections(), id, subtitle));
  }

  setConfig(id: EntityId, config: HomeSectionConfig | null): void {
    this.sections.set(setSectionConfig(this.sections(), id, config));
  }

  /** A freshly built carousel is appended and selected in one step. */
  add(section: HomeSection): void {
    this.sections.set([...this.sections(), { ...section, order: this.sections().length + 1 }]);
    this.selectedId.set(section.id);
  }

  /** Only a custom carousel can be removed; a fixed row's switch is its off. */
  removeCustom(id: EntityId): void {
    const target = this.sections().find((row) => row.id === id);

    if (target === undefined || !isCustomSection(target)) {
      return;
    }

    this.sections.set(removeSection(this.sections(), id));

    if (this.selectedId() === id) {
      this.selectedId.set(null);
    }
  }

  hasUnsavedChanges(): boolean {
    return this.dirty();
  }

  save(): void {
    if (!this.canSave()) {
      return;
    }

    this.saving.set(true);
    this.saveError.set(null);

    const input: HomeLayoutInput = { sections: toSavePayload(this.sections()) };

    this.layout.save(input).subscribe({
      next: (layout) => {
        this.baseline.set(layout.sections);
        this.sections.set(layout.sections);
        this.keepSelection();
        this.saving.set(false);
        this.toast.success('چیدمان صفحه اصلی ذخیره شد.');
        this.preview.refresh();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.saveError.set(
          this.messageFrom(error) ?? 'ذخیره چیدمان انجام نشد. تغییرات حفظ شد؛ دوباره تلاش کن.',
        );
      },
    });
  }

  /** The confirm question belongs to the page; this only writes. */
  reset(): void {
    if (this.saving() || this.resetting()) {
      return;
    }

    this.resetting.set(true);
    this.saveError.set(null);

    this.layout.reset().subscribe({
      next: (layout) => {
        this.baseline.set(layout.sections);
        this.sections.set(layout.sections);
        this.selectedId.set(null);
        this.resetting.set(false);
        this.toast.success('چیدمان به حالت پیش‌فرض برگشت.');
        this.preview.refresh();
      },
      error: (error: unknown) => {
        this.resetting.set(false);
        this.saveError.set(
          this.messageFrom(error) ?? 'بازگردانی چیدمان انجام نشد؛ دوباره تلاش کن.',
        );
      },
    });
  }

  private keepSelection(): void {
    const selected = this.selectedId();

    if (selected !== null && !this.sections().some((row) => row.id === selected)) {
      this.selectedId.set(null);
    }
  }

  private messageFrom(error: unknown): string | undefined {
    if (!(error instanceof ApiError)) {
      return undefined;
    }

    return (
      Object.values(error.fields ?? {})
        .flat()
        .at(0) ?? error.message
    );
  }
}
