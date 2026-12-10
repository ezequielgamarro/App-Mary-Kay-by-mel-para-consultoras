import { renderHook, waitFor } from '@testing-library/react-native';

import type { TeamDirectoryRepository, TeamPerson } from '@/features/team/domain/teamDirectory';

import type { ActivityGoal, ActivityGoalForm } from '../domain/activityGoal';
import type { ActivityGoalRepository } from '../domain/activityGoalRepository';
import { useActivityGoalActions, useMyActivityGoals } from './useActivityGoals';

jest.mock('../data/supabaseActivityGoalRepository', () => ({ supabaseActivityGoalRepository: {} }));
jest.mock('@/features/team/data/supabaseTeamDirectory', () => ({ supabaseTeamDirectory: {} }));

const form: ActivityGoalForm = { tipo: 'faciales', titulo: '', periodo: 'semana', objetivo: '3' };

const people: TeamPerson[] = [
  { id: 'p1', nombre: 'Ana', nivel: 1, patrocinadoraId: null },
  { id: 'p2', nombre: 'Bea', nivel: 2, patrocinadoraId: 'p1' },
  { id: 'p3', nombre: 'Cami', nivel: 1, patrocinadoraId: null },
];

function goal(tipo: ActivityGoal['tipo']): ActivityGoal {
  return {
    id: 'g1',
    creadaPor: 'u1',
    creadaPorNombre: null,
    puedeQuitar: true,
    lote: 'l1',
    tipo,
    titulo: null,
    periodo: 'dia',
    objetivo: 2,
    desde: '2026-12-10',
    hasta: '2026-12-10',
    avance: 0,
  };
}

function fakeRepo(): ActivityGoalRepository {
  return {
    mine: jest.fn().mockResolvedValue({ ok: true, data: [goal('faciales')] }),
    team: jest.fn().mockResolvedValue({ ok: true, data: [] }),
    create: jest.fn().mockResolvedValue({ ok: true, data: 1 }),
    update: jest.fn().mockResolvedValue({ ok: true, data: null }),
    remove: jest.fn().mockResolvedValue({ ok: true, data: null }),
    removeBatch: jest.fn().mockResolvedValue({ ok: true, data: null }),
    log: jest.fn().mockResolvedValue({ ok: true, data: null }),
    undoLog: jest.fn().mockResolvedValue({ ok: true, data: null }),
  };
}

function fakeDirectory(list: TeamPerson[] = people): TeamDirectoryRepository {
  return { list: jest.fn().mockResolvedValue({ ok: true, data: list }) };
}

describe('useMyActivityGoals', () => {
  it('carga mis metas', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useMyActivityGoals(repo));
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    expect(repo.mine).toHaveBeenCalledWith(result.current.today);
  });
});

describe('useActivityGoalActions.update', () => {
  it('guarda los cambios de una meta mía sin cambiar el tipo', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useActivityGoalActions(repo, fakeDirectory()));
    const changed = await result.current.update(goal('faciales'), {
      tipo: 'monto',
      titulo: 'ignorado',
      periodo: 'mes',
      objetivo: '5',
    });
    expect(changed).toEqual({ ok: true });
    expect(repo.update).toHaveBeenCalledWith('g1', { titulo: null, periodo: 'mes', objetivo: 5 });
  });

  it('no deja editar una meta que puso la directora', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useActivityGoalActions(repo, fakeDirectory()));
    const theirs = { ...goal('faciales'), creadaPorNombre: 'Mel' };
    const changed = await result.current.update(theirs, form);
    expect(changed.ok).toBe(false);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('devuelve el error del campo si el objetivo no es válido', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useActivityGoalActions(repo, fakeDirectory()));
    const changed = await result.current.update(goal('faciales'), { ...form, objetivo: '0' });
    expect(changed).toEqual(expect.objectContaining({ ok: false, field: 'objetivo' }));
  });
});

describe('useActivityGoalActions.create', () => {
  it('para mí usa userIds null', async () => {
    const repo = fakeRepo();
    const directory = fakeDirectory();
    const { result } = await renderHook(() => useActivityGoalActions(repo, directory));
    expect(await result.current.create(form, { kind: 'yo' })).toEqual({ ok: true, count: 1 });
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ tipo: 'faciales' }), null);
  });

  it('para una consultora usa solo su id', async () => {
    const repo = fakeRepo();
    const directory = fakeDirectory();
    const { result } = await renderHook(() => useActivityGoalActions(repo, directory));
    await result.current.create(form, { kind: 'una', memberId: 'p2' });
    expect(repo.create).toHaveBeenCalledWith(expect.anything(), ['p2']);
  });

  it('«todo» usa todos los ids', async () => {
    const repo = fakeRepo();
    const directory = fakeDirectory();
    const { result } = await renderHook(() => useActivityGoalActions(repo, directory));
    await result.current.create(form, { kind: 'todo' });
    expect(repo.create).toHaveBeenCalledWith(expect.anything(), ['p1', 'p2', 'p3']);
  });

  it('«primera_linea» usa solo el nivel 1', async () => {
    const repo = fakeRepo();
    const directory = fakeDirectory();
    const { result } = await renderHook(() => useActivityGoalActions(repo, directory));
    await result.current.create(form, { kind: 'primera_linea' });
    expect(repo.create).toHaveBeenCalledWith(expect.anything(), ['p1', 'p3']);
  });

  it('con el equipo vacío devuelve un error claro y no crea nada', async () => {
    const repo = fakeRepo();
    const directory = fakeDirectory([]);
    const { result } = await renderHook(() => useActivityGoalActions(repo, directory));
    const created = await result.current.create(form, { kind: 'todo' });
    expect(created.ok).toBe(false);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('devuelve el error de validación con su campo', async () => {
    const repo = fakeRepo();
    const directory = fakeDirectory();
    const { result } = await renderHook(() => useActivityGoalActions(repo, directory));
    const created = await result.current.create({ ...form, objetivo: '' }, { kind: 'yo' });
    expect(created).toMatchObject({ ok: false, field: 'objetivo' });
    expect(repo.create).not.toHaveBeenCalled();
  });
});

describe('useActivityGoalActions.log / undo', () => {
  it('pasa goalId solo en las metas «otra»', async () => {
    const repo = fakeRepo();
    const directory = fakeDirectory();
    const { result } = await renderHook(() => useActivityGoalActions(repo, directory));
    await result.current.log(goal('otra'));
    await result.current.log(goal('faciales'));
    await result.current.undo(goal('otra'));
    await result.current.undo(goal('reuniones'));
    expect(repo.log).toHaveBeenNthCalledWith(1, 'otra', expect.any(String), 'g1');
    expect(repo.log).toHaveBeenNthCalledWith(2, 'faciales', expect.any(String), null);
    expect(repo.undoLog).toHaveBeenNthCalledWith(1, 'otra', expect.any(String), 'g1');
    expect(repo.undoLog).toHaveBeenNthCalledWith(2, 'reuniones', expect.any(String), null);
  });

  it('no anota a mano las metas automáticas', async () => {
    const repo = fakeRepo();
    const directory = fakeDirectory();
    const { result } = await renderHook(() => useActivityGoalActions(repo, directory));
    expect((await result.current.log(goal('ventas'))).ok).toBe(false);
    expect(repo.log).not.toHaveBeenCalled();
  });
});
