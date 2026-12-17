import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ToastService } from '@core/services/toast';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { ApiError } from '@shared/models';
import type { SelectOption } from '@shared/models';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';

import {
  FOOTER_COLUMN_COUNT,
  FOOTER_LINKS_MAX,
  FOOTER_LINK_LABEL_MAX,
  FOOTER_TITLE_MAX,
  addLink,
  cloneFooter,
  footerErrors,
  isFooterDirty,
  linkHrefKey,
  linkLabelKey,
  removeLink,
  setColumnTitle,
  setLinkHref,
  setLinkLabel,
  titleKey,
  toFooterPayload,
} from '../footer-layout';
import type { FooterLayout, FooterLinkTarget, FooterLinkTargets } from '../models/footer.model';
import { FooterService } from '../services/footer.service';

const FALLBACK_TARGETS: readonly FooterLinkTarget[] = [
  { label: 'خانه', value: '/' },
  { label: 'همه محصولات', value: '/products' },
  { label: 'وبلاگ', value: '/blog' },
  { label: 'سوالات متداول', value: '/faq' },
  { label: 'تماس با ما', value: '/contact' },
  { label: 'سبد خرید', value: '/cart' },
  { label: 'ورود / ثبت‌نام', value: '/login' },
];

/**
 * Footer editor at `/footer`.
 *
 * Four columns, each with a heading and an ordered list of menu links. Every
 * link destination is chosen from the shared live storefront target list, and
 * the server repeats the same validation before saving. The draft stays local
 * until save; leaving with unsaved edits asks first.
 */
@Component({
  selector: 'app-footer-page',
  imports: [FormsModule, PageHeader, ErrorState, EmptyState, ButtonDirective, InputText, Select],
  templateUrl: './footer-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FooterPage {
  private readonly service = inject(FooterService);
  private readonly toast = inject(ToastService);
  private readonly permissions = inject(PERMISSIONS);
  private readonly destroyRef = inject(DestroyRef);

  readonly columnCount = FOOTER_COLUMN_COUNT;
  readonly titleMax = FOOTER_TITLE_MAX;
  readonly linkLabelMax = FOOTER_LINK_LABEL_MAX;
  readonly linksMax = FOOTER_LINKS_MAX;
  readonly titleKey = titleKey;
  readonly linkLabelKey = linkLabelKey;
  readonly linkHrefKey = linkHrefKey;

  private readonly baseline = signal<FooterLayout | null>(null);

  readonly layout = signal<FooterLayout>({ columns: [] });

  readonly loading = signal(true);

  readonly loadError = signal<string | null>(null);

  readonly saving = signal(false);

  readonly saveError = signal<string | null>(null);

  readonly submitAttempted = signal(false);

  private readonly touched = signal<ReadonlySet<string>>(new Set());

  private readonly serverErrors = signal<Readonly<Record<string, string[]>>>({});

  private readonly targets = signal<FooterLinkTargets | null>(null);

  readonly targetsError = signal(false);

  readonly linkTargetsLoading = signal(true);

  readonly canManage = computed(() => this.permissions().includes('content.manage'));

  readonly dirty = computed(() => isFooterDirty(this.baseline(), this.layout()));

  readonly errors = computed(() => footerErrors(this.layout()));

  readonly valid = computed(() => Object.keys(this.errors()).length === 0);

  readonly saveDisabled = computed(() => !this.canManage() || !this.dirty() || this.saving());

  private readonly baseTargetOptions = computed<SelectOption<string>[]>(() => {
    const targets = this.targets();

    if (targets === null) {
      return FALLBACK_TARGETS.map((target) => ({ label: target.label, value: target.value }));
    }

    return [
      ...targets.fixedTargets,
      ...targets.pages,
      ...targets.categories,
      ...targets.products,
      ...targets.blogCategories,
      ...targets.blogPosts,
    ].map((target) => ({ label: target.label, value: target.value }));
  });

  constructor() {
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
          const copy = cloneFooter(layout);
          this.baseline.set(cloneFooter(copy));
          this.layout.set(copy);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.loadError.set('دریافت چیدمان فوتر ناموفق بود.');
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

  onTitle(columnIndex: number, value: string): void {
    this.layout.set(setColumnTitle(this.layout(), columnIndex, value));
    this.clearServerError(titleKey(columnIndex));
    this.saveError.set(null);
  }

  onLabel(columnIndex: number, linkIndex: number, value: string): void {
    this.layout.set(setLinkLabel(this.layout(), columnIndex, linkIndex, value));
    this.clearServerError(linkLabelKey(columnIndex, linkIndex));
    this.saveError.set(null);
  }

  onHref(columnIndex: number, linkIndex: number, value: string | null): void {
    const href = value ?? '';

    this.layout.set(setLinkHref(this.layout(), columnIndex, linkIndex, href));
    this.touch(linkHrefKey(columnIndex, linkIndex));
    this.clearServerError(linkHrefKey(columnIndex, linkIndex));
    this.saveError.set(null);
  }

  onAddLink(columnIndex: number): void {
    if (!this.canManage()) {
      return;
    }

    this.layout.set(addLink(this.layout(), columnIndex));
    this.serverErrors.set({});
    this.saveError.set(null);
  }

  onRemoveLink(columnIndex: number, linkIndex: number): void {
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
      .save(toFooterPayload(this.layout()))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          const copy = cloneFooter(saved);
          this.baseline.set(cloneFooter(copy));
          this.layout.set(copy);
          this.saving.set(false);
          this.submitAttempted.set(false);
          this.touched.set(new Set());
          this.serverErrors.set({});
          this.toast.success('چیدمان فوتر ذخیره شد.');
        },
        error: (error: unknown) => {
          this.saving.set(false);

          if (error instanceof ApiError) {
            this.serverErrors.set(error.fields ?? {});
            this.saveError.set(error.message || 'ذخیره چیدمان فوتر ناموفق بود.');
            return;
          }

          this.saveError.set('ذخیره چیدمان فوتر ناموفق بود.');
        },
      });
  }

  hasUnsavedChanges(): boolean {
    return this.dirty();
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
