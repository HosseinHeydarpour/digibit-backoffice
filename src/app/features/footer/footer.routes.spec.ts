import { permissionGuard } from '@core/guards/permission.guard';
import { unsavedChangesGuard } from '@core/guards/unsaved-changes.guard';

import { FOOTER_ROUTES } from './footer.routes';

describe('FOOTER_ROUTES', () => {
  it('declares the content permission and route title', () => {
    expect(FOOTER_ROUTES[0].title).toBe('مدیریت منوها');
    expect(FOOTER_ROUTES[0].data?.['permission']).toBe('content.view');
  });

  it('guards entry and asks before leaving with unsaved edits', () => {
    expect(FOOTER_ROUTES[0].canActivate).toContain(permissionGuard);
    expect(FOOTER_ROUTES[0].canDeactivate).toContain(unsavedChangesGuard);
  });
});
