import { formatArs } from '@/core/money/formatArs';
import { centsToInput, parseArs } from '@/core/money/parseArs';

/** Qué se mide. Las cinco primeras salen solas de lo que la app ya registra. */
export type GoalKind =
  'productos' | 'ventas' | 'monto' | 'clientas' | 'pedidos' | 'faciales' | 'reuniones' | 'otra';

export type GoalPeriod = 'dia' | 'semana' | 'mes';

/** Tipos cuyo avance se anota a mano con «+1» (las reuniones también suman la asistencia). */
export type LoggableKind = 'faciales' | 'reuniones' | 'otra';

export const GOAL_KINDS: { kind: GoalKind; label: string; unit: string; auto: boolean }[] = [
  { kind: 'productos', label: 'Productos vendidos', unit: 'productos', auto: true },
  { kind: 'ventas', label: 'Ventas', unit: 'ventas', auto: true },
  { kind: 'monto', label: 'Plata vendida', unit: 'pesos', auto: true },
  { kind: 'clientas', label: 'Clientas nuevas', unit: 'clientas', auto: true },
  { kind: 'pedidos', label: 'Pedidos a Mary Kay', unit: 'pedidos', auto: true },
  { kind: 'faciales', label: 'Faciales', unit: 'faciales', auto: false },
  { kind: 'reuniones', label: 'Reuniones', unit: 'reuniones', auto: false },
  { kind: 'otra', label: 'Otra (la escribís vos)', unit: 'veces', auto: false },
];

export const GOAL_PERIODS: { period: GoalPeriod; label: string; per: string }[] = [
  { period: 'dia', label: 'Por día', per: 'por día' },
  { period: 'semana', label: 'Por semana', per: 'por semana' },
  { period: 'mes', label: 'Por mes', per: 'por mes' },
];

/** Una meta con su avance en el período actual (o el que contiene la fecha pedida). */
export type ActivityGoal = {
  id: string;
  /** Quién la creó; si es otra persona, su nombre está en `creadaPorNombre`. */
  creadaPor: string;
  /** Nombre de la directora que la puso; null si la puse yo. */
  creadaPorNombre: string | null;
  /** Si la puedo quitar: es mía, o quien la puso ya no está en mi línea ascendente. */
  puedeQuitar: boolean;
  lote: string;
  tipo: GoalKind;
  titulo: string | null;
  periodo: GoalPeriod;
  /** Cantidad a alcanzar; en `monto`, centavos. */
  objetivo: number;
  /** Período que se está midiendo, AAAA-MM-DD inclusive. */
  desde: string;
  hasta: string;
  avance: number;
};

/** Meta de una integrante del equipo, tal como la ve la directora. */
export type TeamGoal = ActivityGoal & { memberId: string; nombre: string; nivel: number };

/** Para quién es la meta que se crea. */
export type GoalTarget =
  { kind: 'yo' } | { kind: 'una'; memberId: string } | { kind: 'primera_linea' } | { kind: 'todo' };

export type ActivityGoalInput = {
  tipo: GoalKind;
  titulo: string | null;
  periodo: GoalPeriod;
  objetivo: number;
};

/** Lo que escribe la usuaria. */
export type ActivityGoalForm = {
  tipo: GoalKind;
  titulo: string;
  periodo: GoalPeriod;
  /** Cantidad, o pesos si el tipo es `monto`. */
  objetivo: string;
};

export type ActivityGoalBuildResult =
  | { ok: true; input: ActivityGoalInput }
  | { ok: false; field: 'titulo' | 'objetivo'; message: string };

const MAX_COUNT = 100_000;

