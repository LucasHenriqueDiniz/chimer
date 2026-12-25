# Which sound events does this Windows still play from the registry? Every event
# gets a file of its own, each thing is done once, and a kernel file trace says
# which of the files Windows opened.
$ErrorActionPreference = 'Continue'
$os = Get-CimInstance Win32_OperatingSystem; "$($os.Caption) $($os.Version) $env:PROCESSOR_ARCHITECTURE"
Start-Service Audiosrv, AudioEndpointBuilder -EA SilentlyContinue
Add-Type -ReferencedAssemblies System.Windows.Forms, System.Drawing @'
using System; using System.Runtime.InteropServices; using System.Windows.Forms;
public static class W {
  [DllImport("winmm.dll")] public static extern int waveOutGetNumDevs();
  [DllImport("winmm.dll", CharSet=CharSet.Unicode)] public static extern bool PlaySound(string s, IntPtr m, uint f);
  [DllImport("user32.dll")] public static extern bool MessageBeep(uint t);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  // Works the open menu from another thread, since the menu's own loop holds this one.
  public static void Keys(IntPtr h) { new System.Threading.Thread(() => { System.Threading.Thread.Sleep(1500); foreach (int k in new[] { 0x28, 0x0D }) { PostMessage(h, 0x100, (IntPtr)k, IntPtr.Zero); System.Threading.Thread.Sleep(500); } PostMessage(h, 0x1F, IntPtr.Zero, IntPtr.Zero); }) { IsBackground = true }.Start(); }
  [DllImport("shell32.dll", CharSet=CharSet.Unicode)] public static extern int SHEmptyRecycleBin(IntPtr h, string r, uint f);
}
'@
"wave devices: $([W]::waveOutGetNumDevs())"
$dir = 'C:\evt'; New-Item -ItemType Directory -Force $dir | Out-Null
$root = 'HKCU:\AppEvents\Schemes\Apps'
Write-Output 'events in the registry, and the ones Windows itself hides from its Sounds window:'
$labels = Get-ChildItem HKCU:\AppEvents\EventLabels | ForEach-Object { [pscustomobject]@{ n = $_.PSChildName; x = $_.GetValue('ExcludeFromCPL') } }
$labels | Where-Object x | ForEach-Object { "  hidden: $($_.n)" }
$events = Get-ChildItem $root | ForEach-Object { $a = $_.PSChildName; Get-ChildItem $_.PSPath | ForEach-Object { [pscustomobject]@{ a = $a; e = $_.PSChildName } } }
foreach ($x in $events) {
  $f = "$dir\evt-$($x.a)-$($x.e).wav"; Copy-Item 'C:\Windows\Media\Windows Ding.wav' $f
  $k = "$root\$($x.a)\$($x.e)\.Current"; if (!(Test-Path -LiteralPath $k)) { New-Item -Path $k -Force | Out-Null }
  Set-ItemProperty -LiteralPath $k -Name '(default)' -Value $f
}
"events given a file: $($events.Count)"; Start-Sleep 6
function Traced($name, [scriptblock]$do) {
  $etl = "$env:RUNNER_TEMP\t.etl"; Remove-Item $etl, "$env:RUNNER_TEMP\t.csv" -EA SilentlyContinue
  logman start chim -p Microsoft-Windows-Kernel-File 0x90 0xff -o $etl -ets | Out-Null
  Start-Sleep -Milliseconds 500; try { & $do | Out-Null } catch { "  ($name failed: $($_.Exception.Message.Split("`n")[0]))" }; Start-Sleep -Milliseconds 2500
  logman stop chim -ets | Out-Null; tracerpt $etl -o "$env:RUNNER_TEMP\t.csv" -of CSV -y | Out-Null
  $hit = Select-String -Path "$env:RUNNER_TEMP\t.csv" -Pattern 'evt-([^\\"]+)\.wav' -AllMatches | ForEach-Object { $_.Matches } | ForEach-Object { $_.Groups[1].Value } | Group-Object | ForEach-Object Name
  "{0,-34} {1}" -f $name, ($(if ($hit) { $hit -join ', ' } else { '-' }))
}
Add-Type -AssemblyName System.Windows.Forms
Traced 'nothing' { }
Traced 'control: PlaySound alias' { [W]::PlaySound('SystemAsterisk', [IntPtr]::Zero, 0x10000) }
Traced 'MessageBeep error' { [W]::MessageBeep(0x10) }
Traced 'MessageBeep question' { [W]::MessageBeep(0x20) }
Traced 'MessageBeep warning' { [W]::MessageBeep(0x30) }
Traced 'MessageBeep information' { [W]::MessageBeep(0x40) }
Traced 'MessageBeep default' { [W]::MessageBeep(0) }
$form = New-Object System.Windows.Forms.Form; $form.Text = 'evt'
$menu = New-Object System.Windows.Forms.MainMenu; $file = $menu.MenuItems.Add('&File'); $item = $file.MenuItems.Add('&Do'); $form.Menu = $menu
function Pump($ms) { $t = [Environment]::TickCount + $ms; while ([Environment]::TickCount -lt $t) { [System.Windows.Forms.Application]::DoEvents(); Start-Sleep -Milliseconds 20 } }
Traced 'window appears' { $form.Show(); Pump 800 }
Traced 'window minimised' { [W]::PostMessage($form.Handle, 0x112, [IntPtr]0xF020, [IntPtr]0); Pump 800 }
Traced 'window back from minimised' { [W]::PostMessage($form.Handle, 0x112, [IntPtr]0xF120, [IntPtr]0); Pump 800 }
Traced 'window maximised' { [W]::PostMessage($form.Handle, 0x112, [IntPtr]0xF030, [IntPtr]0); Pump 800 }
Traced 'window back from maximised' { [W]::PostMessage($form.Handle, 0x112, [IntPtr]0xF120, [IntPtr]0); Pump 800 }
Traced 'menu opened and item chosen' { [W]::Keys($form.Handle); [W]::PostMessage($form.Handle, 0x112, [IntPtr]0xF100, [IntPtr][int][char]'f'); Pump 4000 }
Traced 'window closed' { $form.Close(); Pump 800 }
Traced 'program opened (notepad)' { $script:np = Start-Process notepad -PassThru; Start-Sleep 3 }
Traced 'program closed (notepad)' { $script:np.CloseMainWindow(); Start-Sleep 2 }
$toast = @'
[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null
$x = New-Object Windows.Data.Xml.Dom.XmlDocument
$x.LoadXml("<toast><visual><binding template='ToastGeneric'><text>evt</text></binding></visual><audio src='ms-winsoundevent:SOUND'/></toast>")
$n = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe')
"toast setting: $($n.Setting)"; $n.Show((New-Object Windows.UI.Notifications.ToastNotification $x)); Start-Sleep 4
'@
foreach ($s in 'Default', 'IM', 'Mail', 'Reminder', 'SMS') { Traced "toast Notification.$s" { $c = $toast.Replace('SOUND', "Notification.$s"); $o = powershell -NoProfile -EncodedCommand ([Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($c))) 2>&1; if ($s -eq 'Default') { Write-Host "    $o" } } }
Traced 'Explorer window opened' { explorer.exe C:\Windows; Start-Sleep 5 }
Traced 'Explorer goes to a folder' { $w = (New-Object -ComObject Shell.Application).Windows() | Select-Object -First 1; Write-Host "    explorer window: $($w.LocationURL)"; $w.Navigate2('C:\Windows\Media'); Start-Sleep 3 }
Traced 'Explorer goes back' { $w = (New-Object -ComObject Shell.Application).Windows() | Select-Object -First 1; $w.GoBack(); Start-Sleep 3 }
Traced 'Recycle Bin emptied' { Set-Content C:\evt\lixo.txt x; Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile('C:\evt\lixo.txt', 'OnlyErrorDialogs', 'SendToRecycleBin'); Start-Sleep 1; [W]::SHEmptyRecycleBin([IntPtr]::Zero, $null, 3); Start-Sleep 2 }
Traced 'disk connected' { "create vdisk file=C:\evt\d.vhd maximum=20`nselect vdisk file=C:\evt\d.vhd`nattach vdisk" | Set-Content C:\evt\dp.txt; diskpart /s C:\evt\dp.txt; Start-Sleep 4 }
Traced 'disk removed' { "select vdisk file=C:\evt\d.vhd`ndetach vdisk" | Set-Content C:\evt\dp.txt; diskpart /s C:\evt\dp.txt; Start-Sleep 4 }
Traced 'workstation locked' { rundll32.exe user32.dll,LockWorkStation; Start-Sleep 4 }
