import { z } from 'zod';

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Ingresá un correo válido.' }));

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: 'Ingresá tu contraseña.' }),
});

/** Largo mínimo de la contraseña al crear la cuenta (lo muestra también la pantalla de registro). */
export const MIN_PASSWORD_LENGTH = 8;

export const signUpSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(1, { error: 'Ingresá tu nombre.' })
    .max(120, { error: 'El nombre es muy largo (máximo 120).' }),
  email: emailSchema,
  password: z.string().min(MIN_PASSWORD_LENGTH, {
    error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`,
  }),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;

/** Campo del formulario al que corresponde un error de validación. */
export type AuthField = 'nombre' | 'email' | 'password';

const AUTH_FIELDS: readonly AuthField[] = ['nombre', 'email', 'password'];

/** Primer error de validación con el campo al que pertenece (si es uno de los del formulario). */
export function firstIssue(error: z.ZodError): { message: string; field?: AuthField } {
  const issue = error.issues[0];
  const key = issue?.path[0];
  const field = AUTH_FIELDS.find((f) => f === key);
  return { message: issue?.message ?? 'Revisá los datos ingresados.', ...(field ? { field } : {}) };
}

/** Devuelve el primer mensaje de error de validación. */
export function firstError(error: z.ZodError): string {
  return firstIssue(error).message;
}

/** Traduce los errores de Supabase Auth a mensajes en español sin filtrar detalles internos. */
export function authErrorMessage(code: string | undefined): string {
  switch (code) {
    case 'invalid_credentials':
      return 'Correo o contraseña incorrectos.';
    case 'email_not_confirmed':
      return 'Confirmá tu correo desde el mensaje que te enviamos.';
    case 'user_already_exists':
    case 'email_exists':
      return 'Ya existe una cuenta con ese correo.';
    case 'weak_password':
      return 'La contraseña es muy débil. Probá con una más larga.';
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'Demasiados intentos. Esperá unos minutos y volvé a probar.';
    default:
      return 'No pudimos completar la acción. Revisá tu conexión y probá de nuevo.';
  }
}
