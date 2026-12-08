import { parseOAuthCallback } from './oauthUrl';

describe('parseOAuthCallback', () => {
  it('lee el código de la consulta', () => {
    expect(parseOAuthCallback('bellagestion://auth?code=abc123')).toEqual({
      kind: 'code',
      code: 'abc123',
    });
  });
  it('lee el código si viene en el fragmento', () => {
    expect(parseOAuthCallback('bellagestion://auth#code=abc123')).toEqual({
      kind: 'code',
      code: 'abc123',
    });
  });
  it('detecta el error devuelto, con o sin descripción', () => {
    expect(
      parseOAuthCallback('bellagestion://auth#error=access_denied&error_description=Denegado'),
    ).toEqual({ kind: 'error', description: 'Denegado' });
    expect(parseOAuthCallback('bellagestion://auth?error=access_denied')).toEqual({
      kind: 'error',
      description: 'access_denied',
    });
  });
  it('avisa cuando falta el código', () => {
    expect(parseOAuthCallback('bellagestion://auth')).toEqual({ kind: 'missing' });
    expect(parseOAuthCallback('bellagestion://auth?state=x')).toEqual({ kind: 'missing' });
  });
});
