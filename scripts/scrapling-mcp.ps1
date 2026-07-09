$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$venvScrapling = Join-Path $repoRoot ".data\scrapling-venv\Scripts\scrapling.exe"

if (Test-Path -LiteralPath $venvScrapling) {
  & $venvScrapling mcp
  exit $LASTEXITCODE
}

& scrapling mcp
exit $LASTEXITCODE
