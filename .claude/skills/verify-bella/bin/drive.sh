#!/usr/bin/env bash
# Harness de verificación de Bella Gestión en un emulador Android (adb + uiautomator).
# Uso: bash .claude/skills/verify-bella/bin/drive.sh <comando> [args]
# Comandos:
#   doctor                      Chequeo de solo lectura: emulador, app instalada, Metro.
#   launch                      Arranca el AVD (si no hay uno) y abre la app (build de desarrollo o Expo Go).
#   open <ruta>                 Abre una ruta de Expo Router por deep link (ej. ajustes, clientas/nueva).
#   wait-text <texto> [seg]     Espera a que aparezca un texto o content-desc en pantalla (def. 30 s).
#   has-text <texto>            Sale 0 si el texto está en pantalla ahora, 1 si no.
#   tap <texto>                 Toca el elemento cuyo text o content-desc coincide (exacto, luego contiene).
#   type <texto>                Escribe en el campo con foco (espacios soportados, sin tildes: limitación de adb).
#   key <BACK|ENTER|HOME|TAB>   Envía una tecla (BACK con el teclado de la PC sale de la pantalla).
#   hide-kb                     Cierra el teclado en pantalla sin salir (tecla Esc).
#   finger [id]                 Simula la huella cargada en el AVD (def. 1).
#   dump <archivo.xml>          Guarda el árbol de accesibilidad actual.
#   shot <archivo.png>          Guarda una captura de pantalla.
#   cleanup                     Cierra la app y apaga SOLO el emulador que arrancó launch.
set -euo pipefail
# Git Bash convierte rutas como /sdcard/... a rutas de Windows: desactivarlo para adb.
export MSYS_NO_PATHCONV=1

DEV_PKG="com.anonymous.bellagestion"
GO_PKG="host.exp.exponent"
SCHEME="bellagestion"
AVD="${VERIFY_AVD:-bella_pixel}"
SDK="${ANDROID_HOME:-${LOCALAPPDATA:-}/Android/Sdk}"
EMULATOR="$SDK/emulator/emulator"
STATE_DIR="${VERIFY_STATE_DIR:-${TMPDIR:-/tmp}/verify-bella}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
winpath() { if command -v cygpath >/dev/null; then cygpath -m "$1"; else echo "$1"; fi; }
mkdir -p "$STATE_DIR"

die() { echo "ERROR: $*" >&2; exit 1; }
serial() { adb devices | awk '/^emulator-[0-9]+\tdevice$/{print $1; exit}'; }
ADB() { local s; s="$(serial)"; [ -n "$s" ] || die "no hay emulador en línea"; adb -s "$s" "$@"; }

dump_xml() {
  local out="${1:-$STATE_DIR/ui.xml}"
  ADB shell uiautomator dump /sdcard/verify-ui.xml >/dev/null 2>&1 || true
  mkdir -p "$(dirname "$out")"
  # adb es un .exe de Windows: la ruta local va en formato C:/... (sin conversión automática).
  ADB pull /sdcard/verify-ui.xml "$(winpath "$out")" >/dev/null 2>&1 || die "no se pudo leer la pantalla"
  echo "$out"
}

# Devuelve "x y" del centro del nodo que coincide con el texto, o nada.
find_node() {
  local xml
  xml="$(dump_xml)" || return 0
  python -I "$(winpath "$HERE/find_node.py")" "$(winpath "$xml")" "$1"
}


# Modo de ejecución: el build de desarrollo si está instalado; si no, Expo Go (sin plugins nativos propios).
app_mode() {
  if ADB shell pm path "$DEV_PKG" >/dev/null 2>&1; then echo dev
  elif ADB shell pm path "$GO_PKG" >/dev/null 2>&1; then echo go
  else echo none; fi
}
app_pkg() { [ "$(app_mode)" = dev ] && echo "$DEV_PKG" || echo "$GO_PKG"; }
# URL de una ruta de Expo Router en cada modo.
route_url() { [ "$(app_mode)" = dev ] && echo "$SCHEME://$1" || echo "exp://127.0.0.1:8081/--/$1"; }

