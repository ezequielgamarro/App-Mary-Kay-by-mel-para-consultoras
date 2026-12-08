# Login

Login lets a user sign in with email and password, shows validation and credential errors in place, links to account creation, and lets a signed-in user log out. When the biometric lock is on, a lock screen covers the app on open.

## Sub-features

- `login-validate` shows field errors without any network call.
- `login-bad-credentials` shows a credentials error for a wrong password.
- `login-submit` signs in with `VERIFY_EMAIL` / `VERIFY_PASSWORD` and lands on the home screen.
- `login-register-nav` opens the account creation screen and returns.
- `login-logout` signs out from the home screen or from Ajustes.
- `login-gate` shows the biometric lock screen on open when the lock is enabled.

## How to get to it (user POV)

- Open the app while signed out; the login screen is shown (`src/app/login.tsx`).
- Choose `Crear cuenta` on the login screen to reach registration (`src/app/registro.tsx`).
- Choose `Cerrar sesión` at the bottom of the home screen, or in `Ajustes` (a confirmation dialog titled `¿Cerrar sesión?` appears there).

## Driving it with drive.sh

Preconditions:

- `drive.sh doctor` is healthy.
- The app is signed out (sign out first via the logout step, or clear app data with `adb shell pm clear com.anonymous.bellagestion` and relaunch).
- `VERIFY_EMAIL` and `VERIFY_PASSWORD` are set in the environment. Use them only inside the command, never in saved artifacts.

- **Reach login.** Start the app. Run `bash .claude/skills/verify-bella/bin/drive.sh launch` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Ingresar"`. The brand `Bella Gestión`, the card title `¡Hola de nuevo!` and the subtitle `Ingresá para ver cómo va tu negocio.` are visible with the fields `Correo` and `Contraseña`.
- **Empty submit.** Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Ingresar"` and `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Ingresá un correo válido."`. The error shows under the `Correo` field (between `Correo` and `Contraseña` in the dump's bounds) and the screen does not change.
- **Missing password.** Tap the email field, type an address, then submit. Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Correo"`, `bash .claude/skills/verify-bella/bin/drive.sh type "someone@example.com"`, `bash .claude/skills/verify-bella/bin/drive.sh key BACK`, `bash .claude/skills/verify-bella/bin/drive.sh tap "Ingresar"`. The text `Ingresá tu contraseña.` appears.
- **Wrong credentials.** Fill `Contraseña` with a wrong value and submit. Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Contraseña"`, `bash .claude/skills/verify-bella/bin/drive.sh type "wrongpass123"`, `bash .claude/skills/verify-bella/bin/drive.sh key BACK`, `bash .claude/skills/verify-bella/bin/drive.sh tap "Ingresar"`. The button reads `Ingresando…` briefly, then `Correo o contraseña incorrectos.` appears in a red notice above the button (needs network).
- **Sign in.** Clear both fields (long-press select-all is not scripted; relaunch the login screen instead) and type the real values: `bash .claude/skills/verify-bella/bin/drive.sh tap "Correo"`, `bash .claude/skills/verify-bella/bin/drive.sh type "$VERIFY_EMAIL"`, `bash .claude/skills/verify-bella/bin/drive.sh tap "Contraseña"`, `bash .claude/skills/verify-bella/bin/drive.sh type "$VERIFY_PASSWORD"`, `bash .claude/skills/verify-bella/bin/drive.sh key BACK`, `bash .claude/skills/verify-bella/bin/drive.sh tap "Ingresar"`, then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Vendido este mes"`. The home screen replaces the login screen.
- **Registration navigation.** From the login screen run `bash .claude/skills/verify-bella/bin/drive.sh tap "Crear cuenta"` and `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Ya tengo cuenta"`. The registration screen shows the fields `Nombre`, `Correo` and `Contraseña` (with the helper `Mínimo 8 caracteres.`). Do not submit it: it would create a real account. Return with `bash .claude/skills/verify-bella/bin/drive.sh tap "Ya tengo cuenta"` and wait for `Ingresar`.
- **Logout.** From the home screen run `bash .claude/skills/verify-bella/bin/drive.sh tap "Cerrar sesión"` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Ingresar"`. The login screen returns. (The home button signs out directly; the Ajustes button asks `¿Cerrar sesión?` first, see `ajustes.md`.)
- **Gate on open.** With the lock enabled (see `ajustes.md`), send the app to background and reopen: `bash .claude/skills/verify-bella/bin/drive.sh key HOME`, `bash .claude/skills/verify-bella/bin/drive.sh launch`, `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Desbloquear"`. The lock screen text `La app está bloqueada. Confirmá que sos vos para entrar.` shows with the buttons `Desbloquear` and `Cerrar sesión`.
- **Proof.** After each step run `bash .claude/skills/verify-bella/bin/drive.sh shot verify-artifacts/<run-id>/login-<step>.png` and `bash .claude/skills/verify-bella/bin/drive.sh dump verify-artifacts/<run-id>/login-<step>.xml`.

## Gotchas

- Do not echo or save the typed password. The screenshot of the password field shows dots; the XML dump may expose it, so skip `dump` while the password field is filled.
- The validation order is email first: an empty form shows the email error, not the password error. The exact email-invalid text `Ingresá un correo válido.` comes from `src/core/auth/schemas.ts:7`.
- Validation errors sit under the field they belong to (`field` in `AuthResult`, fixed 2026-12-05); server errors such as wrong credentials sit under `Contraseña`. Prove placement by comparing the `bounds` y of `Correo`, the error and `Contraseña` in the dump.
- `type` cannot enter accented characters; the test account password must be ASCII-only.
- Typing into a non-empty field appends. Reach a clean login screen (relaunch after logout) before each attempt.
- Never submit `Crear cuenta`: the Supabase project is the real database and a confirmation email would be sent.
- The biometric gate only shows when the lock preference is on and a session exists; on a signed-out app it never appears.
- Not confirmed in code: the home screen is detected here by `Vendido este mes`, which is only shown after the summary loads (`src/features/home/ui/HomeScreen.tsx:~95`); if the load fails, `Reintentar` shows instead. The top bar title `Bella Gestión` is also on the login screen, so it is not a valid signed-in marker.
