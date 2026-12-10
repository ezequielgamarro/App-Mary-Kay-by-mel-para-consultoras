import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatHour, maskHourInput, parseHour } from '@/core/date/time';

import { useTheme } from '../theme';
import { minTouchTarget, radius, spacing } from '../tokens/spacing';
import { AppButton } from './AppButton';
import { AppIconButton } from './AppIconButton';
import { AppText } from './AppText';
import { AppTextField } from './AppTextField';

const HOURS = Array.from({ length: 16 }, (_, index) => index + 7);
const MINUTES = [0, 15, 30, 45];

type AppTimeFieldProps = {
  label: string;
  /** Hora como la escribe la usuaria: «HH:MM». */
  value: string;
  onChangeText: (value: string) => void;
  error?: string | null;
  helper?: string;
  editable?: boolean;
};

/**
 * Campo de hora: se puede escribir (los dos puntos se ponen solos) o abrir un selector con las
 * horas de 7 a 22 y los minutos de a 15. Devuelve siempre «HH:MM», igual que un campo de texto.
 */
export function AppTimeField({
  label,
  value,
  onChangeText,
  error,
  helper,
  editable = true,
}: AppTimeFieldProps) {
  const [open, setOpen] = useState(false);
  const name = label.replace(/\s*\(.*\)/, '').toLowerCase();
  const parsed = parseHour(value);
  const hour = parsed ? Number(parsed.slice(0, 2)) : null;
  const minute = parsed ? Number(parsed.slice(3)) : null;

  return (
    <View style={styles.wrapper}>
      <AppTextField
        label={label}
        value={value}
        onChangeText={(text) => onChangeText(maskHourInput(text))}
        placeholder="HH:MM"
        keyboardType="number-pad"
        maxLength={5}
        editable={editable}
        error={error}
        helper={helper}
        trailing={
          <AppIconButton
            icon="schedule"
            accessibilityLabel={name.startsWith('hora') ? 'Elegir hora' : `Elegir hora de ${name}`}
            disabled={!editable}
            onPress={() => setOpen((current) => !current)}
          />
        }
      />
      {open && editable ? (
        <View style={styles.picker}>
          <AppText variant="label">Hora</AppText>
          <View style={styles.grid}>
            {HOURS.map((h) => (
              <TimeOption
                key={h}
                text={String(h)}
                accessibilityLabel={`${h} horas`}
                selected={h === hour}
                onPress={() => onChangeText(formatHour(h, minute ?? 0))}
              />
            ))}
          </View>
          <AppText variant="label">Minutos</AppText>
          <View style={styles.grid}>
            {MINUTES.map((m) => (
              <TimeOption
                key={m}
                text={String(m).padStart(2, '0')}
                accessibilityLabel={`${m} minutos`}
                selected={m === minute}
                // Sin hora elegida, los minutos esperan: así no aparece «00:30».
                disabled={hour === null}
                onPress={() => {
                  if (hour !== null) onChangeText(formatHour(hour, m));
                }}
              />
            ))}
          </View>
          <AppButton label="Listo" onPress={() => setOpen(false)} />
        </View>
      ) : null}
    </View>
  );
}

type TimeOptionProps = {
  text: string;
  accessibilityLabel: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
};

function TimeOption({
  text,
  accessibilityLabel,
  selected,
  disabled = false,
  onPress,
}: TimeOptionProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      accessibilityState={{ selected, disabled }}
      android_ripple={{ color: `${colors.primary}22` }}
      style={({ pressed }) => [
        styles.option,
        { backgroundColor: selected ? colors.primary : colors.surfaceVariant },
        !selected && { borderWidth: 1, borderColor: colors.outlineVariant },
        { opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
      ]}
    >
      <AppText variant="title" style={{ color: selected ? colors.onPrimary : colors.onSurface }}>
        {text}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.sm },
  picker: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: {
    minWidth: minTouchTarget + 8,
    minHeight: minTouchTarget,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
});
