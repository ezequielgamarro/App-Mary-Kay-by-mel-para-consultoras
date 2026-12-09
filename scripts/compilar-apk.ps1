<#
.SYNOPSIS
  Compila el APK de Bella Gestión para un teléfono Android (solo arm64) en C:\bg.

.DESCRIPTION
  Windows corta las rutas en 260 caracteres y el código C++ de algunas librerías
  (react-native-gesture-handler, react-native-worklets) las supera si se compila desde
  la carpeta del repo. Por eso se compila en un clon con ruta corta (C:\bg) y con el
  ninja 1.12 de Visual Studio Build Tools.

  Pasos: trae al clon la rama actual del repo (solo lo commiteado), instala dependencias
  si cambió package-lock.json, copia android/ y .env, y compila.

  -Tipo prueba : development build. Se instala una vez y la app carga el código desde la PC
                 (npm run dev): los cambios de JS se ven en segundos, sin volver a compilar.
                 Recompilar solo al agregar o actualizar una librería nativa.
  -Tipo final  : APK autónomo, con el código adentro (para usar sin la PC).

.EXAMPLE
  npm run apk:prueba
  npm run apk -- -Instalar
#>
param(
  [ValidateSet('prueba', 'final')]
  [string]$Tipo = 'final',
  # Si hay un teléfono conectado por USB (adb), instala el APK al terminar.
  [switch]$Instalar,
  [string]$Destino = 'C:\bg'
)

$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$ninja = 'C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\Common7\IDE\CommonExtensions\Microsoft\CMake\Ninja'
$inicio = Get-Date

function Paso([string]$texto) { Write-Host "`n==> $texto" -ForegroundColor Cyan }
function Revisar([string]$que) { if ($LASTEXITCODE -ne 0) { throw "Falló: $que (código $LASTEXITCODE)" } }

if (-not (Test-Path (Join-Path $ninja 'ninja.exe'))) {
  throw "No encuentro ninja 1.12 en '$ninja'. Instalá Visual Studio Build Tools con 'Herramientas de CMake de C++'."
}

$rama = (git -C $repo branch --show-current).Trim()
Revisar 'leer la rama actual'
if (git -C $repo status --porcelain) {
  Write-Warning 'Hay cambios sin commitear en el repo: no entran en el APK (se compila lo commiteado).'
}

if (-not (Test-Path (Join-Path $Destino '.git'))) {
  Paso "Clonando el repo en $Destino"
  git clone $repo $Destino
  Revisar 'clonar el repo'
}

Paso "Trayendo la rama $rama al clon"
git -C $Destino fetch --quiet origin $rama
Revisar 'traer la rama'
git -C $Destino checkout --quiet --force -B $rama FETCH_HEAD
Revisar 'cambiar a la rama'

$lock = (Get-FileHash (Join-Path $Destino 'package-lock.json')).Hash
$marca = Join-Path $Destino 'node_modules\.lock-instalado'
if (-not (Test-Path $marca) -or (Get-Content $marca) -ne $lock) {
  Paso 'Instalando dependencias (cambió package-lock.json)'
  Push-Location $Destino
  try { npm ci --no-audit --no-fund; Revisar 'npm ci' } finally { Pop-Location }
  Set-Content $marca $lock
}

Paso 'Copiando android/ y .env'
robocopy (Join-Path $repo 'android') (Join-Path $Destino 'android') /E /XD build .gradle .cxx .kotlin /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Falló la copia de android/ (robocopy $LASTEXITCODE)" }
Copy-Item (Join-Path $repo '.env') (Join-Path $Destino '.env') -Force

# Más memoria para Gradle (8 núcleos, 20 GB) y caché de compilación: rearmar después de
# cambios chicos tarda minutos en vez de rehacer todo.
$props = Join-Path $Destino 'android\gradle.properties'
$texto = (Get-Content $props -Raw) -replace '(?m)^org\.gradle\.jvmargs=.*$', 'org.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=1024m'
if ($texto -notmatch '(?m)^org\.gradle\.caching=') { $texto = $texto.TrimEnd() + "`norg.gradle.caching=true`n" }
Set-Content $props $texto -NoNewline

$tarea = if ($Tipo -eq 'prueba') { 'assembleDebug' } else { 'assembleRelease' }
$variante = if ($Tipo -eq 'prueba') { 'debug' } else { 'release' }

Paso "Compilando ($tarea, solo arm64)"
$env:PATH = "$ninja;$env:PATH"
Push-Location (Join-Path $Destino 'android')
try {
  .\gradlew.bat $tarea -PreactNativeArchitectures=arm64-v8a --console=plain
  Revisar 'la compilación'
} finally { Pop-Location }

$apk = Join-Path $Destino "android\app\build\outputs\apk\$variante\app-$variante.apk"
$salida = Join-Path $Destino 'apks'
New-Item -ItemType Directory -Force $salida | Out-Null
$final = Join-Path $salida ("bella-{0}-{1:yyyyMMdd-HHmm}.apk" -f $Tipo, (Get-Date))
Copy-Item $apk $final

$minutos = [math]::Round(((Get-Date) - $inicio).TotalMinutes, 1)
Paso "Listo en $minutos min: $final"

if ($Instalar) {
  Paso 'Instalando en el teléfono conectado'
  adb install -r $final
  Revisar 'adb install'
}
