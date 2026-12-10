$ErrorActionPreference = 'Stop'
$log = 'D:\Projectmini\backend\scripts\enable-sqlauth.log'
try {
  $key = 'HKLM:\SOFTWARE\Microsoft\Microsoft SQL Server\MSSQL17.SQLEXPRESS\MSSQLServer'
  Set-ItemProperty -Path $key -Name LoginMode -Value 2 -Type DWord
  Restart-Service -Name 'MSSQL$SQLEXPRESS' -Force
  Start-Sleep -Seconds 3
  "OK: LoginMode=2 (mixed), service restarted" | Out-File -FilePath $log -Encoding utf8
} catch {
  ("FAIL: " + ($_ | Out-String)) | Out-File -FilePath $log -Encoding utf8
}