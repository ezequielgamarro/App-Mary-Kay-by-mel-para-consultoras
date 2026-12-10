import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { todayIso } from '@/core/date/dates';
import { confirmDestructive } from '@/core/ui/confirm';

import { useActivityGoalActions, useMyActivityGoals } from '../application/useActivityGoals';
import type { ActivityGoal } from '../domain/activityGoal';
import { ActivityGoalsScreen } from './ActivityGoalsScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  useFocusEffect: jest.fn(),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/core/ui/confirm', () => ({ confirmDestructive: jest.fn() }));
jest.mock('../application/useActivityGoals', () => ({
  useMyActivityGoals: jest.fn(),
  useActivityGoalActions: jest.fn(),
}));

const mockedGoals = jest.mocked(useMyActivityGoals);
const mockedActions = jest.mocked(useActivityGoalActions);
const mockedConfirm = jest.mocked(confirmDestructive);

function goal(overrides: Partial<ActivityGoal> = {}): ActivityGoal {
  const hoy = todayIso();
  return {
    id: 'g1',
    creadaPor: 'u1',
    creadaPorNombre: null,
    puedeQuitar: true,
    lote: 'l1',
    tipo: 'faciales',
    titulo: null,
    periodo: 'dia',
    objetivo: 3,
    desde: hoy,
    hasta: hoy,
    avance: 1,
    ...overrides,
  };
}

function setup(goals: ActivityGoal[]) {
  const refresh = jest.fn();
  const actions = {
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn().mockResolvedValue({ ok: true, data: null }),
    removeBatch: jest.fn(),
    log: jest.fn().mockResolvedValue({ ok: true }),
    undo: jest.fn().mockResolvedValue({ ok: true }),
  };
  mockedGoals.mockReturnValue({
    state: { status: 'ready', data: goals },
    retry: jest.fn(),
    refresh,
    today: todayIso(),
  });
  mockedActions.mockReturnValue(actions as unknown as ReturnType<typeof useActivityGoalActions>);
  return { actions, refresh };
}

beforeEach(() => {
  mockPush.mockClear();
  mockedConfirm.mockReset();
});

describe('ActivityGoalsScreen', () => {
  it('«Editar» abre la edición de una meta mía', async () => {
    setup([goal()]);
    await render(<ActivityGoalsScreen />);
    fireEvent.press(screen.getByText('Editar'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/objetivos/[id]/editar',
      params: { id: 'g1' },
    });
  });

  it('no muestra «Editar» en una meta que puso la directora', async () => {
    setup([goal({ creadaPorNombre: 'Mel', puedeQuitar: false })]);
    await render(<ActivityGoalsScreen />);
    expect(screen.queryByText('Editar')).toBeNull();
  });

  it('muestra la meta con su progreso', async () => {
    setup([goal()]);
    await render(<ActivityGoalsScreen />);
    expect(screen.getByText('Mis metas')).toBeTruthy();
    expect(screen.getByText('Hoy')).toBeTruthy();
    expect(screen.getByText('Faciales')).toBeTruthy();
    expect(screen.getByText('1 de 3')).toBeTruthy();
  });

  it('«+1 facial» anota el avance y recarga', async () => {
    const { actions, refresh } = setup([goal()]);
    await render(<ActivityGoalsScreen />);
    await fireEvent.press(screen.getByText('+1 facial'));
    await waitFor(() =>
      expect(actions.log).toHaveBeenCalledWith(expect.objectContaining({ id: 'g1' })),
    );
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it('muestra el error si falla anotar', async () => {
    const { actions } = setup([goal()]);
    actions.log.mockResolvedValue({ ok: false, message: 'Sin conexión' });
    await render(<ActivityGoalsScreen />);
    await fireEvent.press(screen.getByText('+1 facial'));
    expect(await screen.findByText('Sin conexión')).toBeTruthy();
  });

  it('la meta de la directora no se puede quitar y dice quién la puso', async () => {
    setup([goal({ creadaPorNombre: 'Laura', puedeQuitar: false })]);
    await render(<ActivityGoalsScreen />);
    expect(screen.getByText('Te la puso Laura')).toBeTruthy();
    expect(screen.queryByText('Quitar')).toBeNull();
  });

  it('una meta con puedeQuitar se puede quitar aunque la haya puesto otra', async () => {
    setup([goal({ creadaPorNombre: 'Laura', puedeQuitar: true })]);
    await render(<ActivityGoalsScreen />);
    expect(screen.getByText('Te la puso Laura')).toBeTruthy();
    expect(screen.getByText('Quitar')).toBeTruthy();
  });

  it('avisa cuánto falta para ir al día', async () => {
    setup([goal({ avance: 1, objetivo: 3 })]);
    await render(<ActivityGoalsScreen />);
    expect(screen.getByText('Te faltan 2 para ir al día.')).toBeTruthy();
  });

  it('dice «Te falta 1» en singular', async () => {
    setup([goal({ avance: 2, objetivo: 3 })]);
    await render(<ActivityGoalsScreen />);
    expect(screen.getByText('Te falta 1 para ir al día.')).toBeTruthy();
  });

  it('no avisa si va al día', async () => {
    setup([goal({ avance: 3, objetivo: 3 })]);
    await render(<ActivityGoalsScreen />);
    expect(screen.queryByText(/Te faltan?/)).toBeNull();
    expect(screen.getByText('¡Cumplida!')).toBeTruthy();
  });

  it('tras «+1» y «Deshacer» muestra un mensaje', async () => {
    setup([goal()]);
    await render(<ActivityGoalsScreen />);
    await fireEvent.press(screen.getByText('+1 facial'));
    expect(await screen.findByText('Sumaste 1 facial')).toBeTruthy();
    await fireEvent.press(screen.getByText('Deshacer'));
    expect(await screen.findByText('Listo, lo deshiciste')).toBeTruthy();
  });

  it('quita una meta propia solo si confirma', async () => {
    const { actions } = setup([goal()]);
    await render(<ActivityGoalsScreen />);
    mockedConfirm.mockResolvedValueOnce(false);
    await fireEvent.press(screen.getByText('Quitar'));
    expect(actions.remove).not.toHaveBeenCalled();
    mockedConfirm.mockResolvedValueOnce(true);
    await fireEvent.press(screen.getByText('Quitar'));
    await waitFor(() => expect(actions.remove).toHaveBeenCalledWith('g1'));
  });

  it('las metas automáticas no tienen «+1»', async () => {
    setup([goal({ tipo: 'ventas' })]);
    await render(<ActivityGoalsScreen />);
    expect(screen.queryByText('Deshacer')).toBeNull();
    expect(screen.getByText('Se cuenta sola con tus ventas.')).toBeTruthy();
  });

  it('sin metas invita a crear la primera', async () => {
    setup([]);
    await render(<ActivityGoalsScreen />);
    await fireEvent.press(screen.getByText('Crear mi primera meta'));
    expect(mockPush).toHaveBeenCalledWith('/objetivos/nueva');
  });
});
