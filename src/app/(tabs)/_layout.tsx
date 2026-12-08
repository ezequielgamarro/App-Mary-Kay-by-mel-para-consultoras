import { Tabs } from 'expo-router';

import { MainTabBar } from '@/features/home/ui/MainTabBar';

/** Pestañas principales: Inicio, Clientas, Mis ventas y Más, con «Vender» en el centro. */
export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <MainTabBar {...props} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="clientas" />
      <Tabs.Screen name="ventas" />
      <Tabs.Screen name="mas" />
    </Tabs>
  );
}
