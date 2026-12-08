import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { signIn, signInWithGoogle } from '@/core/auth/actions';

import { LoginScreen } from './LoginScreen';

jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('expo-router', () => ({ Link: ({ children }: { children: unknown }) => children }));
jest.mock('@/core/auth/actions', () => ({ signIn: jest.fn(), signInWithGoogle: jest.fn() }));

const mockedSignIn = jest.mocked(signIn);
const mockedGoogle = jest.mocked(signInWithGoogle);

beforeEach(() => jest.clearAllMocks());

async function fillAndSubmit(email: string, password: string) {
  await fireEvent.changeText(screen.getByLabelText('Correo'), email);
  await fireEvent.changeText(screen.getByLabelText('Contraseña'), password);
  await fireEvent.press(screen.getByRole('button', { name: 'Ingresar' }));
}

describe('LoginScreen', () => {
  it('ingresa con el correo y la contraseña escritos', async () => {
    mockedSignIn.mockResolvedValue({ ok: true });
    await render(<LoginScreen />);

    await fillAndSubmit('ana@correo.com', 'secreta123');

    expect(mockedSignIn).toHaveBeenCalledWith({ email: 'ana@correo.com', password: 'secreta123' });
  });

  it('muestra el error de un campo debajo de ese campo', async () => {
    mockedSignIn.mockResolvedValue({
      ok: false,
      message: 'Ingresá un correo válido.',
      field: 'email',
    });
    await render(<LoginScreen />);

    await fillAndSubmit('ana', 'x');

    expect(await screen.findByText('Ingresá un correo válido.')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('muestra un error general en un aviso', async () => {
    mockedSignIn.mockResolvedValue({ ok: false, message: 'Correo o contraseña incorrectos.' });
    await render(<LoginScreen />);

    await fillAndSubmit('ana@correo.com', 'mala');

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText('Correo o contraseña incorrectos.')).toBeTruthy();
  });

  it('bloquea el botón mientras está ingresando', async () => {
    let resolve: (value: { ok: true }) => void = () => {};
    mockedSignIn.mockReturnValue(new Promise((r) => (resolve = r)));
    await render(<LoginScreen />);

    await fireEvent.changeText(screen.getByLabelText('Correo'), 'ana@correo.com');
    await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'secreta123');
    // Sin await: la acción queda pendiente a propósito para ver el estado de carga.
    void fireEvent.press(screen.getByRole('button', { name: 'Ingresar' }));

    const busyButton = await screen.findByRole('button', { name: 'Ingresando…' });
    expect(busyButton.props.accessibilityState).toMatchObject({ disabled: true, busy: true });
    resolve({ ok: true });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ingresar' })).toBeTruthy());
    expect(mockedSignIn).toHaveBeenCalledTimes(1);
  });

  it('deja ver la contraseña', async () => {
    await render(<LoginScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar contraseña' }));

    expect(screen.getByLabelText('Contraseña').props.secureTextEntry).toBe(false);
  });

  it('muestra el botón de Google', async () => {
    await render(<LoginScreen />);
    expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeTruthy();
  });

  it('cambia el texto y bloquea el botón mientras abre Google', async () => {
    let resolve: (value: { ok: false; message: string; cancelled: true }) => void = () => {};
    mockedGoogle.mockReturnValue(new Promise((r) => (resolve = r)));
    await render(<LoginScreen />);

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
    await render(<LoginScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Continuar con Google' }));

    expect(await screen.findByText('No pudimos ingresar con Google. Probá de nuevo.')).toBeTruthy();
  });

  it('no muestra nada si cierra la ventana de Google', async () => {
    mockedGoogle.mockResolvedValue({ ok: false, message: '', cancelled: true });
    await render(<LoginScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Continuar con Google' }));

    await waitFor(() => expect(mockedGoogle).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('bloquea el botón principal mientras abre Google', async () => {
    mockedGoogle.mockReturnValue(new Promise(() => {}));
    await render(<LoginScreen />);

    void fireEvent.press(screen.getByRole('button', { name: 'Continuar con Google' }));

    const main = await screen.findByRole('button', { name: 'Ingresar' });
    expect(main.props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('quita el error de Google al escribir', async () => {
    mockedGoogle.mockResolvedValue({ ok: false, message: 'Falló Google.' });
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar con Google' }));
    expect(await screen.findByText('Falló Google.')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Correo'), 'a');

    expect(screen.queryByText('Falló Google.')).toBeNull();
  });
});
