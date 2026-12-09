import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton, AppCard, AppText, AppTextField, spacing } from '@/design-system';
import type { SaveResult } from '@/features/clients/application/useClients';
import type { ClientForm } from '@/features/clients/domain/client';

type Props = {
  /** Lo que ya escribió en el buscador: se usa como nombre para no tipearlo dos veces. */
  initialName: string;
  disabled?: boolean;
  onCancel: () => void;
  onSave: (form: ClientForm) => Promise<SaveResult>;
};

/** Alta rápida de una clienta sin salir de la venta: solo nombre y teléfono (opcional). */
export function QuickClientForm({ initialName, disabled, onCancel, onSave }: Props) {
  const [nombre, setNombre] = useState(initialName);
  const [telefono, setTelefono] = useState('');
  const [error, setError] = useState<{ field?: keyof ClientForm; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const locked = busy || disabled;

  async function save() {
    if (locked) return;
    setBusy(true);
    setError(null);
    try {
      const result = await onSave({ nombre, telefono, cumpleanos: '', notas: '' });
      if (!result.ok) setError({ field: result.field, message: result.message });
    } catch {
      setError({ message: 'No pudimos guardarla. Revisá la conexión y probá de nuevo.' });
    } finally {
      // Si salió bien, este formulario ya se cerró; si no, vuelve a quedar usable.
      setBusy(false);
    }
  }

  return (
    <AppCard tone="tonal" style={styles.card}>
      <AppText variant="title">Clienta nueva</AppText>
      <AppTextField
        label="Nombre"
        value={nombre}
        onChangeText={setNombre}
        autoCapitalize="words"
        autoComplete="name"
        maxLength={120}
        editable={!locked}
        error={error?.field === 'nombre' ? error.message : null}
      />
      <AppTextField
        label="Teléfono (opcional)"
        value={telefono}
        onChangeText={setTelefono}
        keyboardType="phone-pad"
        autoComplete="tel"
        maxLength={30}
        editable={!locked}
        helper="Con código de área y sin el 15. Ej.: 11 5555-0000"
        error={error?.field === 'telefono' ? error.message : null}
      />
      {error && error.field !== 'nombre' && error.field !== 'telefono' ? (
        <AppText variant="body" color="error" accessibilityLiveRegion="polite">
          {error.message}
        </AppText>
      ) : null}
      <View style={styles.actions}>
        <AppButton
          label={busy ? 'Guardando…' : 'Guardar clienta'}
          onPress={save}
          disabled={locked}
        />
        <AppButton label="Volver a buscar" variant="text" onPress={onCancel} disabled={busy} />
      </View>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  actions: { gap: spacing.xs },
});
