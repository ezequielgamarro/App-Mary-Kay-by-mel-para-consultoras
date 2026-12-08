# Productos

Productos lets a consultant list products with stock status, create or edit one, import many from a CSV file picked in the system picker, and share the stock list as a PDF.

## Sub-features

- `productos-list` shows the list with stock value, search and stock status per row.
- `productos-create` saves a product from the form.
- `productos-validate` shows the name error on an empty form.
- `productos-import` reads a CSV, previews counts and imports the valid rows.
- `productos-import-errors` lists row errors and handles repeated products.
- `productos-pdf` generates the stock PDF and opens the share sheet.
- `productos-delete` removes a product after confirmation.

## How to get to it (user POV)

- Choose `Ver todos` under the `Productos` section of the home screen, or deep link to `productos`.
- Choose `Nuevo producto` (floating button) or `Agregar producto` (empty state) to reach the form (`productos/nuevo`).
- Choose `Importar desde Excel` on the list to reach the import screen (`productos/importar`, top bar `Importar productos`).
- Choose `Compartir stock en PDF` on the list.
- Choose a product row to edit it (top bar `Editar producto`).

## Driving it with drive.sh

Preconditions:

- Baseline preconditions from `README.md` hold and the app is signed in.
- No product name starts with `VERIFY `.
- A CSV fixture exists on the host, for example `verify-artifacts/<run-id>/verify-products.csv`, ASCII only, with the content below. Semicolon or comma separators both work.

```
nombre;costo;precio;stock;stock minimo
VERIFY Labial;3.500;6.000;10;2
VERIFY Crema;4.000,50;7.500;0;1
;1;2;3;4
```

The last line has an empty name and must produce a row error.

- **Open form.** Run `bash .claude/skills/verify-bella/bin/drive.sh open productos/nuevo` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Nuevo producto"`. Fields `Nombre`, `Código (opcional)`, `Costo ($)`, `Precio de venta ($)`, `Stock (unidades)`, `Avisarme cuando queden (unidades)` and buttons `Guardar`, `Cancelar` are visible, plus photo buttons `Elegir de la galería` and `Sacar foto`.
- **Validation.** Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Guardar"` on the empty form. The text `Ingresá el nombre del producto.` appears.
- **Save one.** Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Nombre"`, `bash .claude/skills/verify-bella/bin/drive.sh type "VERIFY Unico"`, `bash .claude/skills/verify-bella/bin/drive.sh key BACK`, `bash .claude/skills/verify-bella/bin/drive.sh tap "Costo ($)"`, `bash .claude/skills/verify-bella/bin/drive.sh type "3500"`, `bash .claude/skills/verify-bella/bin/drive.sh key BACK`, `bash .claude/skills/verify-bella/bin/drive.sh tap "Precio de venta ($)"`, `bash .claude/skills/verify-bella/bin/drive.sh type "6000"`, `bash .claude/skills/verify-bella/bin/drive.sh key BACK`, `bash .claude/skills/verify-bella/bin/drive.sh tap "Guardar"`, then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "VERIFY Unico"`. The list shows the row with a stock line such as `Stock: <n>`, `Stock bajo: quedan <n>` or `Sin stock`.
- **Push the CSV.** On the host run `adb push verify-artifacts/<run-id>/verify-products.csv /sdcard/Download/verify-products.csv` (add `-s <emulator-serial>` if more than one device is attached). Optionally trigger the media scan with `adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/verify-products.csv`.
- **Open import.** Run `bash .claude/skills/verify-bella/bin/drive.sh open productos/importar` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Elegir archivo"`. The help text starts with `Preparalo en Excel o Google Sheets y guardalo como CSV.`. The button is disabled while the product list is loading.
- **Pick the file.** Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Elegir archivo"`. The Android document picker opens. Open the hamburger menu and choose `Downloads` (use `bash .claude/skills/verify-bella/bin/drive.sh dump verify-artifacts/<run-id>/picker.xml` to read the exact picker labels, which depend on the system image), then `bash .claude/skills/verify-bella/bin/drive.sh tap "verify-products.csv"`. Back in the app, `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Productos listos: 2"` succeeds and the card also shows `Ya cargados: 0` and `Filas con errores: 1`; the file name is shown above it and the button now reads `Elegir otro archivo`.
- **Row errors.** The preview lists `Fila 4: <message>` for the empty-name row (row 1 is the header).
- **Import.** Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Importar 2 productos"` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Se importaron 2 productos"`. A card with the button `Ver productos` appears. Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Ver productos"`; the list contains `VERIFY Labial` and `VERIFY Crema`.
- **Repeat import.** Pick the same file again. The card reads `Productos listos: 0`, `Ya cargados: 2`, the switch `Saltear repetidas` is shown and the import button reads `No hay productos para importar`.
- **Stock PDF.** From the list run `bash .claude/skills/verify-bella/bin/drive.sh tap "Compartir stock en PDF"`. The button reads `Preparando…` briefly, then the Android share sheet appears. Capture it with `bash .claude/skills/verify-bella/bin/drive.sh shot verify-artifacts/<run-id>/productos-pdf.png` and close with `bash .claude/skills/verify-bella/bin/drive.sh key BACK`. Failure texts: `Este teléfono no permite compartir archivos.` or `No pudimos generar el PDF. Probá de nuevo.`.
- **Cleanup.** For each `VERIFY ` product: `bash .claude/skills/verify-bella/bin/drive.sh tap "<name>"`, `bash .claude/skills/verify-bella/bin/drive.sh tap "Eliminar producto"`, `bash .claude/skills/verify-bella/bin/drive.sh tap "Eliminar"`. Confirm with `bash .claude/skills/verify-bella/bin/drive.sh has-text "VERIFY"` exiting 1 on the list.
- **Proof.** For each step run `bash .claude/skills/verify-bella/bin/drive.sh shot verify-artifacts/<run-id>/productos-<step>.png` and `bash .claude/skills/verify-bella/bin/drive.sh dump verify-artifacts/<run-id>/productos-<step>.xml`. Remove the pushed file with `adb shell rm /sdcard/Download/verify-products.csv` at the end.

## Gotchas

- The product list actions (`Importar desde Excel`, `Compartir stock en PDF`, `Valor del stock al costo`, `Buscar`) appear only when at least one product exists; the empty state shows `Agregar producto` and `Importar desde Excel` only. The PDF button is therefore unavailable on an empty catalog.
- The picker is the system document picker (`expo-document-picker`); its layout, folder names and the CSV visibility depend on the system image. Always read the picker with `dump` before tapping. If the file is greyed out or missing, report the picker state instead of switching to another path.
- Accepted MIME types are `text/csv`, `text/comma-separated-values`, `application/csv` and `text/plain` (`src/core/files/pickTextFile.ts:23`); a `.xlsx` file is not accepted despite the `Importar desde Excel` label.
- Header names are matched loosely (`nombre`, `producto`, `costo`, `precio`, `stock`, `stock minimo`...); a file without a name column reports a fatal error and nothing is previewed. The exact fatal text was not confirmed.
- The import button label counts the rows: `Importar 1 producto` (singular) or `Importar N productos`.
- Imported products are real rows; delete every `VERIFY ` product at the end.
- Amount fields accept es-AR formats (`6.000`, `1.234,50`); invalid values show `<campo>: ingresá un importe válido, por ejemplo 6.000 o 1.234,50.`.
- Not confirmed in code: the exact fatal-error text for a CSV without a name column and the stock-row wording for products whose stock is above the minimum beyond `Stock: <n>` (`ProductListScreen.tsx:32-34`).
