import { renderHook } from '@testing-library/react-native';

import { useGoBack } from './useGoBack';

const mockRouter = { canGoBack: jest.fn(), back: jest.fn(), replace: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));

beforeEach(() => jest.clearAllMocks());

describe('useGoBack', () => {
  it('vuelve a la pantalla anterior si hay historial', async () => {
    mockRouter.canGoBack.mockReturnValue(true);
    (await renderHook(() => useGoBack())).result.current();
    expect(mockRouter.back).toHaveBeenCalled();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('sin historial va a Inicio', async () => {
    mockRouter.canGoBack.mockReturnValue(false);
    (await renderHook(() => useGoBack())).result.current();
    expect(mockRouter.replace).toHaveBeenCalledWith('/');
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it('respeta un destino alternativo', async () => {
    mockRouter.canGoBack.mockReturnValue(false);
    (await renderHook(() => useGoBack('/clientas'))).result.current();
    expect(mockRouter.replace).toHaveBeenCalledWith('/clientas');
  });
});
