# The way back without Chimer: Windows' own Sound window. Says what every step is
# called in this Windows' language. With -Fix it also leaves every event on a
# file that does not exist, picks the Windows scheme there and checks the result;
# never use -Fix on a person's PC.
param([switch]$Fix, [string]$Shots = "$env:TEMP\chimer-teste\fotos")
$ErrorActionPreference = 'Continue'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Drawing
Add-Type -Namespace P -Name W -MemberDefinition '[DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l); [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint f); [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, IntPtr l); [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, string l); [DllImport("user32.dll")] public static extern IntPtr GetParent(IntPtr h); [DllImport("user32.dll")] public static extern int GetDlgCtrlID(IntPtr h);'
Add-Type 'using System; using System.Collections.Generic; using System.Runtime.InteropServices; public static class Same { delegate bool F(IntPtr h, IntPtr l); [DllImport("user32.dll")] static extern bool EnumWindows(F f, IntPtr l); [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p); [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h); public static int[] Others(int h) { uint me; GetWindowThreadProcessId((IntPtr)h, out me); var l = new List<int>(); EnumWindows((w, x) => { uint p; GetWindowThreadProcessId(w, out p); if (p == me && (int)w != h && IsWindowVisible(w)) l.Add((int)w); return true; }, IntPtr.Zero); return l.ToArray(); } }'
New-Item -ItemType Directory -Force $Shots | Out-Null
$all = [Windows.Automation.Condition]::TrueCondition
function Tops { [Windows.Automation.AutomationElement]::RootElement.FindAll('Children', $all) | ForEach-Object { [int]$_.Current.NativeWindowHandle } }
function Shot($h, $name) { $r = [Windows.Automation.AutomationElement]::FromHandle([IntPtr]$h).Current.BoundingRectangle; if ($r.Width -lt 10) { return }; $b = New-Object Drawing.Bitmap ([int]$r.Width), ([int]$r.Height); $g = [Drawing.Graphics]::FromImage($b); $dc = $g.GetHdc(); [P.W]::PrintWindow([IntPtr]$h, $dc, 2) | Out-Null; $g.ReleaseHdc($dc); $b.Save("$Shots\$name.png"); $g.Dispose() }
function Opened($before, $sec) { for ($i = 0; $i -lt $sec * 2; $i++) { Start-Sleep -Milliseconds 500; $n = Tops | Where-Object { $_ -and $_ -notin $before }; if ($n) { return $n } } }
"$((Get-CimInstance Win32_OperatingSystem).Caption) $((Get-UICulture).Name)"
# The words of the question Windows asks before changing the scheme, without making it ask.
Add-Type 'using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices; public static class Words { [DllImport("kernel32.dll", CharSet=CharSet.Unicode)] static extern IntPtr LoadLibraryEx(string f, IntPtr z, uint fl); [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int LoadString(IntPtr h, uint id, StringBuilder b, int n); public static string[] Of(string f) { var h = LoadLibraryEx(f, IntPtr.Zero, 0x22); var l = new List<string>(); for (uint i = 0; i < 65536; i++) { var b = new StringBuilder(1024); if (LoadString(h, i, b, 1024) > 0) l.Add(b.ToString()); } return l.ToArray(); } }'
'words in mmsys.cpl about schemes:'; [Words]::Of("$env:windir\System32\mmsys.cpl") | Where-Object { $_ -match 'schem|esquema|modific|modified|Default|Padr' } | ForEach-Object { "  '$($_ -replace '\s+', ' ')'" }
"languages installed: $((Get-ChildItem "$env:windir\System32\*\mmsys.cpl.mui" -EA SilentlyContinue | ForEach-Object { $_.Directory.Name }) -join ', ')"
$root = 'HKCU:\AppEvents\Schemes\Apps'
function Value($k) { $i = Get-Item -LiteralPath $k -EA SilentlyContinue; if ($i) { [string]$i.GetValue('') } else { '' } }
$events = Get-ChildItem $root | ForEach-Object { Get-ChildItem -LiteralPath $_.PSPath } | ForEach-Object { $_.PSPath }
if ($Fix) { foreach ($e in $events) { if (!(Test-Path -LiteralPath "$e\.Current")) { New-Item -Path "$e\.Current" -Force | Out-Null }; Set-ItemProperty -LiteralPath "$e\.Current" -Name '(default)' -Value 'C:\nao\existe.wav' }; "stuck events: $($events.Count)" }

