import { Linking } from 'react-native';

/**
 * Convierte un teléfono argentino como lo carga la consultora («011 15 1234-5678»,
 * «+54 9 351 555 1234», «3515551234») al formato internacional que usa WhatsApp
 * (549 + característica + número, sin 0 ni 15). Devuelve null si no se puede saber
 * el número completo (por ejemplo, falta la característica).
 */
export function toWhatsappNumber(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const trimmed = phone.trim();
  let digits = trimmed.replace(/\D/g, '');
  if (digits === '') return null;

  // Número con prefijo internacional de otro país: se respeta tal cual.
  if (trimmed.startsWith('+') && !digits.startsWith('54')) {
    return digits.length >= 8 && digits.length <= 15 ? digits : null;
  }

  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('54')) {
    digits = digits.slice(2);
    if (digits.startsWith('9')) digits = digits.slice(1);
  }
  if (digits.startsWith('0')) digits = digits.slice(1);

  // Con el 15 del celular, la característica (2 a 4 cifras) va antes: se quita.
  if (digits.length === 12) {
    for (const areaLength of [2, 3, 4]) {
      if (digits.slice(areaLength, areaLength + 2) === '15') {
        digits = digits.slice(0, areaLength) + digits.slice(areaLength + 2);
        break;
      }
    }
  }

  // «15 1234 5678»: celular sin característica, no se sabe a qué zona escribir.
  if (digits.length === 10 && digits.startsWith('15')) return null;

  return digits.length === 10 ? `549${digits}` : null;
}

/** Enlace de WhatsApp con el mensaje ya escrito. */
export function whatsappUrl(number: string, message: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export type OpenWhatsappResult = { ok: true } | { ok: false; message: string };

/** Abre WhatsApp con el mensaje prellenado para ese teléfono. La consultora decide si lo envía. */
export async function openWhatsapp(
  phone: string | null | undefined,
  message: string,
): Promise<OpenWhatsappResult> {
  const number = toWhatsappNumber(phone);
  if (!number) {
    return {
      ok: false,
      message:
        'El teléfono no está completo. Cargalo con la característica, por ejemplo 11 1234 5678.',
    };
  }
  try {
    await Linking.openURL(whatsappUrl(number, message));
    return { ok: true };
  } catch (error) {
    console.warn('[whatsapp] no se pudo abrir el enlace', error);
    return { ok: false, message: 'No pudimos abrir WhatsApp. Revisá que esté instalado.' };
  }
}

/**
 * Abre WhatsApp con el mensaje ya escrito y sin destinataria: WhatsApp pide elegir el contacto.
 * Sirve cuando no se tiene el teléfono de la persona (por ejemplo, las integrantes del equipo).
 */
export async function shareOnWhatsapp(message: string): Promise<OpenWhatsappResult> {
  try {
    await Linking.openURL(`https://wa.me/?text=${encodeURIComponent(message)}`);
    return { ok: true };
  } catch (error) {
    console.warn('[whatsapp] no se pudo abrir el enlace', error);
    return { ok: false, message: 'No pudimos abrir WhatsApp. Revisá que esté instalado.' };
  }
}
