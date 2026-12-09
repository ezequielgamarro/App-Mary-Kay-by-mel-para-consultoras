import { render, screen } from '@testing-library/react-native';

import { AppNotice } from './AppNotice';

jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');

describe('AppNotice', () => {
  it('por defecto muestra el mensaje como aviso informativo', async () => {
    await render(<AppNotice message="Sin conexión" />);
    expect(screen.getByText('Sin conexión')).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toContain('MaterialIcons');
  });

  it('con tone="success" muestra el mensaje de confirmación con su ícono', async () => {
    await render(<AppNotice tone="success" message="Listo: guardado." />);
    expect(screen.getByText('Listo: guardado.')).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).toContain('MaterialIcons');
  });
});
