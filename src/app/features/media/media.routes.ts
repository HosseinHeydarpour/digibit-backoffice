import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';

import { MediaLibrary } from './media-library/media-library';

/** Media library (UI-008); writes additionally need `media.manage`. */
export const MEDIA_ROUTES: Routes = [
  {
    path: '',
    component: MediaLibrary,
    title: 'کتابخانهٔ رسانه',
    canActivate: [permissionGuard],
    data: {
      title: 'کتابخانهٔ رسانه',
      breadcrumb: 'کتابخانهٔ رسانه',
      permission: 'media.manage',
    },
  },
];
