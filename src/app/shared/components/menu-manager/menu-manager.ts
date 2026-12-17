import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ToastService } from '@core/services/toast';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { ApiError } from '@shared/models';
import type { SelectOption } from '@shared/models';
import type { MenuIcon, MenuLayout, MenuLinkTargets } from '@shared/models/menu.model';
import { MenusService } from '@shared/services/menus';
import {
  FOOTER_COLUMN_COUNT,
  FOOTER_LINKS_MAX,
  FOOTER_LINK_LABEL_MAX,
  FOOTER_TITLE_MAX,
  HEADER_ITEMS_MAX,
  HEADER_LABEL_MAX,
  MENU_ICON_OPTIONS,
  addHeaderItem,
  addLink,
  cloneMenus,
  footerLinkHrefKey,
  footerLinkLabelKey,
  footerTitleKey,
  headerHrefKey,
  headerIconKey,
  headerLabelKey,
  isMenusDirty,
  linkTargetOptions,
  menusErrors,
  removeHeaderItem,
  removeLink,
  setColumnTitle,
  setHeaderHref,
  setHeaderIcon,
  setHeaderLabel,
  setLinkHref,
  setLinkLabel,
  toMenusPayload,
} from '@shared/utils/menu-layout';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';

export type MenuTab = 'header' | 'footer';

/**
 * The shared header/footer menu editor.
 *
 * The full page at `/menus` and the site-layout editor drawer both mount this
 * component, so header items, footer columns, link-target validation and
 * server field errors behave the same everywhere.
 */
