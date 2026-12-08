import { signIn, signInWithGoogle, signUp } from './actions';

const mockSignIn = jest.fn();
const mockOAuth = jest.fn();
const mockSetSession = jest.fn();
const mockOpen = jest.fn();
const mockSignUp = jest.fn();

jest.mock('../supabase/client', () => ({
  supabase: {
    auth: {
      signInWithPassword: (...args: unknown[]) => mockSignIn(...args),
      signUp: (...args: unknown[]) => mockSignUp(...args),
      signInWithOAuth: (...args: unknown[]) => mockOAuth(...args),
      exchangeCodeForSession: (...args: unknown[]) => mockSetSession(...args),
      signOut: jest.fn(),
    },
  },
}));
jest.mock('expo-linking', () => ({ createURL: (path: string) => `bellagestion://${path}` }));
jest.mock('expo-web-browser', () => ({
  openAuthSessionAsync: (...args: unknown[]) => mockOpen(...args),
}));

beforeEach(() => jest.clearAllMocks());

describe('signIn', () => {
  it('no llama a Supabase si los datos son inválidos', async () => {
    const r = await signIn({ email: 'mal', password: 'x' });
    expect(r.ok).toBe(false);
    expect(mockSignIn).not.toHaveBeenCalled();
  });
  it('indica el campo del error de validación', async () => {
    expect(await signIn({ email: 'mal', password: 'x' })).toEqual({
      ok: false,
      message: 'Ingresá un correo válido.',
      field: 'email',
    });
    expect(await signIn({ email: 'a@b.co', password: '' })).toEqual({
      ok: false,
      message: 'Ingresá tu contraseña.',
      field: 'password',
    });
  });
  it('traduce credenciales incorrectas', async () => {
    mockSignIn.mockResolvedValue({ error: { code: 'invalid_credentials' } });
    const r = await signIn({ email: 'a@b.co', password: 'x' });
    expect(r).toEqual({ ok: false, message: 'Correo o contraseña incorrectos.' });
  });
  it('devuelve ok con credenciales válidas', async () => {
    mockSignIn.mockResolvedValue({ error: null });
    expect(await signIn({ email: 'A@b.co', password: 'x' })).toEqual({ ok: true });
    expect(mockSignIn).toHaveBeenCalledWith({ email: 'a@b.co', password: 'x' });
  });
});

describe('signUp', () => {
  const input = { nombre: 'Ana', email: 'a@b.co', password: '12345678' };
  it('envía el nombre en los metadatos', async () => {
    mockSignUp.mockResolvedValue({ data: { session: { access_token: 't' } }, error: null });
    const r = await signUp(input);
    expect(r).toEqual({ ok: true, needsEmailConfirmation: false });
    expect(mockSignUp).toHaveBeenCalledWith({
      email: 'a@b.co',
      password: '12345678',
      options: { data: { nombre: 'Ana' } },
    });
  });
  it('avisa que hay que confirmar el correo si no hay sesión', async () => {
    mockSignUp.mockResolvedValue({ data: { session: null }, error: null });
    expect(await signUp(input)).toEqual({ ok: true, needsEmailConfirmation: true });
  });
  it('rechaza contraseña corta sin llamar a Supabase', async () => {
    const r = await signUp({ ...input, password: '123' });
    expect(r).toMatchObject({ ok: false, field: 'password' });
    expect(mockSignUp).not.toHaveBeenCalled();
  });
});

describe('signInWithGoogle', () => {
  const url = 'https://proj.supabase.co/auth/v1/authorize?provider=google';
  const GENERIC = 'No pudimos ingresar con Google. Probá de nuevo.';

  beforeEach(() => {
    mockOAuth.mockResolvedValue({ data: { url }, error: null });
    mockSetSession.mockResolvedValue({ error: null });
  });

  it('abre Google y canjea el código del retorno por la sesión', async () => {
    mockOpen.mockResolvedValue({ type: 'success', url: 'bellagestion://auth?code=c1' });
    expect(await signInWithGoogle()).toEqual({ ok: true });
    expect(mockOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'bellagestion://auth', skipBrowserRedirect: true },
    });
    expect(mockOpen).toHaveBeenCalledWith(url, 'bellagestion://auth');
    expect(mockSetSession).toHaveBeenCalledWith('c1');
  });
  it.each(['cancel', 'dismiss', 'locked'])(
    'si el resultado es %s, devuelve cancelado',
    async (type) => {
      mockOpen.mockResolvedValue({ type });
      expect(await signInWithGoogle()).toEqual({ ok: false, message: '', cancelled: true });
      expect(mockSetSession).not.toHaveBeenCalled();
    },
  );
  it('traduce un error de Supabase o una URL ausente', async () => {
    mockOAuth.mockResolvedValue({ data: { url: null }, error: { message: 'x' } });
    expect(await signInWithGoogle()).toEqual({ ok: false, message: GENERIC });
    mockOAuth.mockResolvedValue({ data: { url: null }, error: null });
    expect(await signInWithGoogle()).toEqual({ ok: false, message: GENERIC });
    expect(mockOpen).not.toHaveBeenCalled();
  });
  it('falla si el retorno trae error o no trae código', async () => {
    mockOpen.mockResolvedValue({ type: 'success', url: 'bellagestion://auth?error=denied' });
    expect(await signInWithGoogle()).toEqual({ ok: false, message: GENERIC });
    mockOpen.mockResolvedValue({ type: 'success', url: 'bellagestion://auth' });
    expect(await signInWithGoogle()).toEqual({ ok: false, message: GENERIC });
    expect(mockSetSession).not.toHaveBeenCalled();
  });
  it('rechaza un retorno a otra dirección', async () => {
    mockOpen.mockResolvedValue({ type: 'success', url: 'https://malo.example/auth?code=c1' });
    expect(await signInWithGoogle()).toEqual({ ok: false, message: GENERIC });
    expect(mockSetSession).not.toHaveBeenCalled();
  });
  it('falla si no se puede canjear el código o el navegador revienta', async () => {
    mockOpen.mockResolvedValue({ type: 'success', url: 'bellagestion://auth?code=c1' });
    mockSetSession.mockResolvedValue({ error: { message: 'x' } });
    expect(await signInWithGoogle()).toEqual({ ok: false, message: GENERIC });
    mockOpen.mockRejectedValue(new Error('boom'));
    expect(await signInWithGoogle()).toEqual({ ok: false, message: GENERIC });
  });
});
