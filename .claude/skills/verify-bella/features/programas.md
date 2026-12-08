# Programas

Mis programas shows how far the consultant is in the company's recognition programs, computed from the points and discount she notes in each order (`pedidos.md`): Círculo Rosa (consecutive months with a discounted order), Consultora Estrella (points in the calendar quarter, with a level ladder) and Corte de Ventas (yearly points target). It also lists notices (`Logro`, `Recordatorio`, `Meta`). The most urgent notice and the two main cards also appear on the home screen under `Tus programas`. Nothing is edited here; it is read-only.

## Sub-features

- `programas-avisos` shows notices on top, such as `Anotá el descuento de tu pedido`, `Empezá tu Círculo Rosa`, `No cortes tu racha de N meses`.
- `programas-circulo` shows the `Círculo Rosa` card: streak text, 12 dots and `Próximo premio · Mes N: ...`.
- `programas-estrella` shows `Consultora Estrella`: `N pts`, progress, `Te faltan N puntos para <nivel>` and the ladder `Zafiro`, `Rubí`, `Diamante`, `Esmeralda`.
- `programas-corte` shows `Corte de Ventas`: `N de 50.000 puntos` and the monthly rhythm text.
- `programas-home` shows the `Tus programas` block on home with `Ver todo`, one notice and two cards.
- `programas-links` opens the Manual (`¿Cómo funciona cada programa?`) and Bella (`¿Dudas? Preguntale a Bella`).

## How to get to it (user POV)

- Choose `Mis programas` in the `Más` tab, or deep link to `programas`.
- On the home screen scroll to `Tus programas` and choose `Ver todo`, or tap the `Círculo Rosa` or `Consultora Estrella` card.

## Driving it with drive.sh

Preconditions:

- Baseline preconditions from `README.md` hold and the app is signed in.
- The numbers come from the account's real orders. Record the initial state with `dump`, then change it only with a `VERIFY pedido` that is cancelled at the end (cancelled orders are excluded from all programs).

- **Open screen.** Run `bash .claude/skills/verify-bella/bin/drive.sh open programas` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Mis programas"`, then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Círculo Rosa"`. While loading the spinner `Cargando` shows; on error `Reintentar`.
- **Círculo Rosa.** The status line is `Estás en el Círculo Rosa: N meses seguidos` or `N de 3 meses para entrar`. The sentence `Este mes ya cuenta.` or `Pedí con descuento antes del DD/MM/AAAA para sumar el mes N.` follows. A badge shows the month's level when set.
- **Estrella and Corte.** Scroll down and assert `Consultora Estrella`, `Zafiro` (ladder row `desde 3.600`) and `Corte de Ventas`. The footer states the rules are the company's December 2026 documents.
- **Change by an order.** Create a `VERIFY pedido` with points `7` and a discount chip (see `pedidos.md`), reopen `programas` and compare `Consultora Estrella` points and the `Círculo Rosa` line with the first dump. Leaving the discount chip empty adds the notice `Anotá el descuento de tu pedido`. Then cancel the order and compare again: values return to the initial state.
- **Home block.** Run `bash .claude/skills/verify-bella/bin/drive.sh launch`, scroll to `Tus programas`. Tap `Ver todo` and `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Mis programas"`; `key BACK` returns.
- **Links.** Tap `¿Cómo funciona cada programa?` to reach `Manual`; tap `¿Dudas? Preguntale a Bella` on home to reach `Preguntale a Bella` (see `manual.md`).
- **Proof.** `bash .claude/skills/verify-bella/bin/drive.sh shot verify-artifacts/<run-id>/programas-<step>.png` and `bash .claude/skills/verify-bella/bin/drive.sh dump verify-artifacts/<run-id>/programas-<step>.xml`.

## Gotchas

- Home shows only the single most urgent notice, never one of tone `Meta`, and recordatorios come first; the full list is only in `programas`.
- Notices are `Logro`, `Recordatorio` or `Meta`; the tone appears as small text above the title.
- Quarter, month limit and year of Seminario come from the device date (see `inicio.md`). The Seminario year is assumed to start in July (`CORTE_VENTAS.inicioAnio`, commented as unconfirmed in `programs/domain/programRules.ts:42`).
- For the streak only orders with a discount above 0 count; an order with `Sin descuento` does not extend the streak.
- Offline the screen shows `Sin conexión: ves lo último que se guardó en este teléfono.`.
- A failure to load programs hides the `Tus programas` block on home without any message.
- Not confirmed in code: the exact notice shown for several undiscounted orders (title is `Anotá el descuento de N pedidos`) and how the daily phone reminders built by `recordatoriosDelDia` surface (not exercised here).
