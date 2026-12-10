import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ConfirmService } from '@core/services/confirm';
import { ToastService } from '@core/services/toast';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { LoadingBlock } from '@shared/components/loading-block/loading-block';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { Subject, Subscription, debounceTime } from 'rxjs';

import { CollectionDialog } from '../collection-dialog/collection-dialog';
import type { Collection, CollectionListItem, CollectionType } from '../models/collection.model';
import { CollectionsService } from '../services/collections.service';

const PAGE_SIZE = 10;

/**
 * `/collections` — the membership lists (BO-CL-03).
 *
 * The list is a server-paged table: search, type and page go to
 * `GET /admin/collections` together. The create/edit form is the dialog; a
 * manual collection's products and an automatic one's conditions live there,
 * not on this page.
 */
@Component({
  selector: 'app-collection-list',
  imports: [
    ButtonDirective,
    CollectionDialog,
    Dialog,
    EmptyState,
    ErrorState,
    FormsModule,
    IconField,
    InputIcon,
    InputText,
    LoadingBlock,
    PageHeader,
    PersianDigitsPipe,
    Select,
    TableModule,
  ],
  templateUrl: './collection-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollectionList implements OnInit, OnDestroy {
  private readonly collections = inject(CollectionsService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly permissions = inject(PERMISSIONS);

  /** `null` = no answer yet, `[]` = this query has no rows. */
  readonly rows = signal<readonly CollectionListItem[] | null>(null);

  readonly total = signal(0);

  readonly failed = signal(false);

  readonly search = signal('');

  readonly type = signal<CollectionType | ''>('');

  readonly page = signal(1);

  readonly pageSize = PAGE_SIZE;

  readonly canManage = computed(() => this.permissions().includes('content.manage'));

  readonly filtered = computed(() => this.search().trim() !== '' || this.type() !== '');

  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize)));

  /** `p-table` takes a mutable array; the signal stays readonly. */
  readonly tableRows = computed(() => [...(this.rows() ?? [])]);

  readonly dialogOpen = signal(false);

  readonly formSaving = signal(false);

  readonly editing = signal<Collection | null>(null);

  readonly typeOptions: { label: string; value: CollectionType | '' }[] = [
    { label: 'همهٔ کالکشن‌ها', value: '' },
    { label: 'دستی', value: 'manual' },
    { label: 'خودکار', value: 'automatic' },
  ];

  private readonly search$ = new Subject<string>();

  private readonly subscriptions = new Subscription();

  ngOnInit(): void {
    this.subscriptions.add(
      this.search$.pipe(debounceTime(300)).subscribe((query) => {
        this.search.set(query);
        this.page.set(1);
        this.load();
      }),
    );

    this.load();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  load(): void {
    this.failed.set(false);

    this.subscriptions.add(
      this.collections
        .list({
          query: this.search(),
          type: this.type(),
          page: this.page(),
          pageSize: this.pageSize,
        })
        .subscribe({
          next: (answer) => {
            this.rows.set(answer.items);
            this.total.set(answer.total);
          },
          error: () => {
            this.rows.set(null);
            this.failed.set(true);
          },
        }),
    );
  }

  onSearch(value: string): void {
    this.search$.next(value);
  }

  onTypeChange(type: CollectionType | ''): void {
    this.type.set(type);
    this.page.set(1);
    this.load();
  }

  retry(): void {
    this.load();
  }

  goTo(page: number): void {
    const target = Math.min(Math.max(1, page), this.pageCount());

    if (target === this.page()) {
      return;
    }

    this.page.set(target);
    this.load();
  }

  clearFilters(): void {
    this.search.set('');
    this.type.set('');
    this.page.set(1);
    this.load();
  }

  openCreate(): void {
    if (!this.canManage()) {
      return;
    }

    this.formSaving.set(false);
    this.editing.set(null);
    this.dialogOpen.set(true);
  }

  openEdit(item: CollectionListItem): void {
    if (!this.canManage()) {
      return;
    }

    this.collections.get(item.id).subscribe({
      next: (collection) => {
        this.formSaving.set(false);
        this.editing.set(collection);
        this.dialogOpen.set(true);
      },
      error: () => {
        // The interceptor already reported it.
      },
    });
  }

  onSaved(collection: Collection): void {
    this.formSaving.set(false);
    this.dialogOpen.set(false);
    this.editing.set(null);
    this.toast.success(`کالکشن «${collection.name}» ذخیره شد.`);
    this.load();
  }

  closeDialog(): void {
    this.formSaving.set(false);
    this.dialogOpen.set(false);
    this.editing.set(null);
  }

  onFormSaving(saving: boolean): void {
    this.formSaving.set(saving);
  }

  onDialogEscape(): void {
    if (this.formSaving()) {
      return;
    }

    this.closeDialog();
  }

  onDialogVisibility(visible: boolean): void {
    if (!visible && this.formSaving()) {
      return;
    }

    this.dialogOpen.set(visible);

    if (!visible) {
      this.formSaving.set(false);
    }
  }

  async remove(item: CollectionListItem): Promise<void> {
    if (!this.canManage()) {
      return;
    }

    const confirmed = await this.confirm.confirm({
      message: `کالکشن «${item.name}» حذف می‌شود. مطمئنی؟`,
      header: 'حذف کالکشن',
      acceptLabel: 'حذف',
      danger: true,
    });

    if (!confirmed || !this.canManage()) {
      return;
    }

    this.collections.remove(item.id).subscribe({
      next: () => {
        this.toast.success('کالکشن حذف شد.');

        if (this.rows()?.length === 1 && this.page() > 1) {
          this.page.update((page) => page - 1);
        }

        this.load();
      },
      error: () => this.load(),
    });
  }
}
