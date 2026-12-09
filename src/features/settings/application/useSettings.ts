import { useCallback, useEffect, useState } from 'react';

import { signOut } from '@/core/auth/actions';
import { isValidDescuento } from '../domain/descuento';
import { confirmDestructive } from '@/core/ui/confirm';

import { expoBiometricAuth } from '../data/expoBiometricAuth';
import { expoNoticeScheduler } from '../data/expoNoticeScheduler';
import { localPreferencesRepository } from '../data/localPreferencesRepository';
import type { BiometricAuth } from '../domain/biometricAuth';
import type { NoticeScheduler } from '../domain/noticeScheduler';
import {
  DEFAULT_PREFERENCES,
  formatHour,
  isValidHour,
  type Preferences,
} from '../domain/preferences';
import type { PreferencesRepository } from '../domain/preferencesRepository';
import { withSystemDialog } from './authGuard';
import { performLogout } from './logout';
import { DEFAULT_NOTICE_DEPS, syncNotices } from './syncNotices';

export type SettingsDeps = {
  preferences: PreferencesRepository;
  scheduler: NoticeScheduler;
  biometric: BiometricAuth;
  /** Reprograma los avisos con las preferencias nuevas. */
  sync: (preferences: Preferences) => Promise<boolean>;
  signOut: () => Promise<void>;
};

const DEFAULT_DEPS: SettingsDeps = {
  preferences: localPreferencesRepository,
  scheduler: expoNoticeScheduler,
  biometric: expoBiometricAuth,
  sync: (preferences) => syncNotices(preferences, DEFAULT_NOTICE_DEPS),
  signOut,
};

/** «9:00»: la hora del aviso como se lee en voz alta. */
function spokenHour(hour: number): string {
  return formatHour(hour).replace(/^0/, '');
}

export const SETTINGS_MESSAGES = {
  permissionDenied:
    'No pudimos activar los avisos porque las notificaciones están bloqueadas. Activalas desde los ajustes del teléfono.',
  noHardware: 'Este teléfono no tiene huella ni reconocimiento facial.',
  noEnrolled: 'Primero cargá una huella o tu rostro en los ajustes del teléfono.',
  authFailed: 'No pudimos verificar que seas vos. Probá de nuevo.',
  saveFailed: 'No pudimos guardar el cambio. Probá de nuevo.',
  syncFailed:
    'No pudimos actualizar los avisos ahora. Se van a actualizar la próxima vez que abras la app.',
  activated: (hour: number) => `Listo, te avisamos todos los días a las ${spokenHour(hour)}`,
  loadFailed:
    'No pudimos leer tus ajustes guardados. Mostramos los valores por defecto y no se pueden cambiar ahora; cerrá y volvé a abrir Ajustes.',
  logoutFailed: 'No pudimos cerrar la sesión. Probá de nuevo.',
  biometricPromptEnable: 'Confirmá que sos vos para activar el bloqueo',
  biometricPromptDisable: 'Confirmá que sos vos para desactivar el bloqueo',
} as const;

/** Casos de uso de Ajustes: avisos locales y bloqueo biométrico. */
export function useSettings(deps: SettingsDeps = DEFAULT_DEPS) {
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [permissionBlocked, setPermissionBlocked] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let active = true;
    deps.preferences.get().then((result) => {
      if (!active) return;
      if (result.ok) {
        setPreferences(result.data);
      } else {
        setLoadFailed(true);
        setMessage(SETTINGS_MESSAGES.loadFailed);
      }
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [deps.preferences]);

  /** Guarda y refleja en pantalla; devuelve false si no se pudo guardar. */
  const persist = useCallback(
    async (next: Preferences): Promise<boolean> => {
      if (!(await deps.preferences.save(next))) {
        setMessage(SETTINGS_MESSAGES.saveFailed);
        return false;
      }
      setPreferences(next);
      return true;
    },
    [deps.preferences],
  );

  const run = useCallback(async (action: () => Promise<void>) => {
    setBusy(true);
    setMessage(null);
    setPermissionBlocked(false);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  }, []);

  const setAvisos = useCallback(
    (enabled: boolean) =>
      run(async () => {
        if (enabled && !(await withSystemDialog(() => deps.scheduler.requestPermission()))) {
          setMessage(SETTINGS_MESSAGES.permissionDenied);
          setPermissionBlocked(true);
          await persist({ ...preferences, avisosActivos: false });
          return;
        }
        const next = { ...preferences, avisosActivos: enabled };
        if (!(await persist(next))) return;
        if (!(await deps.sync(next))) setMessage(SETTINGS_MESSAGES.syncFailed);
        else if (enabled) setMessage(SETTINGS_MESSAGES.activated(next.horaAviso));
      }),
    [deps, persist, preferences, run],
  );

  const setHora = useCallback(
    (hour: number) =>
      run(async () => {
        if (!isValidHour(hour)) return;
        const next = { ...preferences, horaAviso: hour };
        if (!(await persist(next))) return;
        if (next.avisosActivos && !(await deps.sync(next))) {
          setMessage(SETTINGS_MESSAGES.syncFailed);
        }
      }),
    [deps, persist, preferences, run],
  );

  const setBloqueo = useCallback(
    (enabled: boolean) =>
      run(async () => {
        const availability = await deps.biometric.availability();
        if (enabled) {
          if (availability === 'sin_hardware') return setMessage(SETTINGS_MESSAGES.noHardware);
          if (availability === 'sin_huella') return setMessage(SETTINGS_MESSAGES.noEnrolled);
        }
        // Activar y desactivar piden verificación. Si el teléfono ya no tiene con qué verificar,
        // se deja desactivar igual: el bloqueo no tiene cómo desbloquearse.
        if (enabled || availability === 'ok') {
          const prompt = enabled
            ? SETTINGS_MESSAGES.biometricPromptEnable
            : SETTINGS_MESSAGES.biometricPromptDisable;
          if (!(await withSystemDialog(() => deps.biometric.authenticate(prompt)))) {
            return setMessage(SETTINGS_MESSAGES.authFailed);
          }
        }
        await persist({ ...preferences, bloqueoBiometrico: enabled });
      }),
    [deps, persist, preferences, run],
  );

  const setDescuento = useCallback(
    (pct: number) =>
      run(async () => {
        if (!isValidDescuento(pct)) return;
        await persist({ ...preferences, descuentoPct: pct });
      }),
    [persist, preferences, run],
  );

  /** Pide confirmación, cancela los avisos y cierra la sesión. */
  const logout = useCallback(async () => {
    if (
      !(await confirmDestructive(
        '¿Cerrar sesión?',
        'Vas a necesitar conexión para volver a entrar.',
        'Cerrar sesión',
      ))
    ) {
      return;
    }
    setSigningOut(true);
    setMessage(null);
    try {
      await performLogout(deps.scheduler, deps.signOut);
    } catch {
      setMessage(SETTINGS_MESSAGES.logoutFailed);
    } finally {
      setSigningOut(false);
    }
  }, [deps]);

  return {
    preferences,
    loaded,
    loadFailed,
    busy,
    signingOut,
    message,
    permissionBlocked,
    setAvisos,
    setHora,
    setBloqueo,
    setDescuento,
    logout,
  };
}
