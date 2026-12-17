import { ChangeDetectionStrategy, Component, viewChild } from '@angular/core';
import { MenuManager } from '@shared/components/menu-manager/menu-manager';
import { PageHeader } from '@shared/components/page-header/page-header';
import { MenusDraft } from '@shared/services/menus-draft';

/** Menu management page at `/menus`: header items and footer columns in one editor. */
@Component({
  selector: 'app-footer-page',
  imports: [PageHeader, MenuManager],
  providers: [MenusDraft],
  templateUrl: './footer-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FooterPage {
  private readonly manager = viewChild(MenuManager);

  hasUnsavedChanges(): boolean {
    return this.manager()?.dirty() ?? false;
  }
}
