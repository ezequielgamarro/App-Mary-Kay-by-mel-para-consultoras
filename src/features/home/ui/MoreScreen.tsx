import { useRouter } from 'expo-router';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppMenuItem, AppTopBar, spacing, useTheme } from '@/design-system';
import { defaultLogout } from '@/features/settings/application/logout';

import { moreSections } from './sections';
import { BELLA_FLOATING_SPACE, BellaFloating } from '@/features/manual/ui/BellaFloating';

async function logout() {
  try {
    // Igual que en Ajustes: primero se cancelan los avisos, que llevan datos de la usuaria.
    await defaultLogout();
  } catch {
    Alert.alert('No pudimos cerrar la sesión', 'Probá de nuevo en un momento.');
  }
}

function confirmSignOut() {
  Alert.alert('¿Cerrar sesión?', 'Vas a tener que volver a ingresar con tu correo.', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Cerrar sesión', style: 'destructive', onPress: () => void logout() },
  ]);
}

/** Pestaña «Más»: todas las secciones de la app, los ajustes y la salida. */
export function MoreScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title="Más" />
      <ScrollView contentContainerStyle={styles.content}>
        {moreSections.map((section) => (
          <AppMenuItem
            key={section.label}
            label={section.label}
            icon={section.icon}
            onPress={() => router.push(section.href)}
          />
        ))}
        <View style={[styles.separator, { backgroundColor: colors.outlineVariant }]} />
        <AppMenuItem label="Cerrar sesión" icon="logout" tone="error" onPress={confirmSignOut} />
      </ScrollView>
      <BellaFloating />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: spacing.md, paddingBottom: BELLA_FLOATING_SPACE },
  separator: { height: StyleSheet.hairlineWidth, marginVertical: spacing.md },
});
