import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Notifications from 'expo-notifications';
import { Linking } from 'react-native';

import { confirmDestructive } from '@/core/ui/confirm';

import { localPreferencesRepository } from '../data/localPreferencesRepository';
import { expoBiometricAuth } from '../data/expoBiometricAuth';
import { expoNoticeScheduler } from '../data/expoNoticeScheduler';
import type { SettingsDeps } from '../application/useSettings';
import { AjustesScreen } from './AjustesScreen';

jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/core/auth/actions', () => ({ signOut: jest.fn() }));
jest.mock('@/core/ui/confirm', () => ({ confirmDestructive: jest.fn() }));
jest.mock('../application/syncNotices', () => ({
  syncNotices: jest.fn(),
  DEFAULT_NOTICE_DEPS: {},
}));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn().mockResolvedValue(undefined),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  cancelAllScheduledNotificationsAsync: jest.fn().mockResolvedValue(undefined),
  scheduleNotificationAsync: jest.fn(),
  AndroidImportance: { DEFAULT: 3 },
  AndroidNotificationVisibility: { PRIVATE: 2 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));
jest.mock('expo-local-authentication', () => ({
  hasHardwareAsync: jest.fn(),
  isEnrolledAsync: jest.fn(),
  authenticateAsync: jest.fn(),
}));

const notifications = jest.mocked(Notifications);
const localAuth = jest.mocked(LocalAuthentication);

const sync = jest.fn();
const signOut = jest.fn();
const deps: SettingsDeps = {
  preferences: localPreferencesRepository,
  scheduler: expoNoticeScheduler,
  biometric: expoBiometricAuth,
  sync,
  signOut,
};

function permission(granted: boolean) {
  const status = { granted } as Notifications.NotificationPermissionsStatus;
  notifications.getPermissionsAsync.mockResolvedValue(status);
  notifications.requestPermissionsAsync.mockResolvedValue(status);
}

async function open() {
  await render(<AjustesScreen deps={deps} />);
  await waitFor(() =>
    expect(screen.getByLabelText('Avisos del día').props.accessibilityState.disabled).toBeFalsy(),
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  sync.mockResolvedValue(true);
  jest.mocked(confirmDestructive).mockResolvedValue(true);
});

