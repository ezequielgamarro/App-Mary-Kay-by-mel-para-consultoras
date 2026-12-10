import { Linking } from 'react-native';

import { openWhatsapp, shareOnWhatsapp, toWhatsappNumber, whatsappUrl } from './whatsapp';

describe('toWhatsappNumber', () => {
  it.each([
    ['11 1234-5678', '5491112345678'],
    ['011 15 1234-5678', '5491112345678'],
    ['+54 9 351 555 1234', '5493515551234'],
    ['+54 351 555 1234', '5493515551234'],
    ['0351 15 555 1234', '5493515551234'],
    ['2944 15 12 3456', '5492944123456'],
    ['(011) 15-1234.5678', '5491112345678'],
  ])('normaliza %s', (input, expected) => {
    expect(toWhatsappNumber(input)).toBe(expected);
  });

  it('respeta números de otros países', () => {
    expect(toWhatsappNumber('+598 99 123 456')).toBe('59899123456');
  });

  it.each([null, '', '1234-5678', 'sin teléfono', '15 1234 5678', '1512345678'])(
    'devuelve null si está incompleto: %s',
    (input) => {
      expect(toWhatsappNumber(input)).toBeNull();
    },
  );
});

describe('whatsappUrl', () => {
  it('codifica el mensaje', () => {
    expect(whatsappUrl('5491112345678', 'Hola Ana, ¿cómo estás?')).toBe(
      'https://wa.me/5491112345678?text=Hola%20Ana%2C%20%C2%BFc%C3%B3mo%20est%C3%A1s%3F',
    );
  });
});

describe('openWhatsapp', () => {
  it('no abre nada si el teléfono está incompleto', async () => {
    const spy = jest.spyOn(Linking, 'openURL');
    const r = await openWhatsapp('1234', 'hola');
    expect(r.ok).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });

  it('abre el enlace con el mensaje', async () => {
    const spy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const r = await openWhatsapp('11 1234 5678', 'hola');
    expect(r).toEqual({ ok: true });
    expect(spy).toHaveBeenCalledWith('https://wa.me/5491112345678?text=hola');
  });
});

describe('shareOnWhatsapp', () => {
  it('abre WhatsApp con el mensaje y sin número, para elegir el contacto', async () => {
    const spy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const r = await shareOnWhatsapp('Hola Ana! ¿Cómo estás?');
    expect(r).toEqual({ ok: true });
    expect(spy).toHaveBeenCalledWith(
      'https://wa.me/?text=Hola%20Ana!%20%C2%BFC%C3%B3mo%20est%C3%A1s%3F',
    );
  });

  it('avisa si no se pudo abrir', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no hay app'));
    const r = await shareOnWhatsapp('hola');
    expect(r).toEqual({
      ok: false,
      message: 'No pudimos abrir WhatsApp. Revisá que esté instalado.',
    });
  });
});
