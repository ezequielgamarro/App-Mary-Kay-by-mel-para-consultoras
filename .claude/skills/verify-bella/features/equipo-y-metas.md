# Equipo y metas

Metas holds the monthly goal: a required sales target and an optional profit target for the current month, which the home screen turns into progress. Equipo handles the sponsor relationship: the consultant's own invitation code, joining a director's team (sharing her month's sales, goal and points) and, when she has team members, a monthly view of their shared numbers.

## Sub-features

- `metas-set` saves the goal of the month from `Meta de ventas ($)` and `Meta de ganancia ($, opcional)`.
- `metas-validate` shows the amount errors.
- `metas-remove` removes the goal after a confirmation dialog.
- `equipo-code` shows `Tu código de invitación` with `Compartir código`.
- `equipo-join` joins a director with `Código de tu directora` and `Unirme al equipo`.
- `equipo-sharing` toggles the sharing switch and leaves the team (`Salir del equipo`).
- `equipo-members` shows `Mi equipo` with the month selector and each member's numbers.

## How to get to it (user POV)

- Choose `Meta del mes` in the `Más` tab or the home shortcuts, or `Definir meta del mes` on the home goal card (only shown while no goal exists), or deep link to `metas`.
- Choose `Equipo` in the `Más` tab, or deep link to `equipo`.

## Driving it with drive.sh

Preconditions:

- Baseline preconditions from `README.md` hold and the app is signed in.
- The goal is one record per month and cannot be prefixed. Read the current goal first with `dump` and restore exactly the same values (or removal) at the end. Do not join a real team or share real numbers.

- **Open goal.** Run `bash .claude/skills/verify-bella/bin/drive.sh open metas` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Meta del mes"`. Under the month name the fields are `Meta de ventas ($)`, `Meta de ganancia ($, opcional)`, buttons `Guardar meta`, `Cancelar`, plus `Quitar meta` only when a goal exists.
- **Validation.** Clear the sales field and tap `Guardar meta`: `Ingresá la meta de ventas en pesos, por ejemplo 500.000.`.
- **Save and see it on home.** Type a value, `key BACK`, tap `Guardar meta`, then `bash .claude/skills/verify-bella/bin/drive.sh launch` and `bash .claude/skills/verify-bella/bin/drive.sh wait-text "de tu meta de"` (the home card then shows `<n> % de tu meta de $ ...`; see `inicio.md`).
- **Restore.** Re-enter the original value or tap `Quitar meta` then `Quitar` in the dialog (body `Se va a quitar la meta de <mes>. Tus ventas no se tocan.`).
- **Open team.** Run `bash .claude/skills/verify-bella/bin/drive.sh open equipo` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Tu código de invitación"`. The code is selectable text; `Compartir código` opens the share sheet (close with `key BACK`).
- **Director section.** Without a director the screen shows `Mi directora`, the field `Código de tu directora` and `Unirme al equipo`. Do not submit a code. With one, it shows `Estás en el equipo de <nombre>.`, a switch row, `Tu directora nunca ve tus clientas, tus deudas, tus productos ni tus cobros.` and `Salir del equipo`.
- **Members.** Only when someone joined with her code: `Mi equipo`, buttons `Ver mes anterior` / `Ver mes siguiente`, the card `Puntos del equipo (solo quienes comparten)` or `Nadie compartió números de este mes.`, and per member `Sacar del equipo`.
- **Proof.** `bash .claude/skills/verify-bella/bin/drive.sh shot verify-artifacts/<run-id>/equipo-y-metas-<step>.png` and `bash .claude/skills/verify-bella/bin/drive.sh dump verify-artifacts/<run-id>/equipo-y-metas-<step>.xml`.

## Gotchas

- The goal screen needs the exact state restored; running it on the owner's account changes a real number visible on home.
- `Ver mes siguiente` is disabled in the current month; the month label is capitalised (for example `Diciembre 2026`).
- Joining, leaving and removing members change another person's data; never exercise them on real codes. With no second test account, only the empty/director-less state of `equipo` is reachable.
- `Meta del mes` is both a top bar title and a menu label; `wait-text` matches either, so also check for `Meta de ventas ($)`.
- The code field forces uppercase and a maximum of 14 characters.
- Not confirmed in code: the error messages of `join` (from `team/application`, not read), the `Compartir código` message text, and the `Cancelar` label behaviour beyond `router.back()`.
