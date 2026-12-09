import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { longDateLabel, maskDateInput, weekdayShort } from '@/core/date/calendar';
import { addDays, formatDateAr, formatDateShort, parseDateAr, todayIso } from '@/core/date/dates';

import { useTheme } from '../theme';
import { minTouchTarget, radius, spacing } from '../tokens/spacing';
import { AppCalendar } from './AppCalendar';
import { AppIconButton } from './AppIconButton';
import { AppText } from './AppText';
import { AppTextField } from './AppTextField';

/** Días que se ofrecen como tarjetas por defecto: anteayer, ayer y hoy (ventas, cobros, pedidos). */
const PAST_DAYS = [-2, -1, 0];

type AppDateFieldProps = {
  label: string;
  /** Fecha como la escribe la usuaria: «DD/MM/AAAA». */
  value: string;
  onChangeText: (value: string) => void;
  error?: string | null;
  helper?: string;
  editable?: boolean;
  /**
   * Días respecto de hoy que se muestran como tarjetas para elegir de un toque (0 es hoy, -1
   * ayer, 1 mañana). Con una lista vacía no hay tarjetas.
   */
  quickDays?: number[];
};

/**
 * Campo de fecha: se puede escribir (las barras se ponen solas), tocar una de las tarjetas de
 * días cercanos o abrir el calendario. Devuelve siempre «DD/MM/AAAA», igual que un campo de texto.
 */
export function AppDateField({
  label,
  value,
  onChangeText,
  error,
  helper,
  editable = true,
  quickDays = PAST_DAYS,
}: AppDateFieldProps) {
  const [open, setOpen] = useState(false);
  const selected = parseDateAr(value);
  const name = label.replace(/\s*\(.*\)/, '').toLowerCase();

  return (
    <View style={styles.wrapper}>
      <AppTextField
        label={label}
        value={value}
        onChangeText={(text) => onChangeText(maskDateInput(text, value))}
        placeholder="DD/MM/AAAA"
        keyboardType="number-pad"
        maxLength={10}
        editable={editable}
        error={error}
        helper={helper}
        trailing={
          <AppIconButton
            icon="calendar-month"
            accessibilityLabel={`Elegir ${name} en el calendario`}
            disabled={!editable}
            onPress={() => setOpen(true)}
          />
        }
      />
      {quickDays.length > 0 ? (
        <DateTiles
          days={quickDays}
          selected={selected}
          disabled={!editable}
          onPick={(iso) => onChangeText(formatDateAr(iso))}
          onOther={() => setOpen(true)}
        />
      ) : null}
      {open ? (
        <AppCalendar
          title={label}
          value={selected}
          onSelect={(iso) => {
            onChangeText(formatDateAr(iso));
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </View>
  );
}

function caption(offset: number, iso: string): string {
  if (offset === 0) return 'Hoy';
  if (offset === -1) return 'Ayer';
  if (offset === 1) return 'Mañana';
  return weekdayShort(iso);
}

type DateTilesProps = {
  days: number[];
  selected: string | null;
  disabled: boolean;
  onPick: (iso: string) => void;
  onOther: () => void;
};

/** Tarjetas de días cercanos y una última «Otra fecha» que abre el calendario. */
function DateTiles({ days, selected, disabled, onPick, onOther }: DateTilesProps) {
  const today = todayIso();
  const tiles = days.map((offset) => {
    const iso = addDays(today, offset);
    return { iso, caption: caption(offset, iso) };
  });
  const other = selected && !tiles.some((tile) => tile.iso === selected) ? selected : null;

  return (
    <View style={styles.tiles}>
      {tiles.map((tile) => (
        <DateTile
          key={tile.iso}
          big={String(Number(tile.iso.slice(8, 10)))}
          small={tile.caption}
          accessibilityLabel={`${tile.caption}, ${longDateLabel(tile.iso)}`}
          active={tile.iso === selected}
          disabled={disabled}
          onPress={() => onPick(tile.iso)}
        />
      ))}
      <DateTile
        big={other ? formatDateShort(other).split(' ').slice(0, 2).join(' ') : 'Otra'}
        small={other ? 'Otra fecha' : 'fecha'}
        accessibilityLabel={
          other ? `Otra fecha elegida: ${longDateLabel(other)}. Cambiarla` : 'Elegir otra fecha'
        }
        active={!!other}
        disabled={disabled}
        onPress={onOther}
      />
    </View>
  );
}

type DateTileProps = {
  big: string;
  small: string;
  accessibilityLabel: string;
  active: boolean;
  disabled: boolean;
  onPress: () => void;
};

function DateTile({ big, small, accessibilityLabel, active, disabled, onPress }: DateTileProps) {
  const { colors } = useTheme();
  const text = active ? colors.onPrimary : colors.onSurface;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: active, disabled }}
      android_ripple={{ color: `${colors.primary}22` }}
      style={({ pressed }) => [
        styles.tile,
        { backgroundColor: active ? colors.primary : colors.surfaceVariant },
        !active && { borderWidth: 1, borderColor: colors.outlineVariant },
        { opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
      ]}
    >
      <AppText variant="title" style={{ color: text }} numberOfLines={1} adjustsFontSizeToFit>
        {big}
      </AppText>
      <AppText variant="label" style={{ color: text }} numberOfLines={1}>
        {small}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.sm },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  tile: {
    flex: 1,
    minHeight: minTouchTarget + 24,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
});
