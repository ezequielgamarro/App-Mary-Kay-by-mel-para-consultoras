let depth = 0;

/**
 * Marca que se está mostrando un diálogo del sistema (huella o permiso). Esos diálogos hacen que
 * la app pase a segundo plano un instante y no tienen que contar como «salir de la app».
 */
export async function withSystemDialog<T>(action: () => Promise<T>): Promise<T> {
  depth++;
  try {
    return await action();
  } finally {
    depth--;
  }
}

export function isSystemDialogOpen(): boolean {
  return depth > 0;
}
