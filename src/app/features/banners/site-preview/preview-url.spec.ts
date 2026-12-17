import { previewUrl } from './preview-url';

describe('previewUrl', () => {
  it('joins a base and a path without a double slash', () => {
    expect(previewUrl('https://site.test', '/products', 0)).toBe(
      'https://site.test/products?v=0&preview=1',
    );
    expect(previewUrl('https://site.test/', 'products', 0)).toBe(
      'https://site.test/products?v=0&preview=1',
    );
  });

  it('keeps the existing query and adds the version', () => {
    expect(previewUrl('https://site.test', '/products?page=2', 3)).toBe(
      'https://site.test/products?page=2&v=3&preview=1',
    );
  });

  it('treats an empty path or a lone slash as the home page', () => {
    expect(previewUrl('https://site.test', '', 0)).toBe('https://site.test/?v=0&preview=1');
    expect(previewUrl('https://site.test/', '/', 0)).toBe('https://site.test/?v=0&preview=1');
  });

  it('asks for the editor bridge on every preview page', () => {
    expect(previewUrl('https://site.test', '/', 0)).toContain('preview=1');
    expect(previewUrl('https://site.test', '/products', 0)).toContain('preview=1');
    expect(previewUrl('https://site.test', '/blog', 0)).toContain('preview=1');
  });

  it('always writes the version, including zero', () => {
    expect(previewUrl('https://site.test', '/blog', 0)).toContain('v=0');
  });

  it('keeps the port and the protocol intact', () => {
    expect(previewUrl('http://localhost:5072/', '/', 1)).toBe(
      'http://localhost:5072/?v=1&preview=1',
    );
  });
});
