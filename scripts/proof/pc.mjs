// Proves the installer on a person's own Windows 11, silently, and puts everything back.
//   node pc.mjs before               checks, mutes, copies what exists, moves the app's data aside
//   node pc.mjs test <setup.exe>     installs, applies, swaps, goes back, reopens, uninstalls
//   node pc.mjs upgrade <0.5.0.exe> <setup.exe>   the way of who already has 0.5.0, and the new version notice
//   node pc.mjs after                puts everything back and compares with "before"
// Needs playwright-core in <work>\pw. Work folder: CHIMER_WORK, or %TEMP%\chimer-teste.
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';

const WORK = process.env.CHIMER_WORK ?? path.join(process.env.TEMP, 'chimer-teste');
const CI = process.env.CHIMER_CI === '1';
const HOME = { roaming: process.env.APPDATA, local: process.env.LOCALAPPDATA };
const DATA = `${HOME.roaming}\\com.sounddeck.app`, WEB = `${HOME.local}\\com.sounddeck.app`, PROG = `${HOME.local}\\Chimer`;
const APP = `${PROG}\\chimer.exe`, UNINST = `${PROG}\\uninstall.exe`;
const UNINST_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Chimer';
const LINKS = [`${HOME.roaming}\\Microsoft\\Windows\\Start Menu\\Programs\\Chimer.lnk`, `${process.env.USERPROFILE}\\Desktop\\Chimer.lnk`];
const STATE = `${WORK}\\estado.json`, SAFE = `${WORK}\\copia`, SHOTS = `${WORK}\\fotos`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const quiet = { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' };
const ps = (s) => execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', `[Console]::OutputEncoding=[Text.Encoding]::UTF8; ${s}\nexit 0`], { ...quiet, maxBuffer: 1e8 }).trim();
const reg = (...a) => { try { return execFileSync('reg', a, quiet); } catch { return null; } };
let bad = 0;
const say = (t) => console.log('\n=== ' + t);
const fact = (k, v) => console.log(`  ${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
const want = (k, ok, v = '') => { if (!ok) bad++; console.log(`  ${ok ? 'PASSOU ' : 'FALHOU '} ${k}${v === '' ? '' : ': ' + (typeof v === 'string' ? v : JSON.stringify(v))}`); return ok; };
const stop = (why) => { console.log(`\nPARE: ${why}`); process.exit(2); };

// ---- Core Audio: mute every active output, and see what the system sounds are doing. The meter reads
// what Windows sends to the mixer, so it moves with the output muted and nothing is heard.
const AUDIO = `
Add-Type -TypeDefinition @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Threading;
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class Enumerator {}
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IEnum { int EnumAudioEndpoints(int flow, int mask, out IColl c); int GetDefaultAudioEndpoint(int flow, int role, out IDev d); }
[Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IColl { int GetCount(out int n); int Item(int i, out IDev d); }
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IDev { int Activate(ref Guid iid, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); int OpenPropertyStore(int a, out IntPtr p); int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id); int GetState(out int s); }
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IVol { int a(IntPtr p); int b(IntPtr p); int c(out int n); int d(float f, ref Guid g); int e(float f, ref Guid g); int f(out float v); int g(out float v); int h(int i, float f, ref Guid g); int i(int i, float f, ref Guid g); int j(int i, out float f); int k(int i, out float f); int SetMute([MarshalAs(UnmanagedType.Bool)] bool m, ref Guid g); int GetMute([MarshalAs(UnmanagedType.Bool)] out bool m); }
[Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IMeter { int GetPeakValue(out float p); }
[Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IMgr { int a(IntPtr g, int f, out IntPtr c); int b(IntPtr g, int f, out IntPtr v); int GetSessionEnumerator(out ISessEnum e); }
[Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface ISessEnum { int GetCount(out int n); int GetSession(int i, [MarshalAs(UnmanagedType.IUnknown)] out object s); }
[Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface ISess2 { int a(out int s); int b(out IntPtr n); int c(IntPtr n, IntPtr g); int d(out IntPtr n); int e(IntPtr n, IntPtr g); int f(out Guid g); int g(ref Guid g, IntPtr c); int h(IntPtr p); int i(IntPtr p); int j(out IntPtr s); int k(out IntPtr s); int l(out uint pid); [PreserveSig] int IsSystemSoundsSession(); int m(bool b); }
public static class Snd {
  [DllImport("user32.dll")] public static extern bool MessageBeep(uint t);
  static object Act(IDev d, string iid) { var g = new Guid(iid); object o; d.Activate(ref g, 23, IntPtr.Zero, out o); return o; }
  static List<IDev> Outs() { var l = new List<IDev>(); IColl c; int n; ((IEnum)new Enumerator()).EnumAudioEndpoints(0, 1, out c); c.GetCount(out n); for (int i = 0; i < n; i++) { IDev d; c.Item(i, out d); l.Add(d); } return l; }
  static string Id(IDev d) { string s; d.GetId(out s); return s; }
  public static string State() { var r = new List<string>(); foreach (var d in Outs()) { bool m; ((IVol)Act(d, "5CDF2C82-841E-4546-9722-0CF74078229A")).GetMute(out m); r.Add(Id(d) + "=" + (m ? "mudo" : "aberto")); } return string.Join(";", r); }
  public static void Mute(string id, bool on) { var g = Guid.Empty; foreach (var d in Outs()) if (id == "*" || Id(d) == id) ((IVol)Act(d, "5CDF2C82-841E-4546-9722-0CF74078229A")).SetMute(on, ref g); }
  public static float Loudest() { float x = 0; foreach (var d in Outs()) { float p; ((IMeter)Act(d, "C02216F6-8C67-4B5B-9D00-D008E73E0064")).GetPeakValue(out p); x = Math.Max(x, p); } return x; }
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  static uint own = 0;
  // A window command on Chimer's own window, and what was heard from it or from the system.
  public static string Win(int pid, int command, int ms) { own = (uint)pid; var h = System.Diagnostics.Process.GetProcessById(pid).MainWindowHandle; if (h == IntPtr.Zero) return "sem janela"; var m = Sys(); PostMessage(h, 0x112, (IntPtr)command, IntPtr.Zero); return Watch(m, ms); }
  static List<IMeter> Sys() { var l = new List<IMeter>(); foreach (var d in Outs()) { ISessEnum e; int n; ((IMgr)Act(d, "77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F")).GetSessionEnumerator(out e); e.GetCount(out n); for (int i = 0; i < n; i++) { object s; e.GetSession(i, out s); uint who = 0; try { ((ISess2)s).l(out who); } catch { } if (((ISess2)s).IsSystemSoundsSession() == 0 || (own != 0 && who == own)) l.Add((IMeter)s); } } return l; }
  // Milliseconds with signal and the highest level, in the system sounds only, for one MessageBeep.
  public static string Beep(uint kind, int ms) { var m = Sys(); MessageBeep(kind); return Watch(m, ms); }
  public static string Wait(int ms) { return Watch(Sys(), ms); }
  public static string Any(int ms) { var m = new List<IMeter>(); foreach (var d in Outs()) m.Add((IMeter)Act(d, "C02216F6-8C67-4B5B-9D00-D008E73E0064")); return Watch(m, ms); }
  static string Watch(List<IMeter> m, int ms) { int first = -1, last = 0; float top = 0; int t0 = Environment.TickCount; while (Environment.TickCount - t0 < ms) { foreach (var x in m) { float p; x.GetPeakValue(out p); if (p > 0.0005) { int t = Environment.TickCount - t0; if (first < 0) first = t; last = t; top = Math.Max(top, p); } } Thread.Sleep(8); } return first < 0 ? "silencio" : (last - first) + " ms, nivel " + top.ToString("0.000", System.Globalization.CultureInfo.InvariantCulture); }
}
'@
`;
const audio = (s) => ps(AUDIO + s);
const outputs = () => audio('[Snd]::State()').split(';').filter(Boolean);
function mustBeMuted() {
  if (CI) return;
  const now = outputs();
  if (!now.length || now.some((x) => !x.endsWith('=mudo'))) stop(`saida de som fora do mudo: ${JSON.stringify(now)}`);
}

// ---- the registry
const exportTo = (f) => { execFileSync('reg', ['export', 'HKCU\\AppEvents', f, '/y'], quiet); return sha(f); };
function parse(f) {
  const out = {}; let key = '';
  for (const line of fs.readFileSync(f, 'utf16le').replace(/^\uFEFF/, '').replace(/\\\r?\n\s*/g, '').split(/\r?\n/)) {
    const k = line.match(/^\[(.*)\]$/); if (k) { key = k[1]; out[key] = {}; continue; }
    const v = line.match(/^(@|"(?:[^"\\]|\\.)*")=(.*)$/); if (v && key) out[key][v[1]] = v[2];
  }
  return out;
}
const text = (v) => (v === undefined ? '(nada)' : /^hex\(2\):/.test(v) ? Buffer.from(v.slice(7).split(',').map((x) => parseInt(x, 16))).toString('utf16le').replace(/\0/g, '') : v.replace(/^"|"$/g, '').replace(/\\\\/g, '\\'));
function currents() {
  const f = `${WORK}\\agora.reg`; exportTo(f); const out = {};
  for (const [k, v] of Object.entries(parse(f))) if (/\\\.current$/i.test(k)) out[k.split('\\Apps\\')[1].slice(0, -9)] = text(v['@']);
  return out;
}
const using = (c = currents()) => Object.entries(c).filter(([, v]) => /com\.sounddeck\.app/i.test(v));
const changed = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => (a[k] ?? '(nada)') !== (b[k] ?? '(nada)')).map((k) => `${k}: ${a[k]} -> ${b[k]}`);

// ---- the app, driven from inside
let app, browser, p, PORT;
const freePort = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });
async function launch(asIs = false) {
  mustBeMuted(); PORT = CI ? 9222 : await freePort();
  app = spawn(APP, [], { stdio: 'ignore', env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT} --mute-audio` } });
  const { chromium } = createRequire(`${WORK}\\pw\\`)('playwright-core');
  for (let i = 0; i < 80; i++) {
    try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`); p = browser.contexts().flatMap((c) => c.pages())[0]; if (p) break; await browser.close(); } catch { /* not up yet */ }
    await sleep(500);
  }
  if (!p) throw new Error('a janela nao respondeu');
  // A slow machine answers while the window is still blank, and then the page changes under us.
  await p.waitForURL(/tauri\.localhost/, { timeout: 60000 }); await p.waitForLoadState('load');
  await p.waitForTimeout(2500);
  if (asIs) return;
  if ((await p.evaluate(() => localStorage.getItem('sounddeck.lang'))) !== 'en') { await p.evaluate(() => localStorage.setItem('sounddeck.lang', 'en')); await p.reload(); await p.waitForTimeout(2500); }
  const d = p.locator('dialog[open]'); if (await d.count()) { await d.getByRole('button', { name: /Skip|Close|Done/ }).first().click().catch(() => {}); await sleep(400); }
}
async function quit() {
  const pid = app?.pid; try { await p.locator('[data-tauri-drag-region] button[aria-label="Close"]').last().click({ timeout: 3000 }); } catch { /* closing */ }
  for (let i = 0; i < 20 && app.exitCode === null; i++) await sleep(300);
  const alone = app.exitCode !== null; if (!alone) { try { execFileSync('taskkill', ['/F', '/T', '/PID', String(pid)], quiet); } catch { /* gone */ } }
  p = null; await sleep(1200); return alone;
}
const shot = (n) => p.screenshot({ path: `${SHOTS}\\${n}.png` });
const card = (name) => p.locator(`[aria-label^="${name},"]`).first();
async function applyPack(name) {
  await p.getByRole('tab', { name: 'Library' }).click(); await card(name).click(); await p.waitForTimeout(400);
  await card(name).getByRole('button', { name: /^Apply/ }).click(); const d = p.locator('dialog[open]');
  await d.getByRole('button', { name: 'Apply pack' }).click();
  await d.getByRole('button', { name: /^(Done|Close)$/ }).waitFor({ timeout: 120000 });
  const said = (await d.innerText()).replace(/\n+/g, ' | '); await d.getByRole('button', { name: /^(Done|Close)$/ }).click(); await p.waitForTimeout(500);
  return said;
}
const applied = () => p.locator('[aria-label*="currently applied"]').evaluateAll((l) => l.map((e) => e.getAttribute('aria-label')));
async function bringBack(label, n) {
  await p.getByRole('tab', { name: 'Backups' }).click(); await p.waitForTimeout(900); await shot(`${label}-${n}-backups`); const own = p.locator('#panel-backups').getByRole('button', { name: 'Bring them back' });
  if (!want('os sons de antes do Chimer estao na lista', (await own.count()) === 1, await own.count())) return false;
  await own.click(); await p.locator('dialog[open]').getByRole('button', { name: 'Restore' }).click(); await p.waitForTimeout(2500); await shot(`${label}-${n}-voltou`); return true;
}
async function remove() { mustBeMuted(); execFileSync(UNINST, ['/S'], { timeout: 120000 }); for (let i = 0; i < 60 && fs.existsSync(APP); i++) await sleep(500); await sleep(2500); }
async function install(setup) { fact('instalador', [path.basename(setup), fs.statSync(setup).size, sha(setup)]); execFileSync(setup, ['/S'], { timeout: 180000 }); await sleep(1500); fact('versao', ps(`(Get-Item '${APP}').VersionInfo.ProductVersion`)); }
const wavOk = (f) => { try { const h = Buffer.alloc(12); const fd = fs.openSync(f, 'r'); fs.readSync(fd, h, 0, 12, 0); fs.closeSync(fd); return h.toString('latin1', 0, 4) === 'RIFF' && h.toString('latin1', 8, 12) === 'WAVE'; } catch { return false; } };
const BEEPS = { SystemHand: 0x10, SystemQuestion: 0x20, SystemExclamation: 0x30, SystemAsterisk: 0x40, '.Default': 0 };
function played() { if (CI) return {}; mustBeMuted(); return Object.fromEntries(audio(Object.entries(BEEPS).map(([k, v]) => `'${k}=' + [Snd]::Beep(${v}, 3500)`).join('; ')).split(/\r?\n/).map((l) => l.split('='))); }

// A notification of ours, measured and taken back. Nothing means nothing: Do not disturb silences it too.
const TOAST = `[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null; [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null
$id = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe'; $x = New-Object Windows.Data.Xml.Dom.XmlDocument; $x.LoadXml("<toast><visual><binding template='ToastGeneric'><text>teste do Chimer</text></binding></visual><audio src='ms-winsoundevent:Notification.Default'/></toast>")
$n = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($id); $t = New-Object Windows.UI.Notifications.ToastNotification $x; $t.Tag = 'chimer'; $n.Show($t); $r = [Snd]::Any(4000); $n.Hide($t); [Windows.UI.Notifications.ToastNotificationManager]::History.Remove('chimer', '', $id); "$($n.Setting): $r"`;
const toast = () => { if (CI) return ''; mustBeMuted(); try { return audio(TOAST).split(/\r?\n/).pop(); } catch (e) { return 'nao deu: ' + String(e).slice(0, 200); } };
// XP and Vista have a sound for these. Restored at the end, so the app is left as it was.
function windowSounds() {
  if (CI) return {}; mustBeMuted(); const go = { minimizar: 0xF020, 'voltar do minimizado': 0xF120, maximizar: 0xF030, 'voltar do maximizado': 0xF120 };
  return Object.fromEntries(audio(Object.entries(go).map(([k, v]) => `'${k}=' + [Snd]::Win(${app.pid}, ${v}, 2500)`).join('; ')).split(/\r?\n/).map((l) => l.split('=')));
}

const run = {
  async audio() { say('som'); fact('saidas', audio('[Snd]::State()')); fact('mais alto agora', audio('[Snd]::Loudest()')); fact('sons do sistema, 300 ms', audio('[Snd]::Wait(300)')); },

  async before() {
    say('antes');
    if (fs.existsSync(STATE)) stop(`ja existe ${STATE}: rode "after" primeiro`);
    const admin = ps('([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(544)') === 'True';
    fact('Windows', ps('$o = Get-CimInstance Win32_OperatingSystem; $v = Get-ItemProperty "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion"; "$($o.Caption) $($v.DisplayVersion) $($o.BuildNumber).$($v.UBR) $env:PROCESSOR_ARCHITECTURE"')); fact('administrador', admin);
    if (admin && !CI) stop('este terminal esta como administrador; o teste tem de ser como usuario comum');
    const open = ps('Get-Process chimer -EA SilentlyContinue | ForEach-Object Id'); if (open) stop(`o Chimer dele esta aberto (processo ${open})`);
    const machine = ps(`Get-ChildItem 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall','HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall' -EA SilentlyContinue | Where-Object { $_.GetValue('DisplayName') -eq 'Chimer' } | ForEach-Object Name`);
    if (machine) stop(`Chimer instalado para o PC inteiro (MSI): ${machine}`);
    for (const d of [WORK, SAFE, SHOTS]) fs.mkdirSync(d, { recursive: true });
    const state = { outputs: CI ? [] : outputs(), installed: fs.existsSync(PROG), data: fs.existsSync(DATA), web: fs.existsSync(WEB), links: LINKS.map((l) => fs.existsSync(l)) };
    if (!CI && !state.outputs.length) stop('nenhuma saida de som encontrada, nao da para provar o mudo');
    if (!CI) fact('volume tocando agora (0 = nada)', audio('[Snd]::Loudest()'));
    state.version = state.installed ? (reg('query', UNINST_KEY, '/v', 'DisplayVersion')?.match(/REG_SZ\s+(\S+)/)?.[1] ?? '?') : null;
    state.maker = reg('query', UNINST_KEY, '/v', 'Publisher')?.match(/REG_SZ\s+(.+)/)?.[1].trim() ?? null;
    state.sha = exportTo(`${WORK}\\antes.reg`);
    fact('saidas de som', state.outputs); fact('Chimer ja instalado', state.version ?? 'nao'); fact('dados dele', [state.data, state.web]); fact('HKCU\\AppEvents SHA-256', state.sha); fact('eventos usando arquivos do Chimer', using().length);
    fs.writeFileSync(STATE, JSON.stringify(state, null, 1));
    if (!CI) { audio(`[Snd]::Mute('*', $true)`); mustBeMuted(); fact('agora', outputs()); }
    if (state.installed) { fs.cpSync(PROG, `${SAFE}\\programa`, { recursive: true }); reg('export', UNINST_KEY, `${SAFE}\\uninstall.reg`, '/y'); if (state.maker) reg('export', `HKCU\\Software\\${state.maker}\\Chimer`, `${SAFE}\\maker.reg`, '/y'); }
    LINKS.forEach((l, i) => { if (state.links[i]) fs.copyFileSync(l, `${SAFE}\\atalho-${i}.lnk`); });
    // Copied first and only then moved, so the originals are never the only copy.
    for (const [on, from, name] of [[state.data, DATA, 'roaming'], [state.web, WEB, 'local']]) if (on) { fs.cpSync(from, `${SAFE}\\${name}`, { recursive: true }); fs.renameSync(from, `${from}.guardado`); }
    console.log('\nPRONTO: pode testar');
  },

  async test(setup) {
    if (!fs.existsSync(STATE)) stop('rode "before" primeiro');
    const had = using().length; if (had) fact('atencao', `o esquema de antes ja usa ${had} arquivos do Chimer: ao desinstalar, a versao nova devolve sons do Windows`);
    const label = path.basename(setup).replace(/[^\w.]+/g, '-').slice(0, 24); const start = currents();
    const step = async (name, fn) => { say(name); try { await fn(); return true; } catch (e) { bad++; console.log('  FALHOU  parou aqui: ' + String(e).slice(0, 900)); try { await shot(`${label}-falhou`); } catch { /* no window */ } return false; } };
    let ok = await step(`instalar ${path.basename(setup)}`, async () => {
      fact('tamanho e SHA-256', [fs.statSync(setup).size, sha(setup)]); execFileSync(setup, ['/S'], { timeout: 180000 }); await sleep(1500);
      want('programa instalado', fs.existsSync(APP), fs.readdirSync(PROG)); fact('versao', ps(`(Get-Item '${APP}').VersionInfo.ProductVersion`));
    });
    ok &&= await step('abrir', async () => { await launch(); await shot(`${label}-1-abriu`); want('pacotes na tela', (await p.locator('[aria-label*=" sounds"]').count()) > 20, await p.locator('[aria-label*=" sounds"]').count()); const n = await p.evaluate(() => window.__TAURI_INTERNALS__.invoke('scan_events').then((e) => e.length)); want('le os eventos deste Windows', n > 20, n); want('recem-instalado, nao diz que ha pacote aplicado', (await applied()).length === 0, await applied()); });
    const silence = played(); if (!CI) { fact('avisos do Windows antes', silence); fact('notificacao antes', toast()); }
    let first;
    ok &&= await step('aplicar Windows XP', async () => {
      fact('tela', await applyPack('Windows XP')); await shot(`${label}-2-xp`); first = currents(); const u = using(first);
      want('registro mudou', u.length > 5, u.length); want('todo arquivo existe e e WAV', u.every(([, v]) => wavOk(v)), u.filter(([, v]) => !wavOk(v))); want('a notificacao do Windows pode ler todos', u.every(([, v]) => open(v)));
      if (!CI) { const now = played(); fact('avisos do Windows com o XP', now); want('o Windows toca os sons novos (medido no mudo)', JSON.stringify(now) !== JSON.stringify(silence) && now.SystemHand !== 'silencio'); fact('janela do Chimer', windowSounds()); const bell = toast(); want('a notificacao com o XP se ouve (medido no mudo)', heard(bell), bell); }
    });
    ok &&= await step('trocar por Windows 98', async () => { fact('tela', await applyPack('Windows 98')); await shot(`${label}-3-98`); const u = using(); want('registro mudou de novo', u.length > 5 && changed(first, currents()).length > 5, u.length); want('todo arquivo existe e e WAV', u.every(([, v]) => wavOk(v)), u.filter(([, v]) => !wavOk(v))); });
    ok &&= await step('fechar e abrir', async () => { want('fechou sozinho', await quit()); await launch(); const l = await card('Windows 98').getAttribute('aria-label'); want('ainda sabe o que esta aplicado', /applied/i.test(l), l); });
    ok &&= await step('voltar aos sons de antes', async () => {
      await p.getByRole('tab', { name: 'Backups' }).click(); await p.waitForTimeout(900); await shot(`${label}-4-backups`);
      const own = p.locator('#panel-backups').getByRole('button', { name: 'Bring them back' }); const any = p.locator('#panel-backups').getByRole('button', { name: 'Restore' });
      await ((await own.count()) ? own.first() : any.last()).click(); await p.locator('dialog[open]').getByRole('button', { name: 'Restore' }).click(); await p.waitForTimeout(2500); await shot(`${label}-5-voltou`);
      want('sons iguais aos de antes', changed(start, currents()).length === 0, changed(start, currents()));
    });
    ok &&= await step('aplicar de novo, para desinstalar com um pacote no lugar', async () => { fact('tela', await applyPack('Windows Vista')); want('aplicado', using().length > 5, using().length); });
    if (p) await quit();
    await step('desinstalar com o pacote aplicado', async () => {
      if (!fs.existsSync(UNINST)) return; mustBeMuted(); execFileSync(UNINST, ['/S'], { timeout: 120000 }); for (let i = 0; i < 60 && fs.existsSync(APP); i++) await sleep(500); await sleep(2500);
      want('programa removido', !fs.existsSync(APP)); want('nenhum som ficou preso no Chimer', using().length === using(start).length, using().map(([k]) => k)); want('sons iguais aos de antes', changed(start, currents()).length === 0, changed(start, currents()));
    });
    // Clean ground for the next installer, with the scheme from "before".
    wipe();
    putBack(); console.log(`\n${bad ? bad + ' FALHARAM' : 'TUDO PASSOU'}`);
  },

  // The catalog about to be published, on a version already out: every changed pack is heard, applied and taken back.
  async catalog(setup) {
    if (!fs.existsSync(STATE)) stop('rode "before" primeiro'); say('catalogo novo'); await install(setup); const start = currents(); await launch();
    const next = fs.readFileSync(process.env.CHIMER_CATALOG, 'utf8'), packs = JSON.parse(next).packs;
    // Live: the published list, exactly as this version reads it. Otherwise the next one is put in its place.
    if (process.env.CHIMER_LIVE) { want('a lista no ar e a que foi provada', JSON.stringify(await (await fetch('https://pub-a7bb18fa003c4b529e764f1c308a7146.r2.dev/catalog.json')).json()) === JSON.stringify(JSON.parse(next))); await p.waitForTimeout(4000); }
    else { await p.route('**/catalog.json*', (r) => r.fulfill({ headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: next })); await p.reload(); await p.waitForTimeout(4000); }
    want('pacotes na tela', (await p.locator('[aria-label*=" sounds"]').count()) >= packs.length, [await p.locator('[aria-label*=" sounds"]').count(), packs.length]); await shot('catalogo-1');
    { const t = Date.now(); await p.waitForFunction(() => { const l = [...document.images].filter((i) => /cover/.test(i.src)); return l.length && l.every((i) => i.complete); }, null, { timeout: 60000 }).catch(() => {}); fact('capas prontas em (ms, depois de 4 s)', Date.now() - t); const c = await p.evaluate(() => [...document.images].filter((i) => /cover/.test(i.src)).map((i) => [i.src.split('/').pop(), i.complete && i.naturalWidth])); want('as capas novas abrem', c.length >= packs.length && c.every(([n, w]) => n === 'cover-800.webp' && w > 0), c.filter(([n, w]) => n !== 'cover-800.webp' || !w)); }
    for (const id of ['win95', 'win98', 'win98-plus', 'xp-real', 'vista', 'win7', 'win8', 'win10']) {
      const pack = packs.find((x) => x.id === id); say(pack.name);
      const mute = await p.evaluate(async ([base, files]) => { const c = new AudioContext(), bad = []; for (const f of files) try { const r = await fetch(base + encodeURIComponent(f)); const a = await c.decodeAudioData(await r.arrayBuffer()); if (!a.getChannelData(0).some((v) => Math.abs(v) > 0.003)) bad.push(f + ' mudo'); } catch (e) { bad.push(f + ' ' + e); } return bad; }, [`https://pub-a7bb18fa003c4b529e764f1c308a7146.r2.dev/packs/${id}/`, [...new Set(pack.files.map((f) => f.fileName))]]);
      want('todos os sons tocam no programa', mute.length === 0, mute);
      await p.locator('#panel-library input').first().fill(pack.name).catch(() => {}); await p.waitForTimeout(300); fact('tela', await applyPack(pack.name)); const now = currents();
      const wrong = pack.files.filter((f) => !['AppGPFault', 'MenuPopup'].includes(f.eventId.event)).filter((f) => { const k = `${f.eventId.app}\\${f.eventId.event}`; return k in now && !now[k].endsWith(`\\packs\\${id}\\${f.fileName}`); }).map((f) => [f.eventId.event, now[`${f.eventId.app}\\${f.eventId.event}`]]);
      want('cada evento com o som da lista', using(now).length > 5 && wrong.length === 0, wrong.length ? wrong : using(now).length); want('todo arquivo existe e e WAV', using(now).every(([, v]) => wavOk(v)));
      if (id === 'win98') await shot('catalogo-2-98'); await p.locator('#panel-library input').first().fill('').catch(() => {});
      await p.getByRole('tab', { name: 'Backups' }).click(); await p.waitForTimeout(900); const own = p.locator('#panel-backups').getByRole('button', { name: 'Bring them back' }); const any = p.locator('#panel-backups').getByRole('button', { name: 'Restore' });
      await ((await own.count()) ? own.first() : any.first()).click(); await p.locator('dialog[open]').getByRole('button', { name: 'Restore' }).click(); await p.waitForTimeout(2500); want('voltou aos sons de antes', changed(start, currents()).length === 0, changed(start, currents()));
    }
    await quit(); await remove(); wipe(); putBack(); console.log(`\n${bad ? bad + ' FALHARAM' : 'TUDO PASSOU'}`);
  },

  // One sound changed by hand in the editor, on top of a pack, and the way back.
  async one(setup) {
    if (!fs.existsSync(STATE)) stop('rode "before" primeiro'); say('trocar um som so'); await install(setup); const start = currents(); await launch();
    fact('tela', await applyPack('Windows Vista')); const vista = currents();
    await p.getByRole('tab', { name: 'Editor' }).click(); await p.waitForTimeout(500); await p.locator('#panel-editor button[aria-label*="System alert"][aria-label*="hoose"]').first().click(); await p.waitForTimeout(600);
    const d = p.locator('dialog[open]'); const file = await d.locator('li').filter({ hasNot: p.locator('button[disabled]') }).nth(1).innerText(); await shot('um-som-1-escolher'); await d.getByRole('button', { name: 'Use', exact: true }).nth(1).click(); await p.waitForTimeout(500); await shot('um-som-2-editor');
    await p.locator('#panel-editor').getByRole('button', { name: 'Apply pack' }).click(); await p.locator('dialog[open]').getByRole('button', { name: 'Apply pack' }).click(); const done = p.locator('dialog[open]').getByRole('button', { name: /^(Done|Close)$/ }); await done.waitFor({ timeout: 120000 }); await done.click(); await p.waitForTimeout(700);
    const diff = changed(vista, currents()); fact('escolhido', file.replace(/\n+/g, ' ')); want('so esse som mudou', diff.length === 1 && /SystemExclamation/.test(diff[0]), diff); want('o arquivo novo existe e e WAV', wavOk(currents()['.Default\\SystemExclamation']));
    if (await bringBack('um-som', 3)) want('sons iguais aos de antes', changed(start, currents()).length === 0, changed(start, currents()));
    await quit(); await remove(); want('programa removido', !fs.existsSync(APP)); want('sons iguais aos de antes', changed(start, currents()).length === 0, changed(start, currents())); wipe(); putBack(); console.log(`\n${bad ? bad + ' FALHARAM' : 'TUDO PASSOU'}`);
  },

  // Which of these files does a notification really play? Same sound, three places and permissions.
  async notificacao() {
    if (!CI && !fs.existsSync(STATE)) stop('rode "before" primeiro'); say('notificacao: o mesmo som, em lugares e com permissoes diferentes');
    const ding = 'C:\\Windows\\Media\\Windows Ding.wav', dir = `${HOME.roaming}\\chimer-prova`, KEY = 'HKCU\\AppEvents\\Schemes\\Apps\\.Default\\Notification.Default\\.Current', was = currents()['.Default\\Notification.Default'];
    const put = (n) => { fs.mkdirSync(`${dir}\\${n}`, { recursive: true }); fs.copyFileSync(ding, `${dir}\\${n}\\som.wav`); return `${dir}\\${n}\\som.wav`; };
    const xp = Buffer.from(await (await fetch('https://pub-a7bb18fa003c4b529e764f1c308a7146.r2.dev/packs/xp-real/Windows%20XP%20Notify.wav')).arrayBuffer()); const plain = put('comum'), open = put('liberado'); for (const n of ['comum', 'liberado']) fs.writeFileSync(`${dir}\\${n}\\xp.wav`, xp); fact('permissoes', execFileSync('icacls', [`${dir}\\liberado`, '/grant', '*S-1-15-2-1:(OI)(CI)(RX)', '*S-1-15-2-2:(OI)(CI)(RX)', '/T'], quiet).split(/\r?\n/)[0]);
    const measure = async (name, f) => { reg('add', KEY, '/ve', '/t', 'REG_SZ', '/d', f, '/f'); await sleep(1500); if (!CI) mustBeMuted(); let out; try { out = audio(TOAST).split(/\r?\n/).pop(); } catch (e) { out = 'nao deu: ' + String(e).slice(0, 600); } fact(name, out); await sleep(1500); };
    await measure('como esta no Windows', was); await measure('pasta do Windows', ding); await measure('pasta do usuario, permissao comum', plain); await measure('pasta do usuario, liberada para o Windows', open); await measure('pasta do Windows, de novo', ding); await measure('pasta do usuario, permissao comum, de novo', plain); await measure('liberada, de novo', open); await measure('som do XP, permissao comum', plain.replace('som.wav', 'xp.wav')); await measure('som do XP, liberada', open.replace('som.wav', 'xp.wav')); await measure('como esta no Windows, de novo', was);
    fs.rmSync(dir, { recursive: true, force: true }); if (CI) reg('add', KEY, '/ve', '/t', 'REG_SZ', '/d', was, '/f'); else putBack();
  },

  async idioma(setup) {
    if (!fs.existsSync(STATE)) stop('rode "before" primeiro'); wipe(); say('primeira vez que abre, sem escolher idioma'); await install(setup); await launch(true);
    const seen = await p.evaluate(() => ({ tela: document.documentElement.lang, navegador: navigator.languages, ajuste: localStorage.getItem('sounddeck.lang') })); fact('idiomas', seen); const windows = ps('(Get-UICulture).Name'); fact('Windows', windows);
    want('abre no idioma do Windows', seen.tela === (['pt', 'es', 'de', 'fr'].find((l) => windows.startsWith(l)) ?? 'en'), seen.tela); await shot('idioma-1-boas-vindas');
    await p.keyboard.press('Escape'); await sleep(500); await shot('idioma-2-biblioteca'); const skip = p.locator('dialog[open] button').first(); if (await skip.count()) await skip.click(); await sleep(500); await p.locator('#panel-library, main').first().waitFor({ timeout: 5000 }).catch(() => {}); await p.locator('header [role=tab], nav [role=tab]').last().click({ timeout: 5000 }).catch((e) => fact('ajustes', String(e).slice(0, 120))); await sleep(500); await shot('idioma-3-ajustes');
    await quit(); await remove(); wipe(); putBack(); console.log(`\n${bad ? bad + ' FALHARAM' : 'TUDO PASSOU'}`);
  },

  async upgrade(old, setup) {
    if (!fs.existsSync(STATE) || !setup) stop('rode "before" primeiro, e diga os dois instaladores');
    const start = currents(), label = 'upgrade'; let ok = true;
    const step = async (name, fn) => { if (!ok) return; say(name); try { await fn(); } catch (e) { ok = false; bad++; console.log('  FALHOU  parou aqui: ' + String(e).slice(0, 900)); try { await shot(`${label}-falhou`); } catch { /* no window */ } } };
    const back = () => want('sons iguais aos originais, e nao aos do pacote', changed(start, currents()).length === 0 && using().length === using(start).length, changed(start, currents()));
    let n;
    await step('0.5.0 com o Windows XP aplicado', async () => { await install(old); await launch(); fact('tela', await applyPack('Windows XP')); await quit(); n = using().length; want('aplicado', n > 5, n); });
    await step('a versao nova por cima', async () => {
      await install(setup); want('o pacote continua', using().length === n, [n, using().length]); want('todo arquivo existe e e WAV', using().every(([, v]) => wavOk(v))); want('so o programa na pasta', fs.readdirSync(PROG).length === 2, fs.readdirSync(PROG));
      await launch(); const l = await card('Windows XP').getAttribute('aria-label'); want('ainda sabe o que esta aplicado', /applied/i.test(l), l); await shot(`${label}-1-por-cima`);
      want('a notificacao do Windows pode ler os sons que a 0.5.0 deixou', using().every(([, v]) => open(v))); if (!CI) { const bell = toast(); want('a notificacao com o XP se ouve (medido no mudo)', heard(bell), bell); }
    });
    await step('mais um pacote, e voltar aos sons de antes', async () => { fact('tela', await applyPack('Windows 98')); if (await bringBack(label, 2)) back(); });
    await step('aviso de versao nova, com uma resposta de mentira so aqui dentro', async () => {
      let asked = 0, body = [{ tag_name: 'v99.0.0', html_url: 'https://github.com/LucasHenriqueDiniz/chimer/releases', body: 'First change.\nSecond change.', draft: false, prerelease: false }];
      await p.route('https://api.github.com/**', (r) => { asked++; return r.fulfill({ headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(body) }); });
      const fresh = async () => { await p.evaluate(() => localStorage.removeItem('sounddeck.releaseCheck')); await p.reload(); await p.waitForTimeout(2500); };
      const notice = p.locator('section[aria-label="New version"]'); await fresh();
      want('aparece', (await notice.count()) === 1 && asked === 1, asked); fact('texto', (await notice.innerText()).replace(/\n+/g, ' | ')); await notice.locator('summary').click(); await shot(`${label}-3-aviso`);
      fact('o botao abriria (nao cliquei)', await notice.getByRole('link').getAttribute('href'));
      await p.reload(); await p.waitForTimeout(2500); want('no mesmo dia nao pergunta de novo', asked === 1 && (await notice.count()) === 1, asked);
      await notice.getByRole('button', { name: 'Close this notice' }).click(); await fresh(); want('fechado, nao volta para a mesma versao', (await notice.count()) === 0);
      body = [{ ...body[0], tag_name: 'v0.1.0' }]; await fresh(); want('versao mais velha: nada', (await notice.count()) === 0);
      await p.unroute('https://api.github.com/**'); await p.evaluate(() => { for (const k of ['releaseCheck', 'updateNoticeClosed']) localStorage.removeItem('sounddeck.' + k); });
    });
    if (p) await quit();
    await step('quem desinstalou a 0.5.0 e ficou com os sons presos: instalar a nova devolve', async () => {
      await remove(); back(); wipe();
      await install(old); await launch(); fact('tela', await applyPack('Windows Vista')); await quit(); await remove(); fact('presos depois de desinstalar a 0.5.0', using().length);
      await install(setup); await launch(); if (await bringBack(label, 4)) back(); await quit(); await remove(); back();
    });
    if (p) await quit(); if (fs.existsSync(UNINST)) await remove();
    wipe(); putBack(); console.log(`\n${bad ? bad + ' FALHARAM' : 'TUDO PASSOU'}`);
  },

  async after() {
    say('depois'); if (!fs.existsSync(STATE)) stop('nao ha o que devolver'); const s = JSON.parse(fs.readFileSync(STATE));
    if (fs.existsSync(UNINST)) { execFileSync(UNINST, ['/S'], { timeout: 120000 }); for (let i = 0; i < 60 && fs.existsSync(APP); i++) await sleep(500); await sleep(2000); }
    for (const [had, d, name] of [[s.data, DATA, 'roaming'], [s.web, WEB, 'local']]) {
      if (had && !fs.existsSync(`${d}.guardado`)) { fact('ja no lugar', d); continue; }
      fs.rmSync(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }); if (had) fs.renameSync(`${d}.guardado`, d);
      const files = (x) => (fs.existsSync(x) ? fs.readdirSync(x, { recursive: true }).length : 0); want(`dados dele de volta (${name})`, files(d) === files(`${SAFE}\\${name}`), files(d));
    }
    fs.rmSync(PROG, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
    if (s.installed) { fs.cpSync(`${SAFE}\\programa`, PROG, { recursive: true }); for (const f of ['uninstall.reg', 'maker.reg']) if (fs.existsSync(`${SAFE}\\${f}`)) reg('import', `${SAFE}\\${f}`); }
    else reg('delete', UNINST_KEY, '/f');
    LINKS.forEach((l, i) => { if (s.links[i]) fs.copyFileSync(`${SAFE}\\atalho-${i}.lnk`, l); else fs.rmSync(l, { force: true }); });
    putBack(); const now = exportTo(`${WORK}\\depois.reg`);
    want('HKCU\\AppEvents igual ao de antes, por SHA-256', now === s.sha, [s.sha, now]); want('versao dele', fs.existsSync(APP) === s.installed, s.version ?? 'nao tinha');
    if (!CI) { for (const o of s.outputs) { const [id, how] = o.split('='); if (how === 'aberto') audio(`[Snd]::Mute('${id}', $false)`); } want('som como estava', JSON.stringify(outputs()) === JSON.stringify(s.outputs), outputs()); }
    if (!bad) fs.renameSync(STATE, `${WORK}\\estado-devolvido.json`);
    console.log(`\n${bad ? bad + ' FALHARAM' : 'TUDO DE VOLTA'}`);
  },
};

/** Notifications are played from an app container, which reads only what is open to all of them. */
function open(f) { return ps(`[IO.File]::GetAccessControl('${f.replace(/'/g, "''")}').GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier]) | % { $_.IdentityReference.Value }`).split(/\r?\n/).includes('S-1-15-2-1'); }
function heard(s) { return / ms, nivel /.test(JSON.stringify(s)); }

/** The app's data made by the test: only ever deleted once the person's own is out of the way. */
function wipe() {
  const s = JSON.parse(fs.readFileSync(STATE)); for (const [had, d] of [[s.data, DATA], [s.web, WEB]]) if (!had || fs.existsSync(`${d}.guardado`)) fs.rmSync(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
}

/** Import adds and changes but never removes, so whatever is new is deleted first. */
function putBack() {
  const f = `${WORK}\\agora.reg`; exportTo(f); const was = parse(`${WORK}\\antes.reg`), now = parse(f); let removed = 0;
  for (const k of Object.keys(now).sort((a, b) => b.length - a.length)) if (!(k in was)) { reg('delete', k, '/f'); removed++; }
  for (const [k, vals] of Object.entries(now)) if (k in was) for (const v of Object.keys(vals)) if (!(v in was[k])) { v === '@' ? reg('delete', k, '/ve', '/f') : reg('delete', k, '/v', v.slice(1, -1), '/f'); removed++; }
  const differs = Object.keys(was).some((k) => JSON.stringify(was[k]) !== JSON.stringify(now[k])); if (differs || removed) { reg('import', `${WORK}\\antes.reg`); fact('registro devolvido pela copia', { removidos: removed }); } else fact('registro', 'ja estava igual, nada a devolver');
}

const [cmd, ...args] = process.argv.slice(2);
if (!run[cmd]) stop('use audio, before, test <setup.exe>, upgrade <0.5.0.exe> <setup.exe> ou after');
await run[cmd](...args); process.exit(bad ? 1 : 0);
