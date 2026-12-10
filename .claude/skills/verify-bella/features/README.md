# Bella Gestión verification map

This directory is the maintained source for verifying the user-facing behavior of Bella Gestión, an Expo / React Native Android app for beauty consultants. Read this index before driving the app, then use the matching feature file as the recipe.

## Baseline preconditions

- Android emulator AVD `bella_pixel` (override with `VERIFY_AVD`). `drive.sh launch` starts it if no emulator is online.
- The dev build is installed (`npx expo run:android`, package `com.anonymous.bellagestion`) and Metro runs on port 8081 (`npx expo start --dev-client`).
- Run `bash .claude/skills/verify-bella/bin/drive.sh doctor` and require `boot=ok app=instalada metro=ok`.
- The app is logged in with a dedicated test account. Credentials come from the env vars `VERIFY_EMAIL` and `VERIFY_PASSWORD`. Never write them to a file, a command echoed into artifacts, or a commit. If they are unset and the app is logged out, report the run as blocked.
- The Supabase project is the app's only database. There is no disposable copy. Every journey that creates data must name it with the prefix `VERIFY ` (for example `VERIFY Clienta 1`) and delete it before finishing. Never touch records that lack the prefix.
- The biometric lock must be off at the start of every run unless the recipe says otherwise.

## Driving conventions

- Every command is `bash .claude/skills/verify-bella/bin/drive.sh <command>`; run it from the repo root.
- Deep link with `open <route>` (scheme `bellagestion://`). Routes are the files under `src/app/`, for example `ajustes`, `clientas/nueva`, `productos/importar`. `open` needs a non-empty route; for the home screen use `launch`.
- Wait for a screen with `wait-text "<on-screen label>"` instead of fixed sleeps. Use `has-text` for assertions (exit 0 = present, 1 = absent).
- `tap` matches `text` or `content-desc` exactly, then by containment. Fields are found by their label; tap the field first, then `type`.
- `type` goes through adb `input text`: spaces work, accented characters (á é í ó ú ñ ¿ ¡) and emoji cannot be typed. Use ASCII fixture values.
- Close the keyboard with `hide-kb` before tapping buttons it covers.
- Labels are Spanish and quoted verbatim, accents included.
- Finish with `cleanup`, which only shuts down an emulator that `launch` started.

## Proof and skip reporting

- Save evidence under `verify-artifacts/<run-id>/` (gitignored): a `shot` PNG and a `dump` XML for each observable result, named `<feature>-<step>.png/.xml`.
- Capture the state before and after an action, not only the final screen.
- Mutation proof includes a second view of the stored value: reopen the list or detail screen, or use the app's own list after a relaunch.
- Record the feature file and entry point used with every artifact.
- Report an unreachable path with the attempted command and the unmet precondition. Do not report a skipped path as verified through a different one.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior. It then uses exactly four H2 sections in this order.

1. `Sub-features` lists short IDs with one line for each behavior.
2. `How to get to it (user POV)` lists every user entry point.
3. `Driving it with drive.sh` starts with `Preconditions:` and uses labeled bullets that pair each user action with an exact command and observable result.
4. `Gotchas` lists traps that can waste or invalidate a verification run.

## Features

- [Login](./login.md) covers sign-in, validation errors, navigation to account creation, logout and the biometric gate on open.
- [Clientas](./clientas.md) covers the client list, creation, detail, WhatsApp messages and the account-statement PDF.
- [Productos](./productos.md) covers the product list, creation, CSV import and the stock PDF.
- [Ajustes](./ajustes.md) covers the daily notice, its hour and the biometric lock.
- [Inicio](./inicio.md) covers the home screen totals that come from the `home_summary` RPC.
- [Ventas](./ventas.md) covers the sales list, registering a sale, collections and cancelling a sale.
- [Pedidos](./pedidos.md) covers the order history, quick order with points and discount chips, order detail and the `reponer` restock list.
- [Gastos y notas](./gastos-y-notas.md) covers the expense list and form and the notes list, search and editor.
- [Agenda](./agenda.md) covers due collections, birthdays and tasks grouped by day.
- [Equipo y metas](./equipo-y-metas.md) covers the monthly goal and the team (invitation code, director, members).
- [Metas de actividad y reuniones](./metas-de-actividad-y-reuniones.md) covers activity goals (create, edit, +1, remove, midnight refresh) and the meeting hour picker.
- [Programas](./programas.md) covers Círculo Rosa, Consultora Estrella, Corte de Ventas and the program notices on home.
- [Manual y Bella](./manual.md) covers the Manual topics and the local chat with Bella.
