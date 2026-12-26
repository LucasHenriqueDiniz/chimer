# Which drawing of an .ico the taskbar, the desktop and the installed list really use, and when a changed icon shows up.
# Every size is one flat colour, so a photograph of the screen says which one was picked.
$ErrorActionPreference = 'Stop'
$w = "$env:RUNNER_TEMP\icone"; $fotos = "$env:GITHUB_WORKSPACE\w\fotos"; New-Item -ItemType Directory -Force $w, $fotos | Out-Null
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$csc = Get-ChildItem "$env:WINDIR\Microsoft.NET\Framework*\v4*\csc.exe" | Select-Object -Last 1 -ExpandProperty FullName
$cores = [ordered]@{ 16 = 'Red'; 20 = 'Orange'; 24 = 'Yellow'; 32 = 'Lime'; 40 = 'Cyan'; 48 = 'Blue'; 64 = 'BlueViolet'; 256 = 'White' }
function New-Ico($file, $colors) {
  $all = foreach ($n in $colors.Keys) { $b = New-Object Drawing.Bitmap ([int]$n), ([int]$n); $g = [Drawing.Graphics]::FromImage($b); $g.Clear([Drawing.Color]::FromName($colors[$n])); $g.Dispose(); $m = New-Object IO.MemoryStream; $b.Save($m, 'Png'); , @([int]$n, $m.ToArray()) }
  $o = New-Object IO.BinaryWriter ([IO.File]::Create($file)); $o.Write([uint16]0); $o.Write([uint16]1); $o.Write([uint16]$all.Count); $at = 6 + 16 * $all.Count
  foreach ($i in $all) { $o.Write([byte]($i[0] % 256)); $o.Write([byte]($i[0] % 256)); $o.Write([uint16]0); $o.Write([uint16]1); $o.Write([uint16]32); $o.Write([uint32]$i[1].Length); $o.Write([uint32]$at); $at += $i[1].Length }
  foreach ($i in $all) { $o.Write([byte[]]$i[1]) }; $o.Close()
}
@'
using System; using System.Drawing; using System.Runtime.InteropServices; using System.Windows.Forms;
class P {
  [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr LoadImage(IntPtr i, IntPtr n, uint t, int x, int y, uint f);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr GetModuleHandle(string n);
  [STAThread] static void Main(string[] a) {
    var f = new Form { Text = a[0], Width = 420, Height = 160, StartPosition = FormStartPosition.Manual, Left = 40, Top = 40 };
    f.HandleCreated += (s, e) => {
      IntPtr small = IntPtr.Zero, big = IntPtr.Zero, me = GetModuleHandle(null);
      if (a[0] == "tauri") { var b = new Bitmap(32, 32); using (var g = Graphics.FromImage(b)) g.Clear(Color.Magenta); small = b.GetHicon(); }
      if (a[0] == "certo") { small = LoadImage(me, (IntPtr)32512, 1, SystemInformation.SmallIconSize.Width, SystemInformation.SmallIconSize.Height, 0); big = LoadImage(me, (IntPtr)32512, 1, SystemInformation.IconSize.Width, SystemInformation.IconSize.Height, 0); }
      SendMessage(f.Handle, 0x80, (IntPtr)0, small); SendMessage(f.Handle, 0x80, (IntPtr)1, big);
    };
    if (a[0] == "nada") f.ShowIcon = false;
    Application.Run(f);
  }
}
'@ | Set-Content "$w\p.cs"
function New-Exe($name, $ico) { & $csc /nologo /target:winexe "/win32icon:$ico" "/out:$w\$name.exe" /r:System.Windows.Forms.dll /r:System.Drawing.dll "$w\p.cs"; if ($LASTEXITCODE) { throw 'csc' } }
function Get-Foto($name) { $s = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $b = New-Object Drawing.Bitmap $s.Width, $s.Height; $g = [Drawing.Graphics]::FromImage($b); $g.CopyFromScreen(0, 0, 0, 0, $b.Size); $g.Dispose(); $b.Save("$fotos\$name.png"); $b }
# How many dots of each pure colour there are in a strip of the screen.
function Get-Cores($b, $from, $to) {
  $c = @{}; for ($y = $from; $y -lt $to; $y++) { for ($x = 0; $x -lt $b.Width; $x++) { $p = $b.GetPixel($x, $y); $k = '{0:x2}{1:x2}{2:x2}' -f $p.R, $p.G, $p.B; if ($k -in 'ff0000', 'ffa500', 'ffff00', '00ff00', '00ffff', '0000ff', '8a2be2', 'ff00ff') { $c[$k]++ } } }
  $n = @{ ff0000 = '16'; ffa500 = '20'; ffff00 = '24'; '00ff00' = '32'; '00ffff' = '40'; '0000ff' = '48'; '8a2be2' = '64'; ff00ff = 'o do Tauri' }; ($c.Keys | ForEach-Object { "$($n[$_]): $($c[$_]) pontos" }) -join ', '
}
"$((Get-CimInstance Win32_OperatingSystem).Caption), explorer: $((Get-Process explorer -EA SilentlyContinue).Count), tela $([Windows.Forms.Screen]::PrimaryScreen.Bounds.Width)x$([Windows.Forms.Screen]::PrimaryScreen.Bounds.Height), barra $([Windows.Forms.Screen]::PrimaryScreen.Bounds.Height - [Windows.Forms.Screen]::PrimaryScreen.WorkingArea.Height) px, icone pequeno $([Windows.Forms.SystemInformation]::SmallIconSize.Width), grande $([Windows.Forms.SystemInformation]::IconSize.Width)"
(New-Object -ComObject Shell.Application).MinimizeAll(); Start-Sleep 2
New-Ico "$w\cores.ico" $cores
foreach ($m in 'tauri', 'certo', 'nada') {
  New-Exe "janela-$m" "$w\cores.ico"; $p = Start-Process "$w\janela-$m.exe" $m -PassThru; Start-Sleep 5; $b = Get-Foto "barra-$m"
  "$m -> barra: $(Get-Cores $b ($b.Height - 50) $b.Height) | titulo: $(Get-Cores $b 40 80)"; Stop-Process -Id $p.Id; Start-Sleep 2
}
# The same program changes its icon, as an update does: the file is written over, the shortcut stays.
$um = [ordered]@{}; $dois = [ordered]@{}; foreach ($n in $cores.Keys) { $um[$n] = 'Red'; $dois[$n] = 'Blue' }
New-Ico "$w\um.ico" $um; New-Ico "$w\dois.ico" $dois
New-Exe 'velho' "$w\um.ico"; New-Exe 'novo' "$w\dois.ico"
$dir = "$env:LOCALAPPDATA\TrocaIcone"; New-Item -ItemType Directory -Force $dir | Out-Null; Copy-Item "$w\velho.exe" "$dir\app.exe"
$sh = New-Object -ComObject WScript.Shell; $desk = [Environment]::GetFolderPath('Desktop'); $l = $sh.CreateShortcut("$desk\AppTeste.lnk"); $l.TargetPath = "$dir\app.exe"; $l.Save()
Add-Type 'using System; using System.Runtime.InteropServices; public class S { [DllImport("shell32.dll")] public static extern void SHChangeNotify(int e, uint f, IntPtr a, IntPtr b); }'
$ver = { param($q) $b = Get-Foto "atalho-$q"; $c = Get-Cores $b 0 ($b.Height - 50); "$q -> area de trabalho: $($c -replace '16:', 'VELHO:' -replace '48:', 'NOVO:')" }
Start-Sleep 6; & $ver '1-antes'
Copy-Item "$w\novo.exe" "$dir\app.exe" -Force; Start-Sleep 8; & $ver '2-arquivo-trocado'
[S]::SHChangeNotify(0x8000000, 0, 0, 0); Start-Sleep 6; & $ver '3-depois-do-aviso'
$p = Start-Process "$dir\app.exe" nada -PassThru; Start-Sleep 4; $b = Get-Foto 'barra-depois-da-troca'; "barra com o programa trocado: $((Get-Cores $b ($b.Height - 50) $b.Height) -replace '16:', 'VELHO:' -replace '48:', 'NOVO:')"; Stop-Process -Id $p.Id
