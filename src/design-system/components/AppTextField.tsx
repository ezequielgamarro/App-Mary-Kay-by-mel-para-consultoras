import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '../theme';
import { minTouchTarget, radius, spacing } from '../tokens/spacing';
import { fontFamilies } from '../tokens/typography';
import { AppText } from './AppText';
import type { IconName } from './AppIconButton';

type AppTextFieldProps = Omit<TextInputProps, 'style' | 'placeholderTextColor'> & {
  label: string;
  /** Mensaje de error; si existe, el campo se marca en rojo. */
  error?: string | null;
  /** Ayuda corta debajo del campo (se oculta cuando hay error). */
  helper?: string;
  /** Ícono decorativo a la izquierda del texto. */
  leadingIcon?: IconName;
  /** Algo tocable a la derecha, por ejemplo un botón para ver la contraseña. */
  trailing?: ReactNode;
  /** Para mover el foco desde otro campo (tecla «Siguiente» del teclado). */
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

/**
 * Campo de texto delineado con etiqueta fija arriba (legible con letra grande), basado en
 * Nucleus «Text Fields with label or caption»: ícono opcional, ayuda y error debajo.
 */
export function AppTextField({
  label,
  error,
  helper,
  leadingIcon,
  trailing,
  ref,
  onFocus,
  onBlur,
  ...rest
}: AppTextFieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.error : focused ? colors.primary : colors.outline;
  const iconColor = error ? colors.error : focused ? colors.primary : colors.onSurfaceVariant;

  return (
    <View style={styles.wrapper}>
      <AppText variant="label" color={error ? 'error' : 'onSurfaceVariant'}>
        {label}
      </AppText>
      <View
        style={[
          styles.box,
          {
            borderColor,
            borderWidth: focused || error ? 2 : 1,
            backgroundColor: colors.surface,
            paddingLeft: leadingIcon ? spacing.sm + 4 : 0,
          },
        ]}
      >
        {leadingIcon ? (
          <MaterialIcons
            name={leadingIcon}
            size={20}
            color={iconColor}
            accessibilityElementsHidden
            importantForAccessibility="no"
          />
        ) : null}
        <TextInput
          {...rest}
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={helper}
          placeholderTextColor={colors.onSurfaceVariant}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            { color: colors.onSurface, paddingLeft: leadingIcon ? spacing.sm : spacing.md },
          ]}
        />
        {trailing}
      </View>
      {error ? (
        <AppText variant="label" color="error" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : helper ? (
        <AppText variant="label" color="onSurfaceVariant">
          {helper}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs },
  box: {
    minHeight: minTouchTarget + 8,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  input: {
    flex: 1,
    alignSelf: 'stretch',
    paddingRight: spacing.md,
    fontSize: 16,
    fontFamily: fontFamilies.regular,
  },
});
