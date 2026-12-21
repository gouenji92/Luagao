$ErrorActionPreference = 'Stop'
$OutputEncoding = [Text.UTF8Encoding]::new($false)
$login = Read-Host 'Ten dang nhap (3-48 ky tu a-z, 0-9, dau cham, gach ngang, gach duoi)'
$name = Read-Host 'Ho ten can bo xa'
$password = Read-Host 'Mat khau (12-128 ky tu)' -AsSecureString
try {
  $credential = [System.Management.Automation.PSCredential]::new($login,$password)
  @{login=$login;name=$name;password=$credential.GetNetworkCredential().Password} |
    ConvertTo-Json -Compress | node server/init.mjs
  exit $LASTEXITCODE
} finally { $password.Dispose() }
