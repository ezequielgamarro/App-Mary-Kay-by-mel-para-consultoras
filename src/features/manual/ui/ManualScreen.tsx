import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useGoBack } from '@/core/navigation/useGoBack';
import { AppCard, AppMenuItem, AppText, AppTopBar, spacing, useTheme } from '@/design-system';

import { MANUAL_SECTIONS, MANUAL_VIGENCIA } from '../domain/manualContent';
import { BellaRobot } from './BellaRobot';
import { sectionIcon } from './sectionIcons';

/** Manual: cómo funcionan los descuentos, el envío y cada programa, y acceso al chat con Bella. */
export function ManualScreen() {
  const goBack = useGoBack('/mas');
  const router = useRouter();
  const { colors } = useTheme();

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Manual" onBack={goBack} />
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          onPress={() => router.push('/manual/asistente')}
          accessibilityRole="button"
          accessibilityLabel="Preguntale a Bella. Escribí tu duda y te respondo con lo que dice el Manual."
        >
          <AppCard tone="primary" style={styles.bella}>
            <BellaRobot size={44} still />
            <View style={styles.flex}>
              <AppText variant="title" color="onPrimaryContainer">
                Preguntale a Bella
              </AppText>
              <AppText variant="body" color="onPrimaryContainer">
                Escribí tu duda y te respondo con lo que dice el Manual.
              </AppText>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={colors.onPrimaryContainer} />
          </AppCard>
        </Pressable>

        <AppText variant="body" color="onSurfaceVariant">
          Todo lo que necesitás saber para aprovechar tus pedidos. Tocá un tema para leerlo.
        </AppText>

        <View>
          {MANUAL_SECTIONS.map((section) => (
            <AppMenuItem
              key={section.id}
              label={section.titulo}
              icon={sectionIcon(section.id)}
              onPress={() => router.push(`/manual/${section.id}`)}
            />
          ))}
        </View>

        <AppText variant="label" color="onSurfaceVariant">
          {MANUAL_VIGENCIA}, según los documentos de la empresa. Las reglas pueden cambiar: ante la
          duda, vale lo que diga tu directora o la Orden de Compra del mes.
        </AppText>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1, gap: spacing.xs },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  bella: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
