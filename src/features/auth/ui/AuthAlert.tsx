import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { StyleSheet, View } from 'react-native';

import { AppText, radius, spacing, useTheme } from '@/design-system';

type AuthAlertProps = { tone: 'error' | 'success'; message: string };

/** Aviso dentro de la tarjeta: error general (sin campo) o confirmación. Lo lee el lector. */
export function AuthAlert({ tone, message }: AuthAlertProps) {
  const { colors } = useTheme();
  const isError = tone === 'error';

  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.alert,
        { backgroundColor: isError ? colors.errorContainer : colors.successContainer },
      ]}
    >
      <MaterialIcons
        name={isError ? 'error-outline' : 'mark-email-read'}
        size={20}
        color={isError ? colors.error : colors.success}
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
      <AppText variant="body" color={isError ? 'error' : 'success'} style={styles.text}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  alert: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.sm,
  },
  text: { flex: 1 },
});
