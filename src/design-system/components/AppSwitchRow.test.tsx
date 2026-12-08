import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppSwitchRow } from './AppSwitchRow';

describe('AppSwitchRow', () => {
  it('es un interruptor con su estado y su descripción', async () => {
    await render(
      <AppSwitchRow title="Avisos" description="Un resumen diario" value onChange={jest.fn()} />,
    );

    const row = screen.getByRole('switch', { name: 'Avisos' });
    expect(row.props.accessibilityState).toMatchObject({ checked: true, disabled: false });
    expect(row.props.accessibilityHint).toBe('Un resumen diario');
    expect(screen.getByText('Un resumen diario')).toBeTruthy();
  });

  it('al tocarlo llama a onChange con el valor contrario', async () => {
    const onChange = jest.fn();
    await render(<AppSwitchRow title="Avisos" value={false} onChange={onChange} />);

    await fireEvent.press(screen.getByRole('switch', { name: 'Avisos' }));

    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('usa accessibilityLabel en lugar del título si se lo dan', async () => {
    await render(
      <AppSwitchRow
        title="Compartir"
        accessibilityLabel="Compartir mis clientas"
        value={false}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByRole('switch', { name: 'Compartir mis clientas' })).toBeTruthy();
  });

  it('no responde si está deshabilitado', async () => {
    const onChange = jest.fn();
    await render(<AppSwitchRow title="Avisos" value={false} onChange={onChange} disabled />);

    await fireEvent.press(screen.getByRole('switch', { name: 'Avisos' }));

    expect(onChange).not.toHaveBeenCalled();
  });

  it('mientras está ocupado se bloquea y lo informa', async () => {
    const onChange = jest.fn();
    await render(<AppSwitchRow title="Avisos" value={false} onChange={onChange} busy />);

    const row = screen.getByRole('switch', { name: 'Avisos' });
    await fireEvent.press(row);

    expect(onChange).not.toHaveBeenCalled();
    expect(row.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
  });
});
