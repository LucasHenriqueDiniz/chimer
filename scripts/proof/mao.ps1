# The hand of video.mjs: reads one order per line and answers with one line.
Add-Type -AssemblyName System.Windows.Forms, System.Drawing; [Windows.Forms.Application]::EnableVisualStyles()
Add-Type -ReferencedAssemblies System.Windows.Forms @'
using System; using System.Runtime.InteropServices; using System.Text; using System.Threading;
public class M {
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y); [DllImport("user32.dll")] static extern bool GetCursorPos(out P p); public struct P { public int x, y; } [DllImport("user32.dll")] static extern void mouse_event(uint f, int x, int y, uint d, IntPtr e);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware(); [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string t); [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string t); [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r); public struct R { public int l, t, r, b; }
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int n); [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h); [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int MessageBoxW(IntPtr h, string t, string c, uint f); [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern int SHEmptyRecycleBin(IntPtr h, string r, uint f);
  static M() { SetProcessDPIAware(); }
  public static void Go(int x, int y, int ms) { P a; GetCursorPos(out a); int n = Math.Max(1, ms / 12); for (int i = 1; i <= n; i++) { double k = (double)i / n, s = k * k * (3 - 2 * k); SetCursorPos((int)(a.x + (x - a.x) * s), (int)(a.y + (y - a.y) * s)); Thread.Sleep(12); } }
  public static void Click() { mouse_event(2, 0, 0, 0, IntPtr.Zero); Thread.Sleep(60); mouse_event(4, 0, 0, 0, IntPtr.Zero); }
  public static string Full(string t) { var h = FindWindow(null, t); ShowWindow(h, 3); SetForegroundWindow(h); return h.ToString(); }
  static string open; public static void Error(string text) { open = "report.docx"; new Thread(() => { using (var f = new System.Windows.Forms.Form { TopMost = true }) System.Windows.Forms.MessageBox.Show(f, text, open, System.Windows.Forms.MessageBoxButtons.OK, System.Windows.Forms.MessageBoxIcon.Error); }).Start();
    // Brought to the front by hand: the last click was in the program, so Windows opened the box behind it.
    for (int i = 0; i < 200; i++) { var h = FindWindow("#32770", open); if (h != IntPtr.Zero) { SetWindowPos(h, (IntPtr)(-1), 0, 0, 0, 0, 0x43); SetForegroundWindow(h); return; } Thread.Sleep(5); } }
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int g, uint f);
  // With no mouse plugged in Windows draws no pointer, unless the keyboard is allowed to move it.
  [StructLayout(LayoutKind.Sequential)] struct K { public uint size, flags, max, time, ctrl, a, b; } [DllImport("user32.dll")] static extern bool SystemParametersInfo(uint a, uint n, ref K k, uint f); [DllImport("user32.dll")] static extern int ShowCursor(bool s);
  public static string Pointer() { var k = new K { size = 28, flags = 0x80000003, max = 40, time = 3000 }; return SystemParametersInfo(0x37, 28, ref k, 2).ToString(); }
  public static string Ok() { var h = FindWindow("#32770", open); if (h == IntPtr.Zero) return "0 0"; var b = FindWindowEx(h, IntPtr.Zero, "Button", null); R r; GetWindowRect(b, out r); return (r.l + r.r) / 2 + " " + (r.t + r.b) / 2; }
  // Pressed by message, not by the mouse: the click also reached the program behind the box.
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l); public static void Close() { var h = FindWindow("#32770", open); PostMessage(FindWindowEx(h, IntPtr.Zero, "Button", null), 0xF5, IntPtr.Zero, IntPtr.Zero); }
  public static void Empty() { new Thread(() => SHEmptyRecycleBin(IntPtr.Zero, null, 1)).Start(); }
}
'@
while ($null -ne ($l = [Console]::In.ReadLine())) { $a = $l.Trim() -split ' '
  $r = switch ($a[0]) { 'vai' { [M]::Go($a[1], $a[2], $a[3]); 'ok' } 'clica' { [M]::Click(); 'ok' } 'janela' { [M]::Full($a[1]) } 'tela' { $s = [Windows.Forms.SystemInformation]::PrimaryMonitorSize; "{`"w`":$($s.Width),`"h`":$($s.Height)}" } 'erro' { [M]::Error('The file could not be opened.'); 'ok' } 'ok' { [M]::Ok() } 'ponteiro' { [M]::Pointer() } 'fecha' { [M]::Close(); 'ok' }
    'lixeira' { $f = "$env:USERPROFILE\Desktop\velho.txt"; Set-Content $f 'x'; Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($f, 'OnlyErrorDialogs', 'SendToRecycleBin'); [M]::Empty(); 'ok' } default { '?' } }
  [Console]::Out.WriteLine($r); [Console]::Out.Flush() }
