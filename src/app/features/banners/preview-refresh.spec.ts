import { PreviewRefreshService } from './preview-refresh';

describe('PreviewRefreshService', () => {
  it('starts at zero and increments on every refresh', () => {
    const service = new PreviewRefreshService();

    expect(service.version()).toBe(0);

    service.refresh();
    service.refresh();

    expect(service.version()).toBe(2);
  });
});
