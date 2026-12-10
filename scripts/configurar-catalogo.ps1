# Deja lista la actualización automática del catálogo en un solo paso:
#   1. Pide la clave service_role (se escribe oculta; no queda en el historial ni pasa por nadie más)
#      y guarda %USERPROFILE%\.bella\catalogo.json, que solo puede leer tu usuario de Windows.
#   2. Programa la tarea mensual (programar-actualizar-catalogo.ps1).
#
# Uso (PowerShell):
#   & "C:\Users\Ezequiel\Documents\App-Mary-Kay-by-mel-para-consultoras\scripts\configurar-catalogo.ps1"
# La clave está en Supabase > Project Settings > API Keys > service_role (o «secret»).

$ErrorActionPreference = 'Stop'

$url = 'https://hfweukscfwkqrixhfiqr.supabase.co'
$carpeta = Join-Path $env:USERPROFILE '.bella'
$archivo = Join-Path $carpeta 'catalogo.json'
New-Item -ItemType Directory -Force -Path $carpeta | Out-Null

$segura = Read-Host 'Pegá la clave service_role de Supabase' -AsSecureString
$clave = [System.Net.NetworkCredential]::new('', $segura).Password.Trim()
if ($clave.Length -lt 20) { throw 'Esa clave parece incompleta. No se guardó nada.' }

@{ supabaseUrl = $url; serviceRoleKey = $clave } | ConvertTo-Json | Set-Content -Path $archivo -Encoding utf8
$clave = $null

# Solo tu usuario puede leer el archivo.
icacls $archivo /inheritance:r /grant:r "$($env:USERNAME):(R,W)" | Out-Null

Write-Host "Configuración guardada en $archivo"
& (Join-Path $PSScriptRoot 'programar-actualizar-catalogo.ps1')
Write-Host 'Para probarla ahora: schtasks /Run /TN "Bella actualizar catalogo"'
