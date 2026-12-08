import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { escapeHtml, pdfDocument, sharePdf } from './sharePdf';

jest.mock('expo-print', () => ({ printToFileAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));

const printMock = Print.printToFileAsync as jest.Mock;
const availableMock = Sharing.isAvailableAsync as jest.Mock;
const shareMock = Sharing.shareAsync as jest.Mock;

beforeEach(() => jest.clearAllMocks());

it('escapa el HTML de los datos', () => {
  expect(escapeHtml(`<b>"Ana" & 'Eva'</b>`)).toBe(
    '&lt;b&gt;&quot;Ana&quot; &amp; &#39;Eva&#39;&lt;/b&gt;',
  );
});

it('arma un documento con el título escapado', () => {
  const html = pdfDocument('Ana <3', '<p>x</p>');
  expect(html).toContain('<title>Ana &lt;3</title>');
  expect(html).toContain('<p>x</p>');
});

it('genera y comparte el PDF', async () => {
  printMock.mockResolvedValue({ uri: 'file:///a.pdf' });
  availableMock.mockResolvedValue(true);
  expect(await sharePdf('<p/>', 'Compartir')).toEqual({ ok: true });
  expect(shareMock).toHaveBeenCalledWith(
    'file:///a.pdf',
    expect.objectContaining({ mimeType: 'application/pdf' }),
  );
});

it('avisa si no se puede compartir', async () => {
  printMock.mockResolvedValue({ uri: 'file:///a.pdf' });
  availableMock.mockResolvedValue(false);
  const r = await sharePdf('<p/>', 'Compartir');
  expect(r.ok).toBe(false);
});

it('no expone el error técnico', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  printMock.mockRejectedValue(new Error('boom'));
  expect(await sharePdf('<p/>', 'x')).toEqual({
    ok: false,
    message: 'No pudimos generar el PDF. Probá de nuevo.',
  });
});
