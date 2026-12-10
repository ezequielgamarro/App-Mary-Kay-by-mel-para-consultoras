import {
  buildActivityGoalInput,
  expectedByDate,
  goalName,
  goalProgressText,
  isBehind,
  memberGoalText,
  missingToday,
  summarizeTeamGoals,
  type ActivityGoal,
  type TeamGoal,
} from './activityGoal';

const base: ActivityGoal = {
  id: 'g1',
  creadaPor: 'u1',
  creadaPorNombre: null,
  puedeQuitar: true,
  lote: 'l1',
  tipo: 'faciales',
  titulo: null,
  periodo: 'semana',
  objetivo: 7,
  // Semana de lunes 2026-12-07 a domingo 2026-12-13.
  desde: '2026-12-07',
  hasta: '2026-12-13',
  avance: 0,
};

describe('buildActivityGoalInput', () => {
  it('pide título en las metas «otra»', () => {
    const result = buildActivityGoalInput({
      tipo: 'otra',
      titulo: ' ',
      periodo: 'dia',
      objetivo: '3',
    });
    expect(result).toMatchObject({ ok: false, field: 'titulo' });
  });

  it('rechaza una cantidad inválida', () => {
    for (const objetivo of ['', '0', 'abc', '2,5']) {
      const result = buildActivityGoalInput({
        tipo: 'faciales',
        titulo: '',
        periodo: 'dia',
        objetivo,
      });
      expect(result).toMatchObject({ ok: false, field: 'objetivo' });
    }
  });

  it('pasa los pesos a centavos en las metas de plata', () => {
    const result = buildActivityGoalInput({
      tipo: 'monto',
      titulo: '',
      periodo: 'mes',
      objetivo: '100.000',
    });
    expect(result).toEqual({
      ok: true,
      input: { tipo: 'monto', titulo: null, periodo: 'mes', objetivo: 10000000 },
    });
  });
});

describe('expectedByDate / isBehind', () => {
  it('semana: el lunes no va atrasada', () => {
    expect(expectedByDate(base, '2026-12-07')).toBe(0);
    expect(isBehind(base, '2026-12-07')).toBe(false);
  });

  it('semana: el jueves con 0 de 7 va atrasada', () => {
    expect(expectedByDate(base, '2026-12-10')).toBe(3);
    expect(isBehind(base, '2026-12-10')).toBe(true);
    expect(isBehind({ ...base, avance: 3 }, '2026-12-10')).toBe(false);
  });

  it('día: hay que cumplirla ese mismo día', () => {
    const dia: ActivityGoal = {
      ...base,
      periodo: 'dia',
      objetivo: 2,
      desde: '2026-12-10',
      hasta: '2026-12-10',
      avance: 1,
    };
    expect(isBehind(dia, '2026-12-10')).toBe(true);
    expect(isBehind({ ...dia, avance: 2 }, '2026-12-10')).toBe(false);
  });

  it('fuera del período no se sabe', () => {
    expect(isBehind(base, '2026-12-20')).toBe(false);
  });
});

describe('goalProgressText', () => {
  it('muestra pesos en las metas de plata', () => {
    const text = goalProgressText({ tipo: 'monto', avance: 4000000, objetivo: 10000000 });
    expect(text).toContain('40.000');
    expect(text).toContain('100.000');
  });

  it('muestra cantidades en las demás', () => {
    expect(goalProgressText({ tipo: 'faciales', avance: 2, objetivo: 3 })).toBe('2 de 3');
  });
});

describe('summarizeTeamGoals / memberGoalText', () => {
  const goals: TeamGoal[] = [
    { ...base, id: 'a', memberId: 'm1', nombre: 'Ana', nivel: 1, avance: 7 },
    { ...base, id: 'b', memberId: 'm1', nombre: 'Ana', nivel: 1, avance: 0 },
    { ...base, id: 'c', memberId: 'm2', nombre: 'Bea', nivel: 2, avance: 5 },
  ];

  it('resume por integrante', () => {
    const summary = summarizeTeamGoals(goals, '2026-12-10');
    expect(summary).toEqual([
      { memberId: 'm1', nombre: 'Ana', nivel: 1, metas: 2, cumplidas: 1, atrasadas: 1 },
      { memberId: 'm2', nombre: 'Bea', nivel: 2, metas: 1, cumplidas: 0, atrasadas: 0 },
    ]);
  });

  it('arma el texto con singular y plural', () => {
    const [ana, bea] = summarizeTeamGoals(goals, '2026-12-10');
    expect(memberGoalText(ana)).toBe('1 de 2 metas cumplidas · 1 atrasada');
    expect(memberGoalText(bea)).toBe('0 de 1 meta cumplida');
  });
});

describe('arreglos de la revisión', () => {
  it('descarta el título si cambió de «otra» a otro tipo', () => {
    const result = buildActivityGoalInput({
      tipo: 'faciales',
      titulo: 'Llamar clientas',
      periodo: 'semana',
      objetivo: '3',
    });
    expect(result).toEqual({
      ok: true,
      input: { tipo: 'faciales', titulo: null, periodo: 'semana', objetivo: 3 },
    });
  });

  it('una meta «otra» sin título (la ve la directora) se llama «Meta personal»', () => {
    expect(goalName({ tipo: 'otra', titulo: null })).toBe('Meta personal');
    expect(goalName({ tipo: 'faciales', titulo: null })).toBe('Faciales');
  });

  it('dice cuánto falta para ir al día', () => {
    // Jueves: pasaron 3 de 7 días → esperado 3; lleva 1 → faltan 2.
    expect(missingToday({ ...base, avance: 1 }, '2026-12-10')).toBe(2);
    expect(missingToday({ ...base, avance: 7 }, '2026-12-10')).toBe(0);
  });
});
