import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, elevation, radius, spacing, useTheme } from '@/design-system';

type AuthLayoutProps = {
  /** Título de la tarjeta, por ejemplo «Ingresar» o «Crear cuenta». */
  title: string;
  subtitle: string;
  /** Formulario de la tarjeta. */
  children: ReactNode;
  /** Pie fuera de la tarjeta: el paso a la otra pantalla (ingresar o crear cuenta). */
  footer: ReactNode;
};

/**
 * Marco compartido de ingreso y registro: marca arriba sobre dos manchas suaves (rosa y ciruela),
 * el formulario en una tarjeta blanca con sombra y el cambio de pantalla abajo.
 */
export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  const { colors } = useTheme();

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View
          style={[styles.blob, styles.blobPink, { backgroundColor: colors.primaryContainer }]}
        />
        <View
          style={[styles.blob, styles.blobPlum, { backgroundColor: colors.secondaryContainer }]}
        />
      </View>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <View style={[styles.mark, { backgroundColor: colors.primary }]}>
              <MaterialIcons
                name="spa"
                size={32}
                color={colors.onPrimary}
                accessibilityElementsHidden
                importantForAccessibility="no"
              />
            </View>
            <AppText variant="display" color="primary" accessibilityRole="header">
              Bella Gestión
            </AppText>
            <AppText variant="body" color="secondary" style={styles.centered}>
              Tu negocio de belleza, en orden.
            </AppText>
          </View>

          <View style={[styles.card, elevation.medium, { backgroundColor: colors.surface }]}>
            <View style={styles.heading}>
              <AppText variant="headline" accessibilityRole="header">
                {title}
              </AppText>
              <AppText variant="body" color="onSurfaceVariant">
                {subtitle}
              </AppText>
            </View>
            {children}
          </View>

          <View style={styles.footer}>{footer}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.lg,
  },
  brand: { alignItems: 'center', gap: spacing.sm },
  mark: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  centered: { textAlign: 'center' },
  card: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  heading: { gap: spacing.xs },
  footer: { alignItems: 'center' },
  blob: { position: 'absolute', borderRadius: 999 },
  blobPink: { width: 320, height: 320, top: -140, right: -120 },
  blobPlum: { width: 240, height: 240, top: 40, left: -150 },
});
