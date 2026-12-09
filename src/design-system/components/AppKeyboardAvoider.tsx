import type { ReactNode } from 'react';
import { KeyboardAvoidingView, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

type AppKeyboardAvoiderProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * Achica la pantalla cuando aparece el teclado para que el campo que se escribe no quede tapado.
 * En Android la app dibuja de borde a borde (edge-to-edge) y `adjustResize` ya no achica la
 * ventana: por eso el relleno se aplica en las dos plataformas, no solo en iOS.
 */
export function AppKeyboardAvoider({ children, style }: AppKeyboardAvoiderProps) {
  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.fill, style]}>
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
