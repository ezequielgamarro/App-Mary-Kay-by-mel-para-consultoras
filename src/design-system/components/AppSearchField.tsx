import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '../theme';
import { minTouchTarget, radius, spacing } from '../tokens/spacing';
import { fontFamilies } from '../tokens/typography';
import { AppIconButton } from './AppIconButton';

type AppSearchFieldProps = Omit<
  TextInputProps,
  'style' | 'placeholderTextColor' | 'value' | 'onChangeText'
> & {
  value: string;
  onChangeText: (text: string) => void;
  /** Nombre para el lector de pantalla, por ejemplo «Buscar clientas». */
  label: string;
};

/** Barra de búsqueda en píldora (Nucleus «Search Bars»): lupa, texto y botón para borrar. */
export function AppSearchField({ value, onChangeText, label, ...rest }: AppSearchFieldProps) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: colors.surfaceVariant, borderColor: colors.outlineVariant },
      ]}
    >
      <MaterialIcons name="search" size={22} color={colors.onSurfaceVariant} />
      <TextInput
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        {...rest}
        value={value}
        onChangeText={onChangeText}
        accessibilityLabel={label}
        accessibilityRole="search"
        placeholderTextColor={colors.onSurfaceVariant}
        style={[styles.input, { color: colors.onSurface }]}
      />
      {value.length > 0 ? (
        <AppIconButton
          icon="close"
          size={20}
          accessibilityLabel="Borrar búsqueda"
          onPress={() => onChangeText('')}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: minTouchTarget,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.md,
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    alignSelf: 'stretch',
    paddingRight: spacing.md,
    fontSize: 16,
    fontFamily: fontFamilies.regular,
  },
});
