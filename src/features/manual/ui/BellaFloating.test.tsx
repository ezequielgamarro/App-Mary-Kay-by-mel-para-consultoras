import { act, fireEvent, render, screen } from '@testing-library/react-native';

import {
  BUBBLE_CHECK_MS,
  BUBBLE_DELAY_MS,
  BUBBLE_GAP_MS,
  BUBBLE_VISIBLE_MS,
  resetBellaBubble,
} from '../application/useOccasionalBubble';
import { BellaFloating } from './BellaFloating';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');

beforeEach(() => {
  jest.useFakeTimers();
  mockPush.mockClear();
  resetBellaBubble();
});

afterEach(() => {
  jest.useRealTimers();
});

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

describe('BellaFloating', () => {
  it('el globito «¿Te ayudo?» no está fijo: aparece un rato y se va', async () => {
    await render(<BellaFloating />);
    expect(screen.queryByText('¿Te ayudo?')).toBeNull();
    await advance(BUBBLE_DELAY_MS);
    expect(screen.getByText('¿Te ayudo?')).toBeTruthy();
    await advance(BUBBLE_VISIBLE_MS);
    expect(screen.queryByText('¿Te ayudo?')).toBeNull();
  });

  it('vuelve a aparecer cada tanto', async () => {
    await render(<BellaFloating />);
    await advance(BUBBLE_DELAY_MS + BUBBLE_VISIBLE_MS);
    expect(screen.queryByText('¿Te ayudo?')).toBeNull();
    // Avanza de a un segundo hasta que reaparece: tiene que ser pasado el intervalo, no antes.
    let elapsed = 0;
    while (!screen.queryByText('¿Te ayudo?') && elapsed < 2 * BUBBLE_GAP_MS) {
      await advance(1_000);
      elapsed += 1_000;
    }
    expect(screen.getByText('¿Te ayudo?')).toBeTruthy();
    expect(elapsed).toBeGreaterThanOrEqual(BUBBLE_GAP_MS - BUBBLE_DELAY_MS - BUBBLE_VISIBLE_MS);
    expect(elapsed).toBeLessThanOrEqual(BUBBLE_GAP_MS + BUBBLE_CHECK_MS);
  });

  it('al cambiar de pantalla no vuelve a saltar enseguida', async () => {
    const { unmount } = await render(<BellaFloating />);
    await advance(BUBBLE_DELAY_MS + BUBBLE_VISIBLE_MS);
    await unmount();
    await render(<BellaFloating />);
    await advance(BUBBLE_DELAY_MS);
    expect(screen.queryByText('¿Te ayudo?')).toBeNull();
  });

  it('sin globito donde taparía importes', async () => {
    await render(<BellaFloating withBubble={false} />);
    await advance(BUBBLE_DELAY_MS);
    expect(screen.queryByText('¿Te ayudo?')).toBeNull();
  });

  it('al tocarla abre el chat con Bella', async () => {
    await render(<BellaFloating />);
    await fireEvent.press(screen.getByLabelText('Preguntale a Bella'));
    expect(mockPush).toHaveBeenCalledWith('/manual/asistente');
  });
});
