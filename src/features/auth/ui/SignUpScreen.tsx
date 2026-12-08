import { Link } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { signUp } from '@/core/auth/actions';
import { MIN_PASSWORD_LENGTH, type AuthField } from '@/core/auth/schemas';
import {
  AppBadge,
  AppButton,
  AppPasswordField,
  AppText,
  AppTextField,
  spacing,
} from '@/design-system';

import { useGoogleSignIn } from '../application/useGoogleSignIn';
import { AuthAlert } from './AuthAlert';
import { AuthLayout } from './AuthLayout';
import { GoogleButton } from './GoogleButton';

const MIN_PASSWORD = MIN_PASSWORD_LENGTH;

/** Texto de la etiqueta que acompaña a la contraseña mientras se escribe. */
export function passwordLengthLabel(length: number): string {
  const missing = MIN_PASSWORD - length;
  if (missing <= 0) return 'Listo: tiene el largo necesario';
  return missing === 1 ? 'Falta 1 carácter' : `Faltan ${missing} caracteres`;
}

type FormError = { message: string; field?: AuthField };

/** Alta de cuenta: nombre, correo y contraseña. Si el proyecto pide confirmar el correo, lo avisa. */
export function SignUpScreen() {
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<FormError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const google = useGoogleSignIn();
  const longEnough = password.length >= MIN_PASSWORD;

  async function onSubmit() {
    if (busy || google.pending) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    google.clearError();
    const result = await signUp({ nombre, email, password });
    if (!result.ok) {
      setError({ message: result.message, field: result.field });
    } else if (result.needsEmailConfirmation) {
      setNotice('Te enviamos un correo. Confirmalo y después ingresá con tu cuenta.');
    }
    setBusy(false);
  }

  return (
    <AuthLayout
      title="Creá tu cuenta"
      subtitle="Empezá a llevar tus clientas, ventas y pedidos en un solo lugar."
      footer={
        <View style={styles.footer}>
          <AppText variant="body" color="onSurfaceVariant">
            ¿Ya te registraste?
          </AppText>
          <Link href="/login" asChild>
            <AppButton label="Ya tengo cuenta" variant="text" disabled={busy || google.pending} />
          </Link>
        </View>
      }
    >
      <AppTextField
        label="Nombre"
        leadingIcon="person-outline"
        placeholder="Cómo querés que te llamemos"
        error={error?.field === 'nombre' ? error.message : null}
        value={nombre}
        onChangeText={(text) => {
          setNombre(text);
          google.clearError();
        }}
        autoComplete="name"
        textContentType="name"
        maxLength={120}
      />
      <AppTextField
        label="Correo"
        leadingIcon="mail-outline"
        placeholder="nombre@correo.com"
        error={error?.field === 'email' ? error.message : null}
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          google.clearError();
        }}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
      />
      <View style={styles.password}>
        <AppPasswordField
          label="Contraseña"
          helper={`Mínimo ${MIN_PASSWORD} caracteres.`}
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            google.clearError();
          }}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={onSubmit}
          error={error?.field === 'password' ? error.message : null}
        />
        {password.length > 0 ? (
          <View accessibilityLiveRegion="polite">
            <AppBadge
              label={passwordLengthLabel(password.length)}
              tone={longEnough ? 'success' : 'neutral'}
            />
          </View>
        ) : null}
      </View>
      {error && error.field === undefined ? (
        <AuthAlert tone="error" message={error.message} />
      ) : null}
      {google.error ? <AuthAlert tone="error" message={google.error} /> : null}
      {notice ? <AuthAlert tone="success" message={notice} /> : null}
      {notice ? (
        // Alta hecha: el paso siguiente es confirmar el correo e ingresar, no volver a crearla.
        <Link href="/login" asChild>
          <AppButton label="Ir a ingresar" />
        </Link>
      ) : (
        <AppButton
          label={busy ? 'Creando…' : 'Crear cuenta'}
          onPress={onSubmit}
          loading={busy}
          disabled={google.pending}
        />
      )}
      {notice ? null : (
        <GoogleButton pending={google.pending} disabled={busy} onPress={google.start} />
      )}
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  password: { gap: spacing.sm },
});
