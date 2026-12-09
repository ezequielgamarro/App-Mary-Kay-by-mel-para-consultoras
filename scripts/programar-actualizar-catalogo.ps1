# Programa la actualización mensual del catálogo (precios y puntos) en el Programador de tareas de
# Windows: el día 2 de cada mes a las 10:00, con la sesión de Windows abierta.
#
# Requisitos:
#   * ego lite instalado y con la página de pedidos de Mary Kay con la sesión iniciada.
#   * %USERPROFILE%\.bella\catalogo.json con { "supabaseUrl": "...", "serviceRoleKey": "..." }.
#
# Uso (PowerShell, una sola vez):
#   & "C:\Users\Ezequiel\Documents\App-Mary-Kay-by-mel-para-consultoras\scripts\programar-actualizar-catalogo.ps1"
# Para probarla ya:   schtasks /Run /TN "Bella actualizar catalogo"
# Para sacarla:       schtasks /Delete /TN "Bella actualizar catalogo" /F

$ErrorActionPreference = 'Stop'

$script = Join-Path $PSScriptRoot 'actualizar-catalogo.mjs'
$url = 'file:///' + ($script -replace '\\', '/')
$carpeta = Join-Path $env:USERPROFILE '.bella'
$log = Join-Path $carpeta 'actualizar-catalogo.log'
$cmd = Join-Path $carpeta 'actualizar-catalogo.cmd'
New-Item -ItemType Directory -Force -Path $carpeta | Out-Null

$ego = (Get-Command ego-browser -ErrorAction Stop).Source

# schtasks limita el largo del comando: la tarea corre un .cmd corto que deja todo en el registro.
@"
@echo off
"$ego" nodejs -e "await import('$url')" >> "$log" 2>&1
"@ | Set-Content -Path $cmd -Encoding ascii

schtasks /Create /F /TN 'Bella actualizar catalogo' /SC MONTHLY /D 2 /ST 10:00 /TR "`"$cmd`"" | Out-Null
if ($LASTEXITCODE -ne 0) { throw "schtasks no pudo crear la tarea (código $LASTEXITCODE)." }

Write-Host "Listo. Se corre el día 2 de cada mes a las 10:00. Registro en $log"
