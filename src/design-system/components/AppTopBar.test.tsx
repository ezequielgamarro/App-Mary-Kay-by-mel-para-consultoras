import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppTopBar } from './AppTopBar';

jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');

describe('AppTopBar', () => {
  it('muestra el título', async () => {
    await render(<AppTopBar title="Clientas" />);
    expect(screen.getByText('Clientas')).toBeTruthy();
  });

  it('sin onBack no muestra el botón Volver', async () => {
    await render(<AppTopBar title="Clientas" />);
    expect(screen.queryByLabelText('Volver')).toBeNull();
  });

  it('con onBack muestra el botón Volver y lo llama al tocarlo', async () => {
    const onBack = jest.fn();
    await render(<AppTopBar title="Clientas" onBack={onBack} />);

    await fireEvent.press(screen.getByLabelText('Volver'));

    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
