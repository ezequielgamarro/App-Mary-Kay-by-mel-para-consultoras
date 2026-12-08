import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useGoBack } from '@/core/navigation/useGoBack';
import { AppButton, AppText, AppTopBar, spacing, useTheme } from '@/design-system';

import { MANUAL_SECTIONS, MANUAL_VIGENCIA } from '../domain/manualContent';

const VINETA = '• ';

/** Un tema del Manual: párrafos y viñetas, con acceso al chat para seguir preguntando. */
export function ManualSectionScreen({ id }: { id: string | undefined }) {
  const goBack = useGoBack('/manual');
  const router = useRouter();
  const { colors } = useTheme();
  const section = MANUAL_SECTIONS.find((s) => s.id === id);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppTopBar title={section?.titulo ?? 'Manual'} onBack={goBack} />
      <ScrollView contentContainerStyle={styles.content}>
        {section ? (
          <>
            {section.bloques.map((bloque, index) =>
              bloque.startsWith(VINETA) ? (
                <View key={index} style={styles.bullet}>
                  <AppText variant="body" color="primary">
                    •
                  </AppText>
                  <AppText variant="body" style={styles.flex}>
                    {bloque.slice(VINETA.length)}
                  </AppText>
                </View>
              ) : (
                <AppText key={index} variant="body">
                  {bloque}
                </AppText>
              ),
            )}
            <AppText variant="label" color="onSurfaceVariant">
              {MANUAL_VIGENCIA}.
            </AppText>
            <AppButton
              label="¿Te quedó una duda? Preguntale a Bella"
              variant="tonal"
              onPress={() => router.push('/manual/asistente')}
            />
          </>
        ) : (
          <>
            <AppText variant="title">No encontramos este tema</AppText>
            <AppButton label="Volver al Manual" variant="tonal" onPress={goBack} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  bullet: { flexDirection: 'row', gap: spacing.sm, paddingLeft: spacing.xs },
});
