import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';

import { decodeText } from './decodeText';

export type PickedTextFile = { name: string; text: string };
/** Elige un archivo de texto: null si la usuaria cancela; lanza si no se puede leer. */
export type PickTextFile = () => Promise<PickedTextFile | null>;

export const MAX_TEXT_FILE_BYTES = 2 * 1024 * 1024;

/** El archivo supera el tamaño máximo; el mensaje es apto para mostrar. */
export class FileTooLargeError extends Error {
  constructor() {
    super('El archivo pesa más de 2 MB. Dividilo en partes más chicas.');
    this.name = 'FileTooLargeError';
  }
}

/** Abre el selector de archivos del sistema y lee el CSV elegido (UTF-8 o ANSI de Excel). */
export const pickCsvFile: PickTextFile = async () => {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['text/csv', 'text/comma-separated-values', 'application/csv', 'text/plain'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const file = new File(asset.uri);
  try {
    const size = asset.size ?? file.size;
    if (size > MAX_TEXT_FILE_BYTES) throw new FileTooLargeError();
    return { name: asset.name, text: decodeText(await file.bytes()) };
  } finally {
    try {
      file.delete();
    } catch {
      // La copia del caché se limpia sola más tarde: no es motivo para fallar.
    }
  }
};
