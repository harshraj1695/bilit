# Run on the shop PC after installing the Windows build. Uses synthetic data only.
[CmdletBinding()]
param([Parameter(Mandatory)][string]$PrinterName,
      [Parameter(Mandatory)][string]$ExpectedBarcode)
$ErrorActionPreference = 'Stop'
$queue = Get-Printer | Where-Object { $_.Name -eq $PrinterName }
if (-not $queue) { throw 'No exact match in installed printer queues.' }
$service = Get-Service -Name Spooler
if ($service.Status -ne 'Running') { throw 'Windows Print Spooler is stopped.' }
$queue | Format-List Name,DriverName,PrinterStatus
Write-Host 'Print a synthetic bill and label in Lalita POS at actual size. Inspect the output.'
$receipt = Read-Host 'Are all receipt lines, amounts, logo and footer legible and unclipped? (yes/no)'
$label = Read-Host 'Is the measured sticker size correct with clear bars and white edges? (yes/no)'
$scan = Read-Host 'Scan the printed label using the HID scanner with Enter suffix'
$match = $scan -ceq $ExpectedBarcode
$result = [ordered]@{
  timestamp = (Get-Date).ToUniversalTime().ToString('o')
  os = [Environment]::OSVersion.VersionString
  driver = $queue.DriverName
  queueStatus = [string]$queue.PrinterStatus
  receiptAccepted = $receipt -eq 'yes'
  labelAccepted = $label -eq 'yes'
  exactScan = $match
}
$result | ConvertTo-Json
if (-not ($result.receiptAccepted -and $result.labelAccepted -and $match)) { exit 1 }
