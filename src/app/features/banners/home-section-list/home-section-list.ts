import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  HostListener,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import type { FooterTextField } from '@shared/models/menu.model';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { Tooltip } from 'primeng/tooltip';

import { HomeLayoutStore } from '../home-layout.store';
import { HomeSectionDialog } from '../home-section-dialog/home-section-dialog';
import { homeSectionIcon, homeSectionLabel } from '../home-section-meta';
import { HomeSectionSettings } from '../home-section-settings/home-section-settings';
import type { HomeSection } from '../models/home-section.model';
import { PreviewBridgeService } from '../preview-bridge/preview-bridge';

/**
 * The left column (BO-SL-01..09): the section list, or the selected section's
 * settings. The store owns every draft value; this component only chooses what
 * to render and forwards gestures.
 */
@Component({
  selector: 'app-home-section-list',
  imports: [
    DragDropModule,
    ButtonDirective,
    Dialog,
    EmptyState,
    ErrorState,
    HomeSectionDialog,
    HomeSectionSettings,
    PersianDigitsPipe,
    Tooltip,
  ],
  templateUrl: './home-section-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeSectionList {
  private readonly confirm = inject(ConfirmService);
  private readonly bridge = inject(PreviewBridgeService);
  private readonly toast = inject(ToastService);

  readonly store = inject(HomeLayoutStore);

  readonly editable = input(true);

  readonly manageSlides = output<void>();

  readonly openMenu = output<'header' | 'footer'>();

  readonly footerText = output<{ field: FooterTextField; value: string }>();

  readonly dialogOpen = signal(false);

  readonly dragActive = signal(false);

  readonly viewState = this.store.viewState;

  readonly selected = this.store.selected;

  private blockedNoticeShown = false;

  /** Escape marks the in-flight CDK drag as cancelled; `drop()` then ignores it. */
  private dragCancelled = false;

  constructor() {
    effect(() => {
      const message = this.bridge.incoming();

      if (message === null) {
        return;
      }

      switch (message.type) {
        case 'select':
          if (this.store.sections().some((row) => String(row.id) === message.id)) {
            this.store.select(message.id);
          }
          break;
        case 'reorder':
          if (this.editable()) {
            this.store.reorder(message.ids);
          }
          break;
        case 'title':
          if (this.editable()) {
            this.store.setTitle(message.id, message.title);
            this.bridge.send({ type: 'title', id: message.id, title: message.title });
          }
          break;
        case 'subtitle':
          if (this.editable()) {
            this.store.setSubtitle(message.id, message.subtitle);
            this.bridge.send({
              type: 'subtitle',
              id: message.id,
              subtitle: message.subtitle,
            });
          }
          break;
        case 'navigate-blocked':
          this.notifyBlockedLink();
          break;
        case 'selectMenu':
          if (this.editable()) {
            this.openMenu.emit(message.region);
          }
          break;
        case 'footerText':
          if (this.editable()) {
            this.footerText.emit({ field: message.field, value: message.value });
          }
          break;
        default:
          break;
      }

      this.bridge.incoming.set(null);
    });
  }

  label(section: HomeSection): string {
    return homeSectionLabel(section.type);
  }

  icon(section: HomeSection): string {
    return homeSectionIcon(section.type);
  }

  select(section: HomeSection): void {
    this.store.select(section.id);
    this.bridge.send({ type: 'select', id: String(section.id) });
  }

  toggle(section: HomeSection): void {
    if (!this.editable()) {
      return;
    }

    this.store.toggle(section.id);
  }

  move(index: number, delta: -1 | 1): void {
    if (!this.editable()) {
      return;
    }

    this.store.moveBy(index, delta);
  }

  onDragStarted(): void {
    this.dragActive.set(true);
    this.dragCancelled = false;
  }

  onDragEnded(): void {
    this.dragActive.set(false);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.dragActive()) {
      this.dragActive.set(false);
      this.dragCancelled = true;
    }
  }

  drop(event: CdkDragDrop<readonly HomeSection[]>): void {
    if (!this.editable()) {
      return;
    }

    if (this.dragCancelled) {
      this.dragCancelled = false;
      return;
    }

    this.store.move(event.previousIndex, event.currentIndex);
  }

  openCreate(): void {
    if (!this.editable()) {
      return;
    }

    this.dialogOpen.set(true);
  }

  closeDialog(): void {
    this.dialogOpen.set(false);
  }

  onDialogVisibility(visible: boolean): void {
    this.dialogOpen.set(visible);
  }

  onSectionSaved(section: HomeSection): void {
    this.store.add(section);
    this.toast.info('کاروسل اضافه شد؛ برای اعمال، چیدمان را ذخیره کن.');
    this.closeDialog();
  }

  async resetLayout(): Promise<void> {
    if (!this.editable()) {
      return;
    }

    const confirmed = await this.confirm.confirm({
      message: 'چیدمان به حالت پیش‌فرض برمی‌گردد و کاروسل‌های سفارشی حذف می‌شوند. مطمئنی؟',
      header: 'بازگردانی چیدمان پیش‌فرض',
      acceptLabel: 'بازگردانی',
      danger: true,
    });

    if (confirmed) {
      this.store.reset();
    }
  }

  /**
   * One sentence for an invalid row, so the panel explains why save is off
   * without repeating the validator under every field.
   */
  readonly invalid = computed(() => !this.store.valid());

  private notifyBlockedLink(): void {
    if (this.blockedNoticeShown) {
      return;
    }

    this.blockedNoticeShown = true;
    this.toast.info('لینک‌ها داخل پیش‌نمایش باز نمی‌شوند؛ برای دیدن صفحه از تب جدید استفاده کن.');
  }
}
