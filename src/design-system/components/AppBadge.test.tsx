import { render, screen } from '@testing-library/react-native';

import { AppBadge, type BadgeTone } from './AppBadge';

describe('AppBadge', () => {
  it('muestra el texto del estado', async () => {
    await render(<AppBadge label="Stock bajo" tone="warning" />);

    expect(screen.getByText('Stock bajo')).toBeTruthy();
  });

  it.each<BadgeTone>(['neutral', 'primary', 'info', 'success', 'warning', 'error'])(
    'se dibuja con el tono %s',
    async (tone) => {
      await render(<AppBadge label="Estado" tone={tone} />);

      expect(screen.getByText('Estado')).toBeTruthy();
    },
  );

  it('sin tono usa el neutral', async () => {
    await render(<AppBadge label="Nueva" />);

    expect(screen.getByText('Nueva')).toBeTruthy();
  });
});
