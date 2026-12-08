import { answer, normalize, PREGUNTAS_INICIALES, SALUDO } from './assistant';
import { MANUAL_FAQ, MANUAL_SECTIONS } from './manualContent';

const seccion = (q: string) => answer(q).seccionId;

describe('normalize', () => {
  it('saca tildes, signos y mayúsculas', () => {
    expect(normalize('¿Qué es el CÍRCULO Rosa?')).toBe('que es el circulo rosa');
  });
});

describe('answer', () => {
  it.each([
    ['que es el circulo rosa', 'circulo-rosa'],
    ['Qué premios da el círculo?', 'circulo-rosa'],
    ['si no pido un mes pierdo la racha?', 'circulo-rosa'],
    ['cuanto descuento me dan', 'descuentos'],
    ['cual es el minimo para el 35', 'descuentos'],
    ['cuanto sale el envio por andreani', 'costos'],
    ['por que me cobran percepcion si soy monotributo', 'costos'],
    ['como llego a zafiro', 'consultora-estrella'],
    ['cuantos puntos por mes necesito para estrella', 'consultora-estrella'],
    ['que necesito para la corte del seminario', 'corte-ventas'],
    ['mi pedido llego a 900 puntos', 'promociones'],
    ['que es silver y gold', 'circulo-rosa'],
    ['cuanto puedo ganar', 'ganancias'],
    ['que significa VER10 en el remito', 'documentos'],
    ['me olvide de anotar el descuento', 'como-usar'],
  ])('«%s» → %s', (pregunta, esperada) => {
    expect(seccion(pregunta)).toBe(esperada);
  });

  it('cada pregunta frecuente se responde a sí misma', () => {
    for (const faq of MANUAL_FAQ) {
      expect(answer(faq.pregunta).texto).toBe(faq.respuesta);
    }
  });

  it('si no sabe, lo dice y ofrece preguntas en vez de inventar', () => {
    const result = answer('cual es la capital de francia');
    expect(result.seccionId).toBeNull();
    expect(result.texto).toContain('no la sé');
    expect(result.sugerencias).toEqual(PREGUNTAS_INICIALES);
  });

  it('saluda y agradece', () => {
    expect(answer('Hola!').texto).toBe(SALUDO);
    expect(answer('gracias!!').texto).toContain('De nada');
  });

  it('un texto vacío no rompe', () => {
    expect(answer('   ').seccionId).toBeNull();
  });

  it('sugiere preguntas relacionadas distintas de la respondida', () => {
    const result = answer('premios del circulo rosa');
    expect(result.sugerencias).not.toContain('¿Qué premios da el Círculo Rosa?');
    expect(result.sugerencias.length).toBeLessThanOrEqual(3);
  });
});

describe('contenido del Manual', () => {
  it('cada pregunta apunta a una sección que existe', () => {
    const ids = new Set(MANUAL_SECTIONS.map((s) => s.id));
    for (const faq of MANUAL_FAQ) expect(ids.has(faq.seccionId)).toBe(true);
  });

  it('las preguntas iniciales tienen respuesta', () => {
    for (const q of PREGUNTAS_INICIALES) expect(answer(q).seccionId).not.toBeNull();
  });
});

describe('preguntas fuera de tema', () => {
  it.each([
    '¿cómo cambio la contraseña de la app?',
    'mi pedido no llegó',
    'cuánto cuesta un auto',
    'dónde queda la oficina',
  ])('«%s» → no sabe', (pregunta) => {
    expect(answer(pregunta).seccionId).toBeNull();
  });

  it('«gracias» con una duda adentro responde la duda', () => {
    expect(answer('gracias, que descuento me dan?').seccionId).toBe('descuentos');
  });

  it('los números del Manual coinciden con las reglas que usa la app', () => {
    const texto = MANUAL_SECTIONS.flatMap((s) => s.bloques).join(' ');
    for (const n of [
      '3.600',
      '4.800',
      '6.000',
      '7.200',
      '50.000',
      '10.000',
      '215.000',
      '370.000',
      '760.000',
    ]) {
      expect(texto).toContain(n);
    }
  });
});
