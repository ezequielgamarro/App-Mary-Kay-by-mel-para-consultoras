import { longDateLabel, maskDateInput, monthGrid, weekdayShort } from './calendar';

describe('monthGrid', () => {
  it('empieza el lunes y rellena con null los días de otros meses', () => {
    // El 1/12/2026 es martes.
    const weeks = monthGrid('2026-12-09');
    expect(weeks[0]).toEqual([
      null,
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(weeks).toHaveLength(5);
    expect(weeks[4]).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      null,
      null,
      null,
    ]);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
  });

  it('cuenta bien febrero bisiesto y un mes que empieza el lunes', () => {
    const days = monthGrid('2028-02-15').flat().filter(Boolean);
    expect(days).toHaveLength(29);
    // El 1/3/2027 es lunes: no hay casillas vacías al principio.
    expect(monthGrid('2027-03-01')[0]?.[0]).toBe('2027-03-01');
  });
});

describe('longDateLabel', () => {
  it('arma la fecha larga para el lector de pantalla', () => {
    expect(longDateLabel('2026-12-09')).toBe('9 de diciembre de 2026');
  });
});

describe('maskDateInput', () => {
  it('pone las barras al escribir solo números', () => {
    expect(maskDateInput('09', '0')).toBe('09/');
    expect(maskDateInput('09/12', '09/1')).toBe('09/12/');
    expect(maskDateInput('09122026', '')).toBe('09/12/2026');
    expect(maskDateInput('09/122', '09/12')).toBe('09/12/2');
  });

  it('respeta las barras que escribe la usuaria', () => {
    expect(maskDateInput('9/', '9')).toBe('9/');
    expect(maskDateInput('9/12/2026', '9/12/202')).toBe('9/12/2026');
    expect(maskDateInput('9//', '9/')).toBe('9/');
  });

  it('deja borrar sin volver a poner la barra', () => {
    expect(maskDateInput('09', '09/')).toBe('09');
    expect(maskDateInput('09/12', '09/12/')).toBe('09/12');
  });

  it('descarta letras y limita el año a 4 cifras', () => {
    expect(maskDateInput('09/12/20265', '09/12/2026')).toBe('09/12/2026');
    expect(maskDateInput('ab', '')).toBe('');
  });
});

describe('weekdayShort', () => {
  it('da el día de la semana abreviado', () => {
    expect(weekdayShort('2026-12-09')).toBe('mié');
    expect(weekdayShort('2026-12-13')).toBe('dom');
  });
});
