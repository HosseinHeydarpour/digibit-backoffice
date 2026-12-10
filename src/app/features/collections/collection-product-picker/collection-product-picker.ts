import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import type { EntityId, SelectOption } from '@shared/models';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { TomanPipe } from '@shared/pipes/toman.pipe';
import { Select } from 'primeng/select';

import type { CollectionProduct } from '../models/collection.model';
import { CollectionsService } from '../services/collections.service';

/** The server's manual-collection ceiling. */
const MAX_ITEMS = 100;

/**
 * The manual collection's product picker (BO-CL-05, BO-CL-06).
 *
 * The component owns no HTTP write: it edits a local ordered array and emits
 * the new array on every change. The dialog's save sends it through
 * `PUT /collections/:id/items`, so a cancel writes nothing.
 */
@Component({
  selector: 'app-collection-product-picker',
  imports: [DragDropModule, FormsModule, EmptyState, PersianDigitsPipe, Select, TomanPipe],
  templateUrl: './collection-product-picker.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollectionProductPicker implements OnInit {
  private readonly collections = inject(CollectionsService);

  readonly items = input<readonly CollectionProduct[]>([]);

  readonly itemsChange = output<readonly CollectionProduct[]>();

  readonly canManage = input(true);

  readonly catalogue = signal<readonly CollectionProduct[] | null>(null);

  readonly failed = signal(false);

  readonly maxItems = MAX_ITEMS;

  readonly full = computed(() => this.items().length >= MAX_ITEMS);

  /** Ids emitted in this tick; the parent's new input clears them. */
  private readonly pending = new Set<string>();

  readonly available = computed<SelectOption<EntityId>[]>(() => {
    const chosen = new Set(this.items().map((item) => String(item.id)));

    return (this.catalogue() ?? [])
      .filter((product) => product.status === 'published' && !chosen.has(String(product.id)))
      .map((product) => ({ label: product.name, value: product.id }));
  });

  constructor() {
    // A new `items` array means the parent accepted the last emit, so an id may
    // be added again after it was removed.
    effect(() => {
      this.items();
      this.pending.clear();
    });
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.failed.set(false);

    this.collections.productCatalogue().subscribe({
      next: (rows) => this.catalogue.set(rows),
      error: () => this.failed.set(true),
    });
  }

  /** The select emits a product id; the row is added once and the select clears. */
  add(productId: EntityId | null): void {
    if (!this.canManage() || productId === null || this.full()) {
      return;
    }

    const product = this.catalogue()?.find((row) => String(row.id) === String(productId));

    if (
      product === undefined ||
      product.status !== 'published' ||
      this.pending.has(String(product.id)) ||
      this.items().some((row) => row.id === product.id)
    ) {
      return;
    }

    this.pending.add(String(product.id));
    this.itemsChange.emit([...this.items(), product]);
  }

  remove(product: CollectionProduct): void {
    if (!this.canManage()) {
      return;
    }

    this.itemsChange.emit(this.items().filter((row) => row.id !== product.id));
  }

  move(index: number, delta: -1 | 1): void {
    if (!this.canManage()) {
      return;
    }

    const target = index + delta;

    if (target < 0 || target >= this.items().length) {
      return;
    }

    const next = [...this.items()];
    const [row] = next.splice(index, 1);
    next.splice(target, 0, row);
    this.itemsChange.emit(next);
  }

  drop(event: CdkDragDrop<readonly CollectionProduct[]>): void {
    if (!this.canManage() || event.previousIndex === event.currentIndex) {
      return;
    }

    const next = [...this.items()];
    const [row] = next.splice(event.previousIndex, 1);
    next.splice(event.currentIndex, 0, row);
    this.itemsChange.emit(next);
  }
}
