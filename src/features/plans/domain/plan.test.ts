import {
  CLIENT_LIMIT_MESSAGE,
  currentPlanCard,
  daysLeft,
  dailyCeilingCents,
  freeMonthsOnYearly,
  monthlyEquivalentCents,
  parsePaidPlan,
  parsePayPeriod,
  priceHint,
  transferRequestMessage,
  yearlySavingsCents,
  hasLeaderTools,
  hasTransferData,
  isClientLimitError,
  priceFor,
  planSummary,
  teamLevelsFor,
  type MyPlan,
  type PaySettings,
} from './plan';

const base: MyPlan = {
  plan: 'gratis',
  hasta: null,
  liderPorEquipo: false,
  activas: 0,
  referencia: 'BELLA-ABC123',
  clientas: 3,
  limiteClientas: 7,
  esAdmin: false,
};

const settings: PaySettings = {
  precioProMes: 699000,
  precioProAnio: 6990000,
  precioLiderMes: 1499000,
  precioLiderAnio: 14990000,
  alias: '',
  cbu: '',
  titular: '',
};

describe('daysLeft', () => {
  it('cuenta hoy como un día más', () => {
    expect(daysLeft('2026-12-14', '2026-12-10')).toBe(5);
    expect(daysLeft('2026-12-10', '2026-12-10')).toBe(1);
  });

  it('no baja de cero', () => {
    expect(daysLeft('2026-12-01', '2026-12-10')).toBe(0);
  });
});

describe('planSummary', () => {
  it('gratis muestra las clientas usadas', () => {
    expect(planSummary(base, '2026-12-10')).toBe('Plan gratis: 3 de 7 clientas');
  });

  it('prueba muestra los días que quedan', () => {
    const prueba: MyPlan = { ...base, plan: 'prueba', hasta: '2026-12-14', limiteClientas: null };
    expect(planSummary(prueba, '2026-12-10')).toBe('Te quedan 5 días de prueba');
    expect(planSummary({ ...prueba, hasta: '2026-12-10' }, '2026-12-10')).toBe(
      'Te queda 1 día de prueba',
    );
  });

  it('pro muestra hasta cuándo', () => {
    const pro: MyPlan = { ...base, plan: 'pro', hasta: '2027-01-09', limiteClientas: null };
    expect(planSummary(pro, '2026-12-10')).toBe('Pro hasta el 9 de enero');
    expect(planSummary({ ...pro, plan: 'pro_lider' }, '2026-12-10')).toBe(
      'Pro Líder hasta el 9 de enero',
    );
  });

  it('un plan anual lleva el año, para no leerse como una fecha pasada', () => {
    const anual: MyPlan = { ...base, plan: 'pro', hasta: '2027-12-09', limiteClientas: null };
    expect(planSummary(anual, '2026-12-10')).toBe('Pro hasta el 9 de diciembre de 2027');
  });

  it('Pro Líder por equipo muestra las activas', () => {
    const lider: MyPlan = {
      ...base,
      plan: 'pro_lider',
      liderPorEquipo: true,
      activas: 23,
      limiteClientas: null,
    };
    expect(planSummary(lider, '2026-12-10')).toBe('Pro Líder gratis: tenés 23 consultoras activas');
  });
});

describe('priceFor', () => {
  it('elige el precio según plan y período', () => {
    expect(priceFor(settings, 'pro', 'mes')).toBe(699000);
    expect(priceFor(settings, 'pro', 'anio')).toBe(6990000);
    expect(priceFor(settings, 'pro_lider', 'mes')).toBe(1499000);
    expect(priceFor(settings, 'pro_lider', 'anio')).toBe(14990000);
  });
});

describe('hasTransferData', () => {
  it('pide alias o CBU', () => {
    expect(hasTransferData(settings)).toBe(false);
    expect(hasTransferData({ ...settings, alias: '  ' })).toBe(false);
    expect(hasTransferData({ ...settings, alias: 'bella.mk' })).toBe(true);
    expect(hasTransferData({ ...settings, cbu: '0000003100012345678901' })).toBe(true);
  });
});

describe('isClientLimitError', () => {
  it('reconoce el mensaje del tope', () => {
    expect(isClientLimitError(CLIENT_LIMIT_MESSAGE)).toBe(true);
    expect(isClientLimitError('Otro error')).toBe(false);
  });
});

describe('teamLevelsFor y hasLeaderTools', () => {
  it.each([
    ['gratis', false, 0, false],
    ['pro', false, 2, false],
    ['prueba', false, 10, true],
    ['pro_lider', false, 10, true],
    ['gratis', true, 10, true],
  ] as const)('plan %s (líder por equipo: %s) ve %s niveles', (plan, lider, levels, tools) => {
    const myPlan = { ...base, plan, liderPorEquipo: lider };
    expect(teamLevelsFor(myPlan)).toBe(levels);
    expect(hasLeaderTools(myPlan)).toBe(tools);
  });
});

describe('ahorro anual', () => {
  it('calcula el ahorro y los meses gratis con los precios reales', () => {
    expect(yearlySavingsCents(settings, 'pro')).toBe(1398000);
    expect(freeMonthsOnYearly(settings, 'pro')).toBe(2);
    expect(yearlySavingsCents(settings, 'pro_lider')).toBe(2998000);
  });

  it('nunca da ahorro negativo', () => {
    expect(yearlySavingsCents({ ...settings, precioProAnio: 99999999 }, 'pro')).toBe(0);
  });

  it('da el precio por mes del plan anual y el tope por día del mensual', () => {
    expect(monthlyEquivalentCents(settings, 'pro')).toBe(582500);
    expect(monthlyEquivalentCents({ ...settings, precioProAnio: 10000000 }, 'pro')).toBe(833400);
    expect(dailyCeilingCents(settings, 'pro')).toBe(24000);
  });

  it('arma la frase de comparación según el período', () => {
    expect(priceHint(settings, 'pro', 'mes')).toBe('Menos de $ 240 por día');
    expect(priceHint(settings, 'pro', 'anio')).toBe('$ 5.825 por mes');
  });
});

describe('parámetros de pago', () => {
  it('acepta solo valores válidos', () => {
    expect(parsePaidPlan('pro_lider')).toBe('pro_lider');
    expect(parsePaidPlan('gratis')).toBeNull();
    expect(parsePaidPlan(undefined)).toBeNull();
    expect(parsePayPeriod('anio')).toBe('anio');
    expect(parsePayPeriod('semana')).toBeNull();
  });
});

describe('currentPlanCard', () => {
  it('marca la tarjeta del plan y ninguna en la prueba', () => {
    expect(currentPlanCard(base)).toBe('gratis');
    expect(currentPlanCard({ ...base, plan: 'pro' })).toBe('pro');
    expect(currentPlanCard({ ...base, plan: 'prueba' })).toBeNull();
    expect(currentPlanCard({ ...base, liderPorEquipo: true })).toBe('pro_lider');
  });
});

describe('transferRequestMessage', () => {
  it('lleva plan, período y código', () => {
    expect(transferRequestMessage('pro_lider', 'anio', 'BELLA-1')).toBe(
      'Hola! Quiero pasarme a Pro Líder (por año) en Bella. Mi código es BELLA-1. ¿Me pasás el CBU o alias?',
    );
  });
});
