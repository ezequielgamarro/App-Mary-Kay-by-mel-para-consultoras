# Pedidos

Pedidos is the record of the orders the consultant placed on the company website. She notes the points and the discount tier of each order (chips `Sin descuento`, `25 %`, `35 %`, `40 %`, `45 %`), sees the month's points, and can mark a pending order as received (adds the units to stock) or cancel it. `reponer` (`Sin stock`) suggests what to restock and can save that list as an order.

## Sub-features

- `pedidos-list` shows `Puntos de <mes>`, `En total: ...` and one row per order, or the empty state.
- `pedidos-quick` saves an order with points, discount, date and note from `Cargar pedido`.
- `pedidos-discount` picks the discount tier with the chips of `Descuento del pedido`.
- `pedidos-detail` edits points, discount and date of a saved order.
- `pedidos-receive-cancel` marks it `Marcar como recibido` or `Cancelar pedido` (only while `Pendiente`).
- `pedidos-reponer` suggests products to restock, adjusts quantities and saves or shares the list.

## How to get to it (user POV)

- Choose `Pedidos` in the `Más` tab or the `Pedidos` home shortcut, or deep link to `pedidos`.
- Choose `Cargar pedido` to reach `pedidos/nuevo`; choose a row `Pedido del <fecha>` to open `pedidos/<id>` (top bar `Pedido`).
- Choose `Sin stock` in the `Más` tab or home shortcuts, or deep link to `reponer`.

## Driving it with drive.sh

Preconditions:

- Baseline preconditions from `README.md` hold and the app is signed in.
- Orders mix with real points that feed the Círculo Rosa streak (see `programas.md`); use a clearly fake point value (for example `7`) and the note `VERIFY pedido`.

- **Open list.** Run `bash .claude/skills/verify-bella/bin/drive.sh open pedidos` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Pedidos"`. Rows read `Pedido del <fecha>` with `Pendiente · N unidades · costo ...` (or just the status) and the points on the right, `Sin puntos` if none.
- **Open quick form.** Run `bash .claude/skills/verify-bella/bin/drive.sh open pedidos/nuevo` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Puntos del pedido"`. Fields `Puntos del pedido`, `Descuento del pedido`, `Fecha del pedido`, `Nota (opcional)`; button `Guardar pedido`.
- **Validation.** Tap `Guardar pedido` with no points: `Ingresá los puntos del pedido.`.
- **Discount chips.** With no chip chosen the helper starts `Todavía no lo anotaste.`. Tap `35 %`; the helper changes to `Cuenta para tu racha del Círculo Rosa. ...`. `Sin descuento` means the order missed the tier. Chip accessibility labels are `Sin descuento` and `<N> por ciento de descuento`.
- **Save.** Tap `Puntos del pedido`, `type "7"`, `key BACK`, tap `35 %`, tap `Nota (opcional)`, `type "VERIFY pedido"`, `key BACK`, tap `Guardar pedido` (reads `Guardando…`). The app returns to the list: the new row shows `7` points; `Puntos de <mes>` includes it.
- **Detail.** Tap the new row, `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Puntos y descuento"`. Fields `Puntos de este pedido`, `Fecha del pedido`, the chips and `Guardar cambios`. Change the chip, tap `Guardar cambios`; `Datos del pedido guardados.` appears.
- **Cancel (cleanup).** Tap `Cancelar pedido`, then `Cancelar pedido` in the dialog (title and confirm share the label). The row reads `Cancelado` in red.
- **Reponer.** Run `bash .claude/skills/verify-bella/bin/drive.sh open reponer` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Sin stock"`. With nothing low the screen says `No hay nada agotado por ahora.`; otherwise each product has a `Cantidad` stepper, `Costo ... · ganancia estimada ...`, `Compartir lista`, `Guardar como pedido` (opens the saved order detail, which has `Marcar como recibido`, `Compartir pedido`).
- **Proof.** `bash .claude/skills/verify-bella/bin/drive.sh shot verify-artifacts/<run-id>/pedidos-<step>.png` and `bash .claude/skills/verify-bella/bin/drive.sh dump verify-artifacts/<run-id>/pedidos-<step>.xml`.

## Gotchas

- Orders cannot be deleted in the app, only cancelled; the `VERIFY pedido` stays in the history as `Cancelado`. Cancelled orders do not count in `Puntos de <mes>` or `En total` (`totalPoints` skips them), so cancelling restores the previous totals. Report the leftover row.
- Never tap `Marcar como recibido` on a real order: it adds units to stock and cannot be undone (dialog text `Se suman las unidades del pedido al stock de tus productos. Esto no se puede deshacer.`).
- `Fecha del pedido` is `DD/MM/AAAA` and cannot be in the future (`La fecha del pedido no puede ser futura.`); points must be a whole number (`Ingresá los puntos como un número entero, por ejemplo 120.`).
- The quick form has `autoFocus` on points; the keyboard may cover `Guardar pedido`, so `key BACK` first.
- On `reponer`, `Guardar como pedido` and `Compartir lista` are disabled when the total units are 0; `Compartir lista` opens the system share sheet.
- Back from `pedidos` goes to the home (`/`), not to `Más`.
- Quick orders have no items, so `orderRowText` shows only the status (`Pendiente`) with no units or cost, and the detail hides `Marcar como recibido` and `Compartir pedido`.
