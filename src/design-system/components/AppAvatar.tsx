import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import { AppText } from './AppText';

type AppAvatarProps = {
  /** Nombre del que salen las iniciales (hasta dos). */
  name: string;
  /** Foto que reemplaza a las iniciales. */
  imageUri?: string;
  size?: number;
};

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => (Array.from(part)[0] ?? '').toUpperCase())
    .join('');
}

/** Avatar redondo con foto o iniciales (Nucleus «Images: Avatars»). Es decorativo. */
export function AppAvatar({ name, imageUri, size = 40 }: AppAvatarProps) {
  const { colors } = useTheme();
  const shape = { width: size, height: size, borderRadius: size / 2 };

  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.avatar, shape, { backgroundColor: colors.primaryContainer }]}
    >
      {imageUri ? (
        <Image source={{ uri: imageUri }} style={shape} contentFit="cover" />
      ) : (
        <AppText variant="bodyStrong" color="onPrimaryContainer" maxFontSizeMultiplier={1.2}>
          {initials(name)}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
