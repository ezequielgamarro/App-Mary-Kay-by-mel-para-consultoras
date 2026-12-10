---
name: verify-bella
description: Drive the Bella Gestión Android app (Expo dev build) in the local emulator the way a consultant does — launch, tap through screens by their on-screen labels, capture screenshots and accessibility dumps as proof. Use to verify any UI change in this repo (clientas, productos, ventas, ajustes, inicio, login) before saying it works, or when asked to "probalo en el emulador".
---

# verify-bella

Bella Gestión is an Expo SDK 58 / React Native app (Android first). The surface a user touches is the Android app; there is no web surface worth verifying (native modules: notifications, biometrics, print, sharing). Everything here runs on this Windows machine with Git Bash.

Harness: `bash .claude/skills/verify-bella/bin/drive.sh <command>` (adb + uiautomator + `find_node.py`). Run it without arguments to print its command list. Feature recipes live in [`features/`](features/README.md): read the index, then the feature file you are verifying.

## Launch

1. Emulator: AVD `bella_pixel` (Android 35, Google Play image, Pixel 7) at `$ANDROID_HOME/emulator`. `drive.sh launch` starts it if no emulator is online, waits for `sys.boot_completed=1`, runs `adb reverse tcp:8081 tcp:8081` and opens the app.
2. App build: the dev client must be installed once, and again whenever `app.json` plugins or native dependencies change:
   `npx expo run:android --device emulator-5554` (first build ~10-20 min; it runs prebuild into the gitignored `android/` folder, then starts Metro).
   If the dev build is already installed and only JS changed, start Metro alone: `npx expo start --dev-client` (run in background).
3. Ready means usable: `drive.sh wait-text "Ingresar" 120` (login screen) or a home-screen label when a session exists. A Metro `Bundled` log line alone is not ready: the dev client may still show the "Development servers" launcher; if it does, `drive.sh tap "http://10.0.2.2:8081"` or `drive.sh tap "8081"`.
4. **Expo Go fallback** (used on 2026-12-05 because the native build failed, see Gotchas): `npx expo start --go --android --port 8081` (background) installs Expo Go and opens the app. `drive.sh` detects the mode by itself (`doctor` prints `modo=dev|go`); in Expo Go deep links are `exp://127.0.0.1:8081/--/<route>`. Expo Go runs local notifications, biometrics, print and sharing, but ignores `app.json` plugin config (channel color, permissions text).
5. `.env` must exist with `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (names only; never print or copy the values).

## Doctor

`drive.sh doctor` (read-only): emulator online and booted, `com.anonymous.bellagestion` installed, Metro answering on `127.0.0.1:8081`, and the focused window. Run it first and whenever a step behaves oddly. A red screen (`has-text "Error"` / dump shows `RedBox`) means a JS error: read Metro's log before driving further.

## Drive

- Find things by on-screen text or `accessibilityLabel` (content-desc), never by coordinates: `drive.sh tap "Guardar"`, `drive.sh wait-text "Clientas" 20`.
- Jump straight to a screen with a deep link: `drive.sh open clientas/nueva` (`bellagestion://` + the Expo Router route under `src/app/`).
- Text input: tap the field by its label, then `drive.sh type "VERIFY Ana"`. `adb input text` cannot type accents or `ñ`; use ASCII test data.
- Biometric lock: enroll a PIN and fingerprint in the AVD (Settings > Security) once; then `drive.sh finger 1` answers the system prompt.
- Data: the Supabase project is the app's only database (no local stack). Log in with the dedicated test account (`VERIFY_EMAIL` / `VERIFY_PASSWORD`, stored outside the repo in `%USERPROFILE%\.bella\verify.env`; load them with `set -a; . "$USERPROFILE/.bella/verify.env"; set +a` and never print, commit or copy them). Name every record you create `VERIFY …` and delete it at the end of the journey. Never touch records you did not create.

## Evidence

