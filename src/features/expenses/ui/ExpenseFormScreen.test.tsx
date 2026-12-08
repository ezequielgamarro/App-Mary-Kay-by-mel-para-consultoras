import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { confirmDestructive } from '@/core/ui/confirm';

import { useExpense, useExpenseActions } from '../application/useExpenses';
import type { Expense } from '../domain/expense';
import { ExpenseFormScreen } from './ExpenseFormScreen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack, replace: jest.fn() }),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/core/ui/confirm', () => ({ confirmDestructive: jest.fn() }));
jest.mock('../application/useExpenses', () => ({
  useExpense: jest.fn(),
  useExpenseActions: jest.fn(),
}));

const mockedActions = jest.mocked(useExpenseActions);
const mockedExpense = jest.mocked(useExpense);
const mockedConfirm = jest.mocked(confirmDestructive);
const mockRemove = jest.fn();

const nafta: Expense = {
  id: 'e1',
  fecha: '2026-11-08',
  concepto: 'Nafta',
  categoria: 'transporte',
  montoCentavos: 250050,
};

function setup(expense: Expense | null = null) {
  const create = jest.fn().mockResolvedValue({ ok: true });
  mockedActions.mockReturnValue({ save: create, remove: mockRemove });
  mockedExpense.mockReturnValue({
    state: { status: 'ready', data: expense },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
  return create;
}

beforeEach(() => {
  mockBack.mockClear();
  mockedConfirm.mockReset();
  mockRemove.mockReset().mockResolvedValue({ ok: true });
});

describe('ExpenseFormScreen', () => {
  it('guarda el gasto con el tipo elegido y vuelve', async () => {
    const create = setup();
    await render(<ExpenseFormScreen />);
    await fireEvent.changeText(screen.getByLabelText('¿En qué gastaste?'), 'Flyers');
    await fireEvent.changeText(screen.getByLabelText('Monto ($)'), '1.500');
    await fireEvent.press(screen.getByText('Publicidad'));
    await fireEvent.press(screen.getByText('Guardar'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ concepto: 'Flyers', monto: '1.500', categoria: 'publicidad' }),
      undefined,
    );
  });

  it('señala el campo con error y no vuelve', async () => {
    const create = setup();
    create.mockResolvedValue({
      ok: false,
      field: 'monto',
      message: 'Ingresá un importe mayor a 0, por ejemplo 2.500 o 1.234,50.',
    });
    await render(<ExpenseFormScreen />);
    await fireEvent.press(screen.getByText('Guardar'));
    expect(
      await screen.findByText('Ingresá un importe mayor a 0, por ejemplo 2.500 o 1.234,50.'),
    ).toBeTruthy();
    expect(mockBack).not.toHaveBeenCalled();
  });
});

describe('ExpenseFormScreen en modo edición', () => {
  it('carga el gasto y guarda los cambios con su id', async () => {
    const save = setup(nafta);
    await render(<ExpenseFormScreen id="e1" />);
    expect(screen.getByText('Editar gasto')).toBeTruthy();
    expect(screen.getByLabelText('Monto ($)').props.value).toBe('2500,50');
    expect(screen.getByLabelText('Fecha').props.value).toBe('08/11/2026');
    await fireEvent.changeText(screen.getByLabelText('¿En qué gastaste?'), 'Nafta y peaje');
    await fireEvent.press(screen.getByText('Guardar'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ concepto: 'Nafta y peaje', categoria: 'transporte' }),
      'e1',
    );
  });

  it('elimina el gasto solo si la usuaria confirma', async () => {
    setup(nafta);
    await render(<ExpenseFormScreen id="e1" />);
    mockedConfirm.mockResolvedValueOnce(false);
    await fireEvent.press(screen.getByText('Eliminar gasto'));
    expect(mockRemove).not.toHaveBeenCalled();

    mockedConfirm.mockResolvedValueOnce(true);
    await fireEvent.press(screen.getByText('Eliminar gasto'));
    await waitFor(() => expect(mockRemove).toHaveBeenCalledWith('e1'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
  });

  it('avisa si el gasto no existe', async () => {
    setup(null);
    await render(<ExpenseFormScreen id="nada" />);
    expect(screen.getByText('No encontramos este gasto')).toBeTruthy();
  });

  it('un gasto nuevo no ofrece eliminar', async () => {
    setup();
    await render(<ExpenseFormScreen />);
    expect(screen.queryByText('Eliminar gasto')).toBeNull();
  });
});
