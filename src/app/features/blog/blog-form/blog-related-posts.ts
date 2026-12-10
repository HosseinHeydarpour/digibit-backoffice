import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { formatDigits } from '@shared/pipes/persian-digits.pipe';
import { PersianDigitsPipe } from '@shared/pipes/persian-digits.pipe';
import { AutoComplete } from 'primeng/autocomplete';
import type { AutoCompleteCompleteEvent, AutoCompleteSelectEvent } from 'primeng/autocomplete';
import { ButtonDirective } from 'primeng/button';

import { blogStatusMeta } from '../blog-status';
import type { BlogPostStatus, BlogRelatedPost } from '../models/blog.model';

/**
 * The curated related-posts control (BO-L14).
 *
 * It is presentational: the parent owns the selected list, the API search and
 * the payload. This component only picks one article at a time, renders the
 * ordered list and emits move/remove intents, so the form remains the single
 * writer of `relatedPostIds`.
 */
@Component({
  selector: 'app-blog-related-posts',
  imports: [AutoComplete, ButtonDirective, PersianDigitsPipe, ReactiveFormsModule],
  templateUrl: './blog-related-posts.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BlogRelatedPosts {
  readonly selected = input.required<readonly BlogRelatedPost[]>();

  readonly suggestions = input.required<readonly BlogRelatedPost[]>();

  readonly max = input(6);

  readonly canAdd = computed(() => this.selected().length < this.max());

  /** The picker repeats the parent's self/selected filter for its own dropdown. */
  readonly available = computed(() => {
    const chosen = new Set(this.selected().map((post) => post.id));

    return this.suggestions().filter((post) => !chosen.has(post.id));
  });

  readonly maxLabel = computed(() => formatDigits(this.max()));

  readonly searchPosts = output<string>();

  readonly addPost = output<BlogRelatedPost>();

  readonly removePost = output<string>();

  readonly movePost = output<{ index: number; direction: -1 | 1 }>();

  protected readonly picker = new FormControl<BlogRelatedPost | null>(null);

  protected statusLabel(status: BlogPostStatus): string {
    return blogStatusMeta(status).label;
  }

  protected onSearch(event: AutoCompleteCompleteEvent): void {
    this.searchPosts.emit(event.query);
  }

  protected onSelect(event: AutoCompleteSelectEvent): void {
    this.picker.reset();
    this.addPost.emit(event.value as BlogRelatedPost);
  }

  protected onMove(index: number, direction: -1 | 1): void {
    this.movePost.emit({ index, direction });
  }

  protected onRemove(id: string): void {
    this.removePost.emit(id);
  }
}
