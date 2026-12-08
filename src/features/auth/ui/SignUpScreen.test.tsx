import { fireEvent, render, screen } from '@testing-library/react-native';

import { signUp } from '@/core/auth/actions';

import { passwordLengthLabel, SignUpScreen } from './SignUpScreen';

jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('expo-router', () => ({ Link: ({ children }: { children: unknown }) => children }));
jest.mock('@/core/auth/actions', () => ({ signUp: jest.fn() }));

const mockedSignUp = jest.mocked(signUp);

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
});
