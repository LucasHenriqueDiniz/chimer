# After an update the desktop went on showing the old icon. Which way of asking makes Windows look again?
# cache.ps1 <old setup> <new setup> <janela|mudo> <assoc|item|ie4|data|nada>
param($velho, $novo, $modo, $jeito)
$ErrorActionPreference = 'Stop'; $fotos = "$env:GITHUB_WORKSPACE\w\fotos"; New-Item -ItemType Directory -Force $fotos | Out-Null
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -ReferencedAssemblies System.Drawing @'
using System; using System.Drawing; using System.Runtime.InteropServices; using System.Text; using System.Collections.Generic;
public class W {
  [DllImport("shell32.dll", CharSet = CharSet.Unicode)] public static extern void SHChangeNotify(int e, uint f, [MarshalAs(UnmanagedType.LPWStr)] string a, IntPtr b);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr LoadImage(IntPtr i, IntPtr n, uint t, int x, int y, uint f);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr LoadLibraryEx(string n, IntPtr z, uint f);
  [DllImport("user32.dll")] static extern bool GetIconInfo(IntPtr h, out II i); [StructLayout(LayoutKind.Sequential)] struct II { public bool f; public int x, y; public IntPtr m, c; }
  delegate bool E(IntPtr h, IntPtr l); [DllImport("user32.dll")] static extern bool EnumWindows(E e, IntPtr l); [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n); [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  public static IntPtr Find(string title) { IntPtr r = IntPtr.Zero; EnumWindows((h, l) => { var s = new StringBuilder(200); GetWindowText(h, s, 200); if (IsWindowVisible(h) && s.ToString() == title) { r = h; return false; } return true; }, IntPtr.Zero); return r; }
  public static void Next(IntPtr h) { PostMessage(h, 0x111, (IntPtr)1, IntPtr.Zero); }
  public static string Icon(IntPtr h, int which) { var i = SendMessage(h, 0x7F, (IntPtr)which, IntPtr.Zero); II x; if (i == IntPtr.Zero || !GetIconInfo(i, out x)) return "nenhum"; return x.c == IntPtr.Zero ? "?" : Image.FromHbitmap(x.c).Width + " px"; }
  public static void Set(IntPtr h, string exe, int n) { SendMessage(h, 0x80, (IntPtr)1, LoadImage(LoadLibraryEx(exe, IntPtr.Zero, 2), (IntPtr)32512, 1, n, n, 0)); }
}
'@
try { Set-DisplayResolution -Width 1600 -Height 900 -Force | Out-Null; Start-Sleep 3 } catch { }
$app = "$env:LOCALAPPDATA\Chimer\chimer.exe"; $mini = New-Object -ComObject Shell.Application; $k = 0
function Get-Estado($nome) { $script:k++; $s = [Windows.Forms.SystemInformation]::PrimaryMonitorSize; $b = New-Object Drawing.Bitmap $s.Width, $s.Height; $g = [Drawing.Graphics]::FromImage($b); $g.CopyFromScreen(0, 0, 0, 0, $b.Size); $g.Dispose(); $b.Save(("$fotos\{0:d2}-$nome.png" -f $k))
  $alto = $b.Height - ($s.Height - [Windows.Forms.Screen]::PrimaryScreen.WorkingArea.Height); $n = @{ mesa = 0; barra = 0; vidro = 0 }
  for ($y = 0; $y -lt $b.Height; $y++) { for ($x = 0; $x -lt $b.Width; $x++) { if ($y -lt $alto -and $x -gt 1000) { break }; $c = $b.GetPixel($x, $y).ToArgb() -band 0xffffff; if ($c -eq 0x6a35e0) { if ($y -ge $alto) { $n.barra++ } else { $n.mesa++ } } elseif ($c -eq 0xe39a12 -and $y -ge $alto) { $n.vidro++ } } }
  "$nome -> mesa: $(if ($n.mesa -gt 200) { 'NOVO' } else { 'velho' }) ($($n.mesa)), barra: $($n.barra), vidros na barra: $($n.vidro)" }
"$((Get-CimInstance Win32_OperatingSystem).Caption), $modo, $jeito"
Start-Process $velho /S -Wait; Start-Sleep 5; $mini.MinimizeAll(); Start-Sleep 2; Get-Estado 'antes'
if ($modo -eq 'mudo') { Start-Process $novo /S -Wait } else {
  $p = Start-Process $novo -PassThru; for ($i = 0; $i -lt 45 -and !$p.HasExited; $i++) { Start-Sleep 1; foreach ($t in 'Chimer Uninstall', 'Chimer Setup') { $h = [W]::Find($t); if ($h -ne [IntPtr]::Zero) { [W]::Next($h); break } } }; "o instalador terminou: $($p.HasExited)" }
"versao $((Get-Item $app).VersionInfo.ProductVersion), arquivo de $((Get-Item $app).LastWriteTime)"; Start-Sleep 5
if ($jeito -notlike 'ja-*') {
if (!(Get-Process chimer -EA SilentlyContinue)) { Start-Process $app }; Start-Sleep 7; $h = [W]::Find('Chimer'); Get-Estado 'aberto'
"icones da janela: pequeno $([W]::Icon($h, 0)), grande $([W]::Icon($h, 1)), pequeno2 $([W]::Icon($h, 2))"; [W]::Set($h, $app, 24); Start-Sleep 2; Get-Estado 'aberto-com-24-de-fora'
Get-Process chimer | Stop-Process -Force; Start-Sleep 2; $mini.MinimizeAll(); Start-Sleep 2; Get-Estado 'depois'
} else { Get-Estado 'depois' }
$jeito = $jeito -replace '^ja-', ''
switch ($jeito) {
  'flush' { [W]::SHChangeNotify(0x8000000, 0x1000, $null, [IntPtr]::Zero) }
  'nsis' { $d = "$env:RUNNER_TEMP\avisa"; New-Item -ItemType Directory -Force $d | Out-Null; Set-Content "$d\a.nsi" "Unicode true`nRequestExecutionLevel user`nOutFile a.exe`nSection`nSystem::Call `"shell32::SHChangeNotify(i 0x08000000, i 0x1000, p 0, p 0)`"`nSectionEnd"
    $m = Get-ChildItem "${env:ProgramFiles(x86)}\NSIS\makensis.exe", "$env:ProgramFiles\NSIS\makensis.exe" -EA SilentlyContinue | Select-Object -First 1; "makensis: $m"; & $m /V2 "$d\a.nsi"; Start-Process "$d\a.exe" /S -Wait }
  'assoc' { [W]::SHChangeNotify(0x8000000, 0, $null, [IntPtr]::Zero) }
  'item' { [W]::SHChangeNotify(0x2000, 0x1005, $app, [IntPtr]::Zero); [W]::SHChangeNotify(0x2000, 0x1005, "$([Environment]::GetFolderPath('Desktop'))\Chimer.lnk", [IntPtr]::Zero) }
  'curto' { powershell -NoProfile -Command "Add-Type 'using System; using System.Runtime.InteropServices; public class S { [DllImport(\"shell32.dll\")] public static extern void SHChangeNotify(int e, uint f, IntPtr a, IntPtr b); }'; [S]::SHChangeNotify(0x8000000, 0x1000, 0, 0)" }
  'data' { (Get-Item $app).LastWriteTime = Get-Date; [W]::SHChangeNotify(0x8000000, 0, $null, [IntPtr]::Zero) }
}
Start-Sleep 6; Get-Estado "depois-$jeito"
[W]::SHChangeNotify(0x8000000, 0, $null, [IntPtr]::Zero); Start-Sleep 5; Get-Estado 'por-fim-assoc'
(Get-Item $app).LastWriteTime = Get-Date; [W]::SHChangeNotify(0x8000000, 0x1000, $null, [IntPtr]::Zero); Start-Sleep 5; Get-Estado 'por-fim-data'
