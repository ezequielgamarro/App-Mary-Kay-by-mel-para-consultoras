import type MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter, type Tabs } from 'expo-router';
import type { ComponentProps } from 'react';

import { AppTabBar } from '@/design-system';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/** Nombre e ícono de cada pestaña, en el orden en que se ven. */
const TABS: Record<string, { label: string; icon: ComponentProps<typeof MaterialIcons>['name'] }> =
  {
    index: { label: 'Inicio', icon: 'home' },
    clientas: { label: 'Clientas', icon: 'people' },
    ventas: { label: 'Mis ventas', icon: 'receipt-long' },
    mas: { label: 'Más', icon: 'menu' },
  };

/** Barra inferior de la app: traduce el estado de las pestañas a `AppTabBar`. */
export function MainTabBar({ state, emitter, navigateToTab, insets }: TabBarProps) {
  const router = useRouter();
  const items = state.routes
    .filter((route) => Object.hasOwn(TABS, route.name))
    .map((route) => {
      const focused = state.routes[state.index]?.key === route.key;
      return {
        key: route.key,
        ...TABS[route.name],
        focused,
        onPress: () => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        },
      };
    });

  return (
    <AppTabBar
      items={items}
      bottomInset={insets.bottom}
      centerAction={{
        label: 'Vender',
        hint: 'Abre el registro de una venta nueva',
        icon: 'add',
        onPress: () => router.push('/ventas/nueva'),
      }}
    />
  );
}