- Location: `verify-artifacts/<run-id>/` at the repo root (gitignored). `run-id` = `YYYYMMDD-HHMMSS-<feature>`.
- Per step that matters: `drive.sh shot verify-artifacts/<run-id>/<step>.png` and `drive.sh dump verify-artifacts/<run-id>/<step>.xml` (the dump is the textual proof; grep it).
- Standards: drive the real user path (taps and deep links the app exposes), not internal setters; capture the action and the resulting state; for mutations, prove persistence from a second view (reopen the list or detail after navigating away); for scheduled notices, also capture `adb shell dumpsys alarm | grep bellagestion`. WhatsApp and share sheets leave the app: prove the intent opened (the dump shows the chooser or `wa.me` handler), do not send anything.

## Cleanup

`drive.sh cleanup`: force-stops the app and shuts the emulator down only if `drive.sh launch` started it in this run (pid file in `$TMPDIR/verify-bella`). Stop Metro only if you started it (kill your own background task, never `taskkill /IM node.exe`). Delete the `VERIFY …` records you created. Evidence in `verify-artifacts/` is kept.

## Gotchas

- **Native build on Windows (solved 2026-12-05):** the SDK CMake ships ninja 1.10, which fails with paths over 260 chars (`ninja: error: ... Filename longer than 260 characters`), even from `C:/dev/bella`. Use the CMake 3.31.6 + ninja 1.12.1 that Visual Studio 2022 Build Tools already installed: put `cmake.dir=C\:/Program Files (x86)/Microsoft Visual Studio/2022/BuildTools/Common7/IDE/CommonExtensions/Microsoft/CMake/CMake` in `android/local.properties` (gitignored; forward slashes, the colon escaped) and prepend `.../Microsoft/CMake/Ninja` to `PATH` before `npx expo run:android --device bella_pixel --no-bundler`. `expo prebuild --clean` regenerates `android/` and drops that line: add it again.
- **Emulator GPU (2026-12-05):** start it with `emulator -avd bella_pixel -no-boot-anim -gpu angle_indirect`. `-gpu host` crashes on this PC (gfxstream errors) and software rendering hangs the system UI ("System UI isn't responding"; `drive.sh tap "Wait"` dismisses it). Keep `hw.ramSize=4096M`. Keep `hw.keyboard=yes` in `config.ini` so the PC keyboard types into the app (it was `no`; needs an emulator restart).
- **Git Bash path conversion:** `drive.sh` sets `MSYS_NO_PATHCONV=1` so `/sdcard/...` reaches adb intact, and converts local paths with `cygpath -m`. Keep both if you edit it.
- **Black screen after launch (2026-12-08):** if `drive.sh launch` opens the app before Metro is serving, the app stays black and the dump is empty (`doctor` may even show `Application Not Responding: com.android.systemui` as focus). Start Metro first; then `adb shell am force-stop com.anonymous.bellagestion`, `adb reverse tcp:8081 tcp:8081` and `drive.sh launch` again. The first bundle takes ~100 s (`Android Bundled 99162ms`): wait with `wait-text ... 180`.
- **Logged out without credentials:** the session survives app restarts, but if the app opens on `¡Hola de nuevo!` and `VERIFY_EMAIL`/`VERIFY_PASSWORD` are unset, only `login.md` (login, validation, `Crear cuenta`) can be driven; every other feature is unreachable for that run.
- **Typing (2026-12-08):** the AVD uses the PC keyboard (`hw.keyboard=yes`), so `key BACK` after `type` leaves the screen instead of closing the keyboard: use `drive.sh hide-kb`. Long forms put the field or `Guardar` off screen: `adb shell input swipe 540 2000 540 700 400` (with `MSYS_NO_PATHCONV=1`) before tapping. If Gboard shows `Try out your stylus`, it swallows the typed text: tap `Cancel` and run `adb shell settings put secure stylus_handwriting_enabled 0` once.
- **Native dialogs:** Android renders `Alert` buttons in upper case (`ELIMINAR`, `CANCELAR`): `tap "Eliminar"` hits the title instead. Tap the upper-case label.
- **Expo Go dev menu:** relaunching in Expo Go can open its developer menu over the app (`Reload`, `Go home`). `drive.sh key BACK` closes it; then `wait-text` the screen you expect.

## Helpers

- `bin/drive.sh`: the harness (commands documented in its header).
- `bin/find_node.py`: used by `drive.sh` to locate a node by text/content-desc in a uiautomator dump; prints the center `x y`.

Keep the map honest as the app changes: `/maintain-verification-skill`.
