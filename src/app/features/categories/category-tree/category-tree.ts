// src/app/features/categories/category-tree/category-tree.ts
//
// The categories screen Ã¢â‚¬â€ `/categories` (BO-G01/G02/G03).
//
// WHY THE TREE IS RENDERED AS LISTS, NOT `p-tree`
// -----------------------------------------------
// `p-tree` owns its own DOM: its toggler is a `tabindex="-1"` button, its empty
// state prints an English line, its chevron points right in RTL, and its rows
// fought the responsive layout on a phone. More importantly, drag & drop needs a
// CONTAINER per level Ã¢â‚¬â€ one drop list for the roots and one per parent Ã¢â‚¬â€ and
// `p-tree` exposes no such containers.
//
// The page therefore renders `ul cdkDropList` lists itself: @angular/cdk was
// already a dependency, and its drag & drop gives what the screen needs without
// hand-rolled pointer bookkeeping Ã¢â‚¬â€ a visible drag preview, a placeholder where
// the row will land, animated reordering, touch support, Escape to cancel, a
// keyboard mode (Space to lift, arrows to move, Escape to drop back) and,
// critically, an item that is dropped outside any list returns to where it was
// instead of leaving the page stuck in a drag state.
//
// ORDER IS A SLOT, NOT A NUMBER
// -----------------------------
// A drop sends `{ parentId, order }` and the server re-sequences the level to
// 1..N. Dropping Ã‚Â«Ã˜Â¨Ã˜Â§Ã˜ÂªÃ˜Â±Ã›Å’Ã‚Â» at the top makes it 1 and pushes the old 1 to 2, which
// is the behaviour a user expects from a list, and it keeps two rows from
// claiming the same position.

import { CdkDrag, CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PERMISSIONS } from '@core/auth/permissions.token';
import { ToastService } from '@core/services/toast';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { LoadingBlock } from '@shared/components/loading-block/loading-block';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { isOnline, OFFLINE_MESSAGE } from '@shared/utils/connectivity';
import type { MenuItem } from 'primeng/api';
import { Dialog } from 'primeng/dialog';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputText } from 'primeng/inputtext';
import { Menu } from 'primeng/menu';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { catchError, of, take } from 'rxjs';

import { CategoryDelete } from '../category-delete/category-delete';
import { CategoryForm } from '../category-form/category-form';
import { categoryHealth } from '../category-health';
import type { CategoryHealthFlag } from '../category-health';
import { canDropUnder, findParent, findSiblings } from '../category-hierarchy';
import type { CategoryNode } from '../models/category.model';
import { CategoriesService } from '../services/categories.service';

import { filterTree } from './category-filter';

