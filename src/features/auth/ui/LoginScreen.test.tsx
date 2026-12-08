import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { signIn } from '@/core/auth/actions';

import { LoginScreen } from './LoginScreen';

jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('expo-router', () => ({ Link: ({ children }: { children: unknown }) => children }));
jest.mock('@/core/auth/actions', () => ({ signIn: jest.fn() }));

const mockedSignIn = jest.mocked(signIn);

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
});
