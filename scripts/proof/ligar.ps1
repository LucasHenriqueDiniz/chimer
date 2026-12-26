# What a real Windows 11 lets people do with the sound it plays when it starts, and with the others.
$fotos = "$env:GITHUB_WORKSPACE\w\fotos"; New-Item -ItemType Directory -Force $fotos | Out-Null
Add-Type -AssemblyName System.Windows.Forms, System.Drawing, UIAutomationClient, UIAutomationTypes
function Get-Foto($name) { $s = [Windows.Forms.SystemInformation]::PrimaryMonitorSize; $b = New-Object Drawing.Bitmap $s.Width, $s.Height; $g = [Drawing.Graphics]::FromImage($b); $g.CopyFromScreen(0, 0, 0, 0, $b.Size); $b.Save("$fotos\$name.png") }
$o = Get-CimInstance Win32_OperatingSystem; "SO: $($o.Caption) $($o.Version)"
(New-Object -ComObject WScript.Shell).SendKeys('{ESC}')
Start-Process ms-settings:themes; Start-Sleep 9; Get-Foto 'temas'
Start-Process ms-settings:sound; Start-Sleep 7; Get-Foto 'som'
Get-Process SystemSettings -EA SilentlyContinue | Stop-Process -Force
Start-Process control.exe 'mmsys.cpl,,2'; Start-Sleep 6; Get-Foto 'sons'
$raiz = [Windows.Automation.AutomationElement]::RootElement; $true_ = [Windows.Automation.Condition]::TrueCondition
Get-Process WWAHost, UserOOBEBroker -EA SilentlyContinue | ForEach-Object { "aberto: $($_.Name)" }
$jan = $raiz.FindAll('Children', $true_) | Where-Object { $_.Current.ClassName -eq '#32770' -and $_.Current.Name -match 'Sound' } | Select-Object -First 1
"janela: $($jan.Current.Name)"
foreach ($e in $jan.FindAll('Descendants', $true_)) { $c = $e.Current; "UI`t$($c.ControlType.ProgrammaticName -replace 'ControlType.', '')`t$($c.Name)`tligado=$($c.IsEnabled)" }
foreach ($n in 'SystemStart', 'WindowsLogon', 'WindowsLogoff', 'SystemExit', 'WindowsUnlock') { $k = Get-Item "HKCU:\AppEvents\EventLabels\$n" -EA SilentlyContinue; "rotulo $n : $(if ($k) { "existe, '$($k.GetValue(''))', ExcludeFromCPL=$($k.GetValue('ExcludeFromCPL'))" } else { 'nao existe' }); esquema: $(Test-Path "HKCU:\AppEvents\Schemes\Apps\.Default\$n")" }
"BootAnimation: $((Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Authentication\LogonUI\BootAnimation' -EA SilentlyContinue | Out-String).Trim())"
"EditionOverrides: $((Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\EditionOverrides' -EA SilentlyContinue | Out-String).Trim())"
Add-Type 'using System; using System.Runtime.InteropServices; public class R { [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr LoadLibraryEx(string n, IntPtr z, uint f); [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindResource(IntPtr h, IntPtr n, string t); [DllImport("kernel32.dll")] public static extern int SizeofResource(IntPtr h, IntPtr r); }'
foreach ($f in "$env:WINDIR\System32\imageres.dll", "$env:WINDIR\SystemResources\imageres.dll.mun") { if (Test-Path $f) { $h = [R]::LoadLibraryEx($f, [IntPtr]::Zero, 0x22); foreach ($id in 5080, 5051) { $r = [R]::FindResource($h, [IntPtr]$id, 'WAVE'); "$f WAVE $id : $(if ($r -ne [IntPtr]::Zero) { "$([R]::SizeofResource($h, $r)) bytes" } else { 'nao tem' })" }; "dono de $f : $((Get-Acl $f).Owner)" } else { "$f nao existe" } }
"sons de ligar em C:\Windows\Media: $((Get-ChildItem C:\Windows\Media -Filter *start*.wav).Name -join ', ')"
