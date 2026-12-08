import { formatDateAr } from '@/core/date/dates';
import { formatArs } from '@/core/money/formatArs';

/** Primer nombre de la clienta, para que el mensaje suene cercano. */
export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? '';
}

/** Mensaje genérico para empezar una conversación. */
export function genericMessage(name: string): string {
  const first = firstName(name);
  return first ? `Hola ${first}, ¿cómo estás?` : 'Hola, ¿cómo estás?';
}

/** Saludo de cumpleaños. */
export function birthdayMessage(name: string): string {
  const first = firstName(name);
  return `¡Feliz cumple${first ? `, ${first}` : ''}! Te mando un abrazo grande y espero que tengas un día hermoso. 🎂`;
}

export type PaymentReminderInput = {
  name: string;
  saldoCentavos: number;
  /** Fecha ISO de vencimiento, si la venta tiene una. */
  venceEl?: string | null;
  /** Hoy (ISO): permite decir «venció» si la fecha ya pasó. */
  today?: string;
};

/** Recordatorio amable de cobro con el saldo pendiente y, si hay, el vencimiento. */
export function paymentReminderMessage({
  name,
  saldoCentavos,
  venceEl,
  today,
}: PaymentReminderInput): string {
  const saldo = formatArs(saldoCentavos);
  let due = '';
  if (venceEl) {
    const vencida = today !== undefined && venceEl < today;
    due = vencida
      ? `, que venció el ${formatDateAr(venceEl)}`
      : `, con vencimiento el ${formatDateAr(venceEl)}`;
  }
  const first = firstName(name);
  return `Hola${first ? ` ${first}` : ''}, ¿cómo estás? Te escribo para recordarte que tenés un saldo pendiente de ${saldo}${due}. Cualquier duda me avisás. ¡Gracias!`;
}
