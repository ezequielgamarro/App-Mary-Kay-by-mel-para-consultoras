import { fireEvent, render, screen } from '@testing-library/react-native';

import { useExpenseList } from '../application/useExpenses';
import { todayIso } from '@/core/date/dates';
import type { Expense } from '../domain/expense';
import { ExpenseListScreen } from './ExpenseListScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
  useFocusEffect: jest.fn(),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('../application/useExpenses', () => ({ useExpenseList: jest.fn() }));

const mockedList = jest.mocked(useExpenseList);

const nafta: Expense = {
  id: 'e1',
  fecha: todayIso(),
  concepto: 'Nafta',
  categoria: 'transporte',
  montoCentavos: 250000,
};

function setup(data: Expense[]) {
  const refresh = jest.fn();
  mockedList.mockReturnValue({
    state: { status: 'ready', data },
    retry: jest.fn(),
    refresh,
  });
  return { refresh };
}

beforeEach(() => {
  mockPush.mockClear();
});

describe('ExpenseListScreen', () => {
  it('muestra el total del mes y cada gasto con su tipo', async () => {
    setup([nafta]);
    await render(<ExpenseListScreen />);
    expect(screen.getByText('Gastado este mes')).toBeTruthy();
    expect(screen.getAllByText('$ 2.500').length).toBeGreaterThan(1); // total y renglón
    expect(screen.getByText('Nafta')).toBeTruthy();
    expect(screen.getByText(/Transporte/)).toBeTruthy();
  });

  it('explica qué hacer cuando no hay gastos y abre el alta', async () => {
    setup([]);
    await render(<ExpenseListScreen />);
    expect(screen.getByText('Todavía no cargaste gastos')).toBeTruthy();
    await fireEvent.press(screen.getByText('Nuevo gasto'));
    expect(mockPush).toHaveBeenCalledWith('/gastos/nueva');
  });

  it('tocar un gasto abre su edición', async () => {
    setup([nafta]);
    await render(<ExpenseListScreen />);
    await fireEvent.press(screen.getByText('Nafta'));
    expect(mockPush).toHaveBeenCalledWith('/gastos/e1');
  });
});
