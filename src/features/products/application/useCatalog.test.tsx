import { act, renderHook } from '@testing-library/react-native';

import type { CatalogProduct } from '../domain/catalog';
import type { Product } from '../domain/product';
import type { ProductRepository } from '../domain/productRepository';
import { useCatalogStock } from './useCatalog';

// Evita cargar el cliente real de Supabase (exige variables de entorno) en los tests.
jest.mock('../data/supabaseProductRepository', () => ({ supabaseProductRepository: {} }));
jest.mock('../data/supabaseCatalogRepository', () => ({ supabaseCatalogRepository: {} }));

const gel: CatalogProduct = {
  sku: '10234778',
  nombre: 'Gel Limpiador Facial MKMen®',
  tono: null,
  categoria: 'Cuidado de la Piel',
  precioCentavos: 3_500_000,
  imagenUrl: 'https://order.marykayintouch.com.ar/gel.png',
  puntos: 32,
  esSet: false,
  nuevo: true,
};

function product(overrides: Partial<Product> = {}): Product {
  return {
    id: 'p1',
    nombre: 'Gel Limpiador Facial MKMen®',
    codigo: null,
    costoCentavos: 2_450_000,
    precioCentavos: 3_500_000,
    stock: 1,
    valorCostoCentavos: 2_450_000,
    stockMinimo: 1,
    imagenPath: null,
    catalogoSku: gel.sku,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

function fakeRepo(overrides: Partial<ProductRepository> = {}): ProductRepository {
  return {
    list: jest.fn(),
    get: jest.fn(),
    create: jest.fn().mockResolvedValue({ ok: true, data: product({ stock: 0 }) }),
    createMany: jest.fn(),
    update: jest.fn(),
    setStock: jest
      .fn()
      .mockImplementation((id: string, stock: number) =>
        Promise.resolve({ ok: true, data: product({ id, stock }) }),
      ),
    addStock: jest.fn().mockResolvedValue({ ok: true, data: null }),
    listLots: jest.fn(),
    setLotCost: jest.fn(),
    remove: jest.fn(),
    uploadImage: jest.fn(),
    removeImage: jest.fn(),
    signedImageUrls: jest.fn(),
    ...overrides,
  };
}

describe('useCatalogStock', () => {
  it('«Lo tengo» crea el producto sin unidades y suma 1 en un lote con el descuento elegido', async () => {
    const repository = fakeRepo({
      get: jest.fn().mockResolvedValue({ ok: true, data: product({ stock: 1 }) }),
    });
    const { result } = await renderHook(() =>
      useCatalogStock([], { repository, descuentoPct: 30 }),
    );

    await act(async () => {
      result.current.setDescuento(35);
    });
    let ok = false;
    await act(async () => {
      ok = await result.current.add(gel);
    });

    expect(ok).toBe(true);
    expect(repository.create).toHaveBeenCalledWith({
      nombre: 'Gel Limpiador Facial MKMen®',
      codigo: null,
      costoCentavos: 2_275_000,
      precioCentavos: 3_500_000,
      stock: 0,
      stockMinimo: 1,
      imagenPath: null,
      catalogoSku: '10234778',
    });
    expect(repository.addStock).toHaveBeenCalledWith('p1', 1, { descuentoPct: 35 });
    expect(result.current.owned.get(gel.sku)?.stock).toBe(1);
  });

  it('el descuento arranca en el tramo más cercano al de Ajustes', async () => {
    const { result } = await renderHook(() =>
      useCatalogStock([], { repository: fakeRepo(), descuentoPct: 42 }),
    );
    expect(result.current.descuento).toBe(40);
  });

  it('si no se pudo sumar la unidad, el producto queda creado sin unidades y se avisa', async () => {
    const repository = fakeRepo({
      addStock: jest.fn().mockResolvedValue({ ok: false, message: 'Sin conexión' }),
    });
    const { result } = await renderHook(() =>
      useCatalogStock([], { repository, descuentoPct: 30 }),
    );
    let ok = true;
    await act(async () => {
      ok = await result.current.add(gel);
    });
    expect(ok).toBe(false);
    expect(result.current.message).toBe('Sin conexión');
    expect(result.current.owned.get(gel.sku)?.stock).toBe(0);
  });

  it('+ suma 1 en un lote nuevo con el descuento elegido y refleja lo que devuelve la base', async () => {
    const repository = fakeRepo({
      get: jest.fn().mockResolvedValue({
        ok: true,
        data: product({ stock: 2, valorCostoCentavos: 4_725_000 }),
      }),
    });
    const { result } = await renderHook(() =>
      useCatalogStock([product({ stock: 1 })], { repository, descuentoPct: 30 }),
    );

    await act(async () => {
      result.current.setDescuento(25);
    });
    await act(async () => {
      await result.current.change(gel.sku, 1);
    });
    expect(repository.addStock).toHaveBeenCalledWith('p1', 1, { descuentoPct: 25 });
    expect(repository.setStock).not.toHaveBeenCalled();
    expect(repository.get).toHaveBeenCalledWith('p1');
    expect(result.current.owned.get(gel.sku)).toMatchObject({
      stock: 2,
      valorCostoCentavos: 4_725_000,
    });
  });

  it('− guarda la cantidad nueva con setStock y nunca baja de 0', async () => {
    const repository = fakeRepo();
    const { result } = await renderHook(() =>
      useCatalogStock([product({ stock: 2 })], { repository, descuentoPct: 30 }),
    );

    await act(async () => {
      await result.current.change(gel.sku, -1);
    });
    expect(repository.setStock).toHaveBeenLastCalledWith('p1', 1);
    await act(async () => {
      await result.current.change(gel.sku, -1);
    });
    expect(result.current.owned.get(gel.sku)?.stock).toBe(0);

    await act(async () => {
      await result.current.change(gel.sku, -1);
    });
    expect(repository.setStock).toHaveBeenCalledTimes(2);
  });

  it('muestra el mensaje si no se pudo guardar y no cambia la cantidad', async () => {
    const repository = fakeRepo({
      addStock: jest.fn().mockResolvedValue({ ok: false, message: 'Sin conexión' }),
    });
    const { result } = await renderHook(() =>
      useCatalogStock([product({ stock: 3 })], { repository, descuentoPct: 30 }),
    );

    await act(async () => {
      await result.current.change(gel.sku, 1);
    });
    expect(result.current.message).toBe('Sin conexión');
    expect(result.current.owned.get(gel.sku)?.stock).toBe(3);
    expect(result.current.busy.size).toBe(0);
  });
  it('si la lista recargada trae un cambio más nuevo (otro teléfono), gana la lista', async () => {
    const repository = fakeRepo({
      get: jest.fn().mockResolvedValue({
        ok: true,
        data: product({ stock: 2, updatedAt: '2026-12-09T10:00:00Z' }),
      }),
    });
    const { result, rerender } = await renderHook(
      ({ list }: { list: Product[] }) => useCatalogStock(list, { repository, descuentoPct: 30 }),
      { initialProps: { list: [product({ stock: 1, updatedAt: '2026-12-09T09:00:00Z' })] } },
    );

    await act(async () => {
      await result.current.change(gel.sku, 1);
    });
    expect(result.current.owned.get(gel.sku)?.stock).toBe(2);

    // Una recarga vieja no pisa lo recién guardado…
    await rerender({ list: [product({ stock: 1, updatedAt: '2026-12-09T09:00:00Z' })] });
    expect(result.current.owned.get(gel.sku)?.stock).toBe(2);

    // …pero una más nueva sí.
    await rerender({ list: [product({ stock: 5, updatedAt: '2026-12-09T11:00:00Z' })] });
    expect(result.current.owned.get(gel.sku)?.stock).toBe(5);
  });
});
