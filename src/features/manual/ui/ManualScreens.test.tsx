import { fireEvent, render, screen } from '@testing-library/react-native';

import { AssistantScreen } from './AssistantScreen';
import { ManualScreen } from './ManualScreen';
import { ManualSectionScreen } from './ManualSectionScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/core/navigation/useGoBack', () => ({ useGoBack: () => jest.fn() }));

beforeEach(() => mockPush.mockClear());

describe('ManualScreen', () => {
  it('lista los temas y abre el chat con Bella', async () => {
    await render(<ManualScreen />);

    await fireEvent.press(screen.getByLabelText('Círculo Rosa'));
    expect(mockPush).toHaveBeenCalledWith('/manual/circulo-rosa');
    await fireEvent.press(screen.getByRole('button', { name: /^Preguntale a Bella/ }));
    expect(mockPush).toHaveBeenCalledWith('/manual/asistente');
  });
});

describe('ManualSectionScreen', () => {
  it('muestra el tema con sus viñetas', async () => {
    await render(<ManualSectionScreen id="consultora-estrella" />);

    expect(screen.getByText('Zafiro: de 3.600 a 4.799 puntos.')).toBeTruthy();
  });

  it('un tema que no existe avisa', async () => {
    await render(<ManualSectionScreen id="nada" />);

    expect(screen.getByText('No encontramos este tema')).toBeTruthy();
  });
});

describe('AssistantScreen', () => {
  it('saluda, responde lo que se escribe y enlaza al tema del Manual', async () => {
    await render(<AssistantScreen />);
    expect(screen.getByText(/Soy Bella/)).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Tu pregunta'), 'cuanto sale el envio?');
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar pregunta' }));

    expect(screen.getByText('cuanto sale el envio?')).toBeTruthy();
    expect(screen.getByText(/Urbano \$15\.500/)).toBeTruthy();
    await fireEvent.press(
      screen.getByRole('link', { name: 'Leer más en el Manual: Envío y percepción' }),
    );
    expect(mockPush).toHaveBeenCalledWith('/manual/costos');
  });

  it('las preguntas sugeridas se mandan con un toque', async () => {
    await render(<AssistantScreen />);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Preguntar: ¿Qué es el Círculo Rosa?' }),
    );

    expect(screen.getByText(/Es el programa de constancia/)).toBeTruthy();
  });

  it('no manda una pregunta vacía', async () => {
    await render(<AssistantScreen />);

    const send = screen.getByRole('button', { name: 'Enviar pregunta' });
    expect(send.props.accessibilityState).toMatchObject({ disabled: true });
  });
});
