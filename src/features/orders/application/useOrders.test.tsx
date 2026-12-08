import { renderHook } from '@testing-library/react-native';

import type { OrderRepository } from '../domain/orderRepository';
import { useOrderActions } from './useOrders';

jest.mock('../data/supabaseOrderRepository', () => ({ supabaseOrderRepository: {} }));

function fakeRepository(registerPointsOrder: OrderRepository['registerPointsOrder']) {
  return { registerPointsOrder } as OrderRepository;
}

describe('useOrderActions.saveQuick', () => {
  it('pide los puntos y no llama al repositorio si faltan', async () => {
    const registerPointsOrder = jest.fn();
    const { result } = await renderHook(() => useOrderActions(fakeRepository(registerPointsOrder)));
    const saved = await result.current.saveQuick({ puntos: '', fecha: '01/01/2020', notas: '' });
    expect(saved).toMatchObject({ ok: false, field: 'puntos' });
    expect(registerPointsOrder).not.toHaveBeenCalled();
  });

  it('rechaza una fecha futura', async () => {
    const registerPointsOrder = jest.fn();
    const { result } = await renderHook(() => useOrderActions(fakeRepository(registerPointsOrder)));
    const saved = await result.current.saveQuick({ puntos: '10', fecha: '01/01/2999', notas: '' });
    expect(saved).toMatchObject({ ok: false, field: 'fecha' });
    expect(registerPointsOrder).not.toHaveBeenCalled();
  });

  it('guarda con el repositorio y devuelve el id', async () => {
    const registerPointsOrder = jest.fn().mockResolvedValue({ ok: true, data: 'o7' });
    const { result } = await renderHook(() => useOrderActions(fakeRepository(registerPointsOrder)));
    const saved = await result.current.saveQuick({
      puntos: '150',
      fecha: '05/11/2020',
      notas: ' hola ',
    });
    expect(saved).toEqual({ ok: true, orderId: 'o7' });
    expect(registerPointsOrder).toHaveBeenCalledWith({
      puntos: 150,
      pedidoEl: '2020-11-05',
      notas: 'hola',
      descuentoPct: null,
    });
  });

  it('pasa el error del repositorio', async () => {
    const registerPointsOrder = jest.fn().mockResolvedValue({ ok: false, message: 'Sin conexión' });
    const { result } = await renderHook(() => useOrderActions(fakeRepository(registerPointsOrder)));
    const saved = await result.current.saveQuick({ puntos: '5', fecha: '05/11/2020', notas: '' });
    expect(saved).toEqual({ ok: false, message: 'Sin conexión' });
  });
});

describe('useOrderActions.savePoints', () => {
  it('manda puntos, fecha y descuento al repositorio', async () => {
    const setPoints = jest.fn().mockResolvedValue({ ok: true, data: null });
    const repository = { setPoints } as unknown as OrderRepository;
    const { result } = await renderHook(() => useOrderActions(repository));

    expect(await result.current.savePoints('o1', '200', '05/11/2020', 40)).toEqual({ ok: true });
    expect(setPoints).toHaveBeenCalledWith('o1', {
      puntos: 200,
      pedidoEl: '2020-11-05',
      descuentoPct: 40,
    });
  });
});

describe('useOrderActions.remove', () => {
  it('elimina el pedido y propaga el error de la base', async () => {
    const remove = jest
      .fn()
      .mockResolvedValueOnce({ ok: true, data: null })
      .mockResolvedValueOnce({ ok: false, message: 'Ese pedido no existe.' });
    const repository = { remove } as unknown as OrderRepository;
    const { result } = await renderHook(() => useOrderActions(repository));

    expect(await result.current.remove('o1')).toEqual({ ok: true });
    expect(remove).toHaveBeenCalledWith('o1');
    expect(await result.current.remove('o1')).toEqual({
      ok: false,
      message: 'Ese pedido no existe.',
    });
  });
});
