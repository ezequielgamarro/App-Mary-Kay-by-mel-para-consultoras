import { useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import { AppButton, AppCard, AppListItem, AppText, AppTextField, spacing } from '@/design-system';
import { useClientActions, useClientList } from '@/features/clients/application/useClients';
import { filterClients, type Client } from '@/features/clients/domain/client';

import { QuickClientForm } from './QuickClientForm';

const MAX_RESULTS = 5;

type Props = {
  selectedId: string | null;
  error?: string | null;
  disabled?: boolean;
  onSelect: (clientId: string | null) => void;
};

/**
 * Clienta de la venta (opcional). Se busca por nombre; si no está, se crea ahí mismo con nombre
 * y teléfono, y queda elegida. Sin elegir, la venta queda de mostrador.
 */
export function ClientPicker({ selectedId, error, disabled, onSelect }: Props) {
  const { state, retry, refresh } = useClientList();
  const { save } = useClientActions();
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  // La clienta recién creada se muestra enseguida, aunque la lista todavía no se recargó.
  const [created, setCreated] = useState<Client | null>(null);

  if (state.status === 'loading') {
    return (
      <AppText variant="body" color="onSurfaceVariant">
        Cargando clientas…
      </AppText>
    );
  }
  if (state.status === 'error') {
    return (
      <View style={styles.block}>
        <AppText variant="body" color="error">
          {state.message}
        </AppText>
        <AppButton label="Reintentar" variant="tonal" onPress={retry} />
      </View>
    );
  }

  const selected = selectedId
    ? (state.data.find((client) => client.id === selectedId) ??
      (created?.id === selectedId ? created : undefined))
    : undefined;

  if (selected) {
    return (
      <AppCard tone="primary" style={styles.selected}>
        <View style={styles.selectedName}>
          <AppText variant="label" color="onPrimaryContainer">
            Le vendés a
          </AppText>
          <AppText variant="title" color="onPrimaryContainer" numberOfLines={2}>
            {selected.nombre}
          </AppText>
        </View>
        <AppButton
          label="Cambiar clienta"
          variant="outlined"
          onPress={() => onSelect(null)}
          disabled={disabled}
        />
      </AppCard>
    );
  }

  if (creating) {
    return (
      <QuickClientForm
        initialName={query.trim()}
        disabled={disabled}
        onCancel={() => setCreating(false)}
        onSave={async (form) => {
          const result = await save(null, form);
          if (!result.ok) return result;
          setCreated(result.client);
          setCreating(false);
          setQuery('');
          refresh();
          onSelect(result.client.id);
          AccessibilityInfo.announceForAccessibility(
            `Listo: agregaste a ${result.client.nombre} y quedó elegida.`,
          );
          return result;
        }}
      />
    );
  }

  const matches = filterClients(state.data, query).slice(0, MAX_RESULTS);
  const typed = query.trim();

  return (
    <View style={styles.block}>
      <AppTextField
        label="Buscar clienta"
        value={query}
        onChangeText={setQuery}
        placeholder="Escribí su nombre"
        leadingIcon="search"
        autoCapitalize="words"
        editable={!disabled}
        error={error}
        helper="Si no la elegís, queda como venta de mostrador."
      />
      {matches.map((client) => (
        <AppListItem
          key={client.id}
          title={client.nombre}
          supporting={client.telefono ?? 'Sin teléfono'}
          onPress={() => {
            if (disabled) return;
            setQuery('');
            onSelect(client.id);
            AccessibilityInfo.announceForAccessibility(`Elegiste a ${client.nombre}.`);
          }}
        />
      ))}
      {typed !== '' && matches.length === 0 ? (
        <AppText variant="body" color="onSurfaceVariant">
          No tenés ninguna clienta llamada «{typed}».
        </AppText>
      ) : null}
      <AppButton
        label={typed !== '' ? `Agregar a «${typed}» como clienta nueva` : 'Agregar clienta nueva'}
        variant="tonal"
        onPress={() => setCreating(true)}
        disabled={disabled}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm },
  selected: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  selectedName: { flex: 1, gap: 2 },
});
