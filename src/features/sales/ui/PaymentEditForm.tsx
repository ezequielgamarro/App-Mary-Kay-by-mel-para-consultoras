import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { formatDateAr } from '@/core/date/dates';
import { centsToInput } from '@/core/money/parseArs';
import { AppButton, AppCard, AppText, AppTextField, spacing } from '@/design-system';

import type { PaymentSaveResult } from '../application/useSales';
import type { Payment } from '../domain/sale';

type Props = {
  payment: Payment;
  onSave: (montoText: string, fechaText: string) => Promise<PaymentSaveResult>;
  onCancel: () => void;
};

/** Formulario para corregir el monto y la fecha de un cobro ya registrado. */
export function PaymentEditForm({ payment, onSave, onCancel }: Props) {
  const [monto, setMonto] = useState(centsToInput(payment.montoCentavos));
  const [fecha, setFecha] = useState(formatDateAr(payment.pagadoEl));
  const [error, setError] = useState<{ field?: 'monto' | 'fecha'; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await onSave(monto, fecha);
    setBusy(false);
    if (!result.ok) setError({ field: result.field, message: result.message });
  }

  return (
    <AppCard tone="surface" style={styles.card}>
      <AppText variant="bodyStrong">Editar cobro</AppText>
      <AppTextField
        label="Monto ($)"
        value={monto}
        onChangeText={setMonto}
        keyboardType="decimal-pad"
        editable={!busy}
        error={error?.field === 'monto' ? error.message : null}
      />
      <AppTextField
        label="Fecha del cobro"
        value={fecha}
        onChangeText={setFecha}
        placeholder="DD/MM/AAAA"
        keyboardType="numbers-and-punctuation"
        maxLength={10}
        editable={!busy}
        error={error?.field === 'fecha' ? error.message : null}
      />
      {error && !error.field ? (
        <AppText variant="body" color="error" accessibilityLiveRegion="polite">
          {error.message}
        </AppText>
      ) : null}
      <AppButton
        label={busy ? 'Guardando…' : 'Guardar'}
        onPress={() => void save()}
        disabled={busy}
      />
      <AppButton label="Cancelar" variant="text" onPress={onCancel} disabled={busy} />
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
});
