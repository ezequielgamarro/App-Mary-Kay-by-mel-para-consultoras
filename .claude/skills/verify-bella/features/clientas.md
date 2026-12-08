# Clientas

Clientas lets a consultant list and search her clients, create or edit one, open a detail screen with the pending balance, and from there send a WhatsApp message or share an account statement as PDF.

## Sub-features

- `clientas-list` shows the list with a `Buscar` filter and an empty state.
- `clientas-create` saves a new client from the form and returns to the list.
- `clientas-validate` shows the name error when saving an empty form.
- `clientas-detail` shows name, phone, `Saldo pendiente` and the sales list.
- `clientas-whatsapp` opens WhatsApp with a prefilled message from the detail screen.
- `clientas-pdf` generates the account statement and opens the system share sheet.
- `clientas-delete` removes a client after a confirmation dialog.

## How to get to it (user POV)

- Choose `Ver todas` under the `Clientas` section of the home screen, or deep link to `clientas`.
- Choose the `Nueva clienta` floating button (or `Agregar clienta` in the empty state) to reach the form (`clientas/nueva`).
- Choose a client row in the list to open the detail screen (top bar `Clienta`).
- Choose `Editar datos de la clienta` on the detail screen to reach the edit form (top bar `Editar clienta`).

## Driving it with drive.sh

Preconditions:

- Baseline preconditions from `README.md` hold and the app is signed in.
- No client is named `VERIFY Clienta`. Use only ASCII fixture values.
- For the WhatsApp journey, a phone value with area code such as `1155550123` is used; it is fake.

- **Open list.** Run `bash .claude/skills/verify-bella/bin/drive.sh open clientas` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Clientas"`. The top bar `Clientas` shows either rows with the `Buscar` field, or `Todavía no cargaste clientas`.
- **Open form.** Run `bash .claude/skills/verify-bella/bin/drive.sh open clientas/nueva` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Nueva clienta"`. Fields `Nombre`, `Teléfono (con código de área, sin 15)`, `Cumpleaños (DD/MM)`, `Notas` and buttons `Guardar`, `Cancelar` are visible.
- **Validation.** Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Guardar"` with an empty name. The text `Ingresá el nombre de la clienta.` appears under `Nombre` and the form stays open.
- **Fill and save.** Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Nombre"`, `bash .claude/skills/verify-bella/bin/drive.sh type "VERIFY Clienta"`, `bash .claude/skills/verify-bella/bin/drive.sh key BACK`, `bash .claude/skills/verify-bella/bin/drive.sh tap "Teléfono (con código de área, sin 15)"`, `bash .claude/skills/verify-bella/bin/drive.sh type "1155550123"`, `bash .claude/skills/verify-bella/bin/drive.sh key BACK`, `bash .claude/skills/verify-bella/bin/drive.sh tap "Guardar"`, then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "VERIFY Clienta"`. The form closes (button briefly reads `Guardando…`) and the list shows the row `VERIFY Clienta` with supporting text `1155550123`.
- **Search.** Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Buscar"` and `bash .claude/skills/verify-bella/bin/drive.sh type "VERIFY"`. Only matching rows remain; a search with no match shows `No hay clientas que coincidan con la búsqueda.`.
- **Open detail.** Run `bash .claude/skills/verify-bella/bin/drive.sh tap "VERIFY Clienta"` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Saldo pendiente"`. The detail screen shows the name as title, `Tel. 1155550123`, the card `Saldo pendiente` with a peso amount, and the buttons `Escribir por WhatsApp` and `Compartir cuenta (PDF)`. With no unpaid sales the WhatsApp label is `Escribir por WhatsApp`; with a balance it is `Recordar cobro por WhatsApp`.
- **WhatsApp.** Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Escribir por WhatsApp"`. With WhatsApp installed, it opens a chat with the text `Hola VERIFY, ¿cómo estás?`. Without it, the app opens a https://wa.me link in the browser or nothing opens; prove the intent with `adb shell dumpsys activity activities | grep -i wa.me` or by the on-screen result in the next bullet.
- **WhatsApp unavailable.** If the link cannot be handled, the notice `No pudimos abrir WhatsApp. Revisá que esté instalado.` appears under the PDF button. Report which of the three outcomes (chat, browser, notice) was observed.
- **Statement PDF.** Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Compartir cuenta (PDF)"`. The Android share sheet appears (title `Cuenta de VERIFY Clienta` may not be shown). Prove it with `bash .claude/skills/verify-bella/bin/drive.sh shot verify-artifacts/<run-id>/clientas-pdf.png`, then `bash .claude/skills/verify-bella/bin/drive.sh key BACK`. If sharing is unavailable the notice `Este teléfono no permite compartir archivos.` appears; on a failure, `No pudimos generar el PDF. Probá de nuevo.`.
- **No phone variant.** For a client without a phone the detail button reads `Agregá su teléfono para escribirle` and opens the edit form.
- **Cleanup.** Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Editar datos de la clienta"`, then `bash .claude/skills/verify-bella/bin/drive.sh tap "Eliminar clienta"`, then `bash .claude/skills/verify-bella/bin/drive.sh tap "Eliminar"` in the dialog. The list returns without `VERIFY Clienta`; confirm with `bash .claude/skills/verify-bella/bin/drive.sh has-text "VERIFY Clienta"` exiting 1.
- **Proof.** For each step run `bash .claude/skills/verify-bella/bin/drive.sh shot verify-artifacts/<run-id>/clientas-<step>.png` and `bash .claude/skills/verify-bella/bin/drive.sh dump verify-artifacts/<run-id>/clientas-<step>.xml`.

## Gotchas

- On the form, the label `Eliminar clienta` is both the button and the dialog title text; after tapping the button, confirm with the exact label `Eliminar`. Verify the dialog is open with `wait-text "Esta acción no se puede deshacer."` (the dialog body is `Se va a eliminar a <nombre>. Esta acción no se puede deshacer.`).
- The floating button `Nueva clienta` only exists when the list has at least one client; with an empty list use `Agregar clienta`.
- Tapping `Nombre` by text can match the field label of the form; if the tap lands on a placeholder or label wrapper, tap again and check focus with `dump`.
- `type` cannot enter accents, so do not use names such as `María`; the generic WhatsApp text takes only the first name (`Hola VERIFY, ¿cómo estás?`).
- A phone that is incomplete makes WhatsApp fail with `El teléfono no está completo. Cargalo con la característica, por ejemplo 11 1234 5678.` instead of opening anything.
- The emulator image usually lacks WhatsApp and a PDF viewer; the share sheet may be near empty. That still proves the PDF was generated, since sharing runs after generation.
- The detail route is `clientas/<uuid>`; there is no way to know the id up front, so reach it by tapping the list row.
- Not confirmed in code: the on-screen text of the list rows beyond name and phone, and whether the system share sheet shows the dialog title on Android.
