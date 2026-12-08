import { useState, type ComponentProps } from 'react';

import { AppIconButton } from './AppIconButton';
import { AppTextField } from './AppTextField';

type AppPasswordFieldProps = Omit<
  ComponentProps<typeof AppTextField>,
  'secureTextEntry' | 'trailing' | 'leadingIcon'
>;

/** Campo de contraseña con candado y botón para mostrarla u ocultarla. */
export function AppPasswordField(props: AppPasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <AppTextField
      autoCapitalize="none"
      autoCorrect={false}
      {...props}
      leadingIcon="lock-outline"
      secureTextEntry={!visible}
      trailing={
        <AppIconButton
          icon={visible ? 'visibility-off' : 'visibility'}
          accessibilityLabel={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          onPress={() => setVisible((current) => !current)}
        />
      }
    />
  );
}
