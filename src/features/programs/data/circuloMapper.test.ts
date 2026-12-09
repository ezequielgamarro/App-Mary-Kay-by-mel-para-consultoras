import { GENERIC_ERROR, circuloErrorMessage, toCirculoBase } from './circuloMapper';

describe('toCirculoBase', () => {
  it('convierte lo que anotó la consultora', () => {
    expect(toCirculoBase({ circulo_rosa_mes: 5, circulo_rosa_ref: '2026-12-01' })).toEqual({
      mes: 5,
      ref: '2026-12-01',
    });
  });
  it('sin nada anotado (o sin perfil) es null', () => {
    expect(toCirculoBase({ circulo_rosa_mes: null, circulo_rosa_ref: null })).toBeNull();
    expect(toCirculoBase(null)).toBeNull();
  });
});

describe('circuloErrorMessage', () => {
  it('muestra el texto de la base para BR001 y oculta lo técnico', () => {
    expect(circuloErrorMessage({ code: 'BR001', message: 'El mes tiene que ser 1 o más.' })).toBe(
      'El mes tiene que ser 1 o más.',
    );
    expect(circuloErrorMessage({ code: '42501', message: 'permission denied' })).toBe(
      GENERIC_ERROR,
    );
    expect(circuloErrorMessage({})).toBe(GENERIC_ERROR);
  });
});
