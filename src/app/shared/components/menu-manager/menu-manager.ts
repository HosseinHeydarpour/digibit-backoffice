import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import type { SelectOption } from '@shared/models';
import type {
  FooterColumn,
  FooterColumnKind,
  FooterSocialNetwork,
  FooterTextField,
  MenuIcon,
} from '@shared/models/menu.model';
import { MenusDraft } from '@shared/services/menus-draft';
import {
  FOOTER_COLUMNS_MAX,
  FOOTER_LINKS_MAX,
  FOOTER_LINK_LABEL_MAX,
  FOOTER_SOCIAL_HREF_MAX,
  FOOTER_SOCIAL_NETWORKS,
  FOOTER_TEXT_FIELDS,
  FOOTER_TEXT_LIMITS,
  FOOTER_TITLE_MAX,
  HEADER_ITEMS_MAX,
  HEADER_LABEL_MAX,
  MENU_ICON_OPTIONS,
  MENU_ICON_PATHS,
  footerKindKey,
  footerLinkHrefKey,
  footerLinkLabelKey,
  footerSocialHrefKey,
  footerTextKey,
  footerTitleKey,
  headerHrefKey,
  headerIconKey,
  headerLabelKey,
  socialHref as socialHrefFor,
} from '@shared/utils/menu-layout';
import { PrimeTemplate } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { Textarea } from 'primeng/textarea';
import { ToggleSwitch } from 'primeng/toggleswitch';

export type MenuTab = 'header' | 'footer';

/**
 * The shared header/footer menu editor.
 *
 * The full page at `/menus` and the site-layout editor drawer both mount this
 * component, so header items, footer columns, static footer texts, link-target
 * validation and server field errors behave the same everywhere. The draft
 * itself lives in `MenusDraft` so the inline preview can edit footer texts too.
 */