/** Valida el formulario de una meta. */
export function buildActivityGoalInput(form: ActivityGoalForm): ActivityGoalBuildResult {
  const titulo = form.titulo.trim();
  if (form.tipo === 'otra' && titulo === '') {
    return {
      ok: false,
      field: 'titulo',
      message: 'Escribí qué querés lograr, por ejemplo «Llamar clientas».',
    };
  }
  if (titulo.length > 60) {
    return { ok: false, field: 'titulo', message: 'El nombre puede tener hasta 60 letras.' };
  }

  let objetivo: number | null;
  if (form.tipo === 'monto') {
    objetivo = parseArs(form.objetivo);
  } else {
    const text = form.objetivo.trim();
    objetivo = /^\d+$/.test(text) ? Number(text) : null;
  }
  if (objetivo === null || objetivo <= 0 || (form.tipo !== 'monto' && objetivo > MAX_COUNT)) {
    return {
      ok: false,
      field: 'objetivo',
      message:
        form.tipo === 'monto'
          ? 'Ingresá cuántos pesos, por ejemplo 100.000.'
          : 'Ingresá cuántas veces, por ejemplo 3.',
    };
  }
  return {
    ok: true,
    input: {
      tipo: form.tipo,
      // Solo las metas «otra» llevan nombre: si cambió de tipo, el texto que quedó se descarta.
      titulo: form.tipo === 'otra' && titulo !== '' ? titulo : null,
      periodo: form.periodo,
      objetivo,
    },
  };
}

/** Lo que se puede cambiar de una meta ya creada (el tipo y para quién es quedan fijos). */
export type ActivityGoalChanges = Pick<ActivityGoalInput, 'titulo' | 'periodo' | 'objetivo'>;

/** Solo se puede editar una meta que me puse yo; las de la directora las cambia ella. */
export function canEditGoal(goal: Pick<ActivityGoal, 'creadaPorNombre'>): boolean {
  return goal.creadaPorNombre === null;
}

/** Carga una meta en el formulario para editarla. */
export function goalToForm(
  goal: Pick<ActivityGoal, 'tipo' | 'titulo' | 'periodo' | 'objetivo'>,
): ActivityGoalForm {
  return {
    tipo: goal.tipo,
    titulo: goal.titulo ?? '',
    periodo: goal.periodo,
    objetivo: goal.tipo === 'monto' ? centsToInput(goal.objetivo) : String(goal.objetivo),
  };
}

function kindInfo(kind: GoalKind) {
  return GOAL_KINDS.find((k) => k.kind === kind) ?? GOAL_KINDS[GOAL_KINDS.length - 1];
}

/** Verdadero si el avance se anota a mano con «+1». */
export function isLoggable(kind: GoalKind): kind is LoggableKind {
  return kind === 'faciales' || kind === 'reuniones' || kind === 'otra';
}

/** «Faciales», «Llamar clientas» (las metas «otra» y las que tienen nombre usan su título). */
export function goalName(goal: Pick<ActivityGoal, 'tipo' | 'titulo'>): string {
  if (goal.titulo) return goal.titulo;
  // Las metas «otra» personales llegan sin título a la directora.
  if (goal.tipo === 'otra') return 'Meta personal';
  return kindInfo(goal.tipo).label;
}

function formatAmount(kind: GoalKind, value: number): string {
  return kind === 'monto' ? formatArs(value) : String(value);
}

/** «3 faciales por semana», «$ 100.000 por mes». */
export function goalTargetText(goal: Pick<ActivityGoal, 'tipo' | 'periodo' | 'objetivo'>): string {
  const per = GOAL_PERIODS.find((p) => p.period === goal.periodo)?.per ?? '';
  if (goal.tipo === 'monto') return `${formatArs(goal.objetivo)} ${per}`;
  return `${goal.objetivo} ${kindInfo(goal.tipo).unit} ${per}`;
}

/** «2 de 3» o «$ 40.000 de $ 100.000». */
export function goalProgressText(goal: Pick<ActivityGoal, 'tipo' | 'avance' | 'objetivo'>): string {
  return `${formatAmount(goal.tipo, goal.avance)} de ${formatAmount(goal.tipo, goal.objetivo)}`;
}

