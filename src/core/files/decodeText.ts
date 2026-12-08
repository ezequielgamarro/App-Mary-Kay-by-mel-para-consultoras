/** Tabla de Windows-1252 para 0x80-0x9F (el resto coincide con Latin-1). 0xFFFD = sin asignar. */
const CP1252_HIGH = [
  0x20ac, 0xfffd, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039,
  0x0152, 0xfffd, 0x017d, 0xfffd, 0xfffd, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014,
  0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0xfffd, 0x017e, 0x0178,
];

const CHUNK = 4096;

function fromCodePoints(codes: number[]): string {
  let out = '';
  for (let i = 0; i < codes.length; i += CHUNK) {
    out += String.fromCodePoint(...codes.slice(i, i + CHUNK));
  }
  return out;
}

/** Decodifica bytes como Windows-1252 (lo que guarda Excel es-AR al elegir «CSV»). */
export function decodeWindows1252(bytes: Uint8Array): string {
  const codes: number[] = [];
  for (const byte of bytes) {
    codes.push(byte >= 0x80 && byte <= 0x9f ? CP1252_HIGH[byte - 0x80] : byte);
  }
  return fromCodePoints(codes);
}

/** Decodifica UTF-8 de forma estricta: devuelve null si hay secuencias inválidas. */
export function decodeUtf8Strict(bytes: Uint8Array): string | null {
  const codes: number[] = [];
  let i = 0;
  while (i < bytes.length) {
    const b = bytes[i];
    if (b < 0x80) {
      codes.push(b);
      i += 1;
      continue;
    }
    let need: number;
    let min: number;
    let cp: number;
    if (b >= 0xc2 && b <= 0xdf) {
      need = 1;
      min = 0x80;
      cp = b & 0x1f;
    } else if (b >= 0xe0 && b <= 0xef) {
      need = 2;
      min = 0x800;
      cp = b & 0x0f;
    } else if (b >= 0xf0 && b <= 0xf4) {
      need = 3;
      min = 0x10000;
      cp = b & 0x07;
    } else return null;
    for (let k = 1; k <= need; k++) {
      const next = bytes[i + k];
      if (next === undefined || (next & 0xc0) !== 0x80) return null;
      cp = (cp << 6) | (next & 0x3f);
    }
    if (cp < min || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) return null;
    codes.push(cp);
    i += need + 1;
  }
  return fromCodePoints(codes);
}

/** Texto de un archivo: UTF-8 (con o sin BOM) y, si no es válido, Windows-1252. */
export function decodeText(bytes: Uint8Array): string {
  const text = decodeUtf8Strict(bytes) ?? decodeWindows1252(bytes);
  return text.replace(/^\uFEFF/, '');
}
