export type OAuthCallback =
  { kind: 'code'; code: string } | { kind: 'error'; description: string } | { kind: 'missing' };

/** Lee los datos que Supabase devuelve al volver de Google: vuelve un código en la consulta (?), o un error en la consulta o el fragmento (#). */
export function parseOAuthCallback(url: string): OAuthCallback {
  const params = new URLSearchParams();
  const hashAt = url.indexOf('#');
  const beforeHash = hashAt === -1 ? url : url.slice(0, hashAt);
  const queryAt = beforeHash.indexOf('?');
  const query = queryAt === -1 ? '' : beforeHash.slice(queryAt + 1);
  const fragment = hashAt === -1 ? '' : url.slice(hashAt + 1);
  // El fragmento pisa a la consulta si repiten una clave.
  for (const source of [query, fragment]) {
    new URLSearchParams(source).forEach((value, key) => params.set(key, value));
  }

  const failure = params.get('error_description') ?? params.get('error');
  if (failure) return { kind: 'error', description: failure };

  const code = params.get('code');
  if (code) return { kind: 'code', code };
  return { kind: 'missing' };
}
