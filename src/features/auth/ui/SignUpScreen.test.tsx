import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { signUp, signInWithGoogle } from '@/core/auth/actions';

import { passwordLengthLabel, SignUpScreen } from './SignUpScreen';

jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('expo-router', () => ({ Link: ({ children }: { children: unknown }) => children }));
jest.mock('@/core/auth/actions', () => ({ signUp: jest.fn(), signInWithGoogle: jest.fn() }));

const mockedSignUp = jest.mocked(signUp);
const mockedGoogle = jest.mocked(signInWithGoogle);

beforeEach(() => jest.clearAllMocks());

async function fill(nombre: string, email: string, password: string) {
  await fireEvent.changeText(screen.getByLabelText('Nombre'), nombre);
  await fireEvent.changeText(screen.getByLabelText('Correo'), email);
  await fireEvent.changeText(screen.getByLabelText('Contraseña'), password);
}

describe('SignUpScreen', () => {
  it('crea la cuenta con los datos escritos', async () => {
    mockedSignUp.mockResolvedValue({ ok: true });
    await render(<SignUpScreen />);

    await fill('Ana', 'ana@correo.com', 'secreta123');
    await fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(mockedSignUp).toHaveBeenCalledWith({
      nombre: 'Ana',
      email: 'ana@correo.com',
      password: 'secreta123',
    });
  });

  it('avisa cuántos caracteres faltan y cuándo alcanza', async () => {
    await render(<SignUpScreen />);

    await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'abc');
    expect(screen.getByText('Faltan 5 caracteres')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'abcdefgh');
    expect(screen.getByText('Listo: tiene el largo necesario')).toBeTruthy();
  });

  it('pide confirmar el correo cuando el proyecto lo exige', async () => {
    mockedSignUp.mockResolvedValue({ ok: true, needsEmailConfirmation: true });
    await render(<SignUpScreen />);

    await fill('Ana', 'ana@correo.com', 'secreta123');
    await fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(
      await screen.findByText('Te enviamos un correo. Confirmalo y después ingresá con tu cuenta.'),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ir a ingresar' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Crear cuenta' })).toBeNull();
  });

  it('usa el singular cuando falta un solo carácter', () => {
    expect(passwordLengthLabel(7)).toBe('Falta 1 carácter');
    expect(passwordLengthLabel(0)).toBe('Faltan 8 caracteres');
  });

  it('muestra el error general en un aviso', async () => {
    mockedSignUp.mockResolvedValue({ ok: false, message: 'Ya existe una cuenta con ese correo.' });
    await render(<SignUpScreen />);

    await fill('Ana', 'ana@correo.com', 'secreta123');
    await fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('muestra el error del campo nombre', async () => {
    mockedSignUp.mockResolvedValue({ ok: false, message: 'Ingresá tu nombre.', field: 'nombre' });
    await render(<SignUpScreen />);

    await fill('', 'ana@correo.com', 'secreta123');
    await fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(await screen.findByText('Ingresá tu nombre.')).toBeTruthy();
  });

  it('muestra el botón de Google', async () => {
    await render(<SignUpScreen />);
    expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeTruthy();
  });

  it('cambia el texto y bloquea el botón mientras abre Google', async () => {
    let resolve: (value: { ok: false; message: string; cancelled: true }) => void = () => {};
    mockedGoogle.mockReturnValue(new Promise((r) => (resolve = r)));
    await render(<SignUpScreen />);

    // Sin await: la acción queda pendiente a propósito para ver el estado de carga.
    void fireEvent.press(screen.getByRole('button', { name: 'Continuar con Google' }));

    const button = await screen.findByRole('button', { name: 'Abriendo Google…' });
    expect(button.props.accessibilityState).toMatchObject({ disabled: true, busy: true });
    await act(async () => resolve({ ok: false, message: '', cancelled: true }));
  });

  it('muestra el error de Google', async () => {
    mockedGoogle.mockResolvedValue({
      ok: false,
      message: 'No pudimos ingresar con Google. Probá de nuevo.',
    });
    await render(<SignUpScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Continuar con Google' }));

    expect(await screen.findByText('No pudimos ingresar con Google. Probá de nuevo.')).toBeTruthy();
  });

  it('no muestra nada si cierra la ventana de Google', async () => {
    mockedGoogle.mockResolvedValue({ ok: false, message: '', cancelled: true });
    await render(<SignUpScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Continuar con Google' }));

    await waitFor(() => expect(mockedGoogle).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('bloquea el botón principal mientras abre Google', async () => {
    mockedGoogle.mockReturnValue(new Promise(() => {}));
    await render(<SignUpScreen />);

    void fireEvent.press(screen.getByRole('button', { name: 'Continuar con Google' }));

    const main = await screen.findByRole('button', { name: 'Crear cuenta' });
    expect(main.props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('quita el error de Google al escribir', async () => {
    mockedGoogle.mockResolvedValue({ ok: false, message: 'Falló Google.' });
    await render(<SignUpScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar con Google' }));
    expect(await screen.findByText('Falló Google.')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Correo'), 'a');

    expect(screen.queryByText('Falló Google.')).toBeNull();
  });
});
