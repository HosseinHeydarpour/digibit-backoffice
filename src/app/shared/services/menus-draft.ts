// src/app/shared/services/menus-draft.ts
//
// The draft state behind the shared header/footer menu editor. Provided by the
// `/menus` page and the site-layout editor, so the inline preview and the drawer
// edit the same draft and the topbar save can persist it.

import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ToastService } from '@core/services/toast';
import { ApiError } from '@shared/models';
import type { SelectOption } from '@shared/models';
import type {
  FooterColumnKind,
  FooterSocialNetwork,
  FooterTextField,
  MenuIcon,
  MenuLayout,
  MenuLinkTargets,
} from '@shared/models/menu.model';
import { MenusService } from '@shared/services/menus';
import {
  EMPTY_FOOTER_TEXTS,
  addFooterColumn,
  addHeaderItem,
  addLink,
  cloneMenus,
  footerLinkHrefKey,
  footerLinkLabelKey,
  footerSocialHrefKey,
  footerTextKey,
  footerTitleKey,
  headerHrefKey,
  headerIconKey,
  headerLabelKey,
  isMenusDirty,
  linkTargetOptions,
  menusErrors,
  moveFooterColumn,
  moveHeaderItem,
  removeFooterColumn,
  removeHeaderItem,
  removeLink,
  setColumnEnabled,
  setColumnTitle,
  setFooterText,
  setHeaderHref,
  setHeaderIcon,
  setHeaderLabel,
  setLinkHref,
  setLinkLabel,
  setSocialHref,
  toMenusPayload,
} from '@shared/utils/menu-layout';

const EMPTY_LAYOUT: MenuLayout = {
  header: { items: [] },
  footer: { columns: [], texts: EMPTY_FOOTER_TEXTS },
};

@Injectable()
export class MenusDraft {
  private readonly service = inject(MenusService);
  private readonly toast = inject(ToastService);
  private readonly permissions = inject(PERMISSIONS);
  private readonly destroyRef = inject(DestroyRef);

  private readonly baseline = signal<MenuLayout | null>(null);

  readonly layout = signal<MenuLayout>(EMPTY_LAYOUT);

  readonly headerKeys = signal<readonly number[]>([]);

  private nextHeaderKey = 0;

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

  readonly ready = computed(() => this.baseline() !== null);

  readonly errors = computed(() => menusErrors(this.layout()));

  readonly valid = computed(() => Object.keys(this.errors()).length === 0);

  readonly saveDisabled = computed(() => !this.canManage() || !this.dirty() || this.saving());

  readonly canSave = computed(
    () => this.canManage() && this.dirty() && this.valid() && !this.saving(),
  );

  readonly hasAnyContent = computed(
    () => this.layout().header.items.length > 0 || this.layout().footer.columns.length > 0,
  );

  private readonly baseTargetOptions = computed<SelectOption<string>[]>(() =>
    linkTargetOptions(this.targets()),
  );

  private loadStarted = false;

  private targetsRequested = false;

