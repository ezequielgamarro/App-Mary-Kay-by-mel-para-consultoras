import { monthName, monthStart } from './dates';

/** Una semana del calendario: 7 casillas de lunes a domingo; `null` es un día de otro mes. */
export type CalendarWeek = (string | null)[];

/** Semanas del mes de `iso` (AAAA-MM-DD), empezando el lunes como en Argentina. */
export function monthGrid(iso: string): CalendarWeek[] {
  const first = monthStart(iso);
  const year = Number(first.slice(0, 4));
  const month = Number(first.slice(5, 7));
  // getUTCDay: 0 domingo … 6 sábado. Se corre para que el lunes sea la primera columna.
  const offset = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const cells: (string | null)[] = Array.from({ length: offset }, () => null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(`${first.slice(0, 8)}${String(day).padStart(2, '0')}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks: CalendarWeek[] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** «9 de diciembre de 2026», para el lector de pantalla. */
export function longDateLabel(iso: string): string {
  return `${Number(iso.slice(8, 10))} de ${monthName(iso)} de ${iso.slice(0, 4)}`;
}

/**
 * Pone las barras de «DD/MM/AAAA» mientras se escribe: «09122026» queda «09/12/2026». Respeta
 * las barras que escribe la usuaria («9/12/2026» sigue igual) y no vuelve a agregar una barra
 * cuando se está borrando (si `text` es más corto que `previous`).
 */
export function maskDateInput(text: string, previous = ''): string {
  const segments = text.replace(/[^\d/]/g, '').split('/');
  // Las barras repetidas («9//») dejan segmentos vacíos: solo se conserva el último.
  const kept = segments.filter((segment, i) => segment !== '' || i === segments.length - 1);

  const parts: string[] = [];
  kept.forEach((segment, i) => {
    let rest = segment;
    // Día y mes tienen como mucho 2 cifras: lo que sobra pasa a la parte siguiente.
    while (parts.length < 2 && rest.length > 2) {
      parts.push(rest.slice(0, 2));
      rest = rest.slice(2);
    }
    if (parts.length >= 2) {
      parts[2] = `${parts[2] ?? ''}${rest}`;
    } else if (rest !== '' || i === kept.length - 1) {
      parts.push(rest);
    }
  });
  if (parts[2] !== undefined) parts[2] = parts[2].slice(0, 4);

  let masked = parts.slice(0, 3).join('/');
  const growing = text.length > previous.length;
  const last = parts[parts.length - 1] ?? '';
  if (growing && parts.length < 3 && last.length === 2) masked += '/';
  return masked;
}

const WEEKDAY_SHORT = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

/** Día de la semana abreviado: «mié». */
export function weekdayShort(iso: string): string {
  const day = new Date(
    Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))),
  ).getUTCDay();
  return WEEKDAY_SHORT[day] ?? '';
}
