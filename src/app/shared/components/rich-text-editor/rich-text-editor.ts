import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  forwardRef,
  inject,
  input,
  signal,
  ViewChild,
  computed,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ApiService } from '@core/services/api';
import { ToastService } from '@core/services/toast';
import { FormField } from '@shared/components/form-field/form-field';
import { AssetUrlPipe, resolveAssetUrl } from '@shared/pipes/asset-url.pipe';
import { formatDigits } from '@shared/pipes/persian-digits.pipe';
import { IMAGE_ALT_MAX, seoLength, seoLengthValidator } from '@shared/utils/seo';
import { PrimeTemplate } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { Editor } from 'primeng/editor';
import type { EditorInitEvent } from 'primeng/editor';
import { InputText } from 'primeng/inputtext';
import { ProgressSpinner } from 'primeng/progressspinner';
import {
  Subject,
  catchError,
  debounceTime,
  distinctUntilChanged,
  finalize,
  forkJoin,
  map,
  of,
  switchMap,
} from 'rxjs';
import type { Observable } from 'rxjs';

interface QuillTableModule {
  insertTable(rows: number, columns: number): void;
  insertRowBelow(): void;
  insertColumnRight(): void;
  deleteRow(): void;
  deleteColumn(): void;
  deleteTable(): void;
}

interface QuillEditor {
  history?: { undo(): void; redo(): void };
  focus?(): void;
  getModule(name: 'toolbar'): {
    addHandler(format: string, handler: () => void): void;
    container?: HTMLElement;
  };
  getModule(name: 'table'): QuillTableModule;
  getSelection(focus?: boolean): { index: number; length: number } | null;
  getLength(): number;
  getText(index?: number, length?: number): string;
  insertEmbed(index: number, type: string, value: string, source?: 'user' | 'api'): void;
  insertText(
    index: number,
    text: string,
    formats: Record<string, unknown>,
    source?: 'user' | 'api',
  ): void;
  deleteText(index: number, length: number, source?: 'user' | 'api'): void;
  formatText(
    index: number,
    length: number,
    formats: Record<string, unknown>,
    source?: 'user' | 'api',
  ): void;
  setSelection(index: number, length?: number, source?: 'user' | 'api'): void;
}

interface RichTextLinkTarget {
  readonly id: string;
  readonly label: string;
  readonly url: string;
  readonly kind: 'product' | 'category' | 'post';
}

interface ImageAltRow {
  readonly src: string;
  readonly alt: string;
}

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const IMAGE_MAX_BYTES = 2 * 1024 * 1024;
const CAPTION_MAX = 200;

/** Only the formats the API sanitizer keeps, so no toolbar button lies. */
const EDITOR_FORMATS = [
  'header',
  'bold',
  'italic',
  'underline',
  'strike',
  'code',
  'list',
  'blockquote',
  'code-block',
  'link',
  'image',
  'table',
];

/**
 * The shared Quill editor used by rich copy fields (blog body and product
 * description). It keeps the same toolbar, formats, tables, media-library image
 * upload with alt/caption and link picker so both editors behave identically.
 */
@Component({
  selector: 'app-rich-text-editor',
  imports: [
    AssetUrlPipe,
    ButtonDirective,
    Dialog,
    Editor,
    FormField,
    InputText,
    PrimeTemplate,
    ProgressSpinner,
    ReactiveFormsModule,
  ],
  templateUrl: './rich-text-editor.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => RichTextEditor),
      multi: true,
    },
  ],
})
export class RichTextEditor implements ControlValueAccessor {
  readonly inputId = input('rich-text-editor');
  readonly placeholder = input('متن خود را اینجا بنویسید.');
  readonly height = input('28rem');
  readonly linkSeed = input('');

  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly content = new FormControl('', { nonNullable: true });
  protected readonly editorFormats = EDITOR_FORMATS;
  protected readonly editorModules = { table: true };
  protected readonly disabled = signal(false);
  protected readonly altMax = IMAGE_ALT_MAX;
  protected readonly captionMax = CAPTION_MAX;

  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  private quill: QuillEditor | null = null;
  private pendingInlineFile: File | null = null;
  private inlineRange: { index: number; length: number } | null = null;
  private linkRange: { index: number; length: number } | null = null;

  @ViewChild('inlineImage') private inlineImage?: ElementRef<HTMLInputElement>;

