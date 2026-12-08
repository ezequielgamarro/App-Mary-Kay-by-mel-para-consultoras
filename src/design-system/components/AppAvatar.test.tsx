import { render, screen } from '@testing-library/react-native';

import { AppAvatar, initials } from './AppAvatar';

jest.mock('expo-image', () => ({ Image: 'Image' }));

describe('initials', () => {
  it('toma la inicial de las dos primeras palabras, en mayúscula', () => {
    expect(initials('ana lópez')).toBe('AL');
  });

  it('con tres palabras usa solo dos', () => {
    expect(initials('María del Carmen')).toBe('MD');
  });

  it('con una palabra devuelve una letra', () => {
    expect(initials('Sofi')).toBe('S');
  });

  it('ignora espacios de más', () => {
    expect(initials('  ana   perez  ')).toBe('AP');
  });

  it('con un nombre vacío devuelve vacío', () => {
    expect(initials('   ')).toBe('');
  });
});

describe('AppAvatar', () => {
  it('sin foto muestra las iniciales', async () => {
    await render(<AppAvatar name="Ana López" />);

    expect(screen.getByText('AL', { includeHiddenElements: true })).toBeTruthy();
  });

  it('con foto no muestra las iniciales', async () => {
    await render(<AppAvatar name="Ana López" imageUri="file:///foto.jpg" />);

    expect(screen.queryByText('AL', { includeHiddenElements: true })).toBeNull();
  });
});
