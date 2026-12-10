import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Drawer } from 'primeng/drawer';

import { BannerGrid } from '../banner-grid/banner-grid';

/**
 * The banner grid inside a drawer (BO-BN-01..04).
 *
 * It is mounted from the slider section's settings and owns no draft: the grid
 * writes through `BannersService` and refreshes the preview itself, so closing
 * the drawer never touches the layout draft.
 */
@Component({
  selector: 'app-banner-drawer',
  imports: [Drawer, BannerGrid],
  templateUrl: './banner-drawer.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BannerDrawer {
  readonly visible = input(false);

  readonly visibleChange = output<boolean>();
}
