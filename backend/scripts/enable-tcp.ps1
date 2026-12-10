$ErrorActionPreference = 'Stop'
$log = 'D:\Projectmini\backend\scripts\enable-tcp.log'
try {
  $tcp = 'HKLM:\SOFTWARE\Microsoft\Microsoft SQL Server\MSSQL17.SQLEXPRESS\MSSQLServer\SuperSocketNetLib\Tcp'
  Set-ItemProperty -Path $tcp -Name Enabled -Value 1 -Type DWord
  $ipall = Join-Path $tcp 'IPAll'
  if (-not (Test-Path $ipall)) { New-Item -Path $ipall -Force | Out-Null }
  Set-ItemProperty -Path $ipall -Name TcpPort -Value '1433'
  Set-ItemProperty -Path $ipall -Name TcpDynamicPorts -Value ''
  Restart-Service -Name 'MSSQL$SQLEXPRESS' -Force
  Start-Sleep -Seconds 3
  "OK: TCP enabled on 1433, service restarted" | Out-File -FilePath $log -Encoding utf8
} catch {
  ("FAIL: " + ($_ | Out-String)) | Out-File -FilePath $log -Encoding utf8
}