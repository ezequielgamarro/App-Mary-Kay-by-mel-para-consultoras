import { normalizeSearch } from '@/core/text/normalizeSearch';

import { productFormSchema, type ProductFields } from './product';

export const MAX_IMPORT_ROWS = 1000;

export type CsvRowError = { row: number; message: string };
export type CsvProductRow = { row: number; fields: ProductFields };

export type ProductCsvResult = {
  rows: CsvProductRow[];
  errors: CsvRowError[];
  /** Error que impide leer el archivo entero (sin encabezados, demasiadas filas…). */
  fatal: string | null;
};

export type CsvDelimiter = ';' | ',' | '	';

/**
 * Elige «;», tab o «,» según cuál aparece más en la primera línea (fuera de comillas).
 * Excel es-AR usa «;»; si hay empate gana «;», luego tab.
 */
export function detectDelimiter(text: string): CsvDelimiter {
  let inQuotes = false;
  const counts: Record<CsvDelimiter, number> = { ';': 0, '\t': 0, ',': 0 };
  for (const char of text) {
    if (char === '"') inQuotes = !inQuotes;
    else if (!inQuotes) {
      if (char === '\n' || char === '\r') break;
      if (char === ';' || char === '\t' || char === ',') counts[char]++;
    }
  }
  const order: CsvDelimiter[] = [';', '\t', ','];
  const best = order.reduce((top, d) => (counts[d] > counts[top] ? d : top), ';' as CsvDelimiter);
  return counts[best] > 0 ? best : ',';
}

export type CsvRecords = {
  records: string[][];
  /** Fila (1 = encabezado) donde se abrió una comilla que nunca se cerró; null si todo cierra. */
  unclosedQuoteRow: number | null;
};

/** Parser CSV mínimo: comillas dobles con «""» de escape, saltos CRLF/LF y BOM UTF-8. */
export function parseCsvRecords(input: string, delimiter: string): CsvRecords {
  const text = input.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let record: string[] = [];
  let field = '';
  let inQuotes = false;
  let quoteRow = 0;

  const endField = () => {
    record.push(field);
    field = '';
  };
  const endRecord = () => {
    endField();
    records.push(record);
    record = [];
  };

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += char;
    } else if (char === '"') {
      inQuotes = true;
      quoteRow = records.length + 1;
    } else if (char === delimiter) endField();
    else if (char === '\r') {
      if (text[i + 1] === '\n') i++;
      endRecord();
    } else if (char === '\n') endRecord();
    else field += char;
  }
  if (field !== '' || record.length > 0) endRecord();
  return { records, unclosedQuoteRow: inQuotes ? quoteRow : null };
}

type Column = 'nombre' | 'codigo' | 'costoCentavos' | 'precioCentavos' | 'stock' | 'stockMinimo';

/** Encabezados aceptados (ya normalizados: sin tildes, minúsculas, sin signos). */
const HEADER_ALIASES: Record<string, Column> = {
  nombre: 'nombre',
  producto: 'nombre',
  descripcion: 'nombre',
  codigo: 'codigo',
  sku: 'codigo',
  costo: 'costoCentavos',
  'precio costo': 'costoCentavos',
  'precio de costo': 'costoCentavos',
  precio: 'precioCentavos',
  'precio venta': 'precioCentavos',
  'precio de venta': 'precioCentavos',
  stock: 'stock',
  cantidad: 'stock',
  existencias: 'stock',
  'stock minimo': 'stockMinimo',
  minimo: 'stockMinimo',
};

function headerKey(header: string): string {
  return normalizeSearch(header)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Lee un CSV de productos. Cada fila se valida con `productFormSchema` (la misma regla del
 * formulario); las inválidas se devuelven con su número de fila (el encabezado es la fila 1).
 */
export function parseProductsCsv(text: string): ProductCsvResult {
  const fail = (fatal: string): ProductCsvResult => ({ rows: [], errors: [], fatal });
  const { records, unclosedQuoteRow } = parseCsvRecords(
    text,
    detectDelimiter(text.replace(/^\uFEFF/, '')),
  );
  if (unclosedQuoteRow !== null) {
    return fail(
      `Hay una comilla sin cerrar en la fila ${unclosedQuoteRow}. Revisá esa fila y volvé a guardar el archivo.`,
    );
  }
  if (records.length === 0) return fail('El archivo está vacío.');

  const columns = new Map<number, Column>();
  records[0].forEach((header, index) => {
    const column = HEADER_ALIASES[headerKey(header)];
    if (column && ![...columns.values()].includes(column)) columns.set(index, column);
  });
  if (![...columns.values()].includes('nombre')) {
    return fail('No encontramos la columna «Nombre» en la primera fila del archivo.');
  }

  const dataRecords = records
    .slice(1)
    .map((record, i) => ({ record, row: i + 2 }))
    .filter(({ record }) => record.some((cell) => cell.trim() !== ''));
  if (dataRecords.length === 0) return fail('El archivo no tiene productos para importar.');
  if (dataRecords.length > MAX_IMPORT_ROWS) {
    return fail(
      `El archivo tiene ${dataRecords.length} filas y el máximo es ${MAX_IMPORT_ROWS}. Dividilo en partes.`,
    );
  }

  const rows: CsvProductRow[] = [];
  const errors: CsvRowError[] = [];
  for (const { record, row } of dataRecords) {
    const raw = {
      nombre: '',
      codigo: '',
      costoCentavos: '',
      precioCentavos: '',
      stock: '',
      stockMinimo: '',
    };
    columns.forEach((column, index) => {
      raw[column] = record[index] ?? '';
    });
    const parsed = productFormSchema.safeParse(raw);
    if (parsed.success) rows.push({ row, fields: parsed.data });
    else errors.push({ row, message: parsed.error.issues[0]?.message ?? 'Fila inválida.' });
  }
  return { rows, errors, fatal: null };
}

export type DuplicateSplit = { toImport: CsvProductRow[]; duplicates: CsvProductRow[] };

type Existing = { nombre: string; codigo: string | null };

/**
 * Separa las filas repetidas: mismo nombre normalizado (o mismo código) que un producto ya
 * cargado o que una fila anterior del mismo archivo.
 */
export function splitDuplicates(rows: CsvProductRow[], existing: Existing[]): DuplicateSplit {
  const names = new Set(existing.map((p) => normalizeSearch(p.nombre)));
  const codes = new Set(existing.flatMap((p) => (p.codigo ? [normalizeSearch(p.codigo)] : [])));
  const toImport: CsvProductRow[] = [];
  const duplicates: CsvProductRow[] = [];
  for (const item of rows) {
    const name = normalizeSearch(item.fields.nombre);
    const code = item.fields.codigo ? normalizeSearch(item.fields.codigo) : null;
    if (names.has(name) || (code !== null && codes.has(code))) {
      duplicates.push(item);
      continue;
    }
    names.add(name);
    if (code !== null) codes.add(code);
    toImport.push(item);
  }
  return { toImport, duplicates };
}
