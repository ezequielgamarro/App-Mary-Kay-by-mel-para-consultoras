# Agenda

Agenda gathers what needs attention in the next 14 days: collections that are due (from sales), clients' birthdays and the consultant's own tasks. Items are grouped under `Atrasado`, `Hoy`, `Mañana` and `Próximos días`. Tasks can be created, marked done or deleted; collections and birthdays open the sale or client and can start a WhatsApp message.

## Sub-features

- `agenda-list` shows the grouped items, or `No tenés nada pendiente`.
- `agenda-create` saves a task from `Nueva tarea` with date shortcuts.
- `agenda-validate` shows the title and date errors.
- `agenda-complete` marks a task `Hecha`.
- `agenda-delete` deletes a task after a confirmation dialog.
- `agenda-open` opens the sale (`Cobro`) or client (`Cumpleaños`) of an item.
- `agenda-whatsapp` shows `WhatsApp` on collections and birthdays, or why it cannot.

## How to get to it (user POV)

- Choose `Agenda` in the `Más` tab or the home shortcuts, or deep link to `agenda`.
- Choose the floating button `Nueva tarea` to reach `agenda/nueva`.
- Choose a `Cobro` or `Cumpleaños` card to leave for `ventas/<id>` or `clientas/<id>`.

## Driving it with drive.sh

Preconditions:

- Baseline preconditions from `README.md` hold and the app is signed in.
- Use `VERIFY ` task titles in ASCII. Do not touch real `Cobro` or `Cumpleaños` items beyond opening them.

- **Open agenda.** Run `bash .claude/skills/verify-bella/bin/drive.sh open agenda` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Agenda"`. The floating button `Nueva tarea` is always visible. Cards read `<Tipo> · DD/MM/AAAA`, the title and, for non-tasks, a detail line.
- **Open form.** Run `bash .claude/skills/verify-bella/bin/drive.sh open agenda/nueva` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "¿Qué tenés que hacer?"`. Fields `¿Qué tenés que hacer?`, `Para el día` (default today), shortcut buttons `Hoy`, `Mañana`, `En 7 días`, buttons `Guardar`, `Cancelar`.
- **Validation.** Tap `Guardar` empty: `Escribí qué tenés que hacer.`. A past date gives `La fecha ya pasó.`; a malformed one `Ingresá la fecha como DD/MM/AAAA.`.
- **Save.** Tap `¿Qué tenés que hacer?`, `type "VERIFY tarea"`, `key BACK`, tap `Mañana`, tap `Guardar`. Back on the list, `bash .claude/skills/verify-bella/bin/drive.sh wait-text "VERIFY tarea"`: the card sits under `Mañana` as `Tarea · DD/MM/AAAA` with `Hecha` and `Borrar`.
- **Complete.** Tap `Hecha`; the card leaves the list (the repository only loads tasks with `hecha = false`, and the UI has no undo). A completed task can no longer be deleted from the app, so use `Hecha` only on a throwaway `VERIFY` task you accept leaving behind, and use `Borrar` for normal cleanup.
- **Delete (cleanup).** Tap `Borrar`, then `Borrar` in the dialog `Borrar tarea` (body `Se va a borrar «VERIFY tarea».`). Confirm `bash .claude/skills/verify-bella/bin/drive.sh has-text "VERIFY tarea"` exits 1.
- **Collections and birthdays.** If real ones exist, tap the card to open the detail screen and `key BACK`. A `WhatsApp` button appears when the phone is complete; otherwise the card reads `Sin teléfono cargado` or `Teléfono incompleto`.
- **Proof.** `bash .claude/skills/verify-bella/bin/drive.sh shot verify-artifacts/<run-id>/agenda-<step>.png` and `bash .claude/skills/verify-bella/bin/drive.sh dump verify-artifacts/<run-id>/agenda-<step>.xml`.

## Gotchas

- `Nueva tarea` is both the top bar title of the form and the floating button of the list; use the field label `¿Qué tenés que hacer?` to detect the form.
- A task dated today appears under `Hoy`; the empty-group sections are omitted, so `Mañana` only shows if something is dated tomorrow.
- `Borrar` is on every task card; with several tasks `tap "Borrar"` hits the first. Delete only `VERIFY` cards, and keep one task on screen while testing.
- Tasks have no tap target (`Pressable` is disabled for `Tarea`), so a task cannot be opened or edited.
- The window is the next 14 days (empty-state text); a task dated beyond that does not show.
- `WhatsApp` on a `Cobro` can open an external app or browser; follow the outcomes described in `clientas.md`.
- Collections show the detail `Saldo $ ...` and birthdays `Mandale un saludo`; the `WhatsApp` button on birthdays appears only for today's birthdays. Not confirmed in code: the exact WhatsApp message text.
