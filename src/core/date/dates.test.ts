import {
  addDays,
  addMonths,
  daysBetween,
  formatDateAr,
  formatDateShort,
  isCurrentOrFutureMonth,
  monthLabel,
  monthName,
  monthStart,
  parseDateAr,
  todayIso,
} from './dates';

describe('todayIso', () => {
  it('usa la fecha de Argentina (UTC-3), no la UTC', () => {
    // 01:30 UTC del 3/11 todavía es 22:30 del 2/11 en Argentina.
    expect(todayIso(new Date('2026-11-03T01:30:00Z'))).toBe('2026-11-02');
    expect(todayIso(new Date('2026-11-03T03:00:00Z'))).toBe('2026-11-03');
  });
});

describe('parseDateAr', () => {
  it('convierte DD/MM/AAAA a ISO', () => {
    expect(parseDateAr('05/11/2026')).toBe('2026-11-05');
    expect(parseDateAr(' 5 / 1 / 2027 ')).toBe('2027-01-05');
  });
  it('rechaza fechas inexistentes o mal escritas', () => {
    expect(parseDateAr('31/02/2026')).toBeNull();
    expect(parseDateAr('29/02/2027')).toBeNull();
    expect(parseDateAr('2026-11-05')).toBeNull();
    expect(parseDateAr('05/11/26')).toBeNull();
    expect(parseDateAr('')).toBeNull();
  });
  it('acepta el 29/02 de un año bisiesto', () => {
    expect(parseDateAr('29/02/2028')).toBe('2028-02-29');
  });
});

describe('formatDateAr', () => {
  it('muestra DD/MM/AAAA y vacío si no hay fecha', () => {
    expect(formatDateAr('2026-11-05')).toBe('05/11/2026');
    expect(formatDateAr(null)).toBe('');
    expect(formatDateAr('basura')).toBe('');
  });
});

describe('addDays y daysBetween', () => {
  it('suma días cruzando mes y año', () => {
    expect(addDays('2026-11-25', 10)).toBe('2026-12-05');
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('cuenta los días entre dos fechas', () => {
    expect(daysBetween('2026-11-02', '2026-11-05')).toBe(3);
    expect(daysBetween('2026-11-05', '2026-11-02')).toBe(-3);
    expect(daysBetween('2026-11-02', '2026-11-02')).toBe(0);
  });
});

describe('helpers de mes', () => {
  it('monthStart devuelve el primer día del mes', () => {
    expect(monthStart('2026-12-17')).toBe('2026-12-01');
  });
  it('addMonths cruza años en ambos sentidos', () => {
    expect(addMonths('2026-12-01', 1)).toBe('2027-01-01');
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-01');
    expect(addMonths('2026-03-31', -3)).toBe('2025-12-01');
    expect(addMonths('2026-05-10', 0)).toBe('2026-05-01');
  });
  it('isCurrentOrFutureMonth compara por mes', () => {
    expect(isCurrentOrFutureMonth('2026-12-01', '2026-12-31')).toBe(true);
    expect(isCurrentOrFutureMonth('2027-01-01', '2026-12-31')).toBe(true);
    expect(isCurrentOrFutureMonth('2026-11-30', '2026-12-01')).toBe(false);
  });
  it('monthLabel y monthName escriben el mes en español', () => {
    expect(monthLabel('2026-12-01')).toBe('diciembre 2026');
    expect(monthLabel('2027-03-20')).toBe('marzo 2027');
    expect(monthName('2026-12-06')).toBe('diciembre');
  });
});

describe('formatDateShort', () => {
  it('muestra día, mes abreviado y año', () => {
    expect(formatDateShort('2026-12-06')).toBe('6 dic 2026');
    expect(formatDateShort('2027-01-15')).toBe('15 ene 2027');
    expect(formatDateShort('basura')).toBe('');
    expect(formatDateShort(null)).toBe('');
  });
});
