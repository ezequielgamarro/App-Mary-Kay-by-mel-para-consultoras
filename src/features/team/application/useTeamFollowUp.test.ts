import { buildFollowUp } from './useTeamFollowUp';

// Los repositorios reales necesitan el cliente de Supabase; acá solo se prueba la lógica pura.
jest.mock('@/features/goals/data/supabaseActivityGoalRepository', () => ({
  supabaseActivityGoalRepository: {},
}));
jest.mock('@/features/meetings/data/supabaseMeetingRepository', () => ({
  supabaseMeetingRepository: {},
}));

describe('buildFollowUp', () => {
  it('junta metas y asistencia por integrante y cuenta las atrasadas', () => {
    const result = buildFollowUp(
      [
        { memberId: 'a', nombre: 'Ana', nivel: 1, metas: 2, cumplidas: 1, atrasadas: 1 },
        { memberId: 'b', nombre: 'Bea', nivel: 2, metas: 1, cumplidas: 1, atrasadas: 0 },
      ],
      new Map([
        ['a', { memberId: 'a', fue: 3, marcadas: 4 }],
        ['c', { memberId: 'c', fue: 0, marcadas: 1 }],
      ]),
    );
    expect(result.conAtraso).toBe(1);
    expect(result.byMember.get('a')).toEqual({
      metas: '1 de 2 metas cumplidas · 1 atrasada',
      atrasadas: 1,
      asistencia: 'Fue a 3 de 4 reuniones',
    });
    expect(result.byMember.get('b')?.asistencia).toBeNull();
    expect(result.byMember.get('c')).toEqual({
      metas: null,
      atrasadas: 0,
      asistencia: 'Fue a 0 de 1 reunión',
    });
  });
});
