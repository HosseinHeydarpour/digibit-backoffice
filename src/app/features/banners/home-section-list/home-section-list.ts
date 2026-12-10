import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { ApiError } from '@shared/models';
import type { EntityId, SelectOption } from '@shared/models';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { isOnline, OFFLINE_MESSAGE } from '@shared/utils/connectivity';
import { MenuItem } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';
import { Menu } from 'primeng/menu';
import { Select } from 'primeng/select';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { BehaviorSubject } from 'rxjs';

import {
  duplicateSection,
  hiddenSectionCount,
  isCustomSection,
  isLayoutDirty,
  moveSection,
  removeSection,
  sectionTitleMax,
  setFixedCollection,
  setSectionTitle,
  setSectionVisibility,
  toSavePayload,
} from '../home-layout';
import { HomeSectionDialog } from '../home-section-dialog/home-section-dialog';
import { homeSectionIcon, homeSectionLabel, supportsCollection } from '../home-section-meta';
import type { HomeSection } from '../models/home-section.model';
import { PreviewBridgeService } from '../preview-bridge/preview-bridge';
import { PreviewRefreshService } from '../preview-refresh';
import { HomeLayoutService } from '../services/home-layout.service';
import { SectionLookupService } from '../services/section-lookup.service';

type SectionsView = 'loading' | 'error' | 'empty' | 'data';

/**
 * The sections tab of «چیدمان سایت» (BO-L23..L33).
 *
 * The editor is LOCAL until «ذخیره چیدمان»: a drag, a toggle and a delete only
 * change the signal, so the preview and the site cannot disagree with an
 * accidental click. `dirty` compares the local array with the last server
 * answer; `save()` sends the whole ordered array in one PUT and replaces the
 * baseline with the response.
 *
 * Fixed sections have no delete button. They are the storefront's eleven
 * building blocks; hiding is their only off switch, and `removeSection` refuses
 * a fixed id even if a stale template asks.
 */
