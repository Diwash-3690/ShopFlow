param(
    [string]$BackupDir = ".\backups",
    [int]$RetentionDays = 14,
    [string]$DatabaseUrl = $env:DATABASE_URL,
    [switch]$DryRun
)

$ErrorActionPreference = "Stop"

if (-not $DatabaseUrl) {
    throw "DATABASE_URL must be set via parameter or environment variable."
}

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$stamp = (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")
$outFile = Join-Path $BackupDir "shopflow-$stamp.dump"
$sumFile = "$outFile.sha256"

if ($DryRun) {
    Write-Output "[backup dry-run] Would run pg_dump -> $outFile (retention: $RetentionDays days)"
    exit 0
}

Write-Output "[backup] Starting compressed pg_dump -> $outFile"
pg_dump --format=custom --compress=9 --no-owner --no-privileges --dbname="$DatabaseUrl" --file="$outFile"

Write-Output "[backup] Verifying dump archive integrity"
pg_restore --list "$outFile" | Out-Null

$hash = (Get-FileHash -Path $outFile -Algorithm SHA256).Hash.ToLower()
"$hash  $(Split-Path -Leaf $outFile)" | Set-Content -Path $sumFile -Encoding UTF8

$cutoff = (Get-Date).AddDays(-$RetentionDays)
Get-ChildItem -Path $BackupDir -Filter "shopflow-*" | Where-Object { $_.LastWriteTime -lt $cutoff } | Remove-Item -Force

Write-Output "[backup] Completed successfully: $outFile (sha256: $hash)"
