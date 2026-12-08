import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { expoBiometricAuth } from '../data/expoBiometricAuth';
import { localPreferencesRepository } from '../data/localPreferencesRepository';
import type { BiometricAuth } from '../domain/biometricAuth';
import type { Preferences } from '../domain/preferences';
import type { PreferencesRepository } from '../domain/preferencesRepository';
import { isSystemDialogOpen, withSystemDialog } from './authGuard';
import { defaultLogout } from './logout';

export const UNLOCK_PROMPT = 'Desbloqueá Bella Gestión';
export const UNLOCK_FAILED = 'No pudimos verificar que seas vos. Probá de nuevo.';
export const UNLOCK_UNAVAILABLE =
  'Este teléfono ya no tiene huella, rostro ni PIN cargados, así que no podemos desbloquear la app. Cerrá sesión para volver a entrar con tu correo.';
export const PREFERENCES_UNREADABLE =
  'No pudimos leer tus ajustes de seguridad, por eso la app sigue bloqueada. Probá de nuevo.';
export const LOGOUT_FAILED = 'No pudimos cerrar la sesión. Probá de nuevo.';

export type BiometricLockDeps = {
  preferences: PreferencesRepository;
  auth: BiometricAuth;
  /** Cancela los avisos y cierra la sesión. */
  logout: () => Promise<void>;
};

const DEFAULT_DEPS: BiometricLockDeps = {
  preferences: localPreferencesRepository,
  auth: expoBiometricAuth,
  logout: defaultLogout,
};

/**
 * Bloqueo de la app: si está activo en Ajustes, se bloquea al abrir y al pasar a segundo plano
 * (de forma síncrona, antes de que la app vuelva a verse). Falla cerrado: si no se puede leer la
 * preferencia, queda bloqueada. `enabled` es falso sin sesión iniciada (nada que proteger).
 */
export function useBiometricLock(enabled: boolean, deps: BiometricLockDeps = DEFAULT_DEPS) {
  // Mientras se lee la preferencia al abrir, la app se ve bloqueada para no mostrar datos un instante.
  const [locked, setLocked] = useState(enabled);
  const [failed, setFailed] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [readFailed, setReadFailed] = useState(false);
  const [logoutFailed, setLogoutFailed] = useState(false);
  const enabledRef = useRef(enabled);
  const busyRef = useRef(false);
  const mountedRef = useRef(true);
  // Preferencia en memoria: null hasta leerla (o si la lectura falló).
  const prefsRef = useRef<Preferences | null>(null);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  const load = useCallback(async (): Promise<Preferences | null> => {
    const result = await deps.preferences.get();
    if (!mountedRef.current) return null;
    if (!result.ok) {
      prefsRef.current = null;
      setReadFailed(true);
      return null;
    }
    prefsRef.current = result.data;
    setReadFailed(false);
    return result.data;
  }, [deps.preferences]);

  const unlock = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setFailed(false);
    try {
      const prefs = prefsRef.current ?? (await load());
      if (!prefs || !mountedRef.current) return;
      if (!prefs.bloqueoBiometrico) {
        setLocked(false);
        return;
      }
      if ((await deps.auth.availability()) !== 'ok') {
        setUnavailable(true);
        return;
      }
      setUnavailable(false);
      const ok = await withSystemDialog(() => deps.auth.authenticate(UNLOCK_PROMPT));
      if (!mountedRef.current) return;
      if (ok) setLocked(false);
      else setFailed(true);
    } finally {
      busyRef.current = false;
    }
  }, [deps.auth, load]);

  // Mantiene la preferencia en memoria al día cuando se cambia en Ajustes.
  useEffect(() => {
    mountedRef.current = true;
    const stop = deps.preferences.subscribe((prefs) => {
      prefsRef.current = prefs;
      setReadFailed(false);
    });
    return () => {
      mountedRef.current = false;
      stop();
    };
  }, [deps.preferences]);

  // Al abrir la app: con sesión, decide si pedir la verificación; sin sesión, solo lee la preferencia.
  useEffect(() => {
    if (enabled) void unlock();
    else {
      void deps.preferences.get().then((result) => {
        if (result.ok) prefsRef.current = result.data;
      });
    }
    // Solo al abrir: un inicio de sesión posterior no bloquea.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let wasAway = false;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        const returned = wasAway;
        wasAway = false;
        if (returned) void unlock();
        return;
      }
      // Los diálogos del sistema (huella, permisos) también pasan por acá: no son «salir».
      if (state !== 'background' || isSystemDialogOpen() || !enabledRef.current) return;
      const prefs = prefsRef.current;
      // Sin la preferencia leída se bloquea igual (falla cerrado) y al volver se vuelve a leer.
      if (prefs === null || prefs.bloqueoBiometrico) {
        wasAway = true;
        setLocked(true);
      }
    });
    return () => subscription.remove();
  }, [unlock]);

  const logout = useCallback(async () => {
    setLogoutFailed(false);
    try {
      await deps.logout();
    } catch {
      if (mountedRef.current) setLogoutFailed(true);
    }
  }, [deps]);

  return {
    locked: enabled && locked,
    failed,
    unavailable,
    readFailed,
    logoutFailed,
    unlock,
    logout,
  };
}
