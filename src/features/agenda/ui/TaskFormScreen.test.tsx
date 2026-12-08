import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { confirmDestructive } from '@/core/ui/confirm';

import { useTask, useTaskActions } from '../application/useAgenda';
import type { Task } from '../domain/task';
import { TaskFormScreen } from './TaskFormScreen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack, replace: jest.fn() }),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/core/ui/confirm', () => ({ confirmDestructive: jest.fn() }));
jest.mock('../application/useAgenda', () => ({ useTask: jest.fn(), useTaskActions: jest.fn() }));

const mockedTask = jest.mocked(useTask);
const mockedActions = jest.mocked(useTaskActions);
const mockedConfirm = jest.mocked(confirmDestructive);

const tarea: Task = { id: 't1', titulo: 'Llamar a Ana', fecha: '2026-11-01', hecha: false };

function setup(task: Task | null) {
  const actions = {
    create: jest.fn().mockResolvedValue({ ok: true }),
    update: jest.fn().mockResolvedValue({ ok: true }),
    complete: jest.fn(),
    remove: jest.fn().mockResolvedValue({ ok: true }),
  };
  mockedActions.mockReturnValue(actions);
  mockedTask.mockReturnValue({
    state: { status: 'ready', data: task },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
  return actions;
}

beforeEach(() => {
  mockBack.mockClear();
  mockedConfirm.mockReset();
});

describe('TaskFormScreen', () => {
  it('crea una tarea nueva y no ofrece borrar', async () => {
    const actions = setup(null);
    await render(<TaskFormScreen />);
    expect(screen.getByText('Nueva tarea')).toBeTruthy();
    expect(screen.queryByText('Borrar tarea')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('¿Qué tenés que hacer?'), 'Llamar');
    await fireEvent.press(screen.getByText('Guardar'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(actions.create).toHaveBeenCalledWith(expect.objectContaining({ titulo: 'Llamar' }));
  });

  it('edita una tarea conservando su fecha guardada', async () => {
    const actions = setup(tarea);
    await render(<TaskFormScreen id="t1" />);
    expect(screen.getByText('Editar tarea')).toBeTruthy();
    expect(screen.getByLabelText('Para el día').props.value).toBe('01/11/2026');
    await fireEvent.changeText(screen.getByLabelText('¿Qué tenés que hacer?'), 'Llamar a Ana hoy');
    await fireEvent.press(screen.getByText('Guardar'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(actions.update).toHaveBeenCalledWith(
      't1',
      { titulo: 'Llamar a Ana hoy', fecha: '01/11/2026' },
      '2026-11-01',
    );
  });

  it('borra la tarea solo si la usuaria confirma', async () => {
    const actions = setup(tarea);
    await render(<TaskFormScreen id="t1" />);
    mockedConfirm.mockResolvedValueOnce(false);
    await fireEvent.press(screen.getByText('Borrar tarea'));
    expect(actions.remove).not.toHaveBeenCalled();

    mockedConfirm.mockResolvedValueOnce(true);
    await fireEvent.press(screen.getByText('Borrar tarea'));
    await waitFor(() => expect(actions.remove).toHaveBeenCalledWith('t1'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
  });

  it('avisa si la tarea no existe', async () => {
    setup(null);
    await render(<TaskFormScreen id="nada" />);
    expect(screen.getByText('No encontramos esta tarea')).toBeTruthy();
  });
});
