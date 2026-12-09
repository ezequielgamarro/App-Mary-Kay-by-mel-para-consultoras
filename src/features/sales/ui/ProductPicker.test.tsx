import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';

import { useProductList } from '@/features/products/application/useProducts';
import type { Product } from '@/features/products/domain/product';

import type { SellableProduct } from '../domain/sale';
import { addedMessage, ProductPicker } from './ProductPicker';

jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/features/products/application/useProducts', () => ({
  useProductList: jest.fn(),
}));

const mockedList = jest.mocked(useProductList);

function producto(parcial: Partial<Product>): Product {
  return {
    id: 'p1',
    nombre: 'Crema',
    codigo: null,
    costoCentavos: 300000,
    precioCentavos: 600000,
    stock: 5,
    valorCostoCentavos: 1500000,
    stockMinimo: 0,
    imagenPath: null,
    createdAt: '',
    updatedAt: '',
    ...parcial,
  };
}

function setup(data: Product[]) {
  mockedList.mockReturnValue({
    state: { status: 'ready', data },
    retry: jest.fn(),
    refresh: jest.fn(),
  } as unknown as ReturnType<typeof useProductList>);
}

/** Imita al formulario: guarda cuántas unidades lleva y permite quitar un producto. */
function Venta({
  onPick = jest.fn(),
  inicial = {},
  extraStock,
}: {
  onPick?: (p: SellableProduct) => void;
  inicial?: Record<string, number>;
  extraStock?: Record<string, number>;
}) {
  const [cantidades, setCantidades] = useState<Record<string, number>>(inicial);
  return (
    <>
      <ProductPicker
        addedQuantities={cantidades}
        extraStock={extraStock}
        onPick={(p) => {
          onPick(p);
          setCantidades((c) => ({ ...c, [p.id]: Math.min((c[p.id] ?? 0) + 1, p.stock) }));
        }}
      />
      <Pressable onPress={() => setCantidades({})}>
        <Text>quitar-todo</Text>
      </Pressable>
    </>
  );
}

const catalogo = [
  producto({ id: 'p1', nombre: 'Crema', stock: 5 }),
  producto({ id: 'p2', nombre: 'Labial', stock: 3, precioCentavos: 450000 }),
  producto({ id: 'p3', nombre: 'Agotado', stock: 0 }),
];

describe('addedMessage', () => {
  it('confirma el alta cuando es la primera unidad', () => {
    expect(addedMessage('Crema', 1)).toBe('Listo: agregaste Crema a la venta.');
  });

  it('informa cuántas lleva cuando son más de una', () => {
    expect(addedMessage('Crema', 3)).toBe('Listo: ahora llevás 3 de Crema.');
  });
});

describe('ProductPicker', () => {
  it('al tocar un producto lo pasa a onPick, confirma y limpia la búsqueda', async () => {
    setup(catalogo);
    const onPick = jest.fn();
    await render(<Venta onPick={onPick} />);
    await fireEvent.changeText(screen.getByLabelText('Buscar producto'), 'crem');
    await fireEvent.press(screen.getByText('Crema'));
    expect(onPick).toHaveBeenCalledWith({
      id: 'p1',
      nombre: 'Crema',
      precioCentavos: 600000,
      stock: 5,
    });
    expect(screen.getByText('Listo: agregaste Crema a la venta.')).toBeTruthy();
    expect(screen.getByLabelText('Buscar producto').props.value).toBe('');
  });

  it('marca los productos que ya están en la venta y confirma la nueva cantidad', async () => {
    setup(catalogo);
    const onPick = jest.fn();
    await render(<ProductPicker addedQuantities={{ p1: 2 }} onPick={onPick} />);
    expect(screen.getByText('En la venta: 2 · Quedan 5')).toBeTruthy();
    expect(screen.getByText('Quedan 3')).toBeTruthy();
    const fila = screen.getByRole('button', { name: /Crema/ });
    expect(fila.props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    await fireEvent.press(screen.getByText('Crema'));
    expect(screen.getByText('Listo: ahora llevás 3 de Crema.')).toBeTruthy();
  });

  it('oculta el aviso de confirmación apenas se escribe en la búsqueda', async () => {
    setup(catalogo);
    await render(<Venta />);
    await fireEvent.press(screen.getByText('Labial'));
    expect(screen.getByText('Listo: agregaste Labial a la venta.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Buscar producto'), 'cre');
    expect(screen.queryByText(/Listo:/)).toBeNull();
  });

  it('no muestra los productos sin stock', async () => {
    setup(catalogo);
    await render(<ProductPicker onPick={jest.fn()} />);
    expect(screen.getByText('Crema')).toBeTruthy();
    expect(screen.queryByText('Agotado')).toBeNull();
  });

  it('avisa cuando ya lleva todo el stock en vez de confirmar una unidad más', async () => {
    setup(catalogo);
    await render(<Venta inicial={{ p2: 3 }} />);
    await fireEvent.press(screen.getByText('Labial'));
    expect(screen.getByText('Ya llevás todo lo que hay de Labial (3).')).toBeTruthy();
  });

  it('al editar suma al stock lo que la venta ya había vendido', async () => {
    // La venta tenía 3 Labiales y en el catálogo quedan 0: se pueden usar esos 3.
    setup([producto({ id: 'p2', nombre: 'Labial', stock: 0 })]);
    const onPick = jest.fn();
    await render(<Venta onPick={onPick} inicial={{ p2: 3 }} extraStock={{ p2: 3 }} />);
    expect(screen.getByText('En la venta: 3 · Quedan 3')).toBeTruthy();
    await fireEvent.press(screen.getByText('Labial'));
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ id: 'p2', stock: 3 }));
    expect(screen.getByText('Ya llevás todo lo que hay de Labial (3).')).toBeTruthy();
  });

  it('esconde la confirmación si después se quita el producto de la venta', async () => {
    setup(catalogo);
    await render(<Venta />);
    await fireEvent.press(screen.getByText('Crema'));
    expect(screen.getByText('Listo: agregaste Crema a la venta.')).toBeTruthy();
    await fireEvent.press(screen.getByText('quitar-todo'));
    expect(screen.queryByText(/Listo:/)).toBeNull();
  });
});
