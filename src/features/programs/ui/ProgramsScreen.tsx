import { useRouter } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useGoBack } from '@/core/navigation/useGoBack';
import { AppButton, AppNotice, AppText, AppTopBar, spacing, useTheme } from '@/design-system';

import { usePrograms } from '../application/usePrograms';
import { CirculoRosaEditor } from './CirculoRosaEditor';
import {
  AvisoCard,
  CirculoRosaCard,
  CorteCard,
  EstrellaCard,
  EstrellaLadder,
} from './ProgramCards';

/** «Mis programas»: todos los avisos y el detalle de Círculo Rosa, Consultora Estrella y Corte. */
export function ProgramsScreen() {
  const goBack = useGoBack('/');
  const router = useRouter();
  const { colors } = useTheme();
  const { state, retry, refresh } = usePrograms();

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Mis programas" onBack={goBack} />
      {state.status === 'ready' && state.stale ? (
        <AppNotice message="Sin conexión: ves lo último que se guardó en este teléfono." />
      ) : null}
      <ScrollView contentContainerStyle={styles.content}>
        {state.status === 'loading' ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Cargando" />
          </View>
        ) : null}

        {state.status === 'error' ? (
          <View style={styles.center}>
            <AppText variant="body" color="error" accessibilityLiveRegion="polite">
              {state.message}
            </AppText>
            <AppButton label="Reintentar" variant="tonal" onPress={retry} />
          </View>
        ) : null}

        {state.status === 'ready' ? (
          <>
            {state.data.avisos.map((aviso) => (
              <AvisoCard key={aviso.id} aviso={aviso} />
            ))}

            <CirculoRosaCard data={state.data.circulo} />
            <CirculoRosaEditor
              circulo={state.data.circulo}
              tieneBase={state.data.circuloBase !== null}
              onSaved={refresh}
            />
            <AppText variant="body" color="onSurfaceVariant">
              Cuenta un pedido con descuento por mes, en meses seguidos. Si un mes no pedís con
              descuento, la racha vuelve a empezar.
            </AppText>

            <EstrellaCard data={state.data.estrella} />
            <EstrellaLadder puntos={state.data.estrella.puntos} />

            <CorteCard data={state.data.corte} />

            <AppText variant="label" color="onSurfaceVariant">
              La app calcula con los puntos y el descuento que anotás en cada pedido. Las reglas son
              las de los documentos de la empresa de diciembre de 2026: ante cualquier duda, vale lo
              que diga tu directora.
            </AppText>
            <AppButton
              label="¿Cómo funciona cada programa?"
              variant="tonal"
              onPress={() => router.push('/manual')}
            />
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  center: { alignItems: 'center', padding: spacing.lg, gap: spacing.md },
});
