import { act, renderHook } from '@testing-library/react-native';

import { msUntilNextMidnight, useToday } from './useToday';

describe('msUntilNextMidnight', () => {
  it('cuenta hasta la medianoche de Argentina (03:00 UTC) más un segundo', () => {
    // 23:00 en Argentina = 02:00 UTC: falta una hora.
    expect(msUntilNextMidnight(new Date('2026-12-11T02:00:00.000Z'))).toBe(3_600_000 + 1000);
    // Justo a la medianoche falta un día entero.
    expect(msUntilNextMidnight(new Date('2026-12-11T03:00:00.000Z'))).toBe(86_400_000 + 1000);
  });
});

describe('useToday', () => {
  afterEach(() => jest.useRealTimers());

  it('cambia solo al pasar la medianoche', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-11T02:59:00.000Z') }); // 23:59 del 10/12
    const { result } = await renderHook(() => useToday());
    expect(result.current).toBe('2026-12-10');
    await act(async () => {
      jest.advanceTimersByTime(2 * 60 * 1000);
    });
    expect(result.current).toBe('2026-12-11');
  });
});
