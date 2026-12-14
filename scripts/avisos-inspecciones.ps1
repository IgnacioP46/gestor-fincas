# Lanza la revisión diaria de avisos de inspecciones.
# Lee CRON_SECRET del .env y llama a la ruta interna de la web.
$envFile = Join-Path $PSScriptRoot "..\.env"
$line = Get-Content $envFile | Where-Object { $_ -match '^CRON_SECRET=' } | Select-Object -First 1
$secret = ($line -replace '^CRON_SECRET=', '').Trim('"')
Invoke-RestMethod -Uri "http://localhost:3000/api/cron/inspections" -Headers @{ Authorization = "Bearer $secret" }