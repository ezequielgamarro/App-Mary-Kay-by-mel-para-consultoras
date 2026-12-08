import { useState } from 'react';

import { signInWithGoogle } from '@/core/auth/actions';

/** Estado del ingreso con Google. Si sale bien, el guard de rutas cambia de pantalla solo. */
export function useGoogleSignIn() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    if (pending) return;
    setPending(true);
    setError(null);
    const result = await signInWithGoogle();
    // Cerrar la ventana de Google no es un error: no se muestra nada.
    if (!result.ok && !result.cancelled) setError(result.message);
    setPending(false);
  }

  return { pending, error, start, clearError: () => setError(null) };
}
