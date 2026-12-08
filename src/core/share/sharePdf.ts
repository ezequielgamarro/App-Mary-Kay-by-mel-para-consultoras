import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { escapeHtml, pdfDocument } from './pdfHtml';

export { escapeHtml, pdfDocument };

export type SharePdfResult = { ok: true } | { ok: false; message: string };

/** Genera el PDF a partir del HTML y abre el menú para compartirlo (WhatsApp, mail, Drive…). */
export async function sharePdf(html: string, dialogTitle: string): Promise<SharePdfResult> {
  try {
    const { uri } = await Print.printToFileAsync({ html });
    if (!(await Sharing.isAvailableAsync())) {
      return { ok: false, message: 'Este teléfono no permite compartir archivos.' };
    }
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: '.pdf', dialogTitle });
    return { ok: true };
  } catch (error) {
    console.warn('[pdf] no se pudo generar o compartir', error);
    return { ok: false, message: 'No pudimos generar el PDF. Probá de nuevo.' };
  }
}