  load(): void {
    this.loadStarted = true;
    this.loading.set(true);
    this.loadError.set(null);

    this.service
      .get()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (layout) => {
          const copy = cloneMenus(layout);
          this.baseline.set(cloneMenus(copy));
          this.replaceLayout(copy);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.loadError.set('دریافت منوها ناموفق بود.');
        },
      });
  }

  ensureLoaded(): void {
    if (!this.loadStarted) {
      this.load();
    }
  }

  loadTargets(): void {
    this.targetsRequested = true;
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

  ensureTargetsLoaded(): void {
    if (!this.targetsRequested) {
      this.loadTargets();
    }
  }

  discard(): void {
    const baseline = this.baseline();

    if (baseline === null) {
      return;
    }

    this.replaceLayout(cloneMenus(baseline));
    this.submitAttempted.set(false);
    this.touched.set(new Set());
    this.serverErrors.set({});
    this.saveError.set(null);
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

  setHeaderLabel(index: number, label: string): void {
    this.layout.set(setHeaderLabel(this.layout(), index, label));
    this.clearServerError(headerLabelKey(index));
    this.saveError.set(null);
  }

  setHeaderHref(index: number, href: string): void {
    this.layout.set(setHeaderHref(this.layout(), index, href ?? ''));
    this.touch(headerHrefKey(index));
    this.clearServerError(headerHrefKey(index));
    this.saveError.set(null);
  }

  setHeaderIcon(index: number, icon: MenuIcon): void {
    this.layout.set(setHeaderIcon(this.layout(), index, icon));
    this.touch(headerIconKey(index));
    this.clearServerError(headerIconKey(index));
    this.saveError.set(null);
  }

  addHeaderItem(): void {
    if (!this.canManage()) {
      return;
    }

    const current = this.layout();
    const next = addHeaderItem(current);

    if (next === current) {
      return;
    }

    this.layout.set(next);
    this.headerKeys.set([...this.ensureHeaderKeys(current.header.items.length), this.newKey()]);
    this.serverErrors.set({});
    this.saveError.set(null);
  }

  removeHeaderItem(index: number): void {
    if (!this.canManage()) {
      return;
    }

    const current = this.layout();
    const next = removeHeaderItem(current, index);

    if (next === current) {
      return;
    }

    this.layout.set(next);
    this.headerKeys.set(
      this.ensureHeaderKeys(current.header.items.length).filter(
        (_, itemIndex) => itemIndex !== index,
      ),
    );
    this.serverErrors.set({});
    this.saveError.set(null);
  }

  moveHeaderItem(from: number, to: number): void {
    if (!this.canManage()) {
      return;
    }

    const current = this.layout();
    const next = moveHeaderItem(current, from, to);

    if (next === current) {
      return;
    }

    const keys = [...this.ensureHeaderKeys(current.header.items.length)];
    const [moved] = keys.splice(from, 1);
    keys.splice(to, 0, moved);

    this.layout.set(next);
    this.headerKeys.set(keys);
    this.serverErrors.set({});
    this.saveError.set(null);
  }

  setColumnTitle(columnIndex: number, value: string): void {
    this.layout.set(setColumnTitle(this.layout(), columnIndex, value));
    this.clearServerError(footerTitleKey(columnIndex));
    this.saveError.set(null);
  }

  setColumnEnabled(columnIndex: number, isEnabled: boolean): void {
    if (!this.canManage()) {
      return;
    }

    this.layout.set(setColumnEnabled(this.layout(), columnIndex, isEnabled));
    this.serverErrors.set({});
    this.saveError.set(null);
  }

  addColumn(kind: FooterColumnKind): void {
    if (!this.canManage()) {
      return;
    }

    const current = this.layout();
    const next = addFooterColumn(current, kind);

    if (next === current) {
      return;
    }

    this.layout.set(next);
    this.serverErrors.set({});
    this.saveError.set(null);
  }

  removeColumn(columnIndex: number): void {
    if (!this.canManage()) {
      return;
    }

    const current = this.layout();
    const next = removeFooterColumn(current, columnIndex);

    if (next === current) {
      return;
    }

    this.layout.set(next);
    this.serverErrors.set({});
    this.saveError.set(null);
  }

  moveColumn(from: number, to: number): void {
    if (!this.canManage()) {
      return;
    }

    const current = this.layout();
    const next = moveFooterColumn(current, from, to);

    if (next === current) {
      return;
    }

    this.layout.set(next);
    this.serverErrors.set({});
    this.saveError.set(null);
  }

  setSocialHref(columnIndex: number, network: FooterSocialNetwork, value: string): void {
    if (!this.canManage()) {
      return;
    }

    this.layout.set(setSocialHref(this.layout(), columnIndex, network, value ?? ''));
    this.touch(footerSocialHrefKey(columnIndex, network));
    this.clearServerError(footerSocialHrefKey(columnIndex, network));
    this.saveError.set(null);
  }

  setLinkLabel(columnIndex: number, linkIndex: number, value: string): void {
    this.layout.set(setLinkLabel(this.layout(), columnIndex, linkIndex, value));
    this.clearServerError(footerLinkLabelKey(columnIndex, linkIndex));
    this.saveError.set(null);
  }

  setLinkHref(columnIndex: number, linkIndex: number, value: string): void {
    this.layout.set(setLinkHref(this.layout(), columnIndex, linkIndex, value ?? ''));
    this.touch(footerLinkHrefKey(columnIndex, linkIndex));
    this.clearServerError(footerLinkHrefKey(columnIndex, linkIndex));
    this.saveError.set(null);
  }

  addLink(columnIndex: number): void {
    if (!this.canManage()) {
      return;
    }

    this.layout.set(addLink(this.layout(), columnIndex));
    this.serverErrors.set({});
    this.saveError.set(null);
  }

  removeLink(columnIndex: number, linkIndex: number): void {
    if (!this.canManage()) {
      return;
    }

    this.layout.set(removeLink(this.layout(), columnIndex, linkIndex));
    this.serverErrors.set({});
    this.saveError.set(null);
  }

  setFooterText(field: FooterTextField, value: string): void {
    this.layout.set(setFooterText(this.layout(), field, value));
    this.clearServerError(footerTextKey(field));
    this.saveError.set(null);
  }

  /** A footer text typed directly in the preview; no field was blurred there. */
  applyFooterText(field: FooterTextField, value: string): void {
    if (!this.canManage()) {
      return;
    }

    this.layout.set(setFooterText(this.layout(), field, value));
    this.clearServerError(footerTextKey(field));
    this.saveError.set(null);
  }

  save(onSuccess?: () => void): void {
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
          this.replaceLayout(copy);
          this.saving.set(false);
          this.submitAttempted.set(false);
          this.touched.set(new Set());
          this.serverErrors.set({});
          this.toast.success('منوها ذخیره شد.');
          onSuccess?.();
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

  private replaceLayout(layout: MenuLayout): void {
    this.layout.set(layout);
    this.headerKeys.set(layout.header.items.map(() => this.newKey()));
  }

  /** Defensive fill for a list changed before its keys were built. */
  private ensureHeaderKeys(count: number): readonly number[] {
    const keys = this.headerKeys();

    if (keys.length === count) {
      return keys;
    }

    const next = Array.from({ length: count }, () => this.newKey());
    this.headerKeys.set(next);
    return next;
  }

  private newKey(): number {
    this.nextHeaderKey += 1;
    return this.nextHeaderKey;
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
