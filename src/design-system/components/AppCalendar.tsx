import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { longDateLabel, monthGrid } from '@/core/date/calendar';
import { addMonths, monthLabel, todayIso } from '@/core/date/dates';

import { useTheme } from '../theme';
import { elevation } from '../tokens/elevation';
import { minTouchTarget, radius, spacing } from '../tokens/spacing';
import { AppButton } from './AppButton';
import { AppIconButton } from './AppIconButton';
import { AppText } from './AppText';

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

type AppCalendarProps = {
  /** Fecha elegida (AAAA-MM-DD) o null si todavía no hay. */
  value: string | null;
  title: string;
  onSelect: (iso: string) => void;
  onClose: () => void;
};

/**
 * Calendario en una ventana: un toque en el día lo elige y cierra (un paso menos para quien
 * no está cómoda con el teléfono). Días grandes, hoy con borde y el elegido relleno.
 */
export function AppCalendar({ value, title, onSelect, onClose }: AppCalendarProps) {
  const today = todayIso();
  // Se monta al abrirse (ver AppDateField): arranca en el mes de la fecha elegida o en el actual.
  const [month, setMonth] = useState(() => value ?? today);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel="Cerrar calendario"
        accessibilityRole="button"
      >
        <CalendarCard
          title={title}
          month={month}
          value={value}
          today={today}
          onChangeMonth={(n) => setMonth((current) => addMonths(current, n))}
          onSelect={onSelect}
          onClose={onClose}
        />
      </Pressable>
    </Modal>
  );
}

type CalendarCardProps = {
  title: string;
  month: string;
  value: string | null;
  today: string;
  onChangeMonth: (n: number) => void;
  onSelect: (iso: string) => void;
  onClose: () => void;
};

function CalendarCard({
  title,
  month,
  value,
  today,
  onChangeMonth,
  onSelect,
  onClose,
}: CalendarCardProps) {
  const { colors } = useTheme();
  const label = monthLabel(month);

  return (
    // Este Pressable evita que un toque dentro de la tarjeta cierre la ventana.
    <Pressable style={[styles.card, { backgroundColor: colors.surface }, elevation.large]}>
      <AppText variant="bodyStrong" color="onSurfaceVariant">
        {title}
      </AppText>
      <View style={styles.header}>
        <AppIconButton
          icon="chevron-left"
          accessibilityLabel="Mes anterior"
          variant="tonal"
          onPress={() => onChangeMonth(-1)}
        />
        <AppText variant="title" accessibilityRole="header" accessibilityLiveRegion="polite">
          {label.charAt(0).toUpperCase() + label.slice(1)}
        </AppText>
        <AppIconButton
          icon="chevron-right"
          accessibilityLabel="Mes siguiente"
          variant="tonal"
          onPress={() => onChangeMonth(1)}
        />
      </View>

      <View style={styles.week} importantForAccessibility="no-hide-descendants">
        {WEEKDAYS.map((day, i) => (
          <AppText key={i} variant="label" color="onSurfaceVariant" style={styles.weekday}>
            {day}
          </AppText>
        ))}
      </View>
      {monthGrid(month).map((week, w) => (
        <View key={w} style={styles.week}>
          {week.map((iso, d) =>
            iso ? (
              <DayCell
                key={iso}
                iso={iso}
                selected={iso === value}
                isToday={iso === today}
                onPress={() => onSelect(iso)}
              />
            ) : (
              <View key={`vacío-${d}`} style={styles.cell} />
            ),
          )}
        </View>
      ))}

      <View style={styles.footer}>
        <AppButton label="Hoy" variant="tonal" onPress={() => onSelect(today)} />
        <AppButton label="Cancelar" variant="text" onPress={onClose} />
      </View>
    </Pressable>
  );
}

type DayCellProps = { iso: string; selected: boolean; isToday: boolean; onPress: () => void };

function DayCell({ iso, selected, isToday, onPress }: DayCellProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={isToday ? `Hoy, ${longDateLabel(iso)}` : longDateLabel(iso)}
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.cell,
        styles.day,
        { backgroundColor: selected ? colors.primary : colors.surfaceVariant },
        pressed && !selected && { backgroundColor: colors.primaryContainer },
      ]}
    >
      <AppText
        variant="bodyStrong"
        style={{
          color: selected ? colors.onPrimary : isToday ? colors.primary : colors.onSurface,
        }}
      >
        {Number(iso.slice(8, 10))}
      </AppText>
      {isToday ? (
        <View
          style={[styles.dot, { backgroundColor: selected ? colors.onPrimary : colors.primary }]}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 20, 20, 0.45)',
    justifyContent: 'center',
    padding: spacing.md,
  },
  card: { borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center' },
  cell: { flex: 1, minHeight: minTouchTarget + 4, margin: 2 },
  day: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm + 4 },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 1 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});