describe('AjustesScreen', () => {
  it('activa los avisos cuando se concede el permiso y reprograma', async () => {
    permission(true);
    await open();
    await fireEvent.press(screen.getByLabelText('Avisos del día'));
    await waitFor(() =>
      expect(sync).toHaveBeenCalledWith(expect.objectContaining({ avisosActivos: true })),
    );
    expect(await localPreferencesRepository.get()).toMatchObject({
      data: { avisosActivos: true },
    });
    expect(screen.getByText('Hora del aviso: 09:00')).toBeTruthy();
    expect(screen.getByText('Listo, te avisamos todos los días a las 9:00')).toBeTruthy();
  });

  it('si se niega el permiso, deja los avisos apagados y lo explica', async () => {
    permission(false);
    await open();
    await fireEvent.press(screen.getByLabelText('Avisos del día'));
    await waitFor(() => expect(screen.getByText(/notificaciones están bloqueadas/)).toBeTruthy());
    expect(sync).not.toHaveBeenCalled();
    expect(await localPreferencesRepository.get()).toMatchObject({
      data: { avisosActivos: false },
    });
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    await fireEvent.press(screen.getByText('Abrir ajustes del teléfono'));
    expect(openSettings).toHaveBeenCalled();
  });

  it('cambia la hora del aviso y reprograma', async () => {
    permission(true);
    await localPreferencesRepository.save({
      avisosActivos: true,
      horaAviso: 9,
      bloqueoBiometrico: false,
      descuentoPct: 30,
    });
    await open();
    await fireEvent.press(screen.getByLabelText('Avisar a las 18:00'));
    await waitFor(() =>
      expect(sync).toHaveBeenCalledWith(expect.objectContaining({ horaAviso: 18 })),
    );
  });

  it('activa el bloqueo tras una autenticación de prueba', async () => {
    localAuth.hasHardwareAsync.mockResolvedValue(true);
    localAuth.isEnrolledAsync.mockResolvedValue(true);
    localAuth.authenticateAsync.mockResolvedValue({ success: true });
    await open();
    await fireEvent.press(screen.getByLabelText('Bloqueo con huella o rostro'));
    await waitFor(async () =>
      expect(await localPreferencesRepository.get()).toMatchObject({
        data: { bloqueoBiometrico: true },
      }),
    );
    expect(localAuth.authenticateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ disableDeviceFallback: false }),
    );
  });

  it('no activa el bloqueo si no hay huella cargada', async () => {
    localAuth.hasHardwareAsync.mockResolvedValue(true);
    localAuth.isEnrolledAsync.mockResolvedValue(false);
    await open();
    await fireEvent.press(screen.getByLabelText('Bloqueo con huella o rostro'));
    await waitFor(() => expect(screen.getByText(/Primero cargá una huella/)).toBeTruthy());
    expect(localAuth.authenticateAsync).not.toHaveBeenCalled();
    expect(await localPreferencesRepository.get()).toMatchObject({
      data: { bloqueoBiometrico: false },
    });
  });

  it('no activa el bloqueo si falla la autenticación de prueba', async () => {
    localAuth.hasHardwareAsync.mockResolvedValue(true);
    localAuth.isEnrolledAsync.mockResolvedValue(true);
    localAuth.authenticateAsync.mockResolvedValue({ success: false, error: 'user_cancel' });
    await open();
    await fireEvent.press(screen.getByLabelText('Bloqueo con huella o rostro'));
    await waitFor(() => expect(screen.getByText(/No pudimos verificar/)).toBeTruthy());
    expect(await localPreferencesRepository.get()).toMatchObject({
      data: { bloqueoBiometrico: false },
    });
  });

  it('avisa si el teléfono no tiene hardware biométrico', async () => {
    localAuth.hasHardwareAsync.mockResolvedValue(false);
    await open();
    await fireEvent.press(screen.getByLabelText('Bloqueo con huella o rostro'));
    await waitFor(() => expect(screen.getByText(/no tiene huella ni reconocimiento/)).toBeTruthy());
  });

  it('desactivar el bloqueo también pide autenticación', async () => {
    localAuth.hasHardwareAsync.mockResolvedValue(true);
    localAuth.isEnrolledAsync.mockResolvedValue(true);
    localAuth.authenticateAsync.mockResolvedValue({ success: false, error: 'user_cancel' });
    await localPreferencesRepository.save({
      avisosActivos: false,
      horaAviso: 9,
      bloqueoBiometrico: true,
      descuentoPct: 30,
    });
    await open();
    await fireEvent.press(screen.getByLabelText('Bloqueo con huella o rostro'));
    await waitFor(() => expect(screen.getByText(/No pudimos verificar/)).toBeTruthy());
    expect(await localPreferencesRepository.get()).toMatchObject({
      data: { bloqueoBiometrico: true },
    });

    localAuth.authenticateAsync.mockResolvedValue({ success: true });
    await fireEvent.press(screen.getByLabelText('Bloqueo con huella o rostro'));
    await waitFor(async () =>
      expect(await localPreferencesRepository.get()).toMatchObject({
        data: { bloqueoBiometrico: false },
      }),
    );
  });

  it('con las preferencias ilegibles avisa y muestra los valores por defecto', async () => {
    jest.spyOn(localPreferencesRepository, 'get').mockResolvedValueOnce({ ok: false });
    await render(<AjustesScreen deps={deps} />);
    await waitFor(() => expect(screen.getByText(/No pudimos leer tus ajustes/)).toBeTruthy());
    expect(screen.getByLabelText('Avisos del día').props.accessibilityState.checked).toBe(false);
  });

  it('pide confirmación, cierra la sesión y cancela los avisos programados', async () => {
    await open();
    await act(async () => {
      await fireEvent.press(screen.getByText('Cerrar sesión'));
    });
    expect(confirmDestructive).toHaveBeenCalledWith(
      '¿Cerrar sesión?',
      'Vas a necesitar conexión para volver a entrar.',
      'Cerrar sesión',
    );
    expect(notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
    expect(signOut).toHaveBeenCalled();
  });

  it('si no confirma, no cierra la sesión', async () => {
    jest.mocked(confirmDestructive).mockResolvedValue(false);
    await open();
    await act(async () => {
      await fireEvent.press(screen.getByText('Cerrar sesión'));
    });
    expect(signOut).not.toHaveBeenCalled();
  });

  it('si cerrar sesión falla, lo explica', async () => {
    signOut.mockRejectedValueOnce(new Error('red'));
    await open();
    await act(async () => {
      await fireEvent.press(screen.getByText('Cerrar sesión'));
    });
    await waitFor(() => expect(screen.getByText(/No pudimos cerrar la sesión/)).toBeTruthy());
  });
});
