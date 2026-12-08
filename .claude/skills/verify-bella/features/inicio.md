# Inicio

Inicio is the home screen (first tab `Inicio`). After login it shows the month's sales, profit, goal progress, the amount to collect, the stock value at cost, quick shortcuts, the program progress block (see `programas.md`), a stock alert and the clients who owe money. The totals come from the `home_summary` database function.

## Sub-features

- `inicio-totals` shows `Vendido este mes`, sales count, profit and expenses.
- `inicio-goal` shows goal progress or the button to define one.
- `inicio-cards` shows `Por cobrar` and `Tu mercadería (al costo)`.
- `inicio-debtors` lists clients with a pending balance, or `Nadie te debe nada por ahora.`.
- `inicio-nav` quick shortcuts (`Productos`, `Pedidos`, `Agenda`, `Nueva clienta`, `Gastos`, `Notas`, `Meta del mes`) and the bottom tab bar (`Inicio`, `Clientas`, `Vender`, `Mis ventas`, `Más`).
- `inicio-offline` shows the stale-data notice without connection.

## How to get to it (user POV)

- Sign in; the home screen is the landing page.
- Go back to the root of the navigation stack.
- There is no dedicated route name; the top bar title is `Bella Gestión`.

## Driving it with drive.sh

Preconditions:

- Baseline preconditions from `README.md` hold and the app is signed in with the lock off.
- To compare numbers, query the database read-only for the test account (for example by calling `home_summary` with the Supabase tooling) and keep that output as evidence. Do not change data other than `VERIFY ` records.

- **Open home.** Run `bash .claude/skills/verify-bella/bin/drive.sh launch` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Vendido este mes"`. The hero card shows the label `Vendido este mes`, a peso amount, a line like `N ventas · ganancia $ ...` (`1 venta` in the singular).
- **Cards.** Run `bash .claude/skills/verify-bella/bin/drive.sh has-text "Por cobrar"` and `bash .claude/skills/verify-bella/bin/drive.sh has-text "Tu mercadería (al costo)"`. Both exit 0, each with a peso amount below it.
- **Goal.** If there is no goal the hero card shows the button `Definir meta del mes` (tap it to reach route `metas`); with a goal the card shows `<n> % de tu meta de $ ...` and there is no button: change it from the shortcut `Meta del mes`.
- **Debtors.** The section title `Clientas con saldo` shows rows (name, note, balance) or `Nadie te debe nada por ahora.`. Tap a row to reach the client detail (see `clientas.md`).
- **Stock alert.** When products are out of stock or low, a line `Atención en productos: N sin stock, N con stock bajo` appears.
- **Navigation.** Tap a shortcut by its label, for example `bash .claude/skills/verify-bella/bin/drive.sh tap "Pedidos"`, and wait for that screen. The tab `Vender` opens `ventas/nueva`; the tab `Más` lists every section plus `Ajustes` and `Cerrar sesión`. `Ver clientas` (next to `Clientas con saldo`) opens the client list.
- **Reflect a change.** After creating a `VERIFY ` product or sale and deleting it, return to home. The totals refresh on focus; compare `Tu mercadería (al costo)` or `Por cobrar` before and after.
- **Totals vs. database.** Compare the displayed amounts with the RPC result run by the harness for the same day; amounts are shown as Argentine pesos, so `1.234,50` in the app equals `123450` cents in the data.
- **Proof.** Run `bash .claude/skills/verify-bella/bin/drive.sh shot verify-artifacts/<run-id>/inicio-<step>.png` and `bash .claude/skills/verify-bella/bin/drive.sh dump verify-artifacts/<run-id>/inicio-<step>.xml`, and store the database output next to them.

## Gotchas

- `drive.sh open` needs a non-empty route, so it cannot target the home screen; use `launch` (monkey launch brings the existing task to front) or navigate back with `key BACK`.
- Wait for `Vendido este mes` before asserting: while loading only the spinner `Cargando` shows, and on failure `Reintentar` appears instead of the totals.
- `Gastos $ ... · ganancia neta $ ...` shows only if there are expenses this month; the goal lines show only if a goal exists.
- Amounts are rendered with a non-breaking space or currency sign depending on the formatter (`src/core/money/formatArs`); match on the label next to them, not on the exact string, unless the format was captured first with `dump`.
- The month and `p_today` are taken from the device date; an emulator with a wrong clock changes the totals.
- Without connection the screen shows the notice `Sin conexión: ves lo último que se guardó en este teléfono.` and the cached numbers.
- `Cerrar sesión` is no longer on home: it lives in the tab `Más` (with a confirmation dialog `¿Cerrar sesión?`) and in `Ajustes`. Do not confirm it mid-run.
- Not confirmed in code: the exact peso string format and the `vencida` note text for debtors (it comes from the `nota` field built in `src/features/home/data/homeTotalsMapper.ts`, not read).
