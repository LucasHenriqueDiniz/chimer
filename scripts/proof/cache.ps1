# After an update the desktop went on showing the old icon even though the installer had told Windows. Who has to say it, and how, for it to work?
# cache.ps1 <old setup> <new setup>: an update through the installer's window, which uninstalls first, and then one more way of saying it at a time until the desktop is right
param($velho, $novo)
$ErrorActionPreference = 'Stop'; $fotos = "$env:GITHUB_WORKSPACE\w\fotos"; New-Item -ItemType Directory -Force $fotos | Out-Null
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -ReferencedAssemblies System.Drawing 'using System; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices; public class N { [DllImport("shell32.dll")] public static extern void SHChangeNotify(int e, uint f, IntPtr a, IntPtr b); public static int Conta(Bitmap b, int y1, int q) { var d = b.LockBits(new Rectangle(0, 0, b.Width, b.Height), ImageLockMode.ReadOnly, PixelFormat.Format32bppRgb); var p = new int[d.Stride / 4 * b.Height]; Marshal.Copy(d.Scan0, p, 0, p.Length); b.UnlockBits(d); int n = 0; for (int i = 0; i < y1 * (d.Stride / 4); i++) if ((p[i] & 0xffffff) == q) n++; return n; } }'
try { Set-DisplayResolution -Width 1600 -Height 900 -Force | Out-Null; Start-Sleep 2 } catch { }
$app = "$env:LOCALAPPDATA\Chimer\chimer.exe"; $mini = New-Object -ComObject Shell.Application; $script:k = 0; $relogio = [Diagnostics.Stopwatch]::StartNew()
function Get-Mesa($nome) { $script:k++; $s = [Windows.Forms.SystemInformation]::PrimaryMonitorSize; $b = New-Object Drawing.Bitmap $s.Width, $s.Height; $g = [Drawing.Graphics]::FromImage($b); $g.CopyFromScreen(0, 0, 0, 0, $b.Size); $g.Dispose(); $b.Save(("$fotos\{0:d2}-$nome.png" -f $k)); if ([N]::Conta($b, $b.Height - 48, 0x6a35e0) -gt 200) { 'NOVO' } else { 'velho' } }
function Say($t) { "[{0,5:n1}s] $t" -f $relogio.Elapsed.TotalSeconds }
Add-Type @'
using System; using System.Runtime.InteropServices; using System.Text;
public class J { delegate bool E(IntPtr h, IntPtr l); [DllImport("user32.dll")] static extern bool EnumWindows(E e, IntPtr l); [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n); [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h); [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h); [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern IntPtr GetDlgItem(IntPtr h, int id); [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r); struct R { public int l, t, r, b; } [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y); [DllImport("user32.dll")] static extern void mouse_event(uint f, int x, int y, uint d, IntPtr e); [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int g, uint f);
  // Button 1 is Next, Install, Finish or OK; 6 is Yes. With the mouse, because Windows 11 doesn't always hand over the keyboard.
  public static void Next(IntPtr h) { SetWindowPos(h, (IntPtr)(-1), 0, 0, 0, 0, 3); var b = GetDlgItem(h, 1); if (b == IntPtr.Zero) b = GetDlgItem(h, 6); R r; if (!GetWindowRect(b, out r)) return; SetCursorPos((r.l + r.r) / 2, (r.t + r.b) / 2); System.Threading.Thread.Sleep(80); mouse_event(2, 0, 0, 0, IntPtr.Zero); mouse_event(4, 0, 0, 0, IntPtr.Zero); }
  public static IntPtr Find(string t) { IntPtr r = IntPtr.Zero; EnumWindows((h, l) => { var s = new StringBuilder(200); GetWindowText(h, s, 200); if (IsWindowVisible(h) && s.ToString().StartsWith(t)) { r = h; return false; } return true; }, IntPtr.Zero); return r; } }
'@

Say (Get-CimInstance Win32_OperatingSystem).Caption
$lnk = "$([Environment]::GetFolderPath('Desktop'))\Chimer.lnk"; $db = "$env:LOCALAPPDATA\Microsoft\Windows\Explorer"
function Show-Arquivos($q) { Say "$q | exe $((Get-Item $app -EA SilentlyContinue).LastWriteTime.ToString('HH:mm:ss')) criado $((Get-Item $app -EA SilentlyContinue).CreationTime.ToString('HH:mm:ss')) | atalho $((Get-Item $lnk -EA SilentlyContinue).LastWriteTime.ToString('HH:mm:ss')) | $((Get-ChildItem $db -Filter iconcache_*.db -Force -EA SilentlyContinue | Where-Object Length -gt 100 | ForEach-Object { "$($_.Name -replace 'iconcache_|\.db') $($_.Length / 1kb)K $($_.LastWriteTime.ToString('HH:mm:ss'))" }) -join ', ')" }
Start-Process $velho /S -Wait; Start-Sleep 4; $mini.MinimizeAll(); Start-Sleep 2; Say "antes: $(Get-Mesa 'antes')"; Show-Arquivos 'antes'
$p = Start-Process $novo -PassThru; Start-Sleep 4; $vistos = @{}
for ($i = 0; $i -lt 40 -and !$p.HasExited; $i++) { foreach ($n in 'Chimer Un', 'Chimer Setup') { $h = [J]::Find($n); if ($h -ne [IntPtr]::Zero) { [J]::Next($h); break } }; Start-Sleep 1 }
Say "o instalador fechou: $($p.HasExited)"
for ($i = 0; $i -lt 14; $i++) { Get-CimInstance Win32_Process -Filter "name='chimer.exe'" | ForEach-Object { if (!$vistos[$_.ProcessId]) { $vistos[$_.ProcessId] = 1; Say "apareceu: $($_.CommandLine)" } }; Start-Sleep -Milliseconds 400 }
Show-Arquivos 'depois'; Get-Process chimer -EA SilentlyContinue | Stop-Process -Force; Start-Sleep 1; $mini.MinimizeAll(); Start-Sleep 2; Say "sozinho: $(Get-Mesa 'sozinho')"
$assoc = { [N]::SHChangeNotify(0x8000000, 0x1000, [IntPtr]::Zero, [IntPtr]::Zero) }; Add-Type 'using System; using System.Runtime.InteropServices; public class I { [DllImport("shell32.dll", CharSet = CharSet.Unicode)] public static extern void SHChangeNotify(int e, uint f, [MarshalAs(UnmanagedType.LPWStr)] string a, IntPtr b); }'
$passos = [ordered]@{
  'o programa avisa' = { Start-Process $app '--show-new-icon' -Wait }; 'aviso daqui' = $assoc
  'o programa mudou, e aviso' = { [I]::SHChangeNotify(0x2000, 0x1005, $app, [IntPtr]::Zero); Start-Sleep 1; & $assoc }
  'o atalho mudou, e aviso' = { [I]::SHChangeNotify(0x2000, 0x1005, $lnk, [IntPtr]::Zero); Start-Sleep 1; & $assoc }
  'atalho feito de novo' = { $w = New-Object -ComObject WScript.Shell; Remove-Item $lnk; Start-Sleep 1; $s = $w.CreateShortcut($lnk); $s.TargetPath = $app; $s.Save() }
  'data do programa, e aviso' = { (Get-Item $app).LastWriteTime = Get-Date; & $assoc }
  'atalho com icone dito' = { $w = New-Object -ComObject WScript.Shell; $s = $w.CreateShortcut($lnk); $s.IconLocation = "$app,0"; $s.Save(); & $assoc } }
foreach ($n in $passos.Keys) { & $passos[$n]; Start-Sleep 4; $r = Get-Mesa $n; Say "$n -> $r"; if ($r -eq 'NOVO') { break } }
Show-Arquivos 'fim'