@Component({
  selector: 'app-menu-manager',
  imports: [FormsModule, EmptyState, ErrorState, ButtonDirective, InputText, Select],
  templateUrl: './menu-manager.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MenuManager implements OnInit {
  private readonly service = inject(MenusService);
  private readonly toast = inject(ToastService);
  private readonly permissions = inject(PERMISSIONS);
  private readonly destroyRef = inject(DestroyRef);

  readonly initialTab = input<MenuTab>('header');

  readonly saved = output<void>();

  readonly tab = signal<MenuTab>('header');

  readonly headerItemsMax = HEADER_ITEMS_MAX;
  readonly headerLabelMax = HEADER_LABEL_MAX;
  readonly columnCount = FOOTER_COLUMN_COUNT;
  readonly titleMax = FOOTER_TITLE_MAX;
  readonly linkLabelMax = FOOTER_LINK_LABEL_MAX;
  readonly linksMax = FOOTER_LINKS_MAX;
  readonly headerLabelKey = headerLabelKey;
  readonly headerHrefKey = headerHrefKey;
  readonly headerIconKey = headerIconKey;
  readonly footerTitleKey = footerTitleKey;
  readonly footerLinkLabelKey = footerLinkLabelKey;
  readonly footerLinkHrefKey = footerLinkHrefKey;

  readonly iconOptions: SelectOption<MenuIcon>[] = MENU_ICON_OPTIONS.map((option) => ({
    label: option.label,
    value: option.value,
  }));

  private readonly baseline = signal<MenuLayout | null>(null);

  readonly layout = signal<MenuLayout>({
    header: { items: [] },
    footer: { columns: [] },
  });

  readonly loading = signal(true);

  readonly loadError = signal<string | null>(null);

  readonly saving = signal(false);

  readonly saveError = signal<string | null>(null);

  readonly submitAttempted = signal(false);

  private readonly touched = signal<ReadonlySet<string>>(new Set());

  private readonly serverErrors = signal<Readonly<Record<string, string[]>>>({});

  private readonly targets = signal<MenuLinkTargets | null>(null);

  readonly targetsError = signal(false);

  readonly linkTargetsLoading = signal(true);

  readonly canManage = computed(() => this.permissions().includes('content.manage'));

  readonly dirty = computed(() => isMenusDirty(this.baseline(), this.layout()));

  readonly errors = computed(() => menusErrors(this.layout()));

  readonly valid = computed(() => Object.keys(this.errors()).length === 0);

  readonly saveDisabled = computed(() => !this.canManage() || !this.dirty() || this.saving());

  readonly hasAnyContent = computed(
    () => this.layout().header.items.length > 0 || this.layout().footer.columns.length > 0,
  );

  private readonly baseTargetOptions = computed<SelectOption<string>[]>(() =>
    linkTargetOptions(this.targets()),
  );

  constructor() {
    effect(() => {
      this.tab.set(this.initialTab());
    });
  }

  ngOnInit(): void {
    this.load();
    this.loadTargets();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);

    this.service
      .get()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (layout) => {
          const copy = cloneMenus(layout);
          this.baseline.set(cloneMenus(copy));
          this.layout.set(copy);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.loadError.set('دریافت منوها ناموفق بود.');
        },
      });
  }

  retry(): void {
    this.load();
  }

  loadTargets(): void {
    this.linkTargetsLoading.set(true);
    this.targetsError.set(false);

    this.service
      .linkTargets()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (targets) => {
          this.targets.set(targets);
          this.linkTargetsLoading.set(false);
        },
        error: () => {
          this.linkTargetsLoading.set(false);
          this.targetsError.set(true);
        },
      });
  }

  setTab(tab: MenuTab): void {
    this.tab.set(tab);
  }

  optionsFor(href: string): SelectOption<string>[] {
    const options = this.baseTargetOptions();
    const current = href.trim();

    if (current === '' || options.some((option) => option.value === current)) {
      return options;
    }

    return [{ label: `آدرس فعلی: ${current}`, value: current }, ...options];
  }

  issue(key: string): string | null {
    const server = this.serverErrors()[key];

    if (server !== undefined && server.length > 0) {
      return server[0];
    }

    const client = this.errors()[key];

    if (client === undefined) {
      return null;
    }

    return this.submitAttempted() || this.touched().has(key) ? client : null;
  }

  touch(key: string): void {
    if (this.touched().has(key)) {
      return;
    }

    const next = new Set(this.touched());
    next.add(key);
    this.touched.set(next);
  }

  onHeaderLabel(index: number, value: string): void {
    this.layout.set(setHeaderLabel(this.layout(), index, value));
    this.clearServerError(headerLabelKey(index));
    this.saveError.set(null);
  }

  onHeaderHref(index: number, value: string | null): void {
    this.layout.set(setHeaderHref(this.layout(), index, value ?? ''));
    this.touch(headerHrefKey(index));
    this.clearServerError(headerHrefKey(index));
    this.saveError.set(null);
  }

  onHeaderIcon(index: number, value: MenuIcon): void {
    this.layout.set(setHeaderIcon(this.layout(), index, value));
    this.touch(headerIconKey(index));
    this.clearServerError(headerIconKey(index));
    this.saveError.set(null);
  }

  onAddHeaderItem(): void {
    if (!this.canManage()) {
      return;
    }

    this.layout.set(addHeaderItem(this.layout()));
    this.serverErrors.set({});
    this.saveError.set(null);
  }

  onRemoveHeaderItem(index: number): void {
    if (!this.canManage()) {
      return;
    }

    this.layout.set(removeHeaderItem(this.layout(), index));
    this.serverErrors.set({});
    this.saveError.set(null);
  }

  onFooterTitle(columnIndex: number, value: string): void {
    this.layout.set(setColumnTitle(this.layout(), columnIndex, value));
    this.clearServerError(footerTitleKey(columnIndex));
    this.saveError.set(null);
  }

  onFooterLabel(columnIndex: number, linkIndex: number, value: string): void {
    this.layout.set(setLinkLabel(this.layout(), columnIndex, linkIndex, value));
    this.clearServerError(footerLinkLabelKey(columnIndex, linkIndex));
    this.saveError.set(null);
  }

  onFooterHref(columnIndex: number, linkIndex: number, value: string | null): void {
    this.layout.set(setLinkHref(this.layout(), columnIndex, linkIndex, value ?? ''));
    this.touch(footerLinkHrefKey(columnIndex, linkIndex));
    this.clearServerError(footerLinkHrefKey(columnIndex, linkIndex));
    this.saveError.set(null);
  }

  onAddFooterLink(columnIndex: number): void {
    if (!this.canManage()) {
      return;
    }

    this.layout.set(addLink(this.layout(), columnIndex));
    this.serverErrors.set({});
    this.saveError.set(null);
  }

  onRemoveFooterLink(columnIndex: number, linkIndex: number): void {
    if (!this.canManage()) {
      return;
    }

    this.layout.set(removeLink(this.layout(), columnIndex, linkIndex));
    this.serverErrors.set({});
    this.saveError.set(null);
  }

  save(): void {
    if (!this.canManage() || this.saving()) {
      return;
    }

    this.submitAttempted.set(true);
    this.saveError.set(null);
    this.serverErrors.set({});

    if (!this.valid()) {
      this.saveError.set('خطاهای فرم را برطرف کنید.');
      return;
    }

    this.saving.set(true);

    this.service
      .save(toMenusPayload(this.layout()))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (savedLayout) => {
          const copy = cloneMenus(savedLayout);
          this.baseline.set(cloneMenus(copy));
          this.layout.set(copy);
          this.saving.set(false);
          this.submitAttempted.set(false);
          this.touched.set(new Set());
          this.serverErrors.set({});
          this.toast.success('منوها ذخیره شد.');
          this.saved.emit();
        },
        error: (error: unknown) => {
          this.saving.set(false);

          if (error instanceof ApiError) {
            this.serverErrors.set(error.fields ?? {});
            this.saveError.set(error.message || 'ذخیرهٔ منوها ناموفق بود.');
            return;
          }

          this.saveError.set('ذخیرهٔ منوها ناموفق بود.');
        },
      });
  }

  private clearServerError(key: string): void {
    const current = this.serverErrors();

    if (!(key in current)) {
      return;
    }

    const next = { ...current };
    delete next[key];
    this.serverErrors.set(next);
  }
}
