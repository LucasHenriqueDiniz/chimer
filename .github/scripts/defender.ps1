# Scans files with Microsoft Defender, with the definitions of the day.
#   defender.ps1 <file> [<file> ...]
# An installer without a signature is often taken for a virus by guesswork. Better
# to find out here than from the person who downloads it.
$ErrorActionPreference = "Stop"

$scanner = Get-ChildItem "$env:ProgramData\Microsoft\Windows Defender\Platform\*\MpCmdRun.exe", "$env:ProgramFiles\Windows Defender\MpCmdRun.exe" -ErrorAction SilentlyContinue |
  Sort-Object { $_.VersionInfo.FileVersionRaw } -Descending | Select-Object -First 1
if (-not $scanner) { throw "Microsoft Defender is not on this machine." }

# The guesses ("!ml") come mostly from the cloud. Nothing is uploaded: only the
# question goes out.
Set-MpPreference -MAPSReporting Advanced -SubmitSamplesConsent NeverSend -CloudBlockLevel High -ErrorAction Continue
& $scanner.FullName -SignatureUpdate | Out-Host
$status = Get-MpComputerStatus
"Defender $($status.AMProductVersion), definitions $($status.AntivirusSignatureVersion) of $($status.AntivirusSignatureLastUpdated)"
if ($status.AntivirusSignatureLastUpdated -lt (Get-Date).AddDays(-2)) { throw "The definitions are old, so a clean answer would mean nothing." }

# -DisableRemediation also makes it ignore the folders this machine leaves out.
function Scan($file) {
  $answer = & $scanner.FullName -Scan -ScanType 3 -File $file -DisableRemediation
  [pscustomobject]@{ Clean = $LASTEXITCODE -eq 0; Text = ($answer | Where-Object { $_.Trim() }) -join "`n" }
}

# The harmless file every antivirus has to report. In two pieces, so that this
# script is not reported itself.
$harmless = Join-Path $env:RUNNER_TEMP "eicar.txt"
[IO.File]::WriteAllText($harmless, 'X5O!P%@AP[4\PZX54(P^)7CC)7}$' + 'EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*')
$test = Scan $harmless
Remove-Item $harmless -Force -ErrorAction SilentlyContinue
if ($test.Clean) { throw "Defender missed the test file, so it is not really scanning here.`n$($test.Text)" }
"The scan works: it caught the test file."

# A list given as one argument is unrolled here, or it would be scanned as one name.
$files = @($args | ForEach-Object { $_ })
if (-not $files) { throw "No file to scan." }
$reported = 0
foreach ($file in $files) {
  $item = Get-Item $file
  $result = Scan $item.FullName
  $sha = (Get-FileHash $item.FullName -Algorithm SHA256).Hash.ToLower()
  "$(if ($result.Clean) { 'clean   ' } else { 'REPORTED' }) $($item.Name) $($item.Length) bytes sha256 $sha"
  if (-not $result.Clean) { $reported++; $result.Text }
}
if ($reported) { throw "Defender reported $reported file(s). Do not publish them." }