@Component({
  selector: 'app-home-section-list',
  imports: [
    DragDropModule,
    FormsModule,
    ToggleSwitch,
    Menu,
    Dialog,
    ButtonDirective,
    ErrorState,
    EmptyState,
    HomeSectionDialog,
    InputText,
    PersianDigitsPipe,
    Select,
  ],
  templateUrl: './home-section-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeSectionList {
  private readonly layout = inject(HomeLayoutService);

  private readonly toast = inject(ToastService);

  private readonly confirm = inject(ConfirmService);

  private readonly preview = inject(PreviewRefreshService);

  private readonly bridge = inject(PreviewBridgeService);

  private readonly lookup = inject(SectionLookupService);

  private readonly permissions = inject(PERMISSIONS);

  private readonly reload$ = new BehaviorSubject<void>(undefined);

  /** The last server answer; `null` until the first successful load. */
  private readonly server = signal<readonly HomeSection[] | null>(null);

  /** The editable copy the user is looking at. */
  readonly sections = signal<readonly HomeSection[]>([]);

  /** The row highlighted in the panel and inside the preview. */
  readonly selectedId = signal<HomeSection['id'] | null>(null);

  readonly collections = signal<SelectOption<EntityId>[]>([]);

  readonly collectionsFailed = signal(false);

  readonly collectionOptions = computed<SelectOption<EntityId | null>[]>(() => [
    { label: 'پیش‌فرض', value: null },
    ...this.collections(),
  ]);

  private blockedNoticeShown = false;

  readonly listError = signal<string | null>(null);

  readonly saveError = signal<string | null>(null);

  readonly saving = signal(false);

  readonly resetting = signal(false);

  readonly dialogOpen = signal(false);

  readonly editing = signal<HomeSection | null>(null);

  readonly canManage = computed(() => this.permissions().includes('content.manage'));

  readonly dirty = computed(() => isLayoutDirty(this.server(), this.sections()));

  readonly hiddenCount = computed(() => hiddenSectionCount(this.sections()));

  readonly viewState = computed<SectionsView>(() => {
    if (this.listError()) {
      return 'error';
    }

    if (this.server() === null) {
      return 'loading';
    }

    return this.sections().length === 0 ? 'empty' : 'data';
  });

  constructor() {
    this.reload$.pipe(takeUntilDestroyed()).subscribe(() => this.load());
    this.loadCollections();

    effect(() => {
      const message = this.bridge.incoming();

      if (message === null) {
        return;
      }

      switch (message.type) {
        case 'select':
          this.applyPreviewSelection(message.id);
          break;
        case 'reorder':
          this.applyPreviewOrder(message.ids);
          break;
        case 'title':
          this.applyPreviewTitle(message.id, message.title);
          break;
        case 'navigate-blocked':
          this.notifyBlockedLink();
          break;
        default:
          break;
      }

      // Each message is consumed once; leaving it set would replay a reorder or
      // a toast on the next unrelated signal change.
      this.bridge.incoming.set(null);
    });
  }

  /** The page's `CanDeactivate` guard asks this. */
  hasUnsavedChanges(): boolean {
    return this.dirty();
  }

  retry(): void {
    this.reload$.next();
  }

  label(section: HomeSection): string {
    return homeSectionLabel(section.type);
  }

  icon(section: HomeSection): string {
    return homeSectionIcon(section.type);
  }

  /** A row click selects it here and scrolls/highlights it inside the frame. */
  selectRow(section: HomeSection): void {
    this.selectedId.set(section.id);
    this.bridge.send({ type: 'select', id: String(section.id) });
  }

  /** The row's own limit, used by the inline title input's `maxlength`. */
  titleMax(section: HomeSection): number {
    return sectionTitleMax(section);
  }

  /** True for the four fixed product sections that may use a collection. */
  supportsCollection(section: HomeSection): boolean {
    return supportsCollection(section.type);
  }

  /** A local config change; the save bar is still the one write. */
  setCollection(section: HomeSection, collectionId: EntityId | null): void {
    if (!this.canManage()) {
      return;
    }

    this.sections.set(setFixedCollection(this.sections(), section.id, collectionId));
  }

  /** The picker's source; retried from the header hint when it fails. */
  loadCollections(): void {
    this.collectionsFailed.set(false);

    this.lookup.activeCollections().subscribe({
      next: (rows) => {
        this.collections.set(
          rows.map((row) => ({
            label: `${row.name} (${row.type === 'manual' ? 'دستی' : 'خودکار'})`,
            value: row.id,
          })),
        );
      },
      error: () => this.collectionsFailed.set(true),
    });
  }

  /**
   * The inline title edit is committed on change, not on every keystroke: a
   * fixed row may be cleared (the partial then shows its default), while a
   * custom carousel keeps its last valid title. The input is rewritten from the
   * stored value so a rejected clear cannot stay on screen.
   */
  onTitleChange(section: HomeSection, event: Event): void {
    if (!this.canManage()) {
      return;
    }

    const input = event.target as HTMLInputElement;
    const next = setSectionTitle(this.sections(), section.id, input.value);

    this.sections.set(next);
    input.value = next.find((row) => row.id === section.id)?.title ?? '';
  }

  isCustom(section: HomeSection): boolean {
    return isCustomSection(section);
  }

  /** Local only; `save()` is the one write. */
  setVisible(section: HomeSection, isVisible: boolean): void {
    if (!this.canManage()) {
      return;
    }

    this.sections.set(setSectionVisibility(this.sections(), section.id, isVisible));
  }

  move(index: number, delta: -1 | 1): void {
    if (!this.canManage()) {
      return;
    }

    this.sections.set(moveSection(this.sections(), index, index + delta));
  }

  drop(event: CdkDragDrop<readonly HomeSection[]>): void {
    if (!this.canManage() || event.previousIndex === event.currentIndex) {
      return;
    }

    this.sections.set(moveSection(this.sections(), event.previousIndex, event.currentIndex));
  }

  openCreate(): void {
    if (!this.canManage()) {
      return;
    }

    this.editing.set(null);
    this.dialogOpen.set(true);
  }

  openEdit(section: HomeSection): void {
    if (!this.canManage() || !isCustomSection(section)) {
      return;
    }

    this.editing.set(section);
    this.dialogOpen.set(true);
  }

  /** A local copy; the save bar is what writes it. */
  duplicate(section: HomeSection): void {
    if (!this.canManage() || !isCustomSection(section)) {
      return;
    }

    const copy = duplicateSection(section, this.sections().length + 1);

    this.sections.set([...this.sections(), copy]);
    this.toast.info('نسخهٔ کپی اضافه شد؛ برای اعمال، چیدمان را ذخیره کن.');
  }

  closeDialog(): void {
    this.dialogOpen.set(false);
    this.editing.set(null);
  }

  onDialogVisibility(visible: boolean): void {
    this.dialogOpen.set(visible);

    if (!visible) {
      this.editing.set(null);
    }
  }

  onSectionSaved(section: HomeSection): void {
    const current = this.editing();

    if (current !== null) {
      this.sections.set(this.sections().map((row) => (row.id === section.id ? section : row)));
      this.toast.info('کاروسل ویرایش شد؛ برای اعمال، چیدمان را ذخیره کن.');
    } else {
      this.sections.set([...this.sections(), { ...section, order: this.sections().length + 1 }]);
      this.toast.info('کاروسل اضافه شد؛ برای اعمال، چیدمان را ذخیره کن.');
    }

    this.selectedId.set(section.id);
    this.closeDialog();
  }

  /** Only a custom carousel reaches this; a fixed section has no delete. */
  async remove(section: HomeSection): Promise<void> {
    if (!this.canManage() || !isCustomSection(section)) {
      return;
    }

    const confirmed = await this.confirm.confirm({
      message: `کاروسل «${section.title ?? 'بدون عنوان'}» از چیدمان حذف می‌شود. مطمئنی؟`,
      header: 'حذف کاروسل',
      acceptLabel: 'حذف',
      danger: true,
    });

    if (!confirmed || !this.canManage()) {
      return;
    }

    const current = this.sections().find((row) => row.id === section.id);

    if (current === undefined || !isCustomSection(current)) {
      return;
    }

    this.sections.set(removeSection(this.sections(), section.id));

    if (this.selectedId() === section.id) {
      this.selectedId.set(null);
    }

    this.toast.info('کاروسل از چیدمان حذف شد؛ برای اعمال، چیدمان را ذخیره کن.');
  }

  save(): void {
    if (!this.canManage() || !this.dirty() || this.saving() || this.resetting()) {
      return;
    }

    if (!isOnline()) {
      this.toast.warning(OFFLINE_MESSAGE);
      return;
    }

    this.saving.set(true);
    this.saveError.set(null);

    this.layout.save({ sections: toSavePayload(this.sections()) }).subscribe({
      next: (layout) => {
        this.server.set(layout.sections);
        this.sections.set(layout.sections);
        this.keepSelection(layout.sections);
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

  async reset(): Promise<void> {
    if (!this.canManage() || this.resetting() || this.saving()) {
      return;
    }

    if (!isOnline()) {
      this.toast.warning(OFFLINE_MESSAGE);
      return;
    }

    const confirmed = await this.confirm.confirm({
      message: 'چیدمان به حالت پیش‌فرض برمی‌گردد و کاروسل‌های سفارشی حذف می‌شوند. مطمئنی؟',
      header: 'بازگردانی چیدمان پیش‌فرض',
      acceptLabel: 'بازگردانی',
      danger: true,
    });

    if (!confirmed || !this.canManage()) {
      return;
    }

    this.resetting.set(true);
    this.saveError.set(null);

    this.layout.reset().subscribe({
      next: (layout) => {
        this.server.set(layout.sections);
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

  /** The phone row menu; the desktop row has the same actions as buttons. */
  rowMenu(section: HomeSection, index: number): MenuItem[] {
    const last = this.sections().length - 1;
    const items: MenuItem[] = [
      {
        label: 'انتقال به بالا',
        icon: 'pi pi-arrow-up',
        disabled: index === 0,
        command: () => this.move(index, -1),
      },
      {
        label: 'انتقال به پایین',
        icon: 'pi pi-arrow-down',
        disabled: index === last,
        command: () => this.move(index, 1),
      },
    ];

    if (isCustomSection(section)) {
      items.push(
        {
          label: 'ویرایش',
          icon: 'pi pi-pencil',
          command: () => this.openEdit(section),
        },
        {
          label: 'کپی',
          icon: 'pi pi-copy',
          command: () => this.duplicate(section),
        },
        { separator: true },
        {
          label: 'حذف',
          icon: 'pi pi-trash',
          command: () => void this.remove(section),
        },
      );
    }

    return items;
  }

  private load(): void {
    this.listError.set(null);

    this.layout.get().subscribe({
      next: (layout) => {
        this.server.set(layout.sections);
        this.sections.set(layout.sections);
        this.keepSelection(layout.sections);
        this.saveError.set(null);
      },
      error: () => this.listError.set('دریافت چیدمان صفحه اصلی ناموفق بود'),
    });
  }

  /** A selection that no longer exists cannot stay highlighted. */
  private keepSelection(rows: readonly HomeSection[]): void {
    const selected = this.selectedId();

    if (selected !== null && !rows.some((row) => row.id === selected)) {
      this.selectedId.set(null);
    }
  }

  private applyPreviewSelection(id: string): void {
    if (this.sections().some((row) => String(row.id) === id)) {
      this.selectedId.set(id);
    }
  }

  /**
   * A drop inside the frame sends the new id order. The array is only replaced
   * when the ids describe exactly the rows on screen, so a stale or partial
   * message cannot delete a section from the draft.
   */
  private applyPreviewOrder(ids: readonly string[]): void {
    if (!this.canManage()) {
      return;
    }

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

  /** An inline title edit inside the frame lands in the same draft. */
  private applyPreviewTitle(id: string, title: string): void {
    if (!this.canManage()) {
      return;
    }

    const target = this.sections().find((row) => String(row.id) === id);

    if (target === undefined) {
      return;
    }

    const next = setSectionTitle(this.sections(), target.id, title);
    const previous = target.title ?? '';

    // A custom carousel cannot be emptied; tell the frame to put its title back.
    if (next === this.sections()) {
      this.bridge.send({ type: 'title', id, title: previous });
      return;
    }

    this.sections.set(next);
    this.bridge.send({
      type: 'title',
      id,
      title: next.find((row) => row.id === target.id)?.title ?? '',
    });
  }

  private notifyBlockedLink(): void {
    if (this.blockedNoticeShown) {
      return;
    }

    this.blockedNoticeShown = true;
    this.toast.info('لینک‌ها داخل پیش‌نمایش باز نمی‌شوند؛ برای دیدن صفحه از تب جدید استفاده کن.');
  }

  /** The first field message from a 422, if the server sent one. */
  private messageFrom(error: unknown): string | undefined {
    if (!(error instanceof ApiError)) {
      return undefined;
    }

    return Object.values(error.fields ?? {})
      .flat()
      .at(0);
  }
}
