# Quick check for missing NutriSnap env vars (root .env + functions/.env)
$root = Split-Path $PSScriptRoot -Parent
$envFile = Join-Path $root ".env"
$fnEnv = Join-Path $root "functions\.env"

function Read-EnvFile($path) {
  $map = @{}
  if (-not (Test-Path $path)) { return $map }
  Get-Content $path | ForEach-Object {
    if ($_ -match '^\s*#' -or $_ -notmatch '=') { return }
    $k, $v = $_ -split '=', 2
    $map[$k.Trim()] = $v.Trim()
  }
  return $map
}

$e = Read-EnvFile $envFile
$f = Read-EnvFile $fnEnv

Write-Host "`n=== NutriSnap env check ===`n" -ForegroundColor Cyan

$checks = @(
  @{ Key = 'EXPO_PUBLIC_FIREBASE_PROJECT_ID'; File = 'root'; Required = $true },
  @{ Key = 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID'; File = 'root'; Required = $true },
  @{ Key = 'EXPO_PUBLIC_PRIVACY_URL'; File = 'root'; Required = $true },
  @{ Key = 'EXPO_PUBLIC_RC_ENTITLEMENT_PRO'; File = 'root'; Required = $true },
  @{ Key = 'EXPO_PUBLIC_RC_MONTHLY_PRODUCT_ID'; File = 'root'; Required = $true },
  @{ Key = 'EXPO_PUBLIC_RC_YEARLY_PRODUCT_ID'; File = 'root'; Required = $true },
  @{ Key = 'EXPO_PUBLIC_RC_APPLE_API_KEY'; File = 'root'; Required = $false; Note = 'needed for iOS store builds' },
  @{ Key = 'EXPO_PUBLIC_RC_GOOGLE_API_KEY'; File = 'root'; Required = $false; Note = 'needed for Android store builds' },
  @{ Key = 'EXPO_PUBLIC_RC_API_KEY'; File = 'root'; Required = $false; Note = 'test store fallback' },
  @{ Key = 'EXPO_PUBLIC_RC_COINS_25_PRODUCT_ID'; File = 'root'; Required = $false; Note = 'coin shop' },
  @{ Key = 'EXPO_PUBLIC_RC_COINS_65_PRODUCT_ID'; File = 'root'; Required = $false; Note = 'coin shop' },
  @{ Key = 'EXPO_PUBLIC_RC_COINS_175_PRODUCT_ID'; File = 'root'; Required = $false; Note = 'coin shop' },
  @{ Key = 'OPENAI_API_KEY_LOCAL'; File = 'functions'; Required = $false; Note = 'local AI emulator' }
)

foreach ($c in $checks) {
  $map = if ($c.File -eq 'functions') { $f } else { $e }
  $val = $map[$c.Key]
  $ok = $val -and $val.Length -gt 0
  $status = if ($ok) { 'OK' } elseif ($c.Required) { 'MISSING (required)' } else { 'empty (optional)' }
  $color = if ($ok) { 'Green' } elseif ($c.Required) { 'Red' } else { 'Yellow' }
  $note = if ($c.Note) { " - $($c.Note)" } else { '' }
  Write-Host ("{0,-40} {1}{2}" -f $c.Key, $status, $note) -ForegroundColor $color
}

Write-Host "`nSee docs/ENV_SETUP.md for how to fill missing values.`n"
