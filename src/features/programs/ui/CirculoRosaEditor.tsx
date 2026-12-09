import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton, AppCard, AppStepper, AppText, spacing } from '@/design-system';

import { useCirculoRosaEdit } from '../application/usePrograms';
import type { CirculoRosa } from '../domain/programs';

type Props = {
  circulo: CirculoRosa;
  /** true si la consultora ya había anotado su mes (se ofrece volver a contar desde los pedidos). */
  tieneBase: boolean;
  /** Se llama al guardar para recargar los programas. */
  onSaved: () => void;
};

/** Mes que está cursando ahora: la racha, o la racha + 1 si este mes todavía no pidió. */
export function mesActualDelCirculo(circulo: CirculoRosa): number {
  return Math.max(1, circulo.cumplidoEsteMes ? circulo.racha : circulo.racha + 1);
}

/** «¿En qué mes vas? Corregir»: para quien ya venía en el Círculo Rosa (mes 5, 6, 7…) antes de usar la app. */
export function CirculoRosaEditor({ circulo, tieneBase, onSaved }: Props) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(String(mesActualDelCirculo(circulo)));
  const { save, busy, error } = useCirculoRosaEdit(() => {
    setOpen(false);
    onSaved();
  });

  if (!open) {
    return (
      <AppButton
        label="¿En qué mes vas? Corregir"
        variant="tonal"
        onPress={() => {
          setValue(String(mesActualDelCirculo(circulo)));
          setOpen(true);
        }}
      />
    );
  }

  return (
    <AppCard style={styles.block}>
      <AppText variant="title">¿En qué mes del Círculo Rosa estás?</AppText>
      <AppText variant="body" color="onSurfaceVariant">
        Si ya venías en el Círculo Rosa antes de usar la app, anotá el número de mes que estás
        cursando este mes. La app sigue contando desde ahí con tus pedidos.
      </AppText>
      <AppStepper
        label="Mes del Círculo Rosa"
        value={value}
        onChange={setValue}
        min={1}
        max={120}
        disabled={busy}
      />
      <AppButton
        label={busy ? 'Guardando…' : 'Guardar'}
        onPress={() => void save(Number.parseInt(value, 10))}
        disabled={busy}
      />
      {tieneBase ? (
        <AppButton
          label="Volver a contar desde mis pedidos"
          variant="outlined"
          onPress={() => void save(null)}
          disabled={busy}
        />
      ) : null}
      <AppButton label="Cancelar" variant="text" onPress={() => setOpen(false)} disabled={busy} />
      {error ? (
        <View accessibilityLiveRegion="polite">
          <AppText variant="body" color="error">
            {error}
          </AppText>
        </View>
      ) : null}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.md },
});
