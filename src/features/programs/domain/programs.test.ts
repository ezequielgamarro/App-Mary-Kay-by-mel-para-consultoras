import type { DiscountPct } from '@/features/orders/domain/discount';
import type { OrderStatus } from '@/features/orders/domain/orderRecord';

import {
  circuloRosa,
  consultoraEstrella,
  corteVentas,
  programas,
  type ProgramOrder,
} from './programs';

const TODAY = '2026-12-08';

function order(
  pedidoEl: string,
  descuentoPct: DiscountPct | null = 35,
  puntos: number | null = 300,
  estado: OrderStatus = 'recibido',
): ProgramOrder {
  return { pedidoEl, descuentoPct, puntos, estado };
}

const ids = (orders: ProgramOrder[], today = TODAY) =>
  programas(orders, today).avisos.map((a) => a.id);

describe('Círculo Rosa', () => {
  it('tres meses seguidos con descuento: entra y festeja el mes 3', () => {
    const orders = [order('2026-10-03'), order('2026-11-02'), order('2026-12-01')];
    const result = circuloRosa(orders, TODAY);

    expect(result).toMatchObject({ racha: 3, cumplidoEsteMes: true, enCirculo: true });
    expect(result.proximoHito?.mes).toBe(6);
    expect(ids(orders)).toContain('circulo-hito');
  });

  it('si este mes todavía no pidió, la racha sigue viva y avisa hasta cuándo tiene', () => {
    const orders = [order('2026-10-03'), order('2026-11-02')];
    const result = circuloRosa(orders, TODAY);

    expect(result).toMatchObject({ racha: 2, cumplidoEsteMes: false, enCirculo: false });
    expect(result.limite).toBe('2026-12-31');
    expect(result.proximoHito?.mes).toBe(3);
    const aviso = programas(orders, TODAY).avisos.find((a) => a.id === 'circulo-racha');
    expect(aviso?.titulo).toBe('No cortes tu racha de 2 meses');
    expect(aviso?.texto).toContain('31/12/2026');
  });

  it('un mes sin descuento corta la racha', () => {
    expect(circuloRosa([order('2026-09-03'), order('2026-11-02')], TODAY).racha).toBe(1);
  });

  it('no cuentan los cancelados, los pedidos sin descuento ni los que no tienen el dato', () => {
    const orders = [
      order('2026-11-02', 40, 300, 'cancelado'),
      order('2026-12-02', 0),
      order('2026-12-03', null),
    ];
    expect(circuloRosa(orders, TODAY).racha).toBe(0);
    expect(ids(orders)).toEqual(expect.arrayContaining(['anotar-descuento', 'circulo-empezar']));
  });

  it('Gold con 40 % o más, Silver con 35 %, nada con 25 %', () => {
    expect(circuloRosa([order('2026-12-01', 45)], TODAY).nivelMes).toBe('Gold');
    expect(circuloRosa([order('2026-12-01', 35)], TODAY).nivelMes).toBe('Silver');
    expect(circuloRosa([order('2026-12-01', 25)], TODAY).nivelMes).toBeNull();
    expect(circuloRosa([order('2026-11-01', 45)], TODAY).nivelMes).toBeNull();
  });

  it('después del mes 12 no hay próximo premio', () => {
    const orders = Array.from({ length: 12 }, (_, i) =>
      order(`2026-${String(i + 1).padStart(2, '0')}-05`),
    );
    expect(circuloRosa(orders, TODAY)).toMatchObject({ racha: 12, proximoHito: null });
  });
});

describe('Consultora Estrella', () => {
  it('suma solo el trimestre actual y dice cuánto falta para el próximo nivel', () => {
    const orders = [
      order('2026-09-30', 35, 5000),
      order('2026-10-01', 35, 3000),
      order('2026-11-15', 35, 700),
    ];
    const result = consultoraEstrella(orders, TODAY);

    expect(result).toMatchObject({
      trimestre: 'octubre a diciembre',
      puntos: 3700,
      nivel: 'Zafiro',
      siguiente: { nombre: 'Rubí', faltan: 1100 },
      fin: '2026-12-31',
      diasRestantes: 23,
    });
  });

  it('sin nivel todavía: muestra la meta de Zafiro', () => {
    const orders = [order('2026-12-01', 35, 1800)];
    const result = consultoraEstrella(orders, TODAY);

    expect(result).toMatchObject({ nivel: null, pct: 50, siguiente: { faltan: 1800 } });
    expect(ids(orders)).toContain('estrella-meta');
  });

  it('en Esmeralda ya no hay siguiente nivel', () => {
    const result = consultoraEstrella([order('2026-12-01', 45, 7200)], TODAY);
    expect(result).toMatchObject({ nivel: 'Esmeralda', siguiente: null, pct: 100 });
  });
});

describe('Corte de Ventas', () => {
  it('cuenta el año de Seminario con tope de 10.000 por mes', () => {
    const orders = [
      order('2026-06-30', 35, 9000),
      order('2026-07-01', 35, 8000),
      order('2026-07-20', 35, 4000),
      order('2026-08-10', 35, 5000),
    ];
    const result = corteVentas(orders, TODAY);

    expect(result).toMatchObject({
      anio: 'julio 2026 a junio 2027',
      puntos: 15000,
      faltan: 35000,
      pct: 30,
      porMes: 5000,
    });
  });

  it('en el primer semestre el año empezó en julio anterior', () => {
    expect(corteVentas([], '2027-03-01').anio).toBe('julio 2026 a junio 2027');
  });

  it('al llegar a la meta lo festeja', () => {
    const orders = ['07', '08', '09', '10', '11'].map((m) => order(`2026-${m}-02`, 45, 10000));
    expect(corteVentas(orders, TODAY)).toMatchObject({ faltan: 0, porMes: 0, pct: 100 });
    expect(ids(orders)).toContain('corte-logro');
  });
});

