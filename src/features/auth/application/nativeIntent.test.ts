import { redirectAuthCallback } from './nativeIntent';

describe('redirectAuthCallback', () => {
  it.each([
    '/auth',
    'auth',
    '/auth?code=abc',
    'bellagestion://auth?code=abc',
    'exp://10.0.0.2:8081/--/auth#x'.replace('exp://10.0.0.2:8081/--/', '/'),
  ])('manda %s a la raíz', (path) => expect(redirectAuthCallback(path)).toBe('/'));
  it.each(['/clientas', '/authors', '/ventas/auth'])('deja %s igual', (path) =>
    expect(redirectAuthCallback(path)).toBe(path),
  );
});
