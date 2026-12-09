import { act, renderHook, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';

import type { Preferences } from '../domain/preferences';
import type { PreferencesRead } from '../domain/preferencesRepository';
import { withSystemDialog } from './authGuard';
import { useBiometricLock, type BiometricLockDeps } from './useBiometricLock';

jest.mock('expo-local-authentication', () => ({}));
jest.mock('./logout', () => ({ defaultLogout: jest.fn() }));

let emit: (state: string) => void = () => undefined;
beforeEach(() => {
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((
    _type: string,
    listener: (state: string) => void,
  ) => {
    emit = listener;
    return { remove: jest.fn() };
  }) as unknown as typeof AppState.addEventListener);
});
afterEach(() => jest.restoreAllMocks());

const LOCKED_PREFS: Preferences = {
  avisosActivos: false,
  horaAviso: 9,
  bloqueoBiometrico: true,
  descuentoPct: 30,
};

function makeDeps(read: PreferencesRead = { ok: true, data: LOCKED_PREFS }) {
  const authenticate = jest.fn().mockResolvedValue(true);
  const deps: BiometricLockDeps = {
    preferences: {
      get: jest.fn().mockResolvedValue(read),
      save: jest.fn(),
      subscribe: jest.fn().mockReturnValue(jest.fn()),
    },
    auth: { availability: jest.fn().mockResolvedValue('ok'), authenticate },
    logout: jest.fn().mockResolvedValue(undefined),
  };
  return { deps, authenticate };
}

async function openUnlocked(deps: BiometricLockDeps) {
  const hook = await renderHook(() => useBiometricLock(true, deps));
  await waitFor(() => expect(hook.result.current.locked).toBe(false));
  return hook;
}

describe('useBiometricLock', () => {
  it('al pasar a segundo plano bloquea de inmediato, antes de resolver ninguna promesa', async () => {
    const { deps, authenticate } = makeDeps();
    const hook = await openUnlocked(deps);
    // Nada async puede resolverse: el bloqueo no depende de releer la preferencia ni de la huella.
    jest.mocked(deps.preferences.get).mockImplementation(() => new Promise(() => undefined));
    let finish: (ok: boolean) => void = () => undefined;
    authenticate.mockImplementation(() => new Promise<boolean>((resolve) => (finish = resolve)));

    await act(async () => emit('background'));
    expect(hook.result.current.locked).toBe(true);

    await act(async () => emit('active'));
    expect(hook.result.current.locked).toBe(true);
    await waitFor(() => expect(authenticate).toHaveBeenCalledTimes(2));
    await act(async () => finish(true));
  });

  it('no bloquea al pasar a segundo plano si el bloqueo está apagado', async () => {
    const { deps } = makeDeps({ ok: true, data: { ...LOCKED_PREFS, bloqueoBiometrico: false } });
    const hook = await openUnlocked(deps);
    await act(async () => emit('background'));
    expect(hook.result.current.locked).toBe(false);
  });

  it('usa la preferencia actualizada desde Ajustes', async () => {
    const { deps } = makeDeps({ ok: true, data: { ...LOCKED_PREFS, bloqueoBiometrico: false } });
    const hook = await openUnlocked(deps);
    const listener = jest.mocked(deps.preferences.subscribe).mock.calls[0][0];
    await act(async () => listener(LOCKED_PREFS));
    await act(async () => emit('background'));
    expect(hook.result.current.locked).toBe(true);
  });

  it('el cambio de estado provocado por el propio prompt no vuelve a bloquear', async () => {
    const { deps, authenticate } = makeDeps();
    const hook = await openUnlocked(deps);
    await act(async () => {
      await withSystemDialog(async () => {
        emit('background');
        emit('active');
      });
    });
    expect(hook.result.current.locked).toBe(false);
    expect(authenticate).toHaveBeenCalledTimes(1);
  });

  it('si falla la lectura queda bloqueada y no autentica', async () => {
    const { deps, authenticate } = makeDeps({ ok: false });
    const hook = await renderHook(() => useBiometricLock(true, deps));
    await waitFor(() => expect(hook.result.current.readFailed).toBe(true));
    expect(hook.result.current.locked).toBe(true);
    expect(authenticate).not.toHaveBeenCalled();
  });

  it('si la biometría ya no es posible muestra la salida y sigue bloqueada', async () => {
    const { deps, authenticate } = makeDeps();
    jest.mocked(deps.auth.availability).mockResolvedValue('sin_hardware');
    const hook = await renderHook(() => useBiometricLock(true, deps));
    await waitFor(() => expect(hook.result.current.unavailable).toBe(true));
    expect(hook.result.current.locked).toBe(true);
    expect(authenticate).not.toHaveBeenCalled();

    await act(async () => hook.result.current.logout());
    expect(deps.logout).toHaveBeenCalled();
  });

  it('sin sesión no bloquea', async () => {
    const { deps } = makeDeps();
    const hook = await renderHook(() => useBiometricLock(false, deps));
    await act(async () => emit('background'));
    expect(hook.result.current.locked).toBe(false);
  });
});
