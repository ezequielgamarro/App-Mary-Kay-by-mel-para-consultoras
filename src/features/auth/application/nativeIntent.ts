/** El retorno de Google (`bellagestion://auth?code=...`) lo procesa la acción de ingreso, no el router: se lo manda a la raíz. */
export function redirectAuthCallback(path: string): string {
  const withoutScheme = path.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
  const clean = withoutScheme.replace(/^\/+/, '');
  return /^auth(?:[/?#]|$)/.test(clean) ? '/' : path;
}
