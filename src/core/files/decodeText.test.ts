import { decodeText, decodeUtf8Strict, decodeWindows1252 } from './decodeText';

const bytes = (...values: number[]) => new Uint8Array(values);
const ascii = (text: string) => [...text].map((c) => c.charCodeAt(0));

describe('decodeText', () => {
  it('lee UTF-8 con BOM y quita el BOM', () => {
    const utf8 = bytes(
      0xef,
      0xbb,
      0xbf, // BOM
      ...ascii('Crema '),
      0xc3,
      0x81,
      ...ascii('cida;Pesta'),
      0xc3,
      0xb1,
      ...ascii('as'),
    );
    expect(decodeText(utf8)).toBe('Crema Ácida;Pestañas');
  });

  it('cae a Windows-1252 con bytes ANSI de «Pestañas» y «Crema Ácida»', () => {
    const ansi = bytes(...ascii('Pesta'), 0xf1, ...ascii('as;Crema '), 0xc1, ...ascii('cida'));
    expect(decodeText(ansi)).toBe('Pestañas;Crema Ácida');
  });

  it('decodifica la tabla 0x80-0x9F de cp1252', () => {
    expect(decodeWindows1252(bytes(0x80, 0x93, 0x94, 0x96))).toBe('€“”–');
  });

  it('rechaza UTF-8 inválido (secuencia truncada, continuación suelta, sobrelarga, sustituto)', () => {
    expect(decodeUtf8Strict(bytes(0xc3))).toBeNull();
    expect(decodeUtf8Strict(bytes(0x80))).toBeNull();
    expect(decodeUtf8Strict(bytes(0xc0, 0x80))).toBeNull();
    expect(decodeUtf8Strict(bytes(0xed, 0xa0, 0x80))).toBeNull();
  });

  it('acepta caracteres de 3 y 4 bytes', () => {
    expect(decodeUtf8Strict(bytes(0xe2, 0x82, 0xac, 0xf0, 0x9f, 0x98, 0x80))).toBe('€😀');
  });
});
