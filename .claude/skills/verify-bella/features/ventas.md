# Ventas

Ventas lets a consultant see every sale with the total still to collect, register a new sale (optional client, products from the catalog, an initial payment and a due date for the balance), and open a sale to record collections, delete a collection or cancel the sale. Registering a sale discounts stock; cancelling it returns the stock.

## Sub-features

- `ventas-list` shows the `Por cobrar` card and one row per sale, or the empty state `Todavía no registraste ventas`.
- `ventas-create` registers a sale and opens its detail screen.
- `ventas-client-create` creates a client from the sale form and leaves it selected.
- `ventas-keyboard` keeps the focused field (notes) visible above the keyboard.
- `ventas-validate` shows the form errors (no products, payment above total, balance without client).
- `ventas-collect` records a collection and lowers the balance.
- `ventas-payment-delete` deletes one collection after a confirmation dialog.
- `ventas-cancel` cancels a sale after a confirmation dialog.

## How to get to it (user POV)

- Choose the bottom tab `Mis ventas` (top bar `Ventas`), or deep link to `ventas`.
- Choose the center tab button `Vender`, or `Registrar venta` in the empty state, to reach the form (`ventas/nueva`, top bar `Registrar venta`).
- Choose a sale row to open the detail (`ventas/<id>`, top bar `Venta`). After saving a new sale the app goes there by itself.
- `Cobro` items in the agenda also open the detail (see `agenda.md`).

## Driving it with drive.sh

Preconditions:

- Baseline preconditions from `README.md` hold and the app is signed in.
- A product named `VERIFY Producto` with stock of at least 2 exists (create it with `productos.md`) and, for a balance, a client `VERIFY Clienta` (see `clientas.md`). Never sell real products.

- **Open list.** Run `bash .claude/skills/verify-bella/bin/drive.sh open ventas` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Ventas"`. Rows show the client name (or `Venta de mostrador`), `DD/MM/AAAA · <estado>` and an amount; states are `Pagada`, `Con saldo`, `Vence en N días`, `Vence mañana`, `Vence hoy`, `Anulada`.
- **Open form.** Run `bash .claude/skills/verify-bella/bin/drive.sh open ventas/nueva` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Total de la venta"`. Numbered steps (headers): `¿Quién compra?`, `¿Qué lleva?`, `¿Cómo paga?`, `Notas (opcional)` (in edit mode Notas is step 3). Fields: `Buscar clienta`, `Buscar producto`, `Pagó ahora ($)`, `Algo para acordarte de esta venta` (notes), chips `Medio de pago` (`Efectivo`, `Transferencia`, `Otro`), buttons `Registrar venta`, `Cancelar`.
- **Validation.** Tap `Registrar venta` with no products: `Agregá al menos un producto.` appears. With a product and no client, an empty `Pagó ahora ($)` leaves a balance and shows `Para dejar saldo pendiente elegí una clienta.`.
- **Add product.** Tap `Buscar producto`, `type "VERIFY"`, `hide-kb`, then tap the row `VERIFY Producto` (supporting `Quedan N`). Feedback to capture: the search clears, a notice `Listo: agregaste VERIFY Producto a la venta.` appears, the row turns pink with a check and reads `En la venta: 1 · Quedan N`, and `En esta venta: 1 producto` shows above the line card (`Cantidad (hay N)`, `Precio c/u ($)`, `Subtotal: ...`, `Quitar`). Tapping the row again shows `Listo: ahora llevás 2 de VERIFY Producto.`.
- **Pick client.** Tap `Buscar clienta`, `type "VERIFY"`, tap the row `VERIFY Clienta`; the pink card shows `Le vendés a` + the name and `Cambiar`.
- **Create client inside the sale (`ventas-client-create`).** Tap `Buscar clienta`, `type "VERIFY Nueva"`, `hide-kb`: the text `No tenés ninguna clienta llamada «VERIFY Nueva».` and the button `Agregar a «VERIFY Nueva» como clienta nueva` appear. Tap it: card `Clienta nueva` with `Nombre` prefilled and `Teléfono (opcional)`. Tap `Guardar clienta`: the card `Le vendés a` / `VERIFY Nueva` appears. Prove persistence in `clientas.md` (the list shows it) and delete it at cleanup.
- **Keyboard (`ventas-keyboard`).** Tap the notes field `Algo para acordarte de esta venta`: the screen scrolls so the field stays above the keyboard (shot it). All forms use `AppKeyboardAvoider` (padding on Android edge-to-edge).
- **Balance.** With a client and a payment below the total, `Saldo pendiente: $ ...`, `Vence el (opcional)` and the buttons `En 7 días`, `En 15 días`, `En 30 días` appear. `Pagó todo` fills the full total.
- **Save.** Tap `Registrar venta` (button reads `Registrando…`), then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Registrar un cobro"` (shown when balance > 0). The detail shows `Productos`, `Cobros`, `Pagado ... · Saldo ...` and `Ganancia de esta venta: ...`.
- **Collect.** Tap `Importe cobrado ($)`, `type "1"`, `hide-kb`, tap `Registrar cobro`. The payment row appears under `Cobros` with its medium; `Cobrar el saldo completo (...)` fills the remainder.
- **Delete collection.** Tap `Borrar` on the payment row, then `Borrar` in the dialog `Borrar cobro`.
- **Cancel (cleanup).** Tap `Anular venta`, then `Anular` in the dialog `Anular venta`. The card turns tonal and shows `Anulada`; check stock in `productos.md` returned to its value.
- **Proof.** `bash .claude/skills/verify-bella/bin/drive.sh shot verify-artifacts/<run-id>/ventas-<step>.png` and `bash .claude/skills/verify-bella/bin/drive.sh dump verify-artifacts/<run-id>/ventas-<step>.xml` before and after each action.

## Gotchas

- Sales cannot be deleted from the app, only cancelled; a verification sale stays in the list as `Anulada` with its `VERIFY Clienta` name. Warn the owner in the report, and delete the `VERIFY` client/product only after cancelling.
- `ProductPicker` lists only products with stock above 0 and at most 6 results; `ClientPicker` at most 5. Search by the `VERIFY` prefix. The `Agregar ... como clienta nueva` button is always visible under the client search (as `Agregar clienta nueva` when the search is empty).
- On the detail, `Borrar` appears once per payment, so `tap "Borrar"` hits the first one; the dialog confirm is also `Borrar`.
- Cancelling is irreversible: the dialog says `Una venta anulada no se puede volver a activar.`.
- Dates are typed as `DD/MM/AAAA`; a due date in the past gives `La fecha de vencimiento ya pasó.`.
- The empty-state text on the list and the `Registrar venta` label exist twice on `ventas/nueva` (top bar and button); use `wait-text "Total de la venta"` to detect the form.
- Not confirmed in code: the exact text of the stock error when a quantity exceeds stock (`SaleLineEditor` caps the stepper at the stock; the domain message is `«<nombre>»: ingresá una cantidad entre 1 y N.`).
