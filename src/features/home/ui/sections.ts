import type MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { Href } from 'expo-router';
import type { ComponentProps } from 'react';

export type AppSection = {
  label: string;
  icon: ComponentProps<typeof MaterialIcons>['name'];
  href: Href;
};

const productos: AppSection = { label: 'Productos', icon: 'inventory-2', href: '/productos' };
const pedido: AppSection = { label: 'Pedidos', icon: 'shopping-bag', href: '/pedidos' };
const sinStock: AppSection = { label: 'Sin stock', icon: 'inventory', href: '/reponer' };
const agenda: AppSection = { label: 'Agenda', icon: 'event', href: '/agenda' };
const gastos: AppSection = { label: 'Gastos', icon: 'payments', href: '/gastos' };
const notas: AppSection = { label: 'Notas', icon: 'sticky-note-2', href: '/notas' };
const meta: AppSection = { label: 'Meta del mes', icon: 'flag', href: '/metas' };
const equipo: AppSection = { label: 'Equipo', icon: 'groups', href: '/equipo' };
const programas: AppSection = { label: 'Mis programas', icon: 'emoji-events', href: '/programas' };
const manual: AppSection = { label: 'Manual y dudas', icon: 'menu-book', href: '/manual' };

/** Accesos rápidos del inicio (grilla de 4 por fila). */
export const shortcuts: AppSection[] = [
  productos,
  pedido,
  agenda,
  { label: 'Nueva clienta', icon: 'person-add', href: '/clientas/nueva' },
  gastos,
  notas,
  meta,
  sinStock,
];

/** Todas las secciones, para la pestaña «Más» (Clientas y Mis ventas ya son pestañas). */
export const moreSections: AppSection[] = [
  productos,
  sinStock,
  pedido,
  agenda,
  gastos,
  notas,
  meta,
  programas,
  manual,
  equipo,
  { label: 'Ajustes', icon: 'settings', href: '/ajustes' },
];
