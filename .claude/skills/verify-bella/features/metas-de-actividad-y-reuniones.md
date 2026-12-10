# Metas de actividad y reuniones

Metas de actividad are goals per day, week or month (products sold, sales, money, new clients, orders, facials, meetings or a free-text «Otra»). The consultant creates, edits and removes her own goals; goals her director set show «Te la puso <nombre>» and have no `Editar`/`Quitar`. Reuniones are in-person meetings a director creates for her team; the form has a date field and an hour field with a tap picker.

## Sub-features

- `metas-create` creates a goal from `¿Qué querés medir?`, `¿Cada cuánto?`, `¿Cuántos?` and `Guardar meta`.
- `metas-edit` edits period, amount and title of an own goal (`Editar` → `Editar meta`, type locked under `Qué medís (no se cambia)`, `Guardar cambios`).
- `metas-log` adds or undoes manual progress with `+1` / `Deshacer` (facials, meetings, «Otra»).
- `metas-remove` removes an own goal (`Quitar` → native dialog `QUITAR`).
- `metas-midnight` the list re-reads goals after midnight or when the app returns to the foreground (unit test `src/core/date/useToday.test.ts`; not driven live).
- `reuniones-hour` the hour field (`Hora (opcional)`) accepts typing or the clock button `Elegir hora`: hours 7 to 22, minutes 00/15/30/45 (disabled until an hour is picked), `Listo` closes it.

## How to get to it (user POV)

- `Metas de actividad` shortcut on home or in `Más`, or deep link `objetivos` / `objetivos/nueva`.
- `Reuniones` shortcut on home or in `Más`, or deep link `reuniones` / `reuniones/nueva` (the `+` button only shows with a team; the deep link opens the form anyway).

## Driving it with drive.sh

Preconditions:

- Baseline preconditions from `README.md`. The test account (no team) is enough for everything here.
- Name every goal `VERIFY …` (type «Otra (la escribís vos)» so it has a title) and remove it at the end.

- **Create.** `open objetivos/nueva`, `tap "Otra (la escribís vos)"`, tap the placeholder `Llamar clientas` and `type "VERIFY llamadas"`, `hide-kb`; tap the `¿Cuántos?` field by its EditText bounds (its helper `Por ejemplo: 3` is a separate text node, tapping it does not focus the field), `type "3"`, `hide-kb`, `tap "Guardar meta"`. Then `open objetivos`: card `VERIFY llamadas`, `3 veces por semana`, `0 de 3`, buttons `Editar` and `Quitar`.
- **Edit.** Tap `Editar`: title `Editar meta`, `Qué medís (no se cambia)` / `Otra meta`, fields prefilled. Pick `Por mes`, replace the amount with `5`, `Guardar cambios`: the list shows `5 veces por mes` under `Este mes` (reloaded from the database).
- **Hour picker.** `open reuniones/nueva`, swipe up, `tap "Elegir hora"`: grid `7`…`22`, minutes greyed out. Tap `19` then `30`: the field reads `19:30` and both are filled in primary color. Do not save the meeting.
- **Cleanup.** `open objetivos`, `Quitar`, then `tap "QUITAR"`: `Todavía no tenés metas`.

## Gotchas

- On this PC `dump` can lag behind the screen right after a navigation (it returned the previous screen while `shot` showed the new one). After a tap that navigates, trust `shot` or wait a few seconds and dump again.
- Typing while the wrong field has focus appends to the previous field: check with `shot` before saving.
- If the dev client cannot reach Metro it shows a `loadJSBundleFromAssets` red screen. Installing the release APK (`C:\bg\apks\*.apk`, `adb install -r`) is a valid way to verify; deep links work the same.
