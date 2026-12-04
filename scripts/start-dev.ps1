param(
  [int]$ApiPort = 8000,
  [int]$WebPort = 5173
)

$root = Split-Path -Parent $PSScriptRoot
$python = Get-Command python -ErrorAction SilentlyContinue
if (-not $python) { throw "Python 3 is required. Install Python and ensure python is on PATH." }

Start-Process -FilePath $python.Source -ArgumentList "-m","uvicorn","backend.main:app","--host","127.0.0.1","--port",$ApiPort -WorkingDirectory $root
Start-Process -FilePath "npm.cmd" -ArgumentList "run","dev","--","--host","127.0.0.1","--port",$WebPort -WorkingDirectory (Join-Path $root "frontend")

Write-Host "QueryForge API: http://127.0.0.1:$ApiPort"
Write-Host "QueryForge web: http://127.0.0.1:$WebPort"