$before = Tops; control.exe 'mmsys.cpl,,2'; $h = Opened $before 15 | Select-Object -First 1
if (!$h) { 'the Sound window did not open' } else {
  Start-Sleep 2; $w = [Windows.Automation.AutomationElement]::FromHandle([IntPtr]$h); "window: '$($w.Current.Name)'"; Shot $h 'painel-som'
  foreach ($e in $w.FindAll('Descendants', $all)) { $c = $e.Current; if ($c.Name -and $c.ControlType.ProgrammaticName -match 'Tab|ComboBox|Button|Text') { "  $($c.ControlType.ProgrammaticName -replace 'ControlType\.','') '$($c.Name)'" } }
  $combo = $w.FindAll('Descendants', $all) | Where-Object { $_.Current.ClassName -eq 'ComboBox' } | Select-Object -First 1
  if ($combo) {
    $ch = [IntPtr]$combo.Current.NativeWindowHandle; $count = [int][P.W]::SendMessage($ch, 0x146, [IntPtr]0, [IntPtr]0); $sel = [int][P.W]::SendMessage($ch, 0x147, [IntPtr]0, [IntPtr]0); "schemes: $count, chosen now: number $sel"
    $x = $combo.GetCurrentPattern([Windows.Automation.ExpandCollapsePattern]::Pattern); $x.Expand(); Start-Sleep 1
    $items = $combo.FindAll('Descendants', $all) | Where-Object { $_.Current.ControlType.ProgrammaticName -match 'ListItem' }; $items | ForEach-Object { "  scheme '$($_.Current.Name)'" }
    if ($Fix) {
      # The choice opens a question that holds the caller until it times out.
      $pick = $items | Where-Object { $_.Current.Name -eq 'Windows Default' } | Select-Object -First 1
      try { $pick.GetCurrentPattern([Windows.Automation.SelectionItemPattern]::Pattern).Select() } catch { "(select: $($_.Exception.InnerException.Message))" }
      $asks = [Same]::Others($h); "windows it opened: $($asks.Count)"
      foreach ($a in $asks | Select-Object -Unique) { $q = [Windows.Automation.AutomationElement]::FromHandle([IntPtr]$a); "question: '$($q.Current.Name)'"; Shot $a 'painel-som-pergunta'; $q.FindAll('Descendants', $all) | Where-Object { $_.Current.Name } | ForEach-Object { "  $($_.Current.ControlType.ProgrammaticName -replace 'ControlType\.','') '$($_.Current.Name)'" }
        $no = $q.FindAll('Descendants', $all) | Where-Object { $_.Current.Name -match '^&?No$' } | Select-Object -First 1; if ($no) { [P.W]::PostMessage([IntPtr]$no.Current.NativeWindowHandle, 0xF5, [IntPtr]0, [IntPtr]0) | Out-Null; Start-Sleep 2 } }
      Shot $h 'painel-som-escolhido'
      $ok = $w.FindAll('Descendants', $all) | Where-Object { $_.Current.Name -eq 'OK' } | Select-Object -First 1; [P.W]::PostMessage([IntPtr]$ok.Current.NativeWindowHandle, 0xF5, [IntPtr]0, [IntPtr]0) | Out-Null; Start-Sleep 4
      $left = $events | Where-Object { (Value "$_\.Current") -eq 'C:\nao\existe.wav' }; "still stuck: $(@($left).Count) $(@($left | ForEach-Object { Split-Path $_ -Leaf }) -join ', ')"
      $off = $events | Where-Object { (Value "$_\.Current") -ne (Value "$_\.Default") }; "different from the Windows sound: $(@($off).Count) $(@($off | ForEach-Object { Split-Path $_ -Leaf }) -join ', ')"
    } else { $x.Collapse() }
  }
  [P.W]::PostMessage([IntPtr]$h, 0x10, 0, 0) | Out-Null; Start-Sleep 1
}

if (Get-Process SystemSettings -EA SilentlyContinue | Where-Object MainWindowHandle) { 'Settings was already open: left alone' } else {
  $before = Tops; Start-Process 'ms-settings:sound'; $h = Opened $before 20 | Select-Object -First 1
  if (!$h) { 'Settings did not open' } else {
    Start-Sleep 5; $w = [Windows.Automation.AutomationElement]::FromHandle([IntPtr]$h); "window: '$($w.Current.Name)'"; Shot $h 'ajustes-som'
    $w.FindAll('Descendants', $all) | ForEach-Object { $_.Current.Name } | Where-Object { $_ -and $_.Length -lt 90 } | Select-Object -Unique | ForEach-Object { "  '$_'" }
    [P.W]::PostMessage([IntPtr]$h, 0x10, 0, 0) | Out-Null
  }
}
