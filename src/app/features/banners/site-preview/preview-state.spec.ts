import { PreviewState } from './preview-state';

describe('PreviewState (BO-UI-04)', () => {
  it('starts on the home page, desktop, not full screen', () => {
    const state = new PreviewState();

    expect(state.page()).toBe('/');
    expect(state.device()).toBe('desktop');
    expect(state.fullscreen()).toBe(false);
  });

  it('changes the page and the device', () => {
    const state = new PreviewState();

    state.setPage('/products');
    state.setDevice('mobile');

    expect(state.page()).toBe('/products');
    expect(state.device()).toBe('mobile');
  });

  it('toggles and exits full screen', () => {
    const state = new PreviewState();

    state.toggleFullscreen();
    expect(state.fullscreen()).toBe(true);

    state.exitFullscreen();
    expect(state.fullscreen()).toBe(false);
  });
});
