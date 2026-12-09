import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AppState, Text } from 'react-native';

import type { BiometricLockDeps } from '../application/useBiometricLock';
import type { Preferences } from '../domain/preferences';
import { BiometricGate } from './BiometricGate';

jest.mock('expo-local-authentication', () => ({}));
jest.mock('../application/logout', () => ({ defaultLogout: jest.fn(), performLogout: jest.fn() }));

let appStateListener: ((state: string) => void) | undefined;
beforeEach(() => {
  appStateListener = undefined;
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((
    _type: string,
    listener: (state: string) => void,
  ) => {
    appStateListener = listener;
    return { remove: jest.fn() };
  }) as unknown as typeof AppState.addEventListener);
});
afterEach(() => jest.restoreAllMocks());

function makeDeps(bloqueo: boolean, results: boolean[] = [true]) {
  const prefs: Preferences = {
    avisosActivos: false,
    horaAviso: 9,
    bloqueoBiometrico: bloqueo,
    descuentoPct: 30,
  };
  const authenticate = jest.fn();
  results.forEach((r) => authenticate.mockResolvedValueOnce(r));
  authenticate.mockResolvedValue(results[results.length - 1]);
  const deps: BiometricLockDeps = {
    preferences: {
      get: jest.fn().mockResolvedValue({ ok: true, data: prefs }),
      save: jest.fn(),
      subscribe: jest.fn().mockReturnValue(jest.fn()),
    },
    auth: { availability: jest.fn().mockResolvedValue('ok'), authenticate },
    logout: jest.fn().mockResolvedValue(undefined),
  };
  return { deps, authenticate };
}

const content = <Text>Contenido privado</Text>;

describe('BiometricGate', () => {
  it('no bloquea si el bloqueo está apagado', async () => {
    const { deps, authenticate } = makeDeps(false);
    await render(<BiometricGate deps={deps}>{content}</BiometricGate>);
    await waitFor(() => expect(screen.queryByText('Desbloquear')).toBeNull());
    expect(authenticate).not.toHaveBeenCalled();
    expect(screen.getByText('Contenido privado')).toBeTruthy();
  });

  it('no bloquea sin sesión', async () => {
    const { deps, authenticate } = makeDeps(true);
    await render(
      <BiometricGate enabled={false} deps={deps}>
        {content}
      </BiometricGate>,
    );
    expect(screen.queryByText('Desbloquear')).toBeNull();
    expect(authenticate).not.toHaveBeenCalled();
  });

  it('al abrir pide la verificación y entra si sale bien', async () => {
    const { deps, authenticate } = makeDeps(true, [true]);
    await render(<BiometricGate deps={deps}>{content}</BiometricGate>);
    await waitFor(() => expect(authenticate).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByText('Desbloquear')).toBeNull());
  });

  it('si falla, sigue bloqueada y permite reintentar', async () => {
    const { deps, authenticate } = makeDeps(true, [false, true]);
    await render(<BiometricGate deps={deps}>{content}</BiometricGate>);
    await waitFor(() => expect(screen.getByText(/No pudimos verificar/)).toBeTruthy());
    expect(screen.getByText('Desbloquear')).toBeTruthy();

    await fireEvent.press(screen.getByText('Desbloquear'));
    await waitFor(() => expect(authenticate).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText('Desbloquear')).toBeNull());
  });

  it('vuelve a bloquear al regresar de segundo plano', async () => {
    const { deps, authenticate } = makeDeps(true, [true, false]);
    await render(<BiometricGate deps={deps}>{content}</BiometricGate>);
    await waitFor(() => expect(screen.queryByText('Desbloquear')).toBeNull());

    await act(async () => {
      appStateListener?.('background');
      appStateListener?.('active');
    });
    await waitFor(() => expect(authenticate).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByText('Desbloquear')).toBeTruthy());
  });

  it('siempre ofrece cerrar sesión desde la pantalla bloqueada', async () => {
    const { deps } = makeDeps(true, [false]);
    await render(<BiometricGate deps={deps}>{content}</BiometricGate>);
    await waitFor(() => expect(screen.getByText(/No pudimos verificar/)).toBeTruthy());
    await fireEvent.press(screen.getByText('Cerrar sesión'));
    expect(deps.logout).toHaveBeenCalledTimes(1);
  });

  it('si la biometría ya no está disponible lo explica y deja la salida', async () => {
    const { deps, authenticate } = makeDeps(true);
    jest.mocked(deps.auth.availability).mockResolvedValue('sin_huella');
    await render(<BiometricGate deps={deps}>{content}</BiometricGate>);
    await waitFor(() => expect(screen.getByText(/ya no tiene huella, rostro ni PIN/)).toBeTruthy());
    expect(authenticate).not.toHaveBeenCalled();
    expect(screen.getByText('Cerrar sesión')).toBeTruthy();
  });

  it('si no se puede leer la preferencia queda bloqueada y permite reintentar', async () => {
    const { deps, authenticate } = makeDeps(true);
    jest
      .mocked(deps.preferences.get)
      .mockResolvedValueOnce({ ok: false })
      .mockResolvedValue({
        ok: true,
        data: { avisosActivos: false, horaAviso: 9, bloqueoBiometrico: true, descuentoPct: 30 },
      });
    await render(<BiometricGate deps={deps}>{content}</BiometricGate>);
    await waitFor(() => expect(screen.getByText(/No pudimos leer tus ajustes/)).toBeTruthy());
    expect(authenticate).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Reintentar'));
    await waitFor(() => expect(authenticate).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByText('Reintentar')).toBeNull());
  });
});
