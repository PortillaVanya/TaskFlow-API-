param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("blue", "green")]
    [string]$Target
)

Write-Host "Cambiando trafico de produccion (puerto 8081) hacia el entorno: $Target ..." -ForegroundColor Cyan
docker exec taskflow-proxy sh -c "cp /etc/nginx/slots/nginx-$Target.conf /etc/nginx/conf.d/default.conf && nginx -s reload"

if ($LASTEXITCODE -eq 0) {
    Write-Host "Cambio completado con cero tiempo de inactividad (Zero Downtime)." -ForegroundColor Green
    Invoke-RestMethod -Uri "http://localhost:8081/version" | ConvertTo-Json -Compress
} else {
    Write-Error "No se pudo recargar el proxy. Verifica que docker-compose.blue-green.yml este levantado."
}
