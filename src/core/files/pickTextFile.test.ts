import * as DocumentPicker from 'expo-document-picker';

import { FileTooLargeError, pickCsvFile } from './pickTextFile';

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

const mockDelete = jest.fn();
const mockBytes = jest.fn();
jest.mock('expo-file-system', () => ({
  File: jest.fn().mockImplementation(() => ({
    size: 10,
    bytes: (...args: unknown[]) => mockBytes(...args),
    delete: () => mockDelete(),
  })),
}));

const pick = DocumentPicker.getDocumentAsync as jest.Mock;
const asset = (extra: object = {}) => ({ name: 'a.csv', uri: 'file:///a.csv', ...extra });

beforeEach(() => jest.clearAllMocks());

it('devuelve null si se cancela', async () => {
  pick.mockResolvedValue({ canceled: true, assets: null });
  expect(await pickCsvFile()).toBeNull();
});

it('lee el archivo (ANSI) y borra la copia del caché', async () => {
  pick.mockResolvedValue({ canceled: false, assets: [asset({ size: 20 })] });
  mockBytes.mockResolvedValue(new Uint8Array([0x50, 0x65, 0x73, 0x74, 0x61, 0xf1, 0x61]));
  expect(await pickCsvFile()).toEqual({ name: 'a.csv', text: 'Pestaña' });
  expect(mockDelete).toHaveBeenCalledTimes(1);
});

it('rechaza archivos de más de 2 MB sin leerlos y borra la copia', async () => {
  pick.mockResolvedValue({ canceled: false, assets: [asset({ size: 3 * 1024 * 1024 })] });
  await expect(pickCsvFile()).rejects.toBeInstanceOf(FileTooLargeError);
  expect(mockBytes).not.toHaveBeenCalled();
  expect(mockDelete).toHaveBeenCalledTimes(1);
});

it('no falla si no se puede borrar la copia', async () => {
  pick.mockResolvedValue({ canceled: false, assets: [asset({ size: 20 })] });
  mockBytes.mockResolvedValue(new Uint8Array([0x61]));
  mockDelete.mockImplementation(() => {
    throw new Error('x');
  });
  expect((await pickCsvFile())?.text).toBe('a');
});
