$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$venvPython = Join-Path $repoRoot ".data\scrapling-venv\Scripts\python.exe"
$probe = Join-Path $repoRoot "scripts\scrapling_probe.py"

if (Test-Path -LiteralPath $venvPython) {
  & $venvPython $probe @args
  exit $LASTEXITCODE
}

& python $probe @args
exit $LASTEXITCODE
