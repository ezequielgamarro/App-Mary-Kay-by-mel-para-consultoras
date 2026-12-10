import { DEFAULT_VIEW_MODE, normalizeViewMode } from './viewMode';

describe('normalizeViewMode', () => {
  it('respeta las vistas conocidas', () => {
    expect(normalizeViewMode('list')).toBe('list');
    expect(normalizeViewMode('grid')).toBe('grid');
  });

  it('cualquier otro valor vuelve a Lista', () => {
    expect(DEFAULT_VIEW_MODE).toBe('list');
    for (const value of [null, undefined, '', 'cuadritos', 3, {}, 'GRID']) {
      expect(normalizeViewMode(value)).toBe('list');
    }
  });
});