/** Porcentaje entero de avance, tope 100 para la barra. */
export function goalPct(goal: Pick<ActivityGoal, 'avance' | 'objetivo'>): number {
  if (goal.objetivo <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((goal.avance * 100) / goal.objetivo)));
}

export function isGoalMet(goal: Pick<ActivityGoal, 'avance' | 'objetivo'>): boolean {
  return goal.avance >= goal.objetivo;
}

function isoToUtc(iso: string): number {
  return Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
}

function daysBetween(from: string, to: string): number {
  return Math.round((isoToUtc(to) - isoToUtc(from)) / 86_400_000);
}

/**
 * Cuánto debería llevar a la mañana de `date` para ir al día: lo proporcional a los días del
 * período que ya terminaron (redondeado hacia abajo, para no apurar de más). En una meta por día,
 * todo el objetivo: ese mismo día hay que cumplirla.
 */
export function expectedByDate(
  goal: Pick<ActivityGoal, 'periodo' | 'objetivo' | 'desde' | 'hasta'>,
  date: string,
): number {
  if (goal.periodo === 'dia') return goal.objetivo;
  const total = daysBetween(goal.desde, goal.hasta) + 1;
  const elapsed = Math.min(total, Math.max(0, daysBetween(goal.desde, date)));
  return Math.floor((goal.objetivo * elapsed) / total);
}

/**
 * Verdadero si va atrasada en `date`: todavía no la cumplió y lleva menos de lo esperado. Solo
 * se puede saber dentro del período medido; fuera de él devuelve false.
 */
export function isBehind(goal: ActivityGoal, date: string): boolean {
  if (date < goal.desde || date > goal.hasta) return false;
  if (isGoalMet(goal)) return false;
  return goal.avance < expectedByDate(goal, date);
}

/** Cuánto le falta para ir al día en `date` (0 si va al día o ya la cumplió). */
export function missingToday(goal: ActivityGoal, date: string): number {
  if (isGoalMet(goal)) return 0;
  return Math.max(0, expectedByDate(goal, date) - goal.avance);
}

/** Cuántas metas van atrasadas en `date`. */
export function countBehind(goals: ActivityGoal[], date: string): number {
  return goals.filter((goal) => isBehind(goal, date)).length;
}

/** «Hoy», «Esta semana», «Diciembre». */
export function periodHeading(period: GoalPeriod): string {
  if (period === 'dia') return 'Hoy';
  if (period === 'semana') return 'Esta semana';
  return 'Este mes';
}

export type MemberGoalSummary = {
  memberId: string;
  nombre: string;
  nivel: number;
  metas: number;
  cumplidas: number;
  atrasadas: number;
};

/** Por integrante: cuántas metas tiene, cuántas cumplió y cuántas van atrasadas en `date`. */
export function summarizeTeamGoals(goals: TeamGoal[], date: string): MemberGoalSummary[] {
  const byMember = new Map<string, MemberGoalSummary>();
  for (const goal of goals) {
    const current = byMember.get(goal.memberId) ?? {
      memberId: goal.memberId,
      nombre: goal.nombre,
      nivel: goal.nivel,
      metas: 0,
      cumplidas: 0,
      atrasadas: 0,
    };
    current.metas += 1;
    if (isGoalMet(goal)) current.cumplidas += 1;
    if (isBehind(goal, date)) current.atrasadas += 1;
    byMember.set(goal.memberId, current);
  }
  return [...byMember.values()];
}

/** «2 de 3 metas cumplidas · 1 atrasada». */
export function memberGoalText(summary: MemberGoalSummary): string {
  const parts = [
    `${summary.cumplidas} de ${summary.metas} ${summary.metas === 1 ? 'meta cumplida' : 'metas cumplidas'}`,
  ];
  if (summary.atrasadas > 0) {
    parts.push(`${summary.atrasadas} ${summary.atrasadas === 1 ? 'atrasada' : 'atrasadas'}`);
  }
  return parts.join(' · ');
}
