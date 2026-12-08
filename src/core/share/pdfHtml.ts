/** Escapa texto para meterlo en el HTML del PDF sin que se interprete como etiquetas. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Documento base: tipografía del sistema, tabla legible y el rosa de la marca en los títulos. */
export function pdfDocument(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="es-AR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: Roboto, Arial, sans-serif; color: #1f1a1c; margin: 32px; font-size: 12px; }
  h1 { color: #D6006E; font-size: 20px; margin: 0 0 4px; }
  .sub { color: #5c5458; margin: 0 0 16px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #e6dfe2; }
  th { background: #fbeef4; }
  td.num, th.num { text-align: right; white-space: nowrap; }
  .total { font-weight: 700; }
  footer { margin-top: 24px; color: #8a8286; font-size: 10px; }
</style>
</head>
<body>
${bodyHtml}
<footer>Generado con Bella Gestión</footer>
</body>
</html>`;
}
