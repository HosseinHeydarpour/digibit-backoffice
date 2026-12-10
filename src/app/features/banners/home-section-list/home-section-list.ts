import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { ApiError } from '@shared/models';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { isOnline, OFFLINE_MESSAGE } from '@shared/utils/connectivity';
import { MenuItem } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { Menu } from 'primeng/menu';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { BehaviorSubject } from 'rxjs';

import {
  duplicateSection,
  hiddenSectionCount,
  isCustomSection,
  isLayoutDirty,
  moveSection,
  removeSection,
  setSectionVisibility,
  toSavePayload,
} from '../home-layout';
import { HomeSectionDialog } from '../home-section-dialog/home-section-dialog';
import { homeSectionIcon, homeSectionLabel } from '../home-section-meta';
import type { HomeSection } from '../models/home-section.model';
import { PreviewRefreshService } from '../preview-refresh';
import { HomeLayoutService } from '../services/home-layout.service';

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
    PersianDigitsPipe,
  ],
  templateUrl: './home-section-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeSectionList {
  private readonly layout = inject(HomeLayoutService);

  private readonly toast = inject(ToastService);

  private readonly confirm = inject(ConfirmService);

  private readonly preview = inject(PreviewRefreshService);

  private readonly permissions = inject(PERMISSIONS);

  private readonly reload$ = new BehaviorSubject<void>(undefined);

  /** The last server answer; `null` until the first successful load. */
  private readonly server = signal<readonly HomeSection[] | null>(null);

  /** The editable copy the user is looking at. */
  readonly sections = signal<readonly HomeSection[]>([]);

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
        this.saveError.set(null);
      },
      error: () => this.listError.set('دریافت چیدمان صفحه اصلی ناموفق بود'),
    });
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
