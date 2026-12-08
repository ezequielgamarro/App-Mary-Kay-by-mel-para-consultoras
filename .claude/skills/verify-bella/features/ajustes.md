# Ajustes

Ajustes lets a user turn on a daily notice with a chosen hour, turn on a biometric lock that asks for fingerprint, face or phone PIN when the app opens or returns from background, and sign out.

## Sub-features

- `ajustes-open` opens the screen from the home top bar.
- `ajustes-notice-toggle` turns the daily notice on and off and asks for notification permission.
- `ajustes-notice-hour` changes the notice hour and reschedules it.
- `ajustes-lock-toggle` enables the biometric lock after a successful prompt.
- `ajustes-lock-gate` shows the lock screen after backgrounding and unlocks with the fingerprint.
- `ajustes-logout` signs out after a confirmation dialog.

## How to get to it (user POV)

- Choose the settings icon in the home top bar (accessibility label `Ajustes`).
- Open the deep link `bellagestion://ajustes`.

## Driving it with drive.sh

Preconditions:

- Baseline preconditions from `README.md` hold and the app is signed in.
- For the lock journey, the AVD has a screen lock PIN and one fingerprint enrolled (Settings, Security, set a PIN, then add a fingerprint; when asked to touch the sensor run `bash .claude/skills/verify-bella/bin/drive.sh finger 1`). Without them the toggle shows `Primero cargá una huella o tu rostro en los ajustes del teléfono.` and the journey is blocked.
- Both switches start off. Leave them off at the end.

- **Open.** Run `bash .claude/skills/verify-bella/bin/drive.sh open ajustes` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Avisos del día"`. The top bar `Ajustes` shows two rows, `Avisos del día` (hint `Un resumen con cobros, cumpleaños y stock bajo, a la hora que elijas.`) and `Bloqueo con huella o rostro`, plus the button `Cerrar sesión`.
- **Notice on.** Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Avisos del día"`. On Android 13+ a system permission dialog appears; accept it with `bash .claude/skills/verify-bella/bin/drive.sh tap "Permitir"` (check the exact label with `dump`). Then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Hora del aviso: 09:00"`. The hour chips (group `Hora del aviso`, items like `Avisar a las 09:00`) appear, the default being 09:00.
- **Prove scheduling.** Run `adb shell dumpsys alarm | grep -i bellagestion` and `adb shell dumpsys notification --noredact | grep -i -A3 bellagestion`. The first shows pending alarms for `com.anonymous.bellagestion`; the second lists the channel `Avisos del día` (id `avisos`). Save both outputs under `verify-artifacts/<run-id>/`.
- **Change hour.** Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Avisar a las 10:00"` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Hora del aviso: 10:00"`. Repeat the `dumpsys alarm` command and require that the alarm trigger times moved to 10:00 local time.
- **Notice off.** Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Avisos del día"`. The hour block disappears (`bash .claude/skills/verify-bella/bin/drive.sh has-text "Hora del aviso"` exits 1) and the `dumpsys alarm` output has no more entries for the package.
- **Permission denied path.** After denying the permission, the notice reads `No pudimos activar los avisos porque las notificaciones están bloqueadas. Activalas desde los ajustes del teléfono.` and the button `Abrir ajustes del teléfono` appears.
- **Lock on.** Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Bloqueo con huella o rostro"`. The system biometric prompt shows `Confirmá que sos vos para activar el bloqueo`. Run `bash .claude/skills/verify-bella/bin/drive.sh finger 1`. The switch row turns on (`bash .claude/skills/verify-bella/bin/drive.sh dump verify-artifacts/<run-id>/ajustes-lock.xml` shows the row with checked state).
- **Gate.** Run `bash .claude/skills/verify-bella/bin/drive.sh key HOME`, wait a few seconds, then `bash .claude/skills/verify-bella/bin/drive.sh launch` and `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Desbloquear"`. The screen `La app está bloqueada. Confirmá que sos vos para entrar.` covers the app.
- **Unlock.** Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Desbloquear"`; the prompt `Desbloqueá Bella Gestión` appears. Run `bash .claude/skills/verify-bella/bin/drive.sh finger 1` then `bash .claude/skills/verify-bella/bin/drive.sh wait-text "Ajustes"`. The previous screen is shown again (navigation was kept).
- **Failed unlock.** Instead of `finger 1`, run `bash .claude/skills/verify-bella/bin/drive.sh finger 2` (a fingerprint that is not enrolled). The text `No pudimos verificar que seas vos. Probá de nuevo.` appears and the app stays locked.
- **Lock off.** Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Bloqueo con huella o rostro"`, then `bash .claude/skills/verify-bella/bin/drive.sh finger 1` at the prompt `Confirmá que sos vos para desactivar el bloqueo`. Repeat the HOME / launch cycle and require that `Desbloquear` does not appear (`bash .claude/skills/verify-bella/bin/drive.sh has-text "Desbloquear"` exits 1).
- **Logout.** Run `bash .claude/skills/verify-bella/bin/drive.sh tap "Cerrar sesión"`. A dialog titled `¿Cerrar sesión?` with the text `Vas a necesitar conexión para volver a entrar.` appears. Tapping `Cancelar` keeps the session. Only confirm if the run needs the login screen.
- **Proof.** Capture `bash .claude/skills/verify-bella/bin/drive.sh shot verify-artifacts/<run-id>/ajustes-<step>.png` for each state and the `adb` command outputs as text files next to them.

## Gotchas

- The row is a single switch control labelled with the title; tap the title text (`Avisos del día`, `Bloqueo con huella o rostro`), not the little switch drawing, which is hidden from accessibility.
- `adb shell input text` and `drive.sh finger` only act on the emulator; `adb emu finger touch` requires the fingerprint to be enrolled first, otherwise the prompt stays open.
- Alarm and notification dump formats vary by Android version; if `grep bellagestion` finds nothing, search the package `com.anonymous.bellagestion` instead and report the raw output. The dump proves scheduling, not the notification text; the notice fires at the chosen hour and is not worth waiting for.
- The notice schedule is rebuilt each time the app opens (`syncNotices`); a stale alarm list right after a toggle may need a few seconds. The message `No pudimos actualizar los avisos ahora. Se van a actualizar la próxima vez que abras la app.` indicates the rebuild failed.
- Preferences are stored on the phone, not in the database, so this feature does not create Supabase data.
- Leaving the biometric lock on blocks every later drive.sh step behind the lock screen. Always turn it off before finishing; if the run is aborted, the recovery is `bash .claude/skills/verify-bella/bin/drive.sh launch`, `bash .claude/skills/verify-bella/bin/drive.sh tap "Desbloquear"`, `bash .claude/skills/verify-bella/bin/drive.sh finger 1`, then disable it.
- The lock only applies while signed in; with a locked app, the lock button `Cerrar sesión` signs out without biometrics.
- Not confirmed in code: the system permission dialog button label (system UI) and the exact text shown when the biometric prompt is cancelled (the code maps it to `No pudimos verificar que seas vos. Probá de nuevo.` in `useSettings.ts:49`, not verified at runtime).