cmd="${1:-}"; shift || true
case "$cmd" in
  doctor)
    s="$(serial)"; [ -n "$s" ] || die "no hay emulador en línea (correr: drive.sh launch)"
    boot="$(adb -s "$s" shell getprop sys.boot_completed | tr -d '\r')"
    [ "$boot" = "1" ] || die "$s todavía está arrancando"
    mode="$(app_mode)"; [ "$mode" != none ] || die "no está ni el build de desarrollo ni Expo Go (correr: npx expo run:android o npx expo start --go --android)"
    metro="caído"; curl -s --max-time 3 http://127.0.0.1:8081/status | grep -q running && metro="ok"
    focus="$(adb -s "$s" shell dumpsys window | grep -m1 mCurrentFocus | tr -d '\r' | sed 's/^ *//')"
    echo "emulador=$s boot=ok modo=$mode metro=$metro foco=$focus"
    [ "$metro" = "ok" ] || die "Metro no responde en :8081 (correr: npx expo start --dev-client)"
    ;;
  launch)
    if [ -z "$(serial)" ]; then
      "$EMULATOR" -avd "$AVD" -no-snapshot-save -no-boot-anim >"$STATE_DIR/emulator.log" 2>&1 &
      echo $! >"$STATE_DIR/emulator.pid"
      adb wait-for-device
    fi
    until [ "$(ADB shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; do sleep 2; done
    ADB reverse tcp:8081 tcp:8081 >/dev/null
    if [ "$(app_mode)" = dev ]; then
      ADB shell monkey -p "$DEV_PKG" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
    else
      ADB shell am start -a android.intent.action.VIEW -d "exp://127.0.0.1:8081" "$GO_PKG" >/dev/null
    fi
    echo "app abierta en $(serial)"
    ;;
  open)
    [ -n "${1:-}" ] || die "falta la ruta"
    url="$(route_url "$1")"
    ADB shell am start -W -a android.intent.action.VIEW -d "$url" "$(app_pkg)" >/dev/null
    echo "abierta $url"
    ;;
  wait-text)
    t="${1:?falta el texto}"; limit="${2:-30}"; end=$((SECONDS + limit))
    while [ $SECONDS -lt $end ]; do
      if [ -n "$(find_node "$t")" ]; then echo "visible: $t"; exit 0; fi
      sleep 1
    done
    die "no apareció «$t» en ${limit}s"
    ;;
  has-text)
    [ -n "$(find_node "${1:?falta el texto}")" ]
    ;;
  tap)
    xy="$(find_node "${1:?falta el texto}")"; [ -n "$xy" ] || die "no encontré «$1» en pantalla"
    ADB shell input tap $xy; echo "toqué «$1» en $xy"
    ;;
  type)
    ADB shell input text "$(printf '%s' "${1:?falta el texto}" | sed 's/ /%s/g')"
    ;;
  key)
    ADB shell input keyevent "KEYCODE_${1:?falta la tecla}"
    ;;
  hide-kb)
    ADB shell input keyevent KEYCODE_ESCAPE
    ;;
  finger)
    ADB emu finger touch "${1:-1}"
    ;;
  dump)
    dump_xml "${1:?falta el archivo}"
    ;;
  shot)
    out="${1:?falta el archivo}"; mkdir -p "$(dirname "$out")"
    ADB exec-out screencap -p >"$out"; echo "$out"
    ;;
  cleanup)
    s="$(serial)"; [ -n "$s" ] && adb -s "$s" shell am force-stop "$(app_pkg)" || true
    if [ -f "$STATE_DIR/emulator.pid" ]; then
      [ -n "$s" ] && adb -s "$s" emu kill >/dev/null 2>&1 || true
      rm -f "$STATE_DIR/emulator.pid"
      echo "emulador apagado (lo había arrancado launch)"
    else
      echo "app cerrada; el emulador no lo arrancó esta corrida, queda encendido"
    fi
    rm -f "$STATE_DIR/ui.xml"
    ;;
  *)
    sed -n '2,17p' "$0"; exit 2
    ;;
esac
