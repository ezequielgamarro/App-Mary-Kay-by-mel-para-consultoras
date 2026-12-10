import type MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { Href } from 'expo-router';
import type { ComponentProps } from 'react';

import type { ShortcutTint } from '@/design-system';

export type AppSection = {
  label: string;
  icon: ComponentProps<typeof MaterialIcons>['name'];
  href: Href;
  /** Color del acceso en el inicio. */
  tint?: ShortcutTint;
};

const productos: AppSection = {
  label: 'Productos',
  icon: 'inventory-2',
  href: '/productos',
  tint: 'pink',
};
const pedido: AppSection = {
  label: 'Pedidos',
  icon: 'shopping-bag',
  href: '/pedidos',
  tint: 'plum',
};
const sinStock: AppSection = {
  label: 'Sin stock',
  icon: 'inventory',
  href: '/reponer',
  tint: 'amber',
};
const conSaldo: AppSection = {
  label: 'Clientas con saldo',
  icon: 'account-balance-wallet',
  href: '/cobros',
  tint: 'amber',
};
const agenda: AppSection = { label: 'Agenda', icon: 'event', href: '/agenda', tint: 'blue' };
const gastos: AppSection = { label: 'Gastos', icon: 'payments', href: '/gastos', tint: 'amber' };
const notas: AppSection = { label: 'Notas', icon: 'sticky-note-2', href: '/notas', tint: 'blue' };
const meta: AppSection = { label: 'Meta del mes', icon: 'flag', href: '/metas', tint: 'green' };
const metas: AppSection = {
  label: 'Metas de actividad',
  icon: 'checklist',
  href: '/objetivos',
  tint: 'green',
};
const reuniones: AppSection = {
  label: 'Reuniones',
  icon: 'groups-2',
  href: '/reuniones',
  tint: 'blue',
};
const equipo: AppSection = { label: 'Equipo', icon: 'groups', href: '/equipo', tint: 'green' };
const programas: AppSection = { label: 'Mis programas', icon: 'emoji-events', href: '/programas' };
const manual: AppSection = { label: 'Manual y dudas', icon: 'menu-book', href: '/manual' };

/** Accesos rápidos del inicio (grilla de 4 por fila). */
export const shortcuts: AppSection[] = [
  conSaldo,
  productos,
  pedido,
  equipo,
  agenda,
  { label: 'Nueva clienta', icon: 'person-add', href: '/clientas/nueva', tint: 'plum' },
  gastos,
  notas,
  meta,
  metas,
  reuniones,
  sinStock,
];

/** Todas las secciones, para la pestaña «Más» (Clientas y Mis ventas ya son pestañas). */
export const moreSections: AppSection[] = [
  conSaldo,
  productos,
  sinStock,
  pedido,
  agenda,
  gastos,
  notas,
  meta,
  metas,
  reuniones,
  programas,
  manual,
  equipo,
  { label: 'Tu plan', icon: 'workspace-premium', href: '/plan' },
  { label: 'Ajustes', icon: 'settings', href: '/ajustes' },
];
