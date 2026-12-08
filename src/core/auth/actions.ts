import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { supabase } from '../supabase/client';
import { parseOAuthCallback } from './oauthUrl';
import {
  authErrorMessage,
  firstIssue,
  type AuthField,
  loginSchema,
  signUpSchema,
  type LoginInput,
  type SignUpInput,
} from './schemas';

/**
 * `field` indica qué campo del formulario está mal; sin él, el error es general (red, credenciales).
 * `cancelled` marca que la persona cerró la ventana de Google: no es un error y no se muestra.
 */
export type AuthResult =
  | { ok: true; needsEmailConfirmation?: boolean }
  | { ok: false; message: string; field?: AuthField; cancelled?: boolean };

const GOOGLE_ERROR = 'No pudimos ingresar con Google. Probá de nuevo.';

export async function signIn(input: LoginInput): Promise<AuthResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };

  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  return error ? { ok: false, message: authErrorMessage(error.code) } : { ok: true };
}

export async function signUp(input: SignUpInput): Promise<AuthResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };

  const { nombre, email, password } = parsed.data;
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { nombre } },
  });
  if (error) return { ok: false, message: authErrorMessage(error.code) };
  // Sin sesión inmediata, el proyecto exige confirmar el correo.
  return { ok: true, needsEmailConfirmation: data.session === null };
}

/** Ingreso o alta con Google: abre el navegador y, al volver a la app, guarda la sesión (flujo PKCE). */
export async function signInWithGoogle(): Promise<AuthResult> {
  try {
    const redirectTo = Linking.createURL('auth');
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: true },
    });
    if (error || !data?.url) return { ok: false, message: GOOGLE_ERROR };

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success') return { ok: false, message: '', cancelled: true };
    // Solo se acepta el retorno a nuestra propia dirección.
    if (!result.url.startsWith(redirectTo)) return { ok: false, message: GOOGLE_ERROR };

    const callback = parseOAuthCallback(result.url);
    if (callback.kind !== 'code') return { ok: false, message: GOOGLE_ERROR };

    const { error: sessionError } = await supabase.auth.exchangeCodeForSession(callback.code);
    return sessionError ? { ok: false, message: GOOGLE_ERROR } : { ok: true };
  } catch {
    return { ok: false, message: GOOGLE_ERROR };
  }
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}
