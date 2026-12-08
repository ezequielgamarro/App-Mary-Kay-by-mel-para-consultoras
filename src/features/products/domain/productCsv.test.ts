import { MAX_IMPORT_ROWS, parseProductsCsv, splitDuplicates } from './productCsv';

describe('parseProductsCsv', () => {
  it('lee separador «;» con importes es-AR, CRLF y BOM', () => {
    const text =
      '\uFEFFProducto;Costo;Precio venta;Cantidad;Stock mínimo;SKU\r\nCrema;$ 1.234,50;3.000;10;2;CM-1\r\n';
    const r = parseProductsCsv(text);
    expect(r.fatal).toBeNull();
    expect(r.errors).toEqual([]);
    expect(r.rows).toEqual([
      {
        row: 2,
        fields: {
          nombre: 'Crema',
          codigo: 'CM-1',
          costoCentavos: 123450,
          precioCentavos: 300000,
          stock: 10,
          stockMinimo: 2,
        },
      },
    ]);
  });

  it('lee separador «,», importes con punto decimal y encabezados sin tildes', () => {
    const r = parseProductsCsv('NOMBRE,Costo,PRECIO,Minimo\nLabial,1234.5,2000,1\n');
    expect(r.rows[0].fields).toMatchObject({
      nombre: 'Labial',
      costoCentavos: 123450,
      precioCentavos: 200000,
      stock: 0,
      stockMinimo: 1,
    });
  });

  it('respeta comillas, separadores y comillas escapadas dentro del campo', () => {
    const r = parseProductsCsv('nombre;stock\n"Crema ""Rosa""; 50ml";4\n');
    expect(r.rows[0].fields.nombre).toBe('Crema "Rosa"; 50ml');
    expect(r.rows[0].fields.stock).toBe(4);
  });

  it('informa errores por fila sin frenar las válidas, y salta filas vacías', () => {
    const r = parseProductsCsv('nombre;precio;stock\nA;100;1\n;100;1\n\nB;abc;1\nC;100;2,5\n');
    expect(r.rows.map((x) => x.row)).toEqual([2]);
    expect(r.errors.map((e) => e.row)).toEqual([3, 5, 6]);
    expect(r.errors[0].message).toMatch(/nombre/i);
    expect(r.errors[1].message).toMatch(/Precio de venta/);
  });

  it('falla sin columna nombre, vacío, sin filas o con más de 1000', () => {
    expect(parseProductsCsv('costo;precio\n1;2').fatal).toMatch(/Nombre/);
    expect(parseProductsCsv('').fatal).toMatch(/vacío/);
    expect(parseProductsCsv('nombre\n').fatal).toMatch(/no tiene productos/);
    const big =
      'nombre\n' + Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, i) => `P${i}`).join('\n');
    expect(parseProductsCsv(big).fatal).toMatch(/1000/);
  });
});

describe('parseProductsCsv: comillas y tabulaciones', () => {
  it('avisa de una comilla sin cerrar en vez de absorber el archivo', () => {
    const r = parseProductsCsv('nombre;precio\nCrema;100\n"Labial;200\nBase;300\n');
    expect(r.rows).toEqual([]);
    expect(r.fatal).toMatch(/comilla sin cerrar en la fila 3/);
  });

  it('lee archivos separados por tabulaciones', () => {
    const r = parseProductsCsv('nombre\tprecio\tstock\nCrema\t1.000,50\t4\n');
    expect(r.fatal).toBeNull();
    expect(r.rows[0].fields).toMatchObject({ nombre: 'Crema', precioCentavos: 100050, stock: 4 });
  });
});

describe('splitDuplicates', () => {
  const row = (n: number, nombre: string, codigo: string | null = null) => ({
    row: n,
    fields: {
      nombre,
      codigo,
      costoCentavos: 0,
      precioCentavos: 0,
      stock: 0,
      stockMinimo: 0,
    },
  });

  it('detecta repetidas por nombre normalizado, por código y dentro del archivo', () => {
    const rows = [
      row(2, 'CREMA de manos'),
      row(3, 'Labial'),
      row(4, 'Otro', 'x-1'),
      row(5, 'labial'),
      row(6, 'Sérum'),
    ];
    const r = splitDuplicates(rows, [
      { nombre: 'crema de máños', codigo: null },
      { nombre: 'Base', codigo: 'X-1' },
      { nombre: 'serum', codigo: null },
    ]);
    expect(r.toImport.map((x) => x.row)).toEqual([3]);
    expect(r.duplicates.map((x) => x.row)).toEqual([2, 4, 5, 6]);
  });
});
