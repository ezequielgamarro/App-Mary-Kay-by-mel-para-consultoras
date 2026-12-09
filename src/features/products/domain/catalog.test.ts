import {
  catalogProductName,
  filterCatalog,
  indexByCatalogSku,
  isCatalogCategory,
  type CatalogProduct,
} from './catalog';

function item(overrides: Partial<CatalogProduct>): CatalogProduct {
  return {
    sku: '10000001',
    nombre: 'Gel Limpiador',
    tono: null,
    categoria: 'Cuidado de la Piel',
    precioCentavos: 3_500_000,
    imagenUrl: null,
    puntos: 32,
    esSet: false,
    nuevo: false,
    ...overrides,
  };
}

const gel = item({});
const base = item({
  sku: '10210749',
  nombre: 'Base de Maquillaje Mate TimeWise 3D',
  tono: 'Medium 9',
  categoria: 'Maquillaje',
});
const labial = item({
  sku: '10089642',
  nombre: 'Lápiz Labial',
  tono: 'Mauve Moment',
  categoria: 'Maquillaje',
});
const all = [gel, base, labial];
const none = new Set<string>();

describe('catálogo', () => {
  it('arma el nombre con el tono', () => {
    expect(catalogProductName(base)).toBe('Base de Maquillaje Mate TimeWise 3D – Medium 9');
    expect(catalogProductName(gel)).toBe('Gel Limpiador');
  });

  it('recorta nombres que no entran en un producto (120 caracteres)', () => {
    const largo = catalogProductName(item({ nombre: 'x'.repeat(130), tono: 'Tono' }));
    expect(largo).toHaveLength(120);
    expect(largo.endsWith('…')).toBe(true);
  });

  it('busca por nombre, tono o código sin tildes ni mayúsculas', () => {
    const filter = { categoria: null, soloMios: false };
    expect(filterCatalog(all, { ...filter, query: 'lapiz' }, none)).toEqual([labial]);
    expect(filterCatalog(all, { ...filter, query: 'MEDIUM 9' }, none)).toEqual([base]);
    expect(filterCatalog(all, { ...filter, query: '1000000' }, none)).toEqual([gel]);
    expect(filterCatalog(all, { ...filter, query: '  ' }, none)).toEqual(all);
  });

  it('filtra por categoría y por los que tiene', () => {
    expect(
      filterCatalog(all, { query: '', categoria: 'Maquillaje', soloMios: false }, none),
    ).toEqual([base, labial]);
    expect(
      filterCatalog(all, { query: '', categoria: null, soloMios: true }, new Set(['10089642'])),
    ).toEqual([labial]);
  });

  it('reconoce solo las categorías conocidas', () => {
    expect(isCatalogCategory('Fragancias')).toBe(true);
    expect(isCatalogCategory('Sección 2')).toBe(false);
  });

  it('indexa los productos propios por SKU y saltea los cargados a mano', () => {
    const index = indexByCatalogSku([
      { id: 'a', catalogoSku: '1' },
      { id: 'b', catalogoSku: null },
      { id: 'c' },
    ]);
    expect([...index.keys()]).toEqual(['1']);
  });
});
