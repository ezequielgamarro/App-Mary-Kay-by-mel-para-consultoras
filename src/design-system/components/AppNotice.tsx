import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { StyleSheet, View } from 'react-native';

import type { ThemeColors } from '../tokens/colors';
import { useTheme } from '../theme';
import { radius, spacing } from '../tokens/spacing';
import { AppText, type AppTextColor } from './AppText';
import type { IconName } from './AppIconButton';

export type NoticeTone = 'info' | 'success';

type AppNoticeProps = {
  message: string;
  /** `info` (por defecto): aviso de pantalla. `success`: confirma algo que se acaba de hacer. */
  tone?: NoticeTone;
};

type ToneStyle = {
  background: keyof ThemeColors;
  text: AppTextColor;
  icon?: IconName;
  /** El aviso de pantalla se separa de los bordes; la confirmación va dentro de un bloque. */
  inset: boolean;
};

const TONES: Record<NoticeTone, ToneStyle> = {
  info: { background: 'surfaceVariant', text: 'onSurfaceVariant', inset: true },
  success: {
    background: 'primaryContainer',
    text: 'onPrimaryContainer',
    icon: 'check-circle',
    inset: false,
  },
};

/** Aviso breve sobre el estado de lo que se está viendo (sin conexión, algo que salió bien). */
export function AppNotice({ message, tone = 'info' }: AppNoticeProps) {
  const { colors } = useTheme();
  const look = TONES[tone];
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.notice,
        look.inset && styles.inset,
        { backgroundColor: colors[look.background] },
      ]}
    >
      {look.icon ? (
        <MaterialIcons
          name={look.icon}
          size={24}
          color={colors[look.text]}
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
      ) : null}
      <AppText variant={look.icon ? 'bodyStrong' : 'label'} color={look.text} style={styles.text}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  inset: { marginHorizontal: spacing.md, marginTop: spacing.sm },
  text: { flex: 1 },
});
