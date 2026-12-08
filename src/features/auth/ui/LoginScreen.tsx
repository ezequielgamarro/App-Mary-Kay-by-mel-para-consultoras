import { Link } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View, type TextInput } from 'react-native';

import { signIn } from '@/core/auth/actions';
import type { AuthField } from '@/core/auth/schemas';
import { AppButton, AppPasswordField, AppText, AppTextField, spacing } from '@/design-system';

import { useGoogleSignIn } from '../application/useGoogleSignIn';
import { AuthAlert } from './AuthAlert';
import { AuthLayout } from './AuthLayout';
import { GoogleButton } from './GoogleButton';

type FormError = { message: string; field?: AuthField };

/** Ingreso con correo y contraseña. Si sale bien, el guard de rutas cambia de pantalla solo. */
export function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<FormError | null>(null);
  const [busy, setBusy] = useState(false);
  const google = useGoogleSignIn();
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  async function onSubmit() {
    if (busy || google.pending) return;
    setBusy(true);
    setError(null);
    google.clearError();
    const result = await signIn({ email, password });
    if (!result.ok) setError({ message: result.message, field: result.field });
    setBusy(false);
  }

  return (
    <AuthLayout
      title="¡Hola de nuevo!"
      subtitle="Ingresá para ver cómo va tu negocio."
      footer={
        <View style={styles.footer}>
          <AppText variant="body" color="onSurfaceVariant">
            ¿Todavía no tenés cuenta?
          </AppText>
          <Link href="/registro" asChild>
            <AppButton label="Crear cuenta" variant="text" disabled={busy || google.pending} />
          </Link>
        </View>
      }
    >
      <AppTextField
        label="Correo"
        leadingIcon="mail-outline"
        placeholder="nombre@correo.com"
        error={error?.field === 'email' ? error.message : null}
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          setError(null);
          google.clearError();
        }}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <AppPasswordField
        label="Contraseña"
        value={password}
        ref={passwordRef}
        onChangeText={(text) => {
          setPassword(text);
          setError(null);
          google.clearError();
        }}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={onSubmit}
        error={error?.field === 'password' ? error.message : null}
      />
      {error && error.field === undefined ? (
        <AuthAlert tone="error" message={error.message} />
      ) : null}
      {google.error ? <AuthAlert tone="error" message={google.error} /> : null}
      <AppButton
        label={busy ? 'Ingresando…' : 'Ingresar'}
        onPress={onSubmit}
        loading={busy}
        disabled={google.pending}
      />
      <GoogleButton pending={google.pending} disabled={busy} onPress={google.start} />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
});
