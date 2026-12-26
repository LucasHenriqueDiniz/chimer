# Someone with the old version installs the new one by hand: what the installer, the desktop, the taskbar and the open window show.
# marca.ps1 <old setup> <new setup> <new msi> <janela|por-cima>: with the installer's window, or silently over the old one, which keeps what was pinned
param($velho, $novo, $msi, $modo)
$ErrorActionPreference = 'Stop'
$fotos = "$env:GITHUB_WORKSPACE\w\fotos"; New-Item -ItemType Directory -Force $fotos | Out-Null
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @'
using System; using System.Runtime.InteropServices; using System.Text;
public class J { delegate bool E(IntPtr h, IntPtr l); [DllImport("user32.dll")] static extern bool EnumWindows(E e, IntPtr l); [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n); [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h); [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h); [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern IntPtr GetDlgItem(IntPtr h, int id); [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r); struct R { public int l, t, r, b; } [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y); [DllImport("user32.dll")] static extern void mouse_event(uint f, int x, int y, uint d, IntPtr e); [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int g, uint f);
  // Button 1 is Next, Install, Finish or OK; 6 is Yes. With the mouse, because Windows 11 doesn't always hand over the keyboard.
  public static void Next(IntPtr h) { SetWindowPos(h, (IntPtr)(-1), 0, 0, 0, 0, 3); var b = GetDlgItem(h, 1); if (b == IntPtr.Zero) b = GetDlgItem(h, 6); R r; if (!GetWindowRect(b, out r)) return; SetCursorPos((r.l + r.r) / 2, (r.t + r.b) / 2); System.Threading.Thread.Sleep(80); mouse_event(2, 0, 0, 0, IntPtr.Zero); mouse_event(4, 0, 0, 0, IntPtr.Zero); }
  public static IntPtr Find(string t) { IntPtr r = IntPtr.Zero; EnumWindows((h, l) => { var s = new StringBuilder(200); GetWindowText(h, s, 200); if (IsWindowVisible(h) && s.ToString().StartsWith(t)) { r = h; return false; } return true; }, IntPtr.Zero); return r; } }
'@
function Set-Frente($h) { for ($i = 0; $i -lt 4 -and [J]::GetForegroundWindow() -ne $h; $i++) { $sh.SendKeys('{ESC}'); [void][J]::SetForegroundWindow($h); Start-Sleep -Milliseconds 400 } }
try { Set-DisplayResolution -Width 1600 -Height 900 -Force | Out-Null; Start-Sleep 3 } catch { 'a tela ficou do tamanho que estava' }
$app = "$env:LOCALAPPDATA\Chimer\chimer.exe"; $sh = New-Object -ComObject WScript.Shell; $script:ruim = 0
function Get-Foto($name) { $s = [Windows.Forms.SystemInformation]::PrimaryMonitorSize; $b = New-Object Drawing.Bitmap $s.Width, $s.Height; $g = [Drawing.Graphics]::FromImage($b); $g.CopyFromScreen(0, 0, 0, 0, $b.Size); $g.Dispose(); $b.Save("$fotos\$name.png"); $b }
# The colours of the new mark: its tile, a pane in the small drawings, a pane in the large ones.
Add-Type -ReferencedAssemblies System.Drawing 'using System; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices; public class Cor { public static int[] Conta(Bitmap b, int x0, int y0, int x1, int y1, int[] q) { var d = b.LockBits(new Rectangle(0, 0, b.Width, b.Height), ImageLockMode.ReadOnly, PixelFormat.Format32bppRgb); var p = new int[d.Stride / 4 * b.Height]; Marshal.Copy(d.Scan0, p, 0, p.Length); b.UnlockBits(d); var n = new int[q.Length]; for (int y = y0; y < y1; y++) for (int x = x0; x < x1; x++) { int c = p[y * (d.Stride / 4) + x] & 0xffffff; for (int i = 0; i < q.Length; i++) if (c == q[i]) n[i]++; } return n; } }'
function Get-Marca($b, $x0, $y0, $x1, $y1) { $n = [Cor]::Conta($b, $x0, $y0, $x1, $y1, @(0x6a35e0, 0xe39a12, 0xffc94d)); @{ '6a35e0' = $n[0]; 'e39a12' = $n[1]; 'ffc94d' = $n[2] } }
function Test-Quero($nome, $ok, $v) { if (!$ok) { $script:ruim++ }; "  $(if ($ok) { 'PASSOU' } else { 'FALHOU' }) $nome$(if ($v) { ": $v" })" }
function Get-Partes($nome) { $b = Get-Foto $nome; $barra = $b.Height - [Windows.Forms.Screen]::PrimaryScreen.WorkingArea.Height; @{ mesa = Get-Marca $b 0 0 $b.Width ($b.Height - $barra); barra = Get-Marca $b 0 ($b.Height - $barra) $b.Width $b.Height } }
function Show-Cores($c) { "ladrilho $($c['6a35e0']), vidro pequeno $($c['e39a12']), vidro grande $($c['ffc94d'])" }
$so = Get-CimInstance Win32_OperatingSystem; "$($so.Caption) $($so.Version)"

"== a versao antiga, com atalho na mesa e fixada na barra"
Start-Process $velho /S -Wait; Start-Sleep 3
$menu = "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Chimer.lnk"; "atalhos: menu $(Test-Path $menu), mesa $(Test-Path "$([Environment]::GetFolderPath('Desktop'))\Chimer.lnk"), versao $((Get-Item $app).VersionInfo.ProductVersion)"
@'
<?xml version="1.0" encoding="utf-8"?>
<LayoutModificationTemplate xmlns="http://schemas.microsoft.com/Start/2014/LayoutModification" xmlns:defaultlayout="http://schemas.microsoft.com/Start/2014/FullDefaultLayout" xmlns:start="http://schemas.microsoft.com/Start/2014/StartLayout" xmlns:taskbar="http://schemas.microsoft.com/Start/2014/TaskbarLayout" Version="1">
  <CustomTaskbarLayoutCollection PinListPlacement="Replace"><defaultlayout:TaskbarLayout><taskbar:TaskbarPinList>
    <taskbar:DesktopApp DesktopApplicationLinkPath="%APPDATA%\Microsoft\Windows\Start Menu\Programs\Chimer.lnk" />
  </taskbar:TaskbarPinList></defaultlayout:TaskbarLayout></CustomTaskbarLayoutCollection>
</LayoutModificationTemplate>
'@ | Set-Content "$env:RUNNER_TEMP\barra.xml" -Encoding UTF8
foreach ($h in 'HKCU', 'HKLM') { reg add "$h\Software\Policies\Microsoft\Windows\Explorer" /v StartLayoutFile /t REG_EXPAND_SZ /d "$env:RUNNER_TEMP\barra.xml" /f | Out-Null; reg add "$h\Software\Policies\Microsoft\Windows\Explorer" /v LockedStartLayout /t REG_DWORD /d 1 /f | Out-Null }
Get-Process explorer | Stop-Process -Force; Start-Sleep 4; if (!(Get-Process explorer -EA SilentlyContinue)) { Start-Process explorer }; Start-Sleep 9
(New-Object -ComObject Shell.Application).MinimizeAll(); Start-Sleep 2
$a = Get-Partes '01-antes'; Test-Quero 'antes, nada da marca nova na mesa nem na barra' (($a.mesa['6a35e0'] + $a.barra['6a35e0']) -lt 20) "mesa: $(Show-Cores $a.mesa) | barra: $(Show-Cores $a.barra)"

"== o instalador novo, pela janela"
if ($modo -eq 'por-cima') { $p = Start-Process $novo /S -Wait -PassThru } else {
  $p = Start-Process $novo -PassThru; Start-Sleep 5; $i = 0; $parado = 0
  while (!$p.HasExited -and $i -lt 14 -and $parado -lt 20) {
    $h = [IntPtr]::Zero; foreach ($t in 'Chimer Un', 'Chimer Setup') { $h = [J]::Find($t); if ($h -ne [IntPtr]::Zero) { break } }
    if ($h -eq [IntPtr]::Zero) { $parado++; Start-Sleep 1; continue }; $parado = 0; $i++
    for ($f = 0; $f -lt 4 -and [J]::GetForegroundWindow() -ne $h; $f++) { if ($f) { $sh.SendKeys('{ESC}'); Start-Sleep -Milliseconds 500 }; $sh.SendKeys('%'); [void][J]::SetForegroundWindow($h); Start-Sleep -Milliseconds 700 }
    $b = Get-Foto ('02-instalador-{0:d2}' -f $i); if ($i -eq 1) { $c = Get-Marca $b 0 0 $b.Width $b.Height; Test-Quero 'a primeira tela do instalador traz a marca' ($c['6a35e0'] -gt 3000) (Show-Cores $c) }
    [J]::Next($h); Start-Sleep 3
  } }
"terminou: $($p.HasExited), versao $((Get-Item $app).VersionInfo.ProductVersion)"
Start-Sleep 5; $aberto = Get-Process chimer -EA SilentlyContinue; "o instalador abriu o programa: $([bool]$aberto)"
if (!$aberto) { Start-Process $app }; Start-Sleep 8
$c = Get-Partes '03-programa-aberto'; Test-Quero 'aberto, a barra mostra a marca nova' ($c.barra['6a35e0'] -gt 200) (Show-Cores $c.barra)
Get-Process chimer -EA SilentlyContinue | ForEach-Object { [void]$_.CloseMainWindow() }; Start-Sleep 3; Get-Process chimer -EA SilentlyContinue | Stop-Process -Force; Start-Sleep 1
(New-Object -ComObject Shell.Application).MinimizeAll(); Start-Sleep 2
$d = Get-Partes '04-depois-sem-reiniciar'; Test-Quero 'a mesa mostra a marca nova na hora' ($d.mesa['6a35e0'] -gt 200) (Show-Cores $d.mesa); if ($modo -eq 'por-cima') { Test-Quero 'fixado na barra, troca na hora' ($d.barra['6a35e0'] -gt 200) (Show-Cores $d.barra) } else { "  na barra, sem reiniciar: $(Show-Cores $d.barra)" }
if ($modo -eq 'por-cima' -and $d.barra['6a35e0'] -lt 200) {
  $pino = Get-ChildItem "$env:APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\*.lnk" -EA SilentlyContinue; "  fixados: $($pino.Name -join ', ')"; $pino = ($pino | Where-Object Name -like 'Chimer*' | Select-Object -First 1).FullName
  Add-Type 'using System; using System.Runtime.InteropServices; public class N { [DllImport("shell32.dll", CharSet = CharSet.Unicode)] public static extern void SHChangeNotify(int e, uint f, [MarshalAs(UnmanagedType.LPWStr)] string a, IntPtr b); }'
  $tenta = [ordered]@{ 'avisar do atalho' = { [N]::SHChangeNotify(0x2000, 0x1005, $pino, [IntPtr]::Zero) }; 'mudar a data do atalho' = { (Get-Item $pino).LastWriteTime = Get-Date; [N]::SHChangeNotify(0x2000, 0x1005, $pino, [IntPtr]::Zero) }; 'salvar o atalho de novo' = { $x = $sh.CreateShortcut($pino); $x.Save(); [N]::SHChangeNotify(0x2000, 0x1005, $pino, [IntPtr]::Zero) }; 'avisar de tudo outra vez' = { [N]::SHChangeNotify(0x8000000, 0x1000, $null, [IntPtr]::Zero) } }
  if ($pino) { foreach ($k in $tenta.Keys) { & $tenta[$k]; Start-Sleep 5; $x = Get-Partes "04b-$k"; "  fixado, depois de $k : $(Show-Cores $x.barra)"; if ($x.barra['6a35e0'] -gt 200) { break } } } }
$sh.SendKeys('^{ESC}'); Start-Sleep 3; $sh.SendKeys('Chimer'); Start-Sleep 5; [void](Get-Foto '05-menu-iniciar'); $sh.SendKeys('{ESC}'); Start-Sleep 1; $sh.SendKeys('{ESC}'); Start-Sleep 1
Get-Process explorer | Stop-Process -Force; Start-Sleep 4; if (!(Get-Process explorer -EA SilentlyContinue)) { Start-Process explorer }; Start-Sleep 9
(New-Object -ComObject Shell.Application).MinimizeAll(); Start-Sleep 2
$e = Get-Partes '06-depois-de-entrar-de-novo'; "  com a area de trabalho reiniciada: mesa $(Show-Cores $e.mesa) | barra $(Show-Cores $e.barra)"

"== o desinstalador e o msi"
$u = Start-Process "$env:LOCALAPPDATA\Chimer\uninstall.exe" -PassThru; Start-Sleep 5; [void]$sh.AppActivate('Chimer Uninstall'); [void](Get-Foto '07-desinstalador'); Get-Process | Where-Object MainWindowTitle -like 'Chimer Un*' | Stop-Process -Force; Start-Sleep 1
if ($msi) { $m = Start-Process msiexec "/i `"$msi`"" -PassThru; Start-Sleep 8; [void]$sh.AppActivate('Chimer Setup'); [void](Get-Foto '08-msi'); $sh.SendKeys('{ENTER}'); Start-Sleep 3; [void](Get-Foto '09-msi'); Stop-Process -Id $m.Id -Force }
"falhas: $ruim"; exit $ruim
