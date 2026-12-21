param([string]$Bin = 'C:\Program Files\PostgreSQL\15\bin')
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$cluster = Join-Path $root ('.local\pg-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $cluster | Out-Null
$port = Get-Random -Minimum 49000 -Maximum 60000
$oldPass = $env:PGPASSWORD
$oldEncoding = $env:PGCLIENTENCODING
try {
  $env:PGCLIENTENCODING = 'UTF8'
  $env:PGPASSWORD = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
  $pw = "$cluster.pwd"
  $handle = [IO.FileStream]::new($pw,'CreateNew','Write','ReadWrite',4096,'DeleteOnClose')
  try {
    $bytes = [Text.Encoding]::ASCII.GetBytes($env:PGPASSWORD)
    $handle.Write($bytes,0,$bytes.Length)
    $handle.Flush()
    & "$Bin\initdb.exe" -D $cluster -U ops_test --encoding=UTF8 --locale=C --auth=scram-sha-256 --pwfile=$pw
  } finally { $handle.Dispose() }
  if ($LASTEXITCODE) { throw "initdb failed" }
  & "$Bin\pg_ctl.exe" -D $cluster -l "$cluster\server.log" -o "-p $port -h 127.0.0.1" -w start
  if ($LASTEXITCODE) { throw "pg_ctl failed" }
  try {
    & "$Bin\psql.exe" -X -w -h 127.0.0.1 -p $port -U ops_test -d postgres -f "$PSScriptRoot\postgres.sql"
    if ($LASTEXITCODE) { throw "psql failed" }
  } finally { & "$Bin\pg_ctl.exe" -D $cluster -m fast -w stop }
} finally {
  $env:PGPASSWORD = $oldPass
  $env:PGCLIENTENCODING = $oldEncoding
}
