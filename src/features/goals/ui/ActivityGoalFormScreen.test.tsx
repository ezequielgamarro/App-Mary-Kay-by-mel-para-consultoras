import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { confirmAction } from '@/core/ui/confirm';
import { useMyTeam } from '@/features/team/application/useTeam';
import { useTeamDirectory } from '@/features/team/application/useTeamDirectory';
import type { TeamPerson } from '@/features/team/domain/teamDirectory';

import { useActivityGoalActions, useMyActivityGoal } from '../application/useActivityGoals';
import type { ActivityGoal } from '../domain/activityGoal';
import { ActivityGoalFormScreen } from './ActivityGoalFormScreen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack, replace: jest.fn(), canGoBack: () => true }),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/features/team/application/useTeam', () => ({ useMyTeam: jest.fn() }));
jest.mock('@/features/team/application/useTeamDirectory', () => ({ useTeamDirectory: jest.fn() }));
jest.mock('@/core/ui/confirm', () => ({ confirmAction: jest.fn() }));
jest.mock('../application/useActivityGoals', () => ({
  useActivityGoalActions: jest.fn(),
  useMyActivityGoal: jest.fn(),
}));

const mockedTeam = jest.mocked(useMyTeam);
const mockedActions = jest.mocked(useActivityGoalActions);
const mockedDirectory = jest.mocked(useTeamDirectory);
const mockedConfirm = jest.mocked(confirmAction);
const mockedGoal = jest.mocked(useMyActivityGoal);

const MINE: ActivityGoal = {
  id: 'g1',
  creadaPor: 'u1',
  creadaPorNombre: null,
  puedeQuitar: true,
  lote: 'l1',
  tipo: 'faciales',
  titulo: null,
  periodo: 'semana',
  objetivo: 3,
  desde: '2026-12-07',
  hasta: '2026-12-13',
  avance: 1,
};

const ANA: TeamPerson = { id: 'p1', nombre: 'Ana', nivel: 1, patrocinadoraId: null };

