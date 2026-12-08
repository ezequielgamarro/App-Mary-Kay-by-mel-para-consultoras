import type { IconName } from '@/design-system';

/** Ícono de cada tema del Manual (el contenido vive en el dominio, sin dependencias de UI). */
const SECTION_ICONS: Record<string, IconName> = {
  'como-usar': 'edit-note',
  descuentos: 'percent',
  costos: 'local-shipping',
  'circulo-rosa': 'favorite',
  'consultora-estrella': 'star',
  'corte-ventas': 'workspace-premium',
  promociones: 'local-offer',
  ganancias: 'savings',
  documentos: 'folder-open',
};

export function sectionIcon(id: string): IconName {
  return SECTION_ICONS[id] ?? 'menu-book';
}
