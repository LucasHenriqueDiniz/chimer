# After an update the desktop went on showing the old icon even though the installer had told Windows. Who has to say it, and how, for it to work?
# cache.ps1 <old setup> <new setup>: a real silent update, then the program's file swapped back and forth, with one way of saying it each time
param($velho, $novo)
$ErrorActionPreference = 'Stop'; $fotos = "$env:GITHUB_WORKSPACE\w\fotos"; New-Item -ItemType Directory -Force $fotos | Out-Null
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -ReferencedAssemblies System.Drawing 'using System; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices; public class N { [DllImport("shell32.dll")] public static extern void SHChangeNotify(int e, uint f, IntPtr a, IntPtr b); public static int Conta(Bitmap b, int y1, int q) { var d = b.LockBits(new Rectangle(0, 0, b.Width, b.Height), ImageLockMode.ReadOnly, PixelFormat.Format32bppRgb); var p = new int[d.Stride / 4 * b.Height]; Marshal.Copy(d.Scan0, p, 0, p.Length); b.UnlockBits(d); int n = 0; for (int i = 0; i < y1 * (d.Stride / 4); i++) if ((p[i] & 0xffffff) == q) n++; return n; } }'
try { Set-DisplayResolution -Width 1600 -Height 900 -Force | Out-Null; Start-Sleep 2 } catch { }
$app = "$env:LOCALAPPDATA\Chimer\chimer.exe"; $mini = New-Object -ComObject Shell.Application; $script:k = 0; $relogio = [Diagnostics.Stopwatch]::StartNew()
function Get-Mesa($nome) { $script:k++; $s = [Windows.Forms.SystemInformation]::PrimaryMonitorSize; $b = New-Object Drawing.Bitmap $s.Width, $s.Height; $g = [Drawing.Graphics]::FromImage($b); $g.CopyFromScreen(0, 0, 0, 0, $b.Size); $g.Dispose(); $b.Save(("$fotos\{0:d2}-$nome.png" -f $k)); if ([N]::Conta($b, $b.Height - 48, 0x6a35e0) -gt 200) { 'NOVO' } else { 'velho' } }
function Say($t) { "[{0,5:n1}s] $t" -f $relogio.Elapsed.TotalSeconds }
$mk = Get-ChildItem "${env:ProgramFiles(x86)}\NSIS\makensis.exe", "$env:ProgramFiles\NSIS\makensis.exe" -EA SilentlyContinue | Select-Object -First 1; Say "makensis: $mk"; $d = "$env:RUNNER_TEMP\avisa"; New-Item -ItemType Directory -Force $d | Out-Null
function New-Aviso($nome, $corpo) { Set-Content "$d\$nome.nsi" "Unicode true`nSilentInstall silent`nRequestExecutionLevel user`nOutFile $nome.exe`nSection`n$corpo`nSectionEnd"; & $mk /V1 "$d\$nome.nsi"; if (!(Test-Path "$d\$nome.exe")) { throw "nao montou $nome" } }
New-Aviso 'gancho' 'System::Call "shell32::SHChangeNotify(i 0x08000000, i 0x1000, p 0, p 0)"'
New-Aviso 'forma-v' "System::Call 'shell32.dll::SHChangeNotify(i, i, i, i) v (0x08000000, 0x1000, 0, 0)'"
New-Aviso 'espera' "System::Call `"shell32::SHChangeNotify(i 0x08000000, i 0x1000, p 0, p 0)`"`nSleep 4000"
New-Aviso 'sem-flush-espera' "System::Call `"shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)`"`nSleep 4000"
$ps = "Add-Type 'using System; using System.Runtime.InteropServices; public class S { [DllImport(`"shell32.dll`")] public static extern void SHChangeNotify(int e, uint f, IntPtr a, IntPtr b); }'; [S]::SHChangeNotify(0x8000000, 0x1000, [IntPtr]::Zero, [IntPtr]::Zero)"; Set-Content "$d\s.ps1" $ps
$jeitos = [ordered]@{
  'gancho' = { Start-Process "$d\gancho.exe" -Wait }; 'forma-v' = { Start-Process "$d\forma-v.exe" -Wait }; 'espera' = { Start-Process "$d\espera.exe" -Wait }; 'sem-flush-espera' = { Start-Process "$d\sem-flush-espera.exe" -Wait }
  'curto-64' = { powershell -NoProfile -File "$d\s.ps1" }; 'curto-32' = { & "$env:WINDIR\SysWOW64\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -File "$d\s.ps1" }; 'daqui' = { [N]::SHChangeNotify(0x8000000, 0x1000, [IntPtr]::Zero, [IntPtr]::Zero) }; 'daqui-duas' = { 1..2 | ForEach-Object { [N]::SHChangeNotify(0x8000000, 0x1000, [IntPtr]::Zero, [IntPtr]::Zero); Start-Sleep 2 } } }
Say (Get-CimInstance Win32_OperatingSystem).Caption
Start-Process $velho /S -Wait; Start-Sleep 4; $mini.MinimizeAll(); Start-Sleep 2; Copy-Item $app "$d\velho.exe"; Say "antes: $(Get-Mesa 'antes')"
Start-Process $novo /S -Wait; Say 'instalado por cima'; Start-Sleep 3; Copy-Item $app "$d\novo.exe"; Say "depois do instalador: $(Get-Mesa 'instalado')"; Start-Sleep 6; Say "seis segundos depois: $(Get-Mesa 'instalado-6s')"
foreach ($n in 'gancho', 'espera', 'curto-32', 'daqui') { & $jeitos[$n]; Start-Sleep 4; $m = Get-Mesa "real-$n"; Say "na atualizacao de verdade, $n -> $m"; if ($m -eq 'NOVO') { break } }
[N]::SHChangeNotify(0x8000000, 0x1000, [IntPtr]::Zero, [IntPtr]::Zero); Start-Sleep 3; $tem = Get-Mesa 'pronto'; Say "ponto de partida: $tem"
foreach ($n in $jeitos.Keys) { $por = if ($tem -eq 'NOVO') { 'velho' } else { 'novo' }; Copy-Item "$d\$por.exe" $app -Force; Start-Sleep 2; & $jeitos[$n]; Start-Sleep 4; $agora = Get-Mesa "troca-$n"; Say "$n, arquivo $por -> mesa $agora $(if ($agora -eq $por) { 'FUNCIONOU' } else { 'nada' })"; if ($agora -ne $por) { [N]::SHChangeNotify(0x8000000, 0x1000, [IntPtr]::Zero, [IntPtr]::Zero); Start-Sleep 3; $agora = Get-Mesa "acerto-$n"; Say "   acertado daqui: $agora" }; $tem = $agora }
