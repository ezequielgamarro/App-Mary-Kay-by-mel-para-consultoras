import { act, renderHook, waitFor } from '@testing-library/react-native';
import kvStore from 'expo-sqlite/kv-store';

import { localViewModeRepository } from '../data/localViewModeRepository';
import type { ViewModeRepository } from '../domain/viewModeRepository';
import { useViewMode } from './useViewMode';

describe('useViewMode', () => {
  it('arranca en Lista si no hay nada guardado', async () => {
    const { result } = await renderHook(() => useViewMode('catalogo'));
    expect(result.current.mode).toBe('list');
  });

  it('lee la vista guardada de esa pantalla', async () => {
    await kvStore.setItem('viewMode:v1:productos', 'grid');
    const { result } = await renderHook(() => useViewMode('productos'));
    await waitFor(() => expect(result.current.mode).toBe('grid'));
    const other = await renderHook(() => useViewMode('catalogo'));
    expect(other.result.current.mode).toBe('list');
  });

  it('guarda la elección y la recuerda al volver', async () => {
    const first = await renderHook(() => useViewMode('pedido-catalogo'));
    await act(async () => first.result.current.setMode('grid'));
    expect(first.result.current.mode).toBe('grid');
    expect(await kvStore.getItem('viewMode:v1:pedido-catalogo')).toBe('grid');

    const second = await renderHook(() => useViewMode('pedido-catalogo'));
    await waitFor(() => expect(second.result.current.mode).toBe('grid'));
  });

  it('si falla la lectura queda en Lista', async () => {
    const spy = jest.spyOn(kvStore, 'getItem').mockRejectedValueOnce(new Error('disco'));
    expect(await localViewModeRepository.get('catalogo')).toBeNull();
    spy.mockRejectedValueOnce(new Error('disco'));
    const { result } = await renderHook(() => useViewMode('catalogo'));
    expect(result.current.mode).toBe('list');
    spy.mockRestore();
  });

  it('un valor dañado guardado vuelve a Lista', async () => {
    await kvStore.setItem('viewMode:v1:catalogo', 'xyz');
    expect(await localViewModeRepository.get('catalogo')).toBe('list');
  });

  it('la lectura tardía no pisa lo que ya eligió', async () => {
    let resolve: (value: 'list' | 'grid' | null) => void = () => undefined;
    const repository: ViewModeRepository = {
      get: () => new Promise((r) => (resolve = r)),
      save: async () => true,
    };
    const { result } = await renderHook(() => useViewMode('catalogo', repository));
    await act(async () => result.current.setMode('list'));
    await act(async () => resolve('grid'));
    expect(result.current.mode).toBe('list');
  });
});
