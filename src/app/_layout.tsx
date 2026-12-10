import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { SessionProvider, useSession } from '@/core/auth/session';
import { useAppFonts } from '@/design-system';
import { useNoticeSync } from '@/features/settings/application/useNoticeSync';
import { BiometricGate } from '@/features/settings/ui/BiometricGate';

function RootStack() {
  const { session } = useSession();
  // Con sesión iniciada, cada vez que la app abre se recalculan los avisos de los próximos días.
  useNoticeSync(!!session);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="clientas" />
        <Stack.Screen name="productos" />
        <Stack.Screen name="ventas" />
        <Stack.Screen name="agenda" />
        <Stack.Screen name="metas" />
        <Stack.Screen name="equipo" />
        <Stack.Screen name="pedidos" />
        <Stack.Screen name="reponer" />
        <Stack.Screen name="cobros" />
        <Stack.Screen name="gastos" />
        <Stack.Screen name="notas" />
        <Stack.Screen name="programas" />
        <Stack.Screen name="manual" />
        <Stack.Screen name="plan" />
        <Stack.Screen name="ajustes" />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="login" />
        <Stack.Screen name="registro" />
      </Stack.Protected>
    </Stack>
  );
}

/**
 * Espera a leer la sesión guardada y a cargar las fuentes (así no se ve un instante la fuente
 * del sistema); después el bloqueo biométrico envuelve toda la navegación.
 */
function AppShell() {
  const { session, loading } = useSession();
  const fontsReady = useAppFonts();
  if (loading || !fontsReady) return null;

  return (
    <BiometricGate enabled={!!session}>
      <RootStack />
    </BiometricGate>
  );
}

export default function RootLayout() {
  return (
    <SessionProvider>
      <StatusBar style="dark" />
      <AppShell />
    </SessionProvider>
  );
}