  protected readonly inlineAltOpen = signal(false);
  protected readonly inlineUploading = signal(false);
  protected readonly inlineAlt = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(/\S/), seoLengthValidator(IMAGE_ALT_MAX)],
  });
  protected readonly inlineCaption = new FormControl('', {
    nonNullable: true,
    validators: [Validators.maxLength(CAPTION_MAX)],
  });

  protected readonly imageAltDialogOpen = signal(false);
  protected readonly imageAltRows = signal<readonly ImageAltRow[]>([]);

  protected readonly linkDialogOpen = signal(false);
  protected readonly linkLoading = signal(false);
  protected readonly linkResults = signal<readonly RichTextLinkTarget[]>([]);
  protected readonly linkSuggestions = signal<readonly RichTextLinkTarget[]>([]);
  protected readonly linkSuggestionsLoading = signal(false);
  protected readonly linkSearch = new FormControl('', { nonNullable: true });
  private readonly linkSearch$ = new Subject<string>();

  private readonly value = toSignal(this.content.valueChanges, { initialValue: '' });
  protected readonly hasTable = computed(() => /<table\b/i.test(this.value()));

  constructor() {
    this.content.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.onChange(value ?? '');
      this.onTouched();
    });

    this.linkSearch.valueChanges
      .pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((query) => this.linkSearch$.next(query));

    this.linkSearch$
      .pipe(
        switchMap((query) => {
          this.linkLoading.set(true);
          return this.searchLinkTargets(query).pipe(
            catchError(() => of<readonly RichTextLinkTarget[]>([])),
            finalize(() => this.linkLoading.set(false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (results) => this.linkResults.set(results),
        error: () => this.linkResults.set([]),
      });
  }

  writeValue(value: string | null): void {
    this.content.setValue(value ?? '', { emitEvent: false });
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
    if (isDisabled) this.content.disable({ emitEvent: false });
    else this.content.enable({ emitEvent: false });
  }

  onEditorInit(event: EditorInitEvent): void {
    const editor = event.editor as QuillEditor | null;
    if (!editor) return;

    this.quill = editor;
    const toolbar = editor.getModule('toolbar');
    toolbar.addHandler('image', () => this.inlineImage?.nativeElement.click());

    const picker = toolbar.container?.querySelector<HTMLElement>('.ql-picker.ql-header');
    const pickerLabel = picker?.querySelector<HTMLElement>('.ql-picker-label');
    const pickerName = picker?.getAttribute('aria-label');
    if (picker && pickerLabel && pickerName) {
      picker.removeAttribute('aria-label');
      pickerLabel.setAttribute('aria-label', pickerName);
    }
  }

  undo(): void {
    this.quill?.history?.undo();
  }

  redo(): void {
    this.quill?.history?.redo();
  }

  insertTable(): void {
    const quill = this.quill;
    if (!quill) return;
    const range = quill.getSelection(true) ?? { index: quill.getLength(), length: 0 };
    const index = Math.min(range.index, quill.getLength());
    quill.setSelection(index, 0, 'user');
    quill.getModule('table').insertTable(3, 3);
  }

  insertRowBelow(): void {
    this.tableAction((table) => table.insertRowBelow());
  }

  insertColumnRight(): void {
    this.tableAction((table) => table.insertColumnRight());
  }

  deleteRow(): void {
    this.tableAction((table) => table.deleteRow());
  }

  deleteColumn(): void {
    this.tableAction((table) => table.deleteColumn());
  }

  deleteTable(): void {
    this.tableAction((table) => table.deleteTable());
  }

  private tableAction(action: (table: QuillTableModule) => void): void {
    const quill = this.quill;
    if (!quill) return;
    quill.getSelection(true);
    action(quill.getModule('table'));
  }

  inlineAltFieldError(): string | null {
    const control = this.inlineAlt;
    if (!control.touched) return null;
    if (control.errors?.['required'] || control.errors?.['pattern']) {
      return 'متن جایگزین تصویر را وارد کنید.';
    }
    if (control.errors?.['maxlength']) {
      return `حداکثر ${formatDigits(IMAGE_ALT_MAX)} کاراکتر مجاز است.`;
    }
    return null;
  }

  inlineAltCount(): string {
    return formatDigits(seoLength(this.inlineAlt.value));
  }

  inlineCaptionError(): string | null {
    return this.inlineCaption.touched && this.inlineCaption.invalid
      ? `زیرنویس حداکثر ${formatDigits(CAPTION_MAX)} کاراکتر است.`
      : null;
  }

  inlineCaptionCount(): string {
    return formatDigits(seoLength(this.inlineCaption.value));
  }

  uploadInlineImage(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!IMAGE_TYPES.includes(file.type)) {
      this.toast.error('فقط تصویر PNG، JPG یا WebP مجاز است.');
      input.value = '';
      return;
    }

    if (file.size > IMAGE_MAX_BYTES) {
      this.toast.error('حجم تصویر بیشتر از ۲ مگابایت است.');
      input.value = '';
      return;
    }

    const range = this.quill?.getSelection(true) ?? null;
    this.inlineRange = range ? { index: range.index, length: range.length } : null;
    this.pendingInlineFile = file;
    this.inlineAlt.reset('');
    this.inlineAlt.markAsUntouched();
    this.inlineCaption.reset('');
    this.inlineCaption.markAsUntouched();
    this.inlineAltOpen.set(true);
    input.value = '';
  }

  cancelInlineImage(): void {
    if (this.inlineUploading()) return;
    this.inlineAltOpen.set(false);
    this.pendingInlineFile = null;
    this.inlineRange = null;
    this.inlineAlt.reset('');
    this.inlineCaption.reset('');
  }

  confirmInlineImage(): void {
    if (this.inlineUploading()) return;
    const file = this.pendingInlineFile;
    if (!file) {
      this.inlineAltOpen.set(false);
      return;
    }

    this.inlineAlt.markAsTouched();
    if (this.inlineAlt.invalid) return;
    const alt = this.inlineAlt.value.trim();

    this.inlineCaption.markAsTouched();
    if (this.inlineCaption.invalid) return;
    const caption = this.inlineCaption.value.trim();

    this.inlineUploading.set(true);
    const body = new FormData();
    body.append('file', file);
    body.append('context', 'content');
    this.api
      .post<{ url: string; width?: number; height?: number }>('/media', body)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (asset) => {
          this.inlineUploading.set(false);
          const quill = this.quill;
          if (quill) {
            const index = Math.min(this.inlineRange?.index ?? quill.getLength(), quill.getLength());
            quill.insertEmbed(index, 'image', resolveAssetUrl(asset.url), 'user');
            quill.formatText(
              index,
              1,
              {
                alt,
                width: String(asset.width || 800),
                height: String(asset.height || 450),
              },
              'user',
            );
            if (caption !== '' && typeof quill.insertText === 'function') {
              const marker = `\n[caption]${caption}[/caption]`;
              quill.insertText(index + 1, marker, {}, 'user');
              quill.setSelection(index + 1 + marker.length, 0, 'user');
            } else {
              quill.setSelection(index + 1, 0, 'user');
            }
          }
          this.inlineAltOpen.set(false);
          this.pendingInlineFile = null;
          this.inlineRange = null;
          this.inlineAlt.reset('');
          this.inlineCaption.reset('');
          this.toast.success('تصویر در متن درج شد.');
        },
        error: () => {
          this.inlineUploading.set(false);
          this.toast.error('بارگذاری تصویر ناموفق بود.');
        },
      });
  }

  openLinkDialog(): void {
    const range = this.quill?.getSelection(true) ?? null;
    this.linkRange = range ? { index: range.index, length: range.length } : null;
    this.linkSearch.setValue('', { emitEvent: false });
    this.linkResults.set([]);
    this.linkDialogOpen.set(true);
    this.linkSearch$.next('');
    this.loadLinkSuggestions();
  }

  closeLinkDialog(): void {
    this.linkDialogOpen.set(false);
    this.linkResults.set([]);
    this.linkSuggestions.set([]);
    this.linkRange = null;
  }

  private loadLinkSuggestions(): void {
    const seed = this.linkSeed().trim();
    if (seed === '') {
      this.linkSuggestions.set([]);
      return;
    }

    const terms = seed
      .split(/\s+/)
      .map((term) => term.trim())
      .filter((term) => term.length >= 3)
      .slice(0, 3);
    if (terms.length === 0) {
      this.linkSuggestions.set([]);
      return;
    }

    const existing = Array.from(
      (this.content.value ?? '').matchAll(/href="([^"]+)"/gi),
      (match) => match[1],
    );
    this.linkSuggestionsLoading.set(true);
    forkJoin(terms.map((term) => this.searchLinkTargets(term)))
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.linkSuggestionsLoading.set(false)),
      )
      .subscribe({
        next: (groups) => {
          const seen = new Set(existing);
          const targets: RichTextLinkTarget[] = [];
          for (const target of groups.flat()) {
            if (seen.has(target.url)) continue;
            seen.add(target.url);
            targets.push(target);
          }
          this.linkSuggestions.set(targets.slice(0, 8));
        },
        error: () => this.linkSuggestions.set([]),
      });
  }

  insertLink(target: RichTextLinkTarget): void {
    const quill = this.quill;
    if (!quill) return;
    const length = quill.getLength();
    const range = this.linkRange ?? { index: length, length: 0 };
    const index = Math.min(Math.max(range.index, 0), length);
    const selected = range.length > 0 ? quill.getText(index, range.length).trim() : '';
    const label = selected || target.label;
    if (range.length > 0) quill.deleteText(index, range.length, 'user');
    quill.insertText(index, label, { link: target.url }, 'user');
    quill.setSelection(index + label.length, 0, 'user');
    this.closeLinkDialog();
  }

  linkKindLabel(kind: RichTextLinkTarget['kind']): string {
    return kind === 'product' ? 'محصول' : kind === 'category' ? 'دسته' : 'مقاله';
  }

  private searchLinkTargets(query: string): Observable<readonly RichTextLinkTarget[]> {
    const term = query.trim();
    const categories$ = this.api
      .get<readonly { id: string; name: string; slug: string; isActive?: boolean }[]>('/categories')
      .pipe(
        map((rows) =>
          rows
            .filter((row) => row.isActive !== false && (term === '' || row.name.includes(term)))
            .slice(0, 10)
            .map<RichTextLinkTarget>((row) => ({
              id: row.id,
              label: row.name,
              url: `/category/${row.slug}`,
              kind: 'category',
            })),
        ),
        catchError(() => of<readonly RichTextLinkTarget[]>([])),
      );

    if (term === '') {
      return categories$;
    }

    const products$ = this.api
      .getPage<{ id: string; name: string; slug: string }>('/products', {
        query: term,
        includeInactive: 'true',
        page: 1,
        pageSize: 10,
      })
      .pipe(
        map((page) =>
          page.items
            .filter((item) => item.slug)
            .map<RichTextLinkTarget>((item) => ({
              id: item.id,
              label: item.name,
              url: `/product/${item.slug}`,
              kind: 'product',
            })),
        ),
        catchError(() => of<readonly RichTextLinkTarget[]>([])),
      );

    const posts$ = this.api
      .getPage<{
        id: string;
        title: string;
        slug: string;
        status?: string;
        effectiveStatus?: string;
      }>('/admin/blog/posts', { q: term, page: 1, pageSize: 8 })
      .pipe(
        map((page) =>
          page.items
            .filter((item) => item.slug && (item.effectiveStatus ?? item.status) === 'published')
            .map<RichTextLinkTarget>((item) => ({
              id: item.id,
              label: item.title,
              url: `/blog/${item.slug}`,
              kind: 'post',
            })),
        ),
        catchError(() => of<readonly RichTextLinkTarget[]>([])),
      );

    return forkJoin([products$, categories$, posts$]).pipe(
      map(([products, categories, posts]) => [...products, ...categories, ...posts]),
    );
  }

  openImageAltDialog(): void {
    const rows = Array.from(
      (this.content.value ?? '').matchAll(/<img\b[^>]*>/gi),
      (match): ImageAltRow => {
        const tag = match[0];
        return {
          src: /\bsrc="([^"]*)"/i.exec(tag)?.[1] ?? '',
          alt: /\balt="([^"]*)"/i.exec(tag)?.[1] ?? '',
        };
      },
    );
    if (rows.length === 0) {
      this.toast.error('تصویری در متن وجود ندارد.');
      return;
    }
    this.imageAltRows.set(rows);
    this.imageAltDialogOpen.set(true);
  }

  closeImageAltDialog(): void {
    this.imageAltDialogOpen.set(false);
    this.imageAltRows.set([]);
  }

  setImageAlt(index: number, alt: string): void {
    this.imageAltRows.update((rows) =>
      rows.map((row, rowIndex) => (rowIndex === index ? { ...row, alt } : row)),
    );
  }

  saveImageAlts(): void {
    let index = 0;
    const rows = this.imageAltRows();
    const html = (this.content.value ?? '').replace(/<img\b[^>]*>/gi, (tag) => {
      const alt = escapeAttribute((rows[index++]?.alt ?? '').trim());
      return /\balt="[^"]*"/i.test(tag)
        ? tag.replace(/\balt="[^"]*"/i, `alt="${alt}"`)
        : tag.replace(/\s*\/?>$/, (end) => ` alt="${alt}"${end}`);
    });
    this.content.setValue(html);
    this.content.markAsDirty();
    this.closeImageAltDialog();
    this.toast.success('متن جایگزین تصاویر ذخیره شد.');
  }
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
