import { tabFromParams } from './tab-state';

describe('tabFromParams', () => {
  function params(tab: string | null): { get: (key: string) => string | null } {
    return { get: (key) => (key === 'tab' ? tab : null) };
  }

  it('reads the banners tab', () => {
    expect(tabFromParams(params('banners'))).toBe('banners');
  });

  it('reads the sections tab', () => {
    expect(tabFromParams(params('sections'))).toBe('sections');
  });

  it('falls back to sections for a missing or unknown value', () => {
    expect(tabFromParams(params(null))).toBe('sections');
    expect(tabFromParams(params('unknown'))).toBe('sections');
  });
});
