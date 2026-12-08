# Gastos y notas

Gastos records what the consultant spends (concept, amount, date, type) and shows the total spent this month; tapping an expense deletes it. Notas keeps free-text private notes with a title, a search field and edit or delete. Both are plain lists with a floating button to create.

## Sub-features

- `gastos-list` shows `Gastado este mes` and the rows, or `Todavía no cargaste gastos`.
- `gastos-create` saves an expense from `Nuevo gasto` and returns to the list.
- `gastos-validate` shows the concept, amount and date errors.
- `gastos-delete` deletes an expense after tapping its row and confirming.
- `notas-list` shows notes (title, preview, date) with the `Buscar en tus notas` field, or `Todavía no tenés notas`.
- `notas-create-edit` creates a note or edits one (top bar `Nueva nota` / `Nota`).
- `notas-delete` deletes a note from the edit screen.

## How to get to it (user POV)

- Choose `Gastos` or `Notas` in the `Más` tab or the home shortcuts, or deep link to `gastos` / `notas`.
- Choose `Nuevo gasto` / `Nueva nota` (floating button when the list has rows, or the button of the empty state) to reach `gastos/nueva` / `notas/nueva`.
- Choose a note row to open `notas/<id>`. An expense row has no detail: tapping it opens the delete dialog.

## Driving it with drive.sh

Preconditions:

- Baseline preconditions from `README.md` hold and the app is signed in.
- Use ASCII values only, with the `VERIFY ` prefix (`VERIFY gasto`, `VERIFY nota`).

- **Open expenses.** Run `bash .claude/skills/verify-bella/bin/drive.sh open gastos` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Gastos"`. Rows show the concept, `DD/MM/AAAA · <tipo>` and the amount.
- **Expense form.** Run `bash .claude/skills/verify-bella/bin/drive.sh open gastos/nueva` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Nuevo gasto"`. Fields `¿En qué gastaste?`, `Monto ($)`, `Fecha`, chips `Tipo de gasto` (`Mercadería`, `Transporte`, `Publicidad`, `Otros`), buttons `Guardar`, `Cancelar`.
- **Validation.** Tap `Guardar` empty: `Escribí en qué gastaste.`; with a concept and no amount: `Ingresá un importe mayor a 0, por ejemplo 2.500 o 1.234,50.`.
- **Save expense.** Tap `¿En qué gastaste?`, `type "VERIFY gasto"`, `key BACK`, tap `Monto ($)`, `type "100"`, `key BACK`, tap `Guardar`. The list shows `VERIFY gasto` and `Gastado este mes` rises by 100.
- **Delete expense (cleanup).** Tap the row `VERIFY gasto`, then `Borrar` in the dialog `Borrar gasto` (body `Se va a borrar «VERIFY gasto». Esto no se puede deshacer.`). The row disappears.
- **Open notes.** Run `bash .claude/skills/verify-bella/bin/drive.sh open notas` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Notas"`.
- **Create note.** Run `bash .claude/skills/verify-bella/bin/drive.sh open notas/nueva`, wait for `Nueva nota`. Tap `Guardar` empty: `Poné un título a la nota.`. Tap `Título`, `type "VERIFY nota"`, `key BACK`, tap `Nota`, `type "texto de prueba"`, `key BACK`, tap `Guardar`. The list shows the row with its preview and today's date.
- **Search.** Tap `Buscar en tus notas`, `type "VERIFY"`; a miss shows `No hay notas que coincidan con la búsqueda.`.
- **Edit / delete (cleanup).** Tap the row, wait for `Borrar nota`, tap it, then `Borrar` in the dialog `Borrar nota` (body `Se va a borrar esta nota. Esto no se puede deshacer.`). The list returns without the note.
- **Proof.** `bash .claude/skills/verify-bella/bin/drive.sh shot verify-artifacts/<run-id>/gastos-<step>.png` and `bash .claude/skills/verify-bella/bin/drive.sh dump verify-artifacts/<run-id>/gastos-<step>.xml` (use `notas-` for notes).

## Gotchas

- Tapping an expense row deletes it after a dialog: there is no edit screen. Only confirm `Borrar` on `VERIFY` rows.
- `Nueva nota`, `Nuevo gasto` and `Guardar` labels also appear as top bar titles; detect the screen with a field label (`Título`, `Monto ($)`) rather than the title.
- On the note form the fields are labelled `Título` and `Nota` (multiline); a bare `tap "Nota"` can match the top bar title on the edit screen (`Nota`). Tap the field and check focus with `dump`.
- The floating buttons only exist when the list has rows; in the empty state use the button of the same name.
- The expense date cannot be in the future (`La fecha no puede ser futura.`); the format is `DD/MM/AAAA` and defaults to today.
- Not confirmed in code: the row order of expenses (not read) and the preview length of notes (`notePreview`, not read).
