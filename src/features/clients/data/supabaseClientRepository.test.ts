import { CLIENT_LIMIT_MESSAGE } from '@/features/plans/domain/plan';

import { supabaseClientRepository } from './supabaseClientRepository';

const mockSingle = jest.fn();
jest.mock('@/core/supabase/client', () => ({
  supabase: {
    from: () => ({ insert: () => ({ select: () => ({ single: mockSingle }) }) }),
  },
}));

const input = { nombre: 'Ana', telefono: null, cumpleanos: null, notas: null };

describe('supabaseClientRepository.create', () => {
  beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => undefined));
  afterEach(() => jest.restoreAllMocks());

  it('el tope del plan gratis devuelve el mensaje de siempre', async () => {
    mockSingle.mockResolvedValue({ data: null, error: { hint: 'LIMITE_CLIENTAS' } });
    const result = await supabaseClientRepository.create(input);
    expect(result).toEqual({ ok: false, message: CLIENT_LIMIT_MESSAGE });
  });

  it('otro error devuelve el mensaje genérico', async () => {
    mockSingle.mockResolvedValue({ data: null, error: { code: '500' } });
    const result = await supabaseClientRepository.create(input);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.message).not.toBe(CLIENT_LIMIT_MESSAGE);
  });
});