@Component({
  selector: 'app-menu-manager',
  imports: [
    DragDropModule,
    FormsModule,
    EmptyState,
    ErrorState,
    ButtonDirective,
    InputText,
    PrimeTemplate,
    Select,
    Textarea,
    ToggleSwitch,
  ],
  templateUrl: './menu-manager.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MenuManager implements OnInit {
  private readonly draft = inject(MenusDraft);

  readonly initialTab = input<MenuTab>('header');

  readonly saved = output<void>();

  readonly tab = signal<MenuTab>('header');

  get headerItemsMax(): number {
    return HEADER_ITEMS_MAX;
  }
  get headerLabelMax(): number {
    return HEADER_LABEL_MAX;
  }
  get columnsMax(): number {
    return FOOTER_COLUMNS_MAX;
  }
  get titleMax(): number {
    return FOOTER_TITLE_MAX;
  }
  get linkLabelMax(): number {
    return FOOTER_LINK_LABEL_MAX;
  }
  get linksMax(): number {
    return FOOTER_LINKS_MAX;
  }
  get socialHrefMax(): number {
    return FOOTER_SOCIAL_HREF_MAX;
  }
  get socialNetworks(): typeof FOOTER_SOCIAL_NETWORKS {
    return FOOTER_SOCIAL_NETWORKS;
  }
  get headerLabelKey(): typeof headerLabelKey {
    return headerLabelKey;
  }
  get headerHrefKey(): typeof headerHrefKey {
    return headerHrefKey;
  }
  get headerIconKey(): typeof headerIconKey {
    return headerIconKey;
  }
  get footerTitleKey(): typeof footerTitleKey {
    return footerTitleKey;
  }
  get footerKindKey(): typeof footerKindKey {
    return footerKindKey;
  }
  get footerLinkLabelKey(): typeof footerLinkLabelKey {
    return footerLinkLabelKey;
  }
  get footerLinkHrefKey(): typeof footerLinkHrefKey {
    return footerLinkHrefKey;
  }
  get footerSocialHrefKey(): typeof footerSocialHrefKey {
    return footerSocialHrefKey;
  }
  get footerTextKey(): typeof footerTextKey {
    return footerTextKey;
  }

  get iconOptions(): SelectOption<MenuIcon>[] {
    return MENU_ICON_OPTIONS.map((option) => ({
      label: option.label,
      value: option.value,
    }));
  }

  readonly layout = this.draft.layout;

  readonly headerKeys = this.draft.headerKeys;

  readonly loading = this.draft.loading;

  readonly loadError = this.draft.loadError;

  readonly saving = this.draft.saving;

  readonly saveError = this.draft.saveError;

  readonly targetsError = this.draft.targetsError;

  readonly linkTargetsLoading = this.draft.linkTargetsLoading;

  readonly canManage = this.draft.canManage;

  readonly dirty = this.draft.dirty;

  readonly errors = this.draft.errors;

  readonly valid = this.draft.valid;

  readonly saveDisabled = this.draft.saveDisabled;

  readonly hasAnyContent = this.draft.hasAnyContent;

  /** Getter, not a field: a module constant read during construction can still be unset when chunks split. */
  get footerTextFields() {
    return FOOTER_TEXT_FIELDS;
  }

  constructor() {
    effect(() => {
      this.tab.set(this.initialTab());
    });
  }

  ngOnInit(): void {
    this.draft.ensureLoaded();
    this.draft.ensureTargetsLoaded();
  }

  load(): void {
    this.draft.load();
  }

  retry(): void {
    this.draft.load();
  }

  loadTargets(): void {
    this.draft.loadTargets();
  }

  setTab(tab: MenuTab): void {
    this.tab.set(tab);
  }

  optionsFor(href: string): SelectOption<string>[] {
    return this.draft.optionsFor(href);
  }

  iconPath(icon: MenuIcon): string {
    return MENU_ICON_PATHS[icon] ?? MENU_ICON_PATHS.link;
  }

  footerTextMax(field: FooterTextField): number {
    return FOOTER_TEXT_LIMITS[field];
  }

  issue(key: string): string | null {
    return this.draft.issue(key);
  }

  touch(key: string): void {
    this.draft.touch(key);
  }

  onHeaderLabel(index: number, value: string): void {
    this.draft.setHeaderLabel(index, value);
  }

  onHeaderHref(index: number, value: string | null): void {
    this.draft.setHeaderHref(index, value ?? '');
  }

  onHeaderIcon(index: number, value: MenuIcon): void {
    this.draft.setHeaderIcon(index, value);
  }

  onAddHeaderItem(): void {
    this.draft.addHeaderItem();
  }

  onRemoveHeaderItem(index: number): void {
    this.draft.removeHeaderItem(index);
  }

  onHeaderDrop(event: CdkDragDrop<unknown>): void {
    this.draft.moveHeaderItem(event.previousIndex, event.currentIndex);
  }

  onFooterTitle(columnIndex: number, value: string): void {
    this.draft.setColumnTitle(columnIndex, value);
  }

  onFooterEnabled(columnIndex: number, isEnabled: boolean): void {
    this.draft.setColumnEnabled(columnIndex, isEnabled);
  }

  onAddFooterColumn(kind: FooterColumnKind): void {
    this.draft.addColumn(kind);
  }

  onRemoveFooterColumn(columnIndex: number): void {
    this.draft.removeColumn(columnIndex);
  }

  onFooterDrop(event: CdkDragDrop<unknown>): void {
    this.draft.moveColumn(event.previousIndex, event.currentIndex);
  }

  hasSocialColumn(): boolean {
    return this.layout().footer.columns.some((column) => column.kind === 'social');
  }

  socialHref(column: FooterColumn, network: FooterSocialNetwork): string {
    return socialHrefFor(column, network);
  }

  onSocialHref(columnIndex: number, network: FooterSocialNetwork, value: string): void {
    this.draft.setSocialHref(columnIndex, network, value);
  }

  onFooterLabel(columnIndex: number, linkIndex: number, value: string): void {
    this.draft.setLinkLabel(columnIndex, linkIndex, value);
  }

  onFooterHref(columnIndex: number, linkIndex: number, value: string | null): void {
    this.draft.setLinkHref(columnIndex, linkIndex, value ?? '');
  }

  onAddFooterLink(columnIndex: number): void {
    this.draft.addLink(columnIndex);
  }

  onRemoveFooterLink(columnIndex: number, linkIndex: number): void {
    this.draft.removeLink(columnIndex, linkIndex);
  }

  onFooterText(field: FooterTextField, value: string): void {
    this.draft.setFooterText(field, value);
  }

  save(): void {
    this.draft.save(() => this.saved.emit());
  }
}