@Component({
  selector: 'app-category-tree',
  imports: [
    CategoryDelete,
    CategoryForm,
    Dialog,
    DragDropModule,
    EmptyState,
    ErrorState,
    FormsModule,
    IconField,
    InputIcon,
    InputText,
    LoadingBlock,
    Menu,
    NgTemplateOutlet,
    PageHeader,
    PersianDigitsPipe,
    ToggleSwitch,
  ],
  templateUrl: './category-tree.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoryTree {
  private readonly categories = inject(CategoriesService);
  private readonly toast = inject(ToastService);
  private readonly permissions = inject(PERMISSIONS);

  /** Row actions exist only for a signed-in user with the module grant (tc 9). */
  readonly canManage = computed(() => this.permissions().includes('products.view'));

  /** `null` = no answer yet (skeleton), `[]` = the shop has no categories. */
  readonly tree = signal<readonly CategoryNode[] | null>(null);

  readonly failed = signal(false);

  readonly search = signal('');

  /** The roots after the search filter, in `order`. */
  readonly roots = computed(() => byOrder(filterTree(this.tree() ?? [], this.search())));

  /** Collapsed branches; a freshly loaded tree starts fully open (tc 1). */
  private readonly collapsed = signal<ReadonlySet<string>>(new Set());

  readonly dialogOpen = signal(false);

  readonly editing = signal<CategoryNode | null>(null);

  /** The row whose delete dialog is open (BO-G04). */
  readonly deletingNode = signal<CategoryNode | null>(null);

  /** The row currently being dragged Ã¢â‚¬â€ used to style the preview and the list. */
  readonly dragging = signal<CategoryNode | null>(null);

  readonly state = computed<'loading' | 'error' | 'empty' | 'data'>(() => {
    if (this.failed()) {
      return 'error';
    }

    if (this.tree() === null) {
      return 'loading';
    }

    return this.tree()!.length === 0 ? 'empty' : 'data';
  });

  /** Where a NEW category lands: one past the last sibling (BO-G02). */
  readonly nextOrder = computed(
    () => this.siblings().reduce((max, node) => Math.max(max, node.order), 0) + 1,
  );

  /**
   * The nodes at the edited node's level.
   *
   * TRACE Ã¢â‚¬â€ editing Ã‚Â«Ã˜Â¯Ã™ÂÃ˜ÂªÃ˜Â± Ã™Ë† ÃšÂ©Ã˜Â§Ã˜ÂºÃ˜Â°Ã‚Â» (child of Ã‚Â«Ã™â€žÃ™Ë†Ã˜Â§Ã˜Â²Ã™â€¦ Ã˜ÂªÃ˜Â­Ã˜Â±Ã›Å’Ã˜Â±Ã‚Â»):
   *
   *   1. `target.parentId` is `'pcat-stationery'` (not null), so the sibling list
   *      is NOT the roots.
   *   2. The root with that id is found and its children returned.
   *   3. Typing Ã‚Â«Ã™â€žÃ™Ë†Ã˜Â§Ã˜Â²Ã™â€¦ Ã˜ÂªÃ˜Â­Ã˜Â±Ã›Å’Ã˜Â±Ã‚Â» (a root) is accepted; Ã‚Â«Ã˜Â®Ã™Ë†Ã˜Â¯ÃšÂ©Ã˜Â§Ã˜Â± Ã™Ë† Ã˜Â±Ã™Ë†Ã˜Â§Ã™â€ Ã¢â‚¬Å’Ã™â€ Ã™Ë†Ã›Å’Ã˜Â³Ã‚Â» is not.
   */
  readonly siblings = computed<readonly CategoryNode[]>(() => {
    const target = this.editing();

    if (!target) {
      return this.tree() ?? [];
    }

    return findSiblings(
      this.tree() ?? [],
      target.parentId === null ? null : String(target.parentId),
    );
  });

  constructor() {
    this.load();
  }

  retry(): void {
    this.load();
  }

  /** Expand/collapse one branch. */
  toggle(node: CategoryNode): void {
    const next = new Set(this.collapsed());
    const key = String(node.id);

    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }

    this.collapsed.set(next);
  }

  isExpanded(node: CategoryNode): boolean {
    return !this.collapsed().has(String(node.id));
  }

  /** U-09: the row's content gaps, each as a word plus an icon (`category-health.ts`). */
  health(node: CategoryNode): readonly CategoryHealthFlag[] {
    return categoryHealth(node);
  }

  /**
   * The quick status toggle (BO-G07): the row flips first and the server is
   * asked after, the same optimistic rule the brands list and products list
   * follow. A refusal reloads the tree (the rollback) and leaves the message to
   * the error interceptor — a second toast here would report one failure twice.
   *
   * The default bucket has no toggle: deactivating it would drop the fallback
   * from the product form's category lookup. The server enforces the same rule.
   */
  toggleStatus(node: CategoryNode, toggle: ToggleSwitch): void {
    if (!this.canManage() || node.isDefault) {
      return;
    }

    if (!isOnline()) {
      // PrimeNG flips its own model before emitting; one-way [ngModel] has no
      // change to write back, so the switch has to be reset here.
      toggle.writeValue(node.isActive);
      this.toast.warning(OFFLINE_MESSAGE);
      return;
    }

    const next = !node.isActive;

    this.patchNode(String(node.id), next);

    this.categories
      .setActive(String(node.id), next)
      .pipe(take(1))
      .subscribe({
        next: (updated) => {
          this.patchNode(String(updated.id), updated.isActive);
          this.toast.success(updated.isActive ? 'دسته فعال شد.' : 'دسته غیرفعال شد.');
        },
        error: () => this.load(),
      });
  }

  /** Replace one node's flag without refetching; every level is rebuilt immutably. */
  private patchNode(id: string, isActive: boolean): void {
    const patch = (nodes: readonly CategoryNode[]): readonly CategoryNode[] =>
      nodes.map((node) =>
        String(node.id) === id
          ? { ...node, isActive }
          : { ...node, children: patch(node.children) },
      );

    this.tree.update((tree) => (tree === null ? tree : patch(tree)));
  }

  openCreate(): void {
    this.editing.set(null);
    this.dialogOpen.set(true);
  }

  openEdit(node: CategoryNode): void {
    if (!this.canManage()) {
      return;
    }

    this.editing.set(node);
    this.dialogOpen.set(true);
  }

  onSaved(): void {
    this.dialogOpen.set(false);
    this.editing.set(null);
    this.load();
  }

  closeDialog(): void {
    this.dialogOpen.set(false);
    this.editing.set(null);
  }

  /**
   * Open the delete dialog for one row (BO-G04).
   *
   * TRACE Ã¢â‚¬â€ the trash on Ã‚Â«Ã™â€¡Ã˜Â¯Ã™ÂÃ™Ë†Ã™â€ Ã‚Â» (a child of Ã‚Â«Ã˜ÂµÃ™Ë†Ã˜ÂªÃ›Å’ Ã™Ë† Ã˜ÂªÃ˜ÂµÃ™Ë†Ã›Å’Ã˜Â±Ã›Å’Ã‚Â») is clicked:
   *
   *   1. `deletingNode` becomes that node, so the dialog's `@if` mounts
   *      `app-category-delete` with it Ã¢â‚¬â€ no HTTP yet, the decision is local.
   *   2. `deleteParentName()` follows `parentId` to the root and answers
   *      Ã‚Â«Ã˜ÂµÃ™Ë†Ã˜ÂªÃ›Å’ Ã™Ë† Ã˜ÂªÃ˜ÂµÃ™Ë†Ã›Å’Ã˜Â±Ã›Å’Ã‚Â»: that is the level the child's own children would move to.
   *   3. A confirmed delete emits `deleted` Ã¢â€ â€™ `onDeleted()` clears the node, toasts
   *      and refetches the tree, so the row leaves the screen without a page reload.
   */
  openDelete(node: CategoryNode): void {
    if (!this.canManage()) {
      return;
    }

    this.deletingNode.set(node);
  }

  /**
   * The mobile kebab's items — the same two commands as the desktop buttons.
   *
   * One menu per row, appended to `<body>`: a popup inside the scrolling tree
   * would be clipped. The default bucket keeps edit and loses delete, exactly
   * like its desktop controls.
   */
  rowActions(node: CategoryNode): MenuItem[] {
    if (!this.canManage()) {
      return [];
    }

    const items: MenuItem[] = [
      {
        label: 'ویرایش',
        icon: 'pi pi-pencil',
        command: () => this.openEdit(node),
      },
    ];

    if (!node.isDefault) {
      items.push({
        label: 'حذف',
        icon: 'pi pi-trash',
        styleClass: 'text-red-600',
        command: () => this.openDelete(node),
      });
    }

    return items;
  }

  closeDelete(): void {
    this.deletingNode.set(null);
  }

  /**
   * The dialog reports every close path here: Ã¢Å“â€¢, Escape and the mask.
   *
   * Binding only `onHide` was the bug the user hit Ã¢â‚¬â€ PrimeNG hid itself, the
   * one-way `[visible]` never changed, so the signal that feeds it still said
   * "open" and the dialog came straight back.
   */
  onDeleteVisibility(visible: boolean): void {
    if (!visible) {
      this.closeDelete();
    }
  }

  /**
   * The children of the deleted node move to its parent, so the dialog has to
   * name that level. A root's children go to the roots, which is Ã‚Â«Ã˜Â³Ã˜Â·Ã˜Â­ Ã˜Â§Ã˜ÂµÃ™â€žÃ›Å’Ã‚Â».
   */
  readonly deleteParentName = computed<string | null>(() => {
    const node = this.deletingNode();

    if (!node || node.parentId === null) {
      return null;
    }

    return findParent(this.tree() ?? [], String(node.id))?.name ?? null;
  });

  /** Success Ã¢â€ â€™ toast + refetch, so the row and its slug are really gone (tc 9). */
  onDeleted(node: CategoryNode): void {
    this.deletingNode.set(null);
    this.toast.success(`Ã‚Â«${node.name}Ã‚Â» Ã˜Â­Ã˜Â°Ã™Â Ã˜Â´Ã˜Â¯.`);
    this.load();
  }

  /**
   * A child list accepts only nodes whose whole subtree still fits under the
   * target parent. The root list accepts every node; a list under a root accepts
   * a leaf or a one-level branch; a list under a depth-2 node accepts only a leaf.
   * `cdkDropListEnterPredicate` runs while hovering, so an invalid target never
   * lights up.
   */
  canDropInto(parent: CategoryNode | null): (drag: CdkDrag) => boolean {
    return (drag: CdkDrag): boolean => {
      const node = drag.data as CategoryNode | undefined;

      return !!node && canDropUnder(this.tree() ?? [], parent?.id ?? null, node);
    };
  }

  /**
   * Every drop list that is on screen, by id Ã¢â‚¬â€ the price of nesting the tree.
   *
   * CDK shadows `CDK_DROP_LIST_GROUP` with `undefined` on a drop list element, so
   * a list nested inside another list (each parent's `ul` lives inside the roots
   * `ul`) is NOT in the group: the child list could only exchange rows with
   * itself, and a child dropped on the root zone fell back into its own list,
   * which looked like "the box does nothing". `cdkDropListConnectedTo` is the
   * supported way out and it needs the ids of the lists that exist *right now*:
   * a collapsed branch renders no child list, and an id that resolves to nothing
   * leaves `undefined` in CDK's sibling array, which throws mid-drag.
   *
   * Every EXPANDED root is listed, empty or not: a childless root now renders an
   * empty list as its own drop target, and leaving it out here made it light up
   * during a drag while the drop still fell back to the roots.
   */
  readonly droppableLists = computed<string[]>(() => {
    const lists = ['category-roots', 'category-root-zone'];

    for (const root of this.roots()) {
      if (root.children.length === 0 || !this.isExpanded(root)) {
        continue;
      }

      lists.push(this.childrenListId(root.id));

      for (const child of root.children) {
        if (child.children.length > 0 && this.isExpanded(child)) {
          lists.push(this.grandchildrenListId(child.id));
        }
      }
    }

    return lists;
  });

  /** The id of one parent's children list Ã¢â‚¬â€ see `droppableLists`. */
  childrenListId(id: string): string {
    return `category-children-${id}`;
  }

  /** The id of one child's grandchild list. */
  grandchildrenListId(id: string): string {
    return `category-grandchildren-${id}`;
  }

  /**
   * A click anywhere on a row opens its branch. A leaf has nothing to open, and
   * the grip, the chevron and the pencil stop the click on their own.
   */

  /**
   * One drop, two origins (BO-G03).
   *
   * TRACE Ã¢â‚¬â€ Ã‚Â«Ã˜Â¯Ã™ÂÃ˜ÂªÃ˜Â± Ã™Ë† ÃšÂ©Ã˜Â§Ã˜ÂºÃ˜Â°Ã‚Â» (child of Ã‚Â«Ã™â€žÃ™Ë†Ã˜Â§Ã˜Â²Ã™â€¦ Ã˜ÂªÃ˜Â­Ã˜Â±Ã›Å’Ã˜Â±Ã‚Â») is dragged onto the root list
   * and dropped between Ã‚Â«ÃšÂ©Ã˜Â§Ã˜Â¨Ã™â€žÃ‚Â» and Ã‚Â«Ã™â€žÃ™Ë†Ã˜Â§Ã˜Â²Ã™â€¦ Ã˜Â¬Ã˜Â§Ã™â€ Ã˜Â¨Ã›Å’ Ã™â€¦Ã™Ë†Ã˜Â¨Ã˜Â§Ã›Å’Ã™â€žÃ‚Â»:
   *
   *   1. CDK reports `previousContainer` = the stationery children list and
   *      `container` = the root list, `currentIndex` = 3.
   *   2. Same-container or not, the persistence is the same call: `place(node,
   *      parentId, currentIndex + 1)` Ã¢â‚¬â€ the server renumbers both levels, so the
   *      client never has to patch a list of orders.
   *   3. `parentId` is the target list's owner: `null` for the root list, a
   *      root's id for its children list.
   *   4. The refetch replaces the optimistic order with the server's, and the
   *      row lands at position 4.
   */
  drop(event: CdkDragDrop<readonly CategoryNode[]>, parentId: string | null): void {
    const moved = event.item.data as CategoryNode | undefined;

    if (!moved) {
      return;
    }

    this.place(moved, parentId, event.currentIndex + 1);
  }

  /** `cdkDropListData` for the root zone; the list is intentionally empty. */
  readonly rootDropZone: readonly CategoryNode[] = [];

  /**
   * Release on the "make it a root" zone → append to the roots.
   *
   * The zone is an empty drop list, so `currentIndex` is always 0; appending is
   * what a user means by "move it out of this branch", not "make it first".
   */
  dropToRoot(event: CdkDragDrop<readonly CategoryNode[]>): void {
    const moved = event.item.data as CategoryNode | undefined;

    if (!moved) {
      return;
    }

    this.place(moved, null, this.roots().length + 1);
  }

  onDragStarted(node: CategoryNode): void {
    this.dragging.set(node);
  }

  onDragEnded(): void {
    this.dragging.set(null);
  }

  private place(node: CategoryNode, parentId: string | null, order: number): void {
    this.categories
      .place(String(node.id), parentId, order)
      .pipe(take(1))
      .subscribe({
        next: () => this.load(),
        // A refused move (third level, cycle) is already reported by the
        // interceptor; reloading puts the row back where the server has it.
        error: () => this.load(),
      });
  }

  private load(): void {
    this.failed.set(false);

    this.categories
      .tree()
      .pipe(catchError(() => of(null)))
      .subscribe((tree) => {
        if (tree === null) {
          this.failed.set(true);
          return;
        }

        this.tree.set(tree);
      });
  }
}

/**
 * Sort every level by `order` Ã¢â‚¬â€ the client does not trust the response order.
 *
 * A backend that forgets to sort (or a fixture written in another order) must not
 * leak onto the screen; positions are contiguous 1..N per level, so this is a
 * stable, deterministic sort.
 */
function byOrder(nodes: readonly CategoryNode[]): readonly CategoryNode[] {
  return [...nodes]
    .sort((a, b) => a.order - b.order)
    .map((node) => ({ ...node, children: byOrder(node.children) }));
}