function setup(integrantes: number, people: TeamPerson[] = [ANA]) {
  const actions = {
    create: jest.fn().mockResolvedValue({ ok: true, count: 1 }),
    update: jest.fn().mockResolvedValue({ ok: true }),
  };
  mockedActions.mockReturnValue(actions as unknown as ReturnType<typeof useActivityGoalActions>);
  mockedTeam.mockReturnValue({
    state: { status: 'ready', data: { codigo: 'ABC', directora: null, integrantes } },
    retry: jest.fn(),
    refresh: jest.fn(),
  } as unknown as ReturnType<typeof useMyTeam>);
  mockedDirectory.mockReturnValue({
    state: {
      status: 'ready',
      data: people,
    },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
  return actions;
}

beforeEach(() => {
  mockBack.mockClear();
  mockedConfirm.mockReset();
  mockedConfirm.mockResolvedValue(true);
});

describe('ActivityGoalFormScreen', () => {
  it('guarda una meta propia y vuelve', async () => {
    const actions = setup(0);
    await render(<ActivityGoalFormScreen />);
    expect(screen.queryByText('¿Para quién es?')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('¿Cuántos?'), '3');
    await fireEvent.press(screen.getByText('Guardar meta'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(actions.create).toHaveBeenCalledWith(
      { tipo: 'faciales', titulo: '', periodo: 'semana', objetivo: '3' },
      { kind: 'yo' },
    );
  });

  it('muestra el error si falta la cantidad y no vuelve', async () => {
    const actions = setup(0);
    actions.create.mockResolvedValue({
      ok: false,
      field: 'objetivo',
      message: 'Ingresá cuántas veces, por ejemplo 3.',
    });
    await render(<ActivityGoalFormScreen />);
    await fireEvent.press(screen.getByText('Guardar meta'));
    expect(await screen.findByText('Ingresá cuántas veces, por ejemplo 3.')).toBeTruthy();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('pide el nombre solo en las metas «otra»', async () => {
    setup(0);
    await render(<ActivityGoalFormScreen />);
    expect(screen.queryByLabelText('¿Qué vas a hacer?')).toBeNull();
    await fireEvent.press(screen.getByText('Otra (la escribís vos)'));
    expect(screen.getByLabelText('¿Qué vas a hacer?')).toBeTruthy();
  });

  it('con equipo ofrece «¿Para quién es?» y manda la meta a toda la primera línea', async () => {
    const actions = setup(2);
    await render(<ActivityGoalFormScreen />);
    expect(screen.getByText('¿Para quién es?')).toBeTruthy();
    expect(
      screen.getByText('Las metas que les ponés a tu equipo no las pueden borrar ellas.'),
    ).toBeTruthy();
    await fireEvent.press(screen.getByText('Mi primera línea'));
    await fireEvent.changeText(screen.getByLabelText('¿Cuántos?'), '2');
    await fireEvent.press(screen.getByText('Guardar meta'));
    await waitFor(() => expect(actions.create).toHaveBeenCalled());
    expect(actions.create.mock.calls[0][1]).toEqual({ kind: 'primera_linea' });
  });

  it('para todo el equipo confirma con la cantidad antes de guardar', async () => {
    const actions = setup(2, [ANA, { ...ANA, id: 'p2', nombre: 'Marta' }]);
    await render(<ActivityGoalFormScreen />);
    await fireEvent.press(screen.getByText('Todo mi equipo'));
    await fireEvent.changeText(screen.getByLabelText('¿Cuántos?'), '2');
    await fireEvent.press(screen.getByText('Guardar meta'));
    await waitFor(() => expect(actions.create).toHaveBeenCalled());
    expect(mockedConfirm).toHaveBeenCalledWith(
      expect.any(String),
      'Le vas a poner esta meta a 2 consultoras. ¿Seguimos?',
      expect.any(String),
    );
  });

  it('si cancela la confirmación no guarda', async () => {
    const actions = setup(2);
    mockedConfirm.mockResolvedValue(false);
    await render(<ActivityGoalFormScreen />);
    await fireEvent.press(screen.getByText('Todo mi equipo'));
    await fireEvent.changeText(screen.getByLabelText('¿Cuántos?'), '2');
    await fireEvent.press(screen.getByText('Guardar meta'));
    await waitFor(() => expect(mockedConfirm).toHaveBeenCalled());
    expect(actions.create).not.toHaveBeenCalled();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('sin consultoras en el directorio lo dice', async () => {
    setup(2, []);
    await render(<ActivityGoalFormScreen />);
    await fireEvent.press(screen.getByText('Una consultora'));
    expect(screen.getByText('Todavía no tenés consultoras en tu equipo.')).toBeTruthy();
  });

  it('con más de 6 consultoras las muestra como lista para elegir', async () => {
    const many = Array.from({ length: 7 }, (_, i) => ({
      ...ANA,
      id: `p${i}`,
      nombre: `Persona ${i}`,
    }));
    setup(7, many);
    await render(<ActivityGoalFormScreen />);
    await fireEvent.press(screen.getByText('Una consultora'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Persona 6' }));
    expect(screen.getByRole('radio', { name: 'Persona 6', checked: true })).toBeTruthy();
  });

  it('explica cómo se cuenta cada tipo de meta', async () => {
    setup(0);
    await render(<ActivityGoalFormScreen />);
    expect(screen.getByText('La vas sumando vos con el botón +1.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Ventas'));
    expect(screen.getByText('Se cuenta sola con lo que cargás en la app.')).toBeTruthy();
  });

  it('para una consultora pide elegirla', async () => {
    const actions = setup(2);
    await render(<ActivityGoalFormScreen />);
    await fireEvent.press(screen.getByText('Una consultora'));
    await fireEvent.changeText(screen.getByLabelText('¿Cuántos?'), '2');
    await fireEvent.press(screen.getByText('Guardar meta'));
    expect(await screen.findByText('Elegí a qué consultora le ponés la meta.')).toBeTruthy();
    expect(actions.create).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Ana'));
    await fireEvent.press(screen.getByText('Guardar meta'));
    await waitFor(() =>
      expect(actions.create.mock.calls[0][1]).toEqual({ kind: 'una', memberId: 'p1' }),
    );
  });

  it('edita una meta mía: carga los datos, no deja cambiar el tipo y guarda', async () => {
    const actions = setup(2);
    mockedGoal.mockReturnValue({ state: { status: 'ready', data: MINE }, retry: jest.fn() });
    await render(<ActivityGoalFormScreen goalId="g1" />);
    expect(screen.getByText('Editar meta')).toBeTruthy();
    expect(screen.getByText('Qué medís (no se cambia)')).toBeTruthy();
    expect(screen.queryByText('¿Para quién es?')).toBeNull();
    expect(screen.getByLabelText('¿Cuántos?').props.value).toBe('3');
    await fireEvent.changeText(screen.getByLabelText('¿Cuántos?'), '5');
    await fireEvent.press(screen.getByText('Guardar cambios'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(actions.update).toHaveBeenCalledWith(MINE, expect.objectContaining({ objetivo: '5' }));
  });

  it('no deja editar una meta que puso la directora', async () => {
    setup(0);
    mockedGoal.mockReturnValue({
      state: { status: 'ready', data: { ...MINE, creadaPorNombre: 'Mel', puedeQuitar: false } },
      retry: jest.fn(),
    });
    await render(<ActivityGoalFormScreen goalId="g1" />);
    expect(
      screen.getByText('Esta meta te la puso tu directora: solo ella puede cambiarla.'),
    ).toBeTruthy();
    expect(screen.queryByText('Guardar cambios')).toBeNull();
  });
});
