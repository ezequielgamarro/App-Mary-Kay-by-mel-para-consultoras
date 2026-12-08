import { fetchAllPages } from './fetchAllPages';

describe('fetchAllPages', () => {
  it('sigue pidiendo páginas hasta recibir una incompleta', async () => {
    const full = Array.from({ length: 1000 }, (_, i) => i);
    const fetchPage = jest
      .fn()
      .mockResolvedValueOnce({ data: full, error: null })
      .mockResolvedValueOnce({ data: [1000, 1001], error: null });
    const result = await fetchAllPages<number>(fetchPage);
    expect(fetchPage).toHaveBeenNthCalledWith(1, 0, 999);
    expect(fetchPage).toHaveBeenNthCalledWith(2, 1000, 1999);
    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(result.rows).toHaveLength(1002);
  });

  it('con una sola página incompleta no pide más', async () => {
    const fetchPage = jest.fn().mockResolvedValue({ data: [1], error: null });
    await fetchAllPages<number>(fetchPage);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it('devuelve el error si una página falla', async () => {
    const fetchPage = jest.fn().mockResolvedValue({ data: null, error: { code: 'x' } });
    expect(await fetchAllPages<number>(fetchPage)).toEqual({ rows: null, error: { code: 'x' } });
  });
});
