import kvStore from 'expo-sqlite/kv-store';

import { DEFAULT_PREFERENCES } from '../domain/preferences';
import { localPreferencesRepository } from './localPreferencesRepository';

describe('localPreferencesRepository', () => {
  it('devuelve los valores por defecto si no hay nada guardado', async () => {
    expect(await localPreferencesRepository.get()).toEqual({
      ok: true,
      data: DEFAULT_PREFERENCES,
    });
  });

  it('guarda y vuelve a leer las preferencias', async () => {
    const prefs = { avisosActivos: true, horaAviso: 20, bloqueoBiometrico: true, descuentoPct: 30 };
    expect(await localPreferencesRepository.save(prefs)).toBe(true);
    expect(await localPreferencesRepository.get()).toEqual({ ok: true, data: prefs });
  });

  it('informa que la lectura falló si el valor guardado está dañado', async () => {
    await kvStore.setItem('settings:v1', '{no es json');
    expect(await localPreferencesRepository.get()).toEqual({ ok: false });
  });

  it('informa que la lectura falló si el almacenamiento falla', async () => {
    const spy = jest.spyOn(kvStore, 'getItem').mockRejectedValueOnce(new Error('disco'));
    expect(await localPreferencesRepository.get()).toEqual({ ok: false });
    spy.mockRestore();
  });

  it('avisa a quien escucha cuando se guardan preferencias', async () => {
    const listener = jest.fn();
    const unsubscribe = localPreferencesRepository.subscribe(listener);
    const prefs = { avisosActivos: false, horaAviso: 8, bloqueoBiometrico: true, descuentoPct: 30 };
    await localPreferencesRepository.save(prefs);
    expect(listener).toHaveBeenCalledWith(prefs);
    unsubscribe();
    await localPreferencesRepository.save(DEFAULT_PREFERENCES);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('completa con valores por defecto lo que falte', async () => {
    await kvStore.setItem('settings:v1', JSON.stringify({ horaAviso: 7 }));
    expect(await localPreferencesRepository.get()).toEqual({
      ok: true,
      data: { ...DEFAULT_PREFERENCES, horaAviso: 7 },
    });
  });

  it('devuelve false si el almacenamiento falla al guardar', async () => {
    const spy = jest.spyOn(kvStore, 'setItem').mockRejectedValueOnce(new Error('disco lleno'));
    expect(await localPreferencesRepository.save(DEFAULT_PREFERENCES)).toBe(false);
    spy.mockRestore();
  });
});
