import { act, renderHook } from '@testing-library/react-native';

import type { CatalogProduct } from '@/features/products/domain/catalog';

import type { OrderRepository } from '../domain/orderRepository';
import { useCatalogOrder } from './useCatalogOrder';

jest.mock('../data/supabaseOrderRepository', () => ({ supabaseOrderRepository: {} }));

function product(sku: string, precioCentavos: number, puntos: number): CatalogProduct {
  return {
    sku,
    nombre: `Producto ${sku}`,
    tono: null,
    categoria: 'Maquillaje',
    precioCentavos,
    puntos,
    imagenUrl: null,
    esSet: false,
    nuevo: false,
  };
}

const catalog = [product('1', 3_500_000, 32), product('2', 2_000_000, 10)];

function setup(registerCatalogOrder: OrderRepository['registerCatalogOrder'] = jest.fn()) {
  const repository = { registerCatalogOrder } as OrderRepository;
  return renderHook(() => useCatalogOrder(catalog, { repository }));
}

describe('useCatalogOrder', () => {
  it('arranca sin descuento y dice cuánto falta para el primer tramo', async () => {
    const { result } = await setup();
    expect(result.current.descuentoPct).toBe(0);
    expect(result.current.nextTier).toEqual({ pct: 35, faltaCentavos: 21_500_000 });
  });

  it('el descuento sale del total y se recalcula al agregar o quitar productos', async () => {
    const { result } = await setup();
    await act(async () => result.current.change('1', 6)); // 210.000: todavía sin descuento
    expect(result.current.descuentoPct).toBe(0);
    expect(result.current.nextTier).toEqual({ pct: 35, faltaCentavos: 500_000 });
    await act(async () => result.current.change('2', 1)); // 230.000: 35 %
    expect(result.current.descuentoPct).toBe(35);
    expect(result.current.nextTier).toEqual({ pct: 40, faltaCentavos: 14_000_000 });
    expect(result.current.totals).toMatchObject({ unidades: 7, puntos: 202 });
    expect(result.current.totals.pagasCentavos).toBe(6 * 2_275_000 + 1_300_000);
    await act(async () => result.current.setQuantity('1', 0));
    expect(result.current.descuentoPct).toBe(0);
    expect(result.current.totals.unidades).toBe(1);
  });

  it('no guarda un pedido vacío ni una fecha inválida o futura', async () => {
    const register = jest.fn();
    const { result } = await setup(register);
    let saved = await act(async () => result.current.save());
    expect(saved).toEqual({ ok: false, message: 'Elegí al menos un producto para el pedido.' });
    await act(async () => result.current.change('1', 1));
    await act(async () => result.current.setFecha('01/01/2999'));
    saved = await act(async () => result.current.save());
    expect(saved).toMatchObject({ ok: false, message: 'La fecha del pedido no puede ser futura.' });
    await act(async () => result.current.setFecha('hola'));
    saved = await act(async () => result.current.save());
    expect(saved).toMatchObject({ ok: false, message: 'Ingresá la fecha como DD/MM/AAAA.' });
    expect(register).not.toHaveBeenCalled();
  });

  it('guarda con SKU, cantidades y el descuento de este pedido', async () => {
    const register = jest.fn().mockResolvedValue({ ok: true, data: 'o9' });
    const { result } = await setup(register);
    await act(async () => result.current.change('2', 19)); // $ 380.000: 40 %
    await act(async () => result.current.setFecha('05/11/2020'));
    const saved = await act(async () => result.current.save());
    expect(saved).toEqual({ ok: true, orderId: 'o9' });
    expect(register).toHaveBeenCalledWith({
      items: [{ sku: '2', cantidad: 19 }],
      descuentoPct: 40,
      pedidoEl: '2020-11-05',
    });
  });

  it('muestra el error del repositorio', async () => {
    const register = jest.fn().mockResolvedValue({ ok: false, message: 'Sin conexión' });
    const { result } = await setup(register);
    await act(async () => result.current.change('1', 1));
    await act(async () => result.current.save());
    expect(result.current.error).toBe('Sin conexión');
    expect(result.current.saving).toBe(false);
  });
});
