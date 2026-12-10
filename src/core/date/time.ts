/** «1930», «19.30» o «19:30» → «19:30»; null si no es una hora válida. */
export function parseHour(text: string): string | null {
  const digits = text.replace(/\D/g, '');
  if (digits.length < 1 || digits.length > 4) return null;
  const hours = Number(digits.length <= 2 ? digits : digits.slice(0, digits.length - 2));
  const minutes = digits.length <= 2 ? 0 : Number(digits.slice(-2));
  if (hours > 23 || minutes > 59) return null;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/** Pone los dos puntos mientras se escribe la hora: «193» → «19:3». */
export function maskHourInput(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

/** Arma «HH:MM» con hora y minutos numéricos. */
export function formatHour(hours: number, minutes: number): string {
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}
