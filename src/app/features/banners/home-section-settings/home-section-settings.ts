import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmService } from '@core/services/confirm';
import type { EntityId, SelectOption } from '@shared/models';
import { ButtonDirective } from 'primeng/button';
import { InputNumber } from 'primeng/inputnumber';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { ToggleSwitch } from 'primeng/toggleswitch';

import {
  isCustomSection,
  sectionIssue,
  sectionTitleMax,
  SUBTITLE_MAX,
  type SectionIssue,
} from '../home-layout';
import { HomeLayoutStore } from '../home-layout.store';
import { homeSectionIcon, homeSectionLabel, supportsCollection } from '../home-section-meta';
import type { CarouselSource, HomeSection, HomeSectionConfig } from '../models/home-section.model';
import type {
  BrandLookupRow,
  CategoryLookupRow,
  CollectionLookupRow,
} from '../models/section-lookup.model';
import { buildBrandOptions, buildCategoryOptions } from '../section-lookup';
import { SectionLookupService } from '../services/section-lookup.service';

const DEFAULT_CONFIG: HomeSectionConfig = { source: 'newest', count: 8 };

/**
 * The selected section's settings (BO-SS-01..07).
 *
 * Every field writes straight into the page-provided draft store; there is no
 * local form to submit and no second source of truth. The back button only
 * clears the selection, so the draft and the dirty flag survive.
 */
@Component({
  selector: 'app-home-section-settings',
  imports: [FormsModule, ButtonDirective, InputNumber, InputText, Select, ToggleSwitch],
  templateUrl: './home-section-settings.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeSectionSettings implements OnInit {
  private readonly store = inject(HomeLayoutStore);
  private readonly lookup = inject(SectionLookupService);
  private readonly confirm = inject(ConfirmService);

  readonly section = input.required<HomeSection>();

  readonly editable = input(true);

  readonly back = output<void>();

  readonly manageSlides = output<void>();

  readonly titleTouched = signal(false);

  readonly subtitleTouched = signal(false);

  readonly subtitleMax = SUBTITLE_MAX;

  readonly categories = signal<SelectOption<EntityId>[]>([]);

  readonly brands = signal<SelectOption<EntityId>[]>([]);

  readonly collections = signal<SelectOption<EntityId | null>[]>([]);

  readonly lookupsLoading = signal(true);

  readonly lookupsFailed = signal(false);

  readonly current = computed(
    () => this.store.sections().find((row) => row.id === this.section().id) ?? this.section(),
  );

  readonly label = computed(() => homeSectionLabel(this.current().type));

  readonly icon = computed(() => homeSectionIcon(this.current().type));

  readonly custom = computed(() => isCustomSection(this.current()));

  readonly slider = computed(() => this.current().type === 'slider');

  readonly productFixed = computed(() => supportsCollection(this.current().type));

  readonly config = computed<HomeSectionConfig>(() => this.current().config ?? DEFAULT_CONFIG);

  readonly titleMax = computed(() => sectionTitleMax(this.current()));

  readonly issue = computed<SectionIssue | null>(() => sectionIssue(this.current()));

  readonly titleError = computed(() => {
    const issue = this.issue();

    if (issue?.field !== 'title') {
      return null;
    }

    return this.titleTouched() || this.custom() ? issue.message : null;
  });

  readonly subtitleError = computed(() => {
    const issue = this.issue();
    return issue?.field === 'subtitle' ? issue.message : null;
  });

  readonly countError = computed(() => {
    const issue = this.issue();
    return issue?.field === 'count' ? issue.message : null;
  });

  readonly sourceError = computed(() => {
    const issue = this.issue();
    return issue?.field === 'source' ? issue.message : null;
  });

  readonly categoryError = computed(() => {
    const issue = this.issue();
    return issue?.field === 'category' ? issue.message : null;
  });

  readonly brandError = computed(() => {
    const issue = this.issue();
    return issue?.field === 'brand' ? issue.message : null;
  });

  readonly sourceOptions: SelectOption<CarouselSource>[] = [
    { label: 'جدیدترین محصولات', value: 'newest' },
    { label: 'محبوب‌ترین محصولات', value: 'popular' },
    { label: 'یک دسته', value: 'category' },
    { label: 'یک برند', value: 'brand' },
  ];

  readonly collectionOptions = computed<SelectOption<EntityId | null>[]>(() => [
    { label: 'بدون کالکشن — منبع پیش‌فرض', value: null },
    ...this.collections(),
  ]);

  ngOnInit(): void {
    this.loadLookups();
  }

  loadLookups(): void {
    this.lookupsLoading.set(true);
    this.lookupsFailed.set(false);

    let pending = 3;

    const done = (): void => {
      pending -= 1;

      if (pending === 0) {
        this.lookupsLoading.set(false);
      }
    };

    const failed = (): void => {
      this.lookupsFailed.set(true);
      this.lookupsLoading.set(false);
    };

    this.lookup.categories().subscribe({
      next: (rows: CategoryLookupRow[]) => {
        this.categories.set(buildCategoryOptions(rows));
        done();
      },
      error: failed,
    });

    this.lookup.brands().subscribe({
      next: (rows: BrandLookupRow[]) => {
        this.brands.set(buildBrandOptions(rows));
        done();
      },
      error: failed,
    });

    this.lookup.activeCollections().subscribe({
      next: (rows: readonly CollectionLookupRow[]) => {
        this.collections.set(
          rows.map((row) => ({
            label: `${row.name} (${row.type === 'manual' ? 'دستی' : 'خودکار'})`,
            value: row.id,
          })),
        );
        done();
      },
      error: failed,
    });
  }

  onTitle(value: string): void {
    this.store.setTitle(this.section().id, value);
  }

  onSubtitle(value: string): void {
    this.store.setSubtitle(this.section().id, value);
  }

  onVisible(isVisible: boolean): void {
    if (this.current().isVisible !== isVisible) {
      this.store.toggle(this.current().id);
    }
  }

  onSource(source: CarouselSource): void {
    const current = this.config();
    this.store.setConfig(this.section().id, {
      ...current,
      source,
      categoryId: source === 'category' ? current.categoryId : null,
      brandId: source === 'brand' ? current.brandId : null,
    });
  }

  onCategory(categoryId: EntityId | null): void {
    this.store.setConfig(this.section().id, { ...this.config(), categoryId });
  }

  onBrand(brandId: EntityId | null): void {
    this.store.setConfig(this.section().id, { ...this.config(), brandId });
  }

  onCount(count: number | null): void {
    this.store.setConfig(this.section().id, { ...this.config(), count: Number(count) || 0 });
  }

  onCollection(collectionId: EntityId | null): void {
    if (!this.custom()) {
      this.store.setConfig(this.section().id, collectionId === null ? null : { collectionId });
      return;
    }

    const current = this.config();

    this.store.setConfig(this.section().id, {
      ...current,
      collectionId,
      ...(collectionId === null ? {} : { categoryId: null, brandId: null }),
    });
  }

  /** Only a custom carousel reaches this; a fixed row has no delete. */
  async remove(): Promise<void> {
    if (!this.editable() || !this.custom()) {
      return;
    }

    const confirmed = await this.confirm.confirm({
      message: `کاروسل «${this.current().title ?? 'بدون عنوان'}» از چیدمان حذف می‌شود. مطمئنی؟`,
      header: 'حذف کاروسل',
      acceptLabel: 'حذف',
      danger: true,
    });

    if (!confirmed) {
      return;
    }

    this.store.removeCustom(this.current().id);
    this.back.emit();
  }
}
