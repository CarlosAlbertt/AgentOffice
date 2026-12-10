#Requires -Version 5.1
<#
.SYNOPSIS
  Sets up AgentOffice on Windows and connects it to Claude Code, in one go.

.DESCRIPTION
  1. Checks Node.js (for the hook) and Docker Desktop.
  2. Creates .env with random secrets if it does not exist (never printed).
  3. Stores the hook token in the user variable AGENT_OFFICE_TOKEN.
  4. Registers the AgentOffice hooks in Claude Code's settings.json (backup first, your hooks are kept).
  5. Starts the stack with docker compose, waits for it and sends a test event end to end.

  Safe to run again. To undo: .\scripts\setup-windows.ps1 -Uninstall

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\setup-windows.ps1

.EXAMPLE
  .\scripts\setup-windows.ps1 -SkipDocker      # backend runs from IntelliJ instead
#>
[CmdletBinding()]
param(
    [switch]$SkipDocker,
    [string]$Settings = (Join-Path $HOME '.claude\settings.json'),
    [switch]$Uninstall
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$installer = Join-Path $root 'hooks\install.mjs'
$forwarder = Join-Path $root 'hooks\forward-event.mjs'
# IPv4 on purpose: compose publishes on 127.0.0.1 and 'localhost' may resolve to ::1 first.
$backend = 'http://127.0.0.1:8080'

function Step([string]$Message) { Write-Host "`n==> $Message" -ForegroundColor Cyan }
function Fail([string]$Message) { Write-Host "ERROR: $Message" -ForegroundColor Red; exit 1 }
function New-Secret {
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    -join ($bytes | ForEach-Object { $_.ToString('x2') })
}
function Send-HookEvent([string]$Json) {
    $Json | node $forwarder
}

if ($Uninstall) {
    Step 'Quitando los hooks de AgentOffice'
    node $installer --settings $Settings --uninstall
    if ($LASTEXITCODE -ne 0) { Fail 'No se pudieron quitar los hooks.' }
    [Environment]::SetEnvironmentVariable('AGENT_OFFICE_TOKEN', $null, 'User')
    Write-Host 'Hooks y variable AGENT_OFFICE_TOKEN eliminados. Para parar la oficina: docker compose down'
    exit 0
}

Step 'Comprobando requisitos'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Fail 'Node.js no esta en el PATH. Instala Node 22 LTS: https://nodejs.org' }
$nodeMajor = [int](node -p "process.versions.node.split('.')[0]")
if ($nodeMajor -lt 18) { Fail "Node $nodeMajor es demasiado antiguo: el hook necesita Node 18 o superior." }
Write-Host "Node $nodeMajor OK"
if (-not $SkipDocker) {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { Fail 'Docker no esta en el PATH. Instala Docker Desktop o usa -SkipDocker.' }
    # In Windows PowerShell 5.1 redirected stderr of a native command throws under 'Stop'.
    $dockerUp = $false
    try { docker info *> $null; $dockerUp = ($LASTEXITCODE -eq 0) } catch { $dockerUp = $false }
    if (-not $dockerUp) { Fail 'Docker Desktop no esta arrancado. Abrelo, espera a que diga "Running" y repite.' }
    Write-Host 'Docker OK'
}

Step 'Secretos (.env)'
$envFile = Join-Path $root '.env'
if (Test-Path $envFile) {
    Write-Host '.env ya existe: se reutiliza.'
} else {
    # UTF-8 without BOM and LF endings: docker compose reads it as-is.
    [IO.File]::WriteAllText($envFile, "DB_PASSWORD=$(New-Secret)`nAGENT_OFFICE_HOOK_TOKEN=$(New-Secret)`n")
    Write-Host "Creado .env con secretos aleatorios (no se muestran)."
}
$line = Get-Content $envFile | Where-Object { $_ -like 'AGENT_OFFICE_HOOK_TOKEN=*' } | Select-Object -First 1
$token = if ($line) { $line.Substring('AGENT_OFFICE_HOOK_TOKEN='.Length).Trim() } else { '' }
if (-not $token) { Fail 'AGENT_OFFICE_HOOK_TOKEN esta vacio en .env' }

Step 'Variable de usuario AGENT_OFFICE_TOKEN'
[Environment]::SetEnvironmentVariable('AGENT_OFFICE_TOKEN', $token, 'User')
$env:AGENT_OFFICE_TOKEN = $token
Write-Host 'Guardada para tu usuario (las terminales y Claude Code que abras a partir de ahora la veran).'

Step "Registrando los hooks en $Settings"
node $installer --settings $Settings
if ($LASTEXITCODE -ne 0) { Fail 'No se pudieron registrar los hooks; settings.json no se ha tocado.' }

if ($SkipDocker) {
    Write-Host "`nListo sin Docker. Arranca el backend con AGENT_OFFICE_HOOK_TOKEN igual al de .env" -ForegroundColor Yellow
    Write-Host '(en IntelliJ: Run configuration > Environment variables) y el frontend con: cd frontend; npm run dev'
    exit 0
}

Step 'Levantando la oficina (docker compose up -d --build). La primera vez tarda unos minutos.'
Push-Location $root
try {
    docker compose up -d --build
    if ($LASTEXITCODE -ne 0) { Fail 'docker compose ha fallado. Revisa el mensaje de arriba.' }
} finally {
    Pop-Location
}

Step 'Esperando al backend (hasta 3 minutos)'
$up = $false
$lastError = ''
$deadline = (Get-Date).AddMinutes(3)
while (-not $up -and (Get-Date) -lt $deadline) {
    try {
        $health = Invoke-RestMethod -Uri "$backend/actuator/health" -TimeoutSec 3 -ErrorAction Stop
        $up = $health.status -eq 'UP'
        if (-not $up) { $lastError = "estado $($health.status)" }
    } catch {
        $lastError = $_.Exception.Message
    }
    if (-not $up) { Write-Host '.' -NoNewline; Start-Sleep -Seconds 3 }
}
Write-Host ''
if (-not $up) {
    Write-Host "Ultimo error: $lastError" -ForegroundColor Yellow
    Push-Location $root
    try {
        docker compose ps
        docker compose logs backend --tail 30
    } finally {
        Pop-Location
    }
    Fail 'El backend no responde desde Windows. Arriba tienes el estado de los contenedores y el log del backend.'
}
Write-Host 'Backend UP'

Step 'Prueba de extremo a extremo (hook -> backend)'
Send-HookEvent '{"hook_event_name":"PreToolUse","session_id":"setup-check","tool_name":"Bash","tool_input":{"command":"echo setup"}}'
Start-Sleep -Milliseconds 800
$last = @(Invoke-RestMethod -Uri "$backend/api/activity?limit=1")
if ($last.Count -eq 1 -and $last[0].summary -eq 'Ejecutando echo') {
    Write-Host 'OK: el evento ha llegado como "Ejecutando echo".' -ForegroundColor Green
} else {
    Fail 'El evento de prueba no ha llegado. Comprueba que el token de .env coincide con el del backend.'
}
Send-HookEvent '{"hook_event_name":"Stop","session_id":"setup-check"}'

Start-Process 'http://localhost:8081'
Write-Host "`nTodo listo." -ForegroundColor Green
Write-Host 'Ultimo paso: cierra Claude Code y las terminales abiertas y vuelve a abrirlos para que lean'
Write-Host 'AGENT_OFFICE_TOKEN y los hooks nuevos. Si Claude Code avisa de hooks modificados, revisalos con /hooks.'