describe('promoción por puntos', () => {
  it('avisa si un pedido del mes pasó los 900 puntos', () => {
    expect(programas([order('2026-12-02', 35, 950)], TODAY).pedidosPromo).toEqual(['2026-12-02']);
    expect(ids([order('2026-12-02', 35, 950)])).toContain('promo-900');
    expect(ids([order('2026-11-02', 35, 950)])).not.toContain('promo-900');
  });
});

describe('bordes', () => {
  it('la racha cruza el cambio de año', () => {
    const orders = [order('2026-11-03'), order('2026-12-02'), order('2027-01-05')];
    expect(circuloRosa(orders, '2027-01-10')).toMatchObject({ racha: 3, enCirculo: true });
  });

  it('un cancelado en el medio corta la racha', () => {
    const orders = [
      order('2026-10-03'),
      order('2026-11-02', 40, 300, 'cancelado'),
      order('2026-12-01'),
    ];
    expect(circuloRosa(orders, TODAY).racha).toBe(1);
  });

  it('Estrella en los límites exactos de cada nivel', () => {
    expect(consultoraEstrella([order('2026-12-01', 35, 3599)], TODAY).nivel).toBeNull();
    expect(consultoraEstrella([order('2026-12-01', 35, 3600)], TODAY).nivel).toBe('Zafiro');
    expect(consultoraEstrella([order('2026-12-01', 35, 4799)], TODAY).nivel).toBe('Zafiro');
    expect(consultoraEstrella([order('2026-12-01', 35, 4800)], TODAY).nivel).toBe('Rubí');
  });

  it('el trimestre cierra el 31/12 y el 1/1 empieza otro', () => {
    const orders = [order('2026-12-31', 35, 4000)];
    expect(consultoraEstrella(orders, '2026-12-31')).toMatchObject({
      puntos: 4000,
      diasRestantes: 0,
    });
    expect(consultoraEstrella(orders, '2027-01-01')).toMatchObject({
      puntos: 0,
      trimestre: 'enero a marzo',
    });
  });

  it('en junio queda un solo mes; si no alcanza ni con el tope, lo dice', () => {
    const cerca = ['07', '08', '09', '10'].map((m) => order(`2026-${m}-02`, 45, 10000));
    expect(corteVentas(cerca, '2027-06-10')).toMatchObject({
      faltan: 10000,
      porMes: 10000,
      alcanzable: true,
    });
    expect(corteVentas([], '2027-06-10')).toMatchObject({ faltan: 50000, alcanzable: false });
  });

  it('avisa de pedidos de meses anteriores sin descuento anotado', () => {
    const orders = [order('2026-10-03'), order('2026-11-02', null), order('2026-12-01')];
    const aviso = programas(orders, TODAY).avisos.find((a) => a.id === 'anotar-descuento');
    expect(aviso?.texto).toContain('02/11/2026');
  });
});

describe('Círculo Rosa con el mes que anotó la consultora', () => {
  const base = { mes: 5, ref: '2026-12-01' };

  it('si cumple el mes de referencia, la racha es el mes anotado', () => {
    expect(circuloRosa([order('2026-12-03')], '2026-12-08', base).racha).toBe(5);
  });

  it('si en el mes de referencia todavía no pidió, tiene los meses anteriores', () => {
    const circulo = circuloRosa([], '2026-12-08', base);
    expect(circulo.racha).toBe(4);
    expect(circulo.cumplidoEsteMes).toBe(false);
  });

  it('en enero con pedido en enero y en diciembre suma uno más', () => {
    expect(circuloRosa([order('2026-12-03'), order('2027-01-05')], '2027-01-10', base).racha).toBe(
      6,
    );
  });

  it('si diciembre no tuvo pedido y enero sí, la racha vuelve a 1', () => {
    expect(circuloRosa([order('2027-01-05')], '2027-01-10', base).racha).toBe(1);
  });

  it('un pedido anterior a la referencia no suma dos veces', () => {
    const orders = [order('2026-10-03'), order('2026-11-03'), order('2026-12-03')];
    expect(circuloRosa(orders, '2026-12-08', base).racha).toBe(5);
  });

  it('mes 1 como base se comporta como sin base', () => {
    const orders = [order('2026-12-03')];
    expect(circuloRosa(orders, '2026-12-08', { mes: 1, ref: '2026-12-01' }).racha).toBe(1);
    expect(circuloRosa([], '2026-12-08', { mes: 1, ref: '2026-12-01' }).racha).toBe(0);
  });

  it('sin base o con null, cuenta como siempre', () => {
    const orders = [order('2026-11-03'), order('2026-12-03')];
    expect(circuloRosa(orders, '2026-12-08').racha).toBe(2);
    expect(circuloRosa(orders, '2026-12-08', null).racha).toBe(2);
  });

  it('el próximo premio sale del mes anotado y programas() guarda la base', () => {
    const resultado = programas([order('2026-12-03')], '2026-12-08', base);
    expect(resultado.circulo.proximoHito?.mes).toBe(6);
    expect(resultado.circuloBase).toEqual(base);
  });
});
