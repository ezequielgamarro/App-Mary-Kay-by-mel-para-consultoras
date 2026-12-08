/** Aviso listo para programar: fecha y hora locales del teléfono. */
export type ScheduledNotice = { at: Date; title: string; body: string };

/** Contrato de las notificaciones locales; la UI y la lógica no conocen el módulo nativo. */
export interface NoticeScheduler {
  /** Sin mostrar ningún diálogo. */
  hasPermission(): Promise<boolean>;
  /** Pide el permiso si hace falta; devuelve si quedó concedido. */
  requestPermission(): Promise<boolean>;
  /** Cancela todo lo programado y agenda estos avisos. */
  replaceAll(notices: ScheduledNotice[]): Promise<void>;
  cancelAll(): Promise<void>;
}
