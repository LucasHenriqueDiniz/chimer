// The new look on a real Windows, from the version people have today: node box.mjs <old setup> <new setup> <en.json>
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
const [OLD, NEW, TEXTS] = process.argv.slice(2);
const DATA = `${process.env.APPDATA}\\com.sounddeck.app`, WEB = `${process.env.LOCALAPPDATA}\\com.sounddeck.app`, PROG = `${process.env.LOCALAPPDATA}\\Chimer`, APP = `${PROG}\\chimer.exe`;
const SHOTS = `${process.env.CHIMER_WORK}\\fotos`; fs.mkdirSync(SHOTS, { recursive: true });
const { chromium } = createRequire(`${process.env.CHIMER_WORK}\\pw\\`)('playwright-core');
const T = JSON.parse(fs.readFileSync(TEXTS, 'utf8')), t = (k, v = {}) => T[k].replace(/\{(\w+)\}/g, (_, n) => v[n] ?? '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const quiet = { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' };
const ps = (s) => execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', `[Console]::OutputEncoding=[Text.Encoding]::UTF8; ${s}\nexit 0`], { ...quiet, maxBuffer: 1e8 }).trim();
let bad = 0; const say = (x) => console.log('\n=== ' + x), fact = (k, v) => console.log(`  ${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
const want = (k, ok, v = '') => { if (!ok) bad++; console.log(`  ${ok ? 'PASSOU ' : 'FALHOU '} ${k}${v === '' ? '' : ': ' + (typeof v === 'string' ? v : JSON.stringify(v))}`); return ok; };

// ---- what Windows is set to play: every .Current, type and bytes
function scheme() {
  const f = `${process.env.CHIMER_WORK}\\reg.txt`; execFileSync('reg', ['export', 'HKCU\\AppEvents\\Schemes\\Apps', f, '/y'], quiet); const out = {}; let key = null;
  for (const line of fs.readFileSync(f, 'utf16le').replace(/\\\r?\n\s*/g, '').split(/\r?\n/)) { const k = /^\[.*\\Schemes\\Apps\\(.*)\\\.Current\]$/i.exec(line); if (/^\[/.test(line)) key = k?.[1] ?? null; else if (key && line.startsWith('@=')) out[key] = line.slice(2); }
  return out;
}
const diff = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]).map((k) => `${k}: ${a[k]} -> ${b[k]}`);
const using = (id) => Object.entries(scheme()).filter(([, v]) => v.toLowerCase().includes(`\\\\packs\\\\${id}\\\\`));
const point = (event, file) => execFileSync('reg', ['add', `HKCU\\AppEvents\\Schemes\\Apps\\.Default\\${event}\\.Current`, '/ve', '/d', file, '/f'], quiet);

// ---- the program
let app, browser, p, failed = [];
async function launch(ready) {
  const t0 = performance.now(); app = spawn(APP, [], { stdio: 'ignore' }); p = null; failed = [];
  while (!p && performance.now() - t0 < 60000) { try { browser = await chromium.connectOverCDP('http://127.0.0.1:9222'); p = browser.contexts().flatMap((c) => c.pages())[0]; if (!p) await browser.close(); } catch { await sleep(60); } }
  if (!p) throw new Error('a janela nao respondeu');
  p.on('pageerror', (e) => failed.push(e.message)); p.on('console', (m) => m.type() === 'error' && failed.push(m.text().slice(0, 160)));
  await p.waitForURL(/tauri\.localhost/, { timeout: 60000 }); await p.waitForSelector(ready ?? '[aria-label^="Windows 98,"]', { timeout: 60000 }); const ms = Math.round(performance.now() - t0); await sleep(1200); return ms;
}
async function quit() { try { await p.locator('button[aria-label="Minimise"] ~ button[aria-label="Close"], button[aria-label="Minimize"] ~ button[aria-label="Close"]').first().click({ timeout: 3000 }); } catch { /* closing */ } for (let i = 0; i < 30 && app.exitCode === null; i++) await sleep(300); const alone = app.exitCode !== null; if (!alone) try { execFileSync('taskkill', ['/F', '/T', '/PID', String(app.pid)], quiet); } catch { /* gone */ } await sleep(1500); return alone; }
const install = async (setup) => { execFileSync(setup, ['/S'], { timeout: 180000 }); await sleep(2000); return ps(`(Get-Item '${APP}').VersionInfo.ProductVersion`); };
const bt = (name, where = p) => where.getByRole('button', { name, exact: true }).first();
const pad = (key) => p.locator(`[data-pad="${key.replace('\\', '\\\\')}"]`);
const pack = (name) => p.locator(`button[aria-label^="${name}, "]`).first();
const slot = () => p.locator('aside h2').first().innerText(), about = () => p.locator('aside [aria-live]').first().innerText();
const told = (x, ms = 60000) => p.waitForFunction((x) => [...document.querySelectorAll('[role=status], [role=alert]')].some((e) => e.innerText.includes(x)), x, { timeout: ms }).then(() => true, () => false);
const place = (n) => p.locator('nav button').nth(n).click();
let n = 0; const shot = async (name) => { await sleep(500); await p.screenshot({ path: `${SHOTS}\\${String(++n).padStart(2, '0')}-${name}.png` }); };

// ---- the real window: brought to the front, minimized, photographed on the real screen
const WIN = `Add-Type -TypeDefinition 'using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices; public class E { delegate bool F(IntPtr h, IntPtr l); [DllImport("user32.dll")] static extern bool EnumWindows(F f, IntPtr l); [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p); [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h); [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c); [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h); [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int g, uint f); [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n); public static IntPtr Of(uint pid) { IntPtr r = IntPtr.Zero; EnumWindows((h, l) => { uint p; GetWindowThreadProcessId(h, out p); if (p == pid && IsWindowVisible(h)) { var s = new StringBuilder(99); GetWindowText(h, s, 99); if (s.ToString() == "Chimer") r = h; } return true; }, IntPtr.Zero); return r; } }';`;
const win = (s) => ps(`${WIN} $h = [E]::Of(${app.pid}); ${s}`);
const FRONT = '[E]::ShowWindow($h, 9) | Out-Null; [E]::SetWindowPos($h, [IntPtr](-1), 0, 0, 0, 0, 3) | Out-Null; [E]::SetForegroundWindow($h) | Out-Null; Start-Sleep -Milliseconds 900;';
const screen = async (name) => { win(`${FRONT} Add-Type -AssemblyName System.Windows.Forms, System.Drawing; $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object System.Drawing.Bitmap $b.Width, $b.Height; $g = [System.Drawing.Graphics]::FromImage($i); $g.CopyFromScreen(0, 0, 0, 0, $i.Size); $i.Save('${SHOTS}\\${String(++n).padStart(2, '0')}-tela-${name}.png')`); };
const weigh = () => Number(ps(`$all = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId; $ids = @(${app.pid}); do { $n = $ids.Count; $ids = @($ids + ($all | Where-Object { $ids -contains $_.ParentProcessId } | ForEach-Object ProcessId) | Select-Object -Unique) } while ($ids.Count -gt $n); $s = 0; Get-CimInstance Win32_PerfRawData_PerfProc_Process | Where-Object { $ids -contains [int]$_.IDProcess } | ForEach-Object { $s += $_.WorkingSetPrivate }; [Math]::Round($s / 1MB)`));

// Windows itself says which programs have a file open (Restart Manager).
const holders = (file) => ps(`Add-Type -TypeDefinition 'using System; using System.Collections.Generic; using System.Runtime.InteropServices; public class RM { [StructLayout(LayoutKind.Sequential)] public struct U { public int pid; public System.Runtime.InteropServices.ComTypes.FILETIME t; } [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)] public struct I { public U p; [MarshalAs(UnmanagedType.ByValTStr, SizeConst=256)] public string n; [MarshalAs(UnmanagedType.ByValTStr, SizeConst=64)] public string s; public int a; public uint b; public uint c; [MarshalAs(UnmanagedType.Bool)] public bool r; } [DllImport("rstrtmgr.dll", CharSet=CharSet.Unicode)] static extern int RmStartSession(out uint h, int f, string k); [DllImport("rstrtmgr.dll")] static extern int RmEndSession(uint h); [DllImport("rstrtmgr.dll", CharSet=CharSet.Unicode)] static extern int RmRegisterResources(uint h, uint n, string[] f, uint a, IntPtr b, uint c, string[] d); [DllImport("rstrtmgr.dll")] static extern int RmGetList(uint h, out uint need, ref uint n, [In, Out] I[] l, ref uint why); public static string Who(string f) { uint h; RmStartSession(out h, 0, Guid.NewGuid().ToString("N")); try { RmRegisterResources(h, 1, new[] { f }, 0, IntPtr.Zero, 0, null); uint need = 0, n = 20, why = 0; var l = new I[20]; int e = RmGetList(h, out need, ref n, l, ref why); var o = new List<string>(); for (int i = 0; i < n; i++) { string name; try { name = System.Diagnostics.Process.GetProcessById(l[i].p.pid).ProcessName; } catch { name = "?"; } o.Add(name + " (" + l[i].n + ")"); } return e + " [" + string.Join(", ", o) + "]"; } finally { RmEndSession(h); } } }'; [RM]::Who('${file}')`);
const step = async (name, fn) => { say(name); try { await fn(); } catch (e) { bad++; console.log('  FALHOU  parou aqui: ' + String(e).slice(0, 700)); try { await shot('parou'); } catch { /* no window */ } } };
const own = 'C:\\meus sons\\ação miau.wav'; fs.mkdirSync('C:\\meus sons', { recursive: true }); fs.copyFileSync('C:\\Windows\\Media\\tada.wav', own); fs.writeFileSync('C:\\meus sons\\falso.wav', 'isto nao e um som');
fs.copyFileSync('C:\\Windows\\Media\\tada.wav', 'C:\\meu.wav'); point('SystemAsterisk', 'C:\\meu.wav');
const start = scheme(); let xp;
fact('tela', ps('Add-Type -AssemblyName System.Windows.Forms; try { Set-DisplayResolution -Width 1920 -Height 1080 -Force } catch { }; Start-Sleep 2; "$([System.Windows.Forms.Screen]::PrimaryScreen.Bounds)"'));

await step('a versao antiga, com o XP e um pacote feito pela pessoa', async () => {
  const had = await install(OLD), was07 = !/^0\.[0-6]\./.test(had); fact('versao', had); await launch(); const d = p.locator('dialog[open]'); if (await d.count()) await d.getByRole('button', { name: /Skip|Close|Done/ }).first().click(); await sleep(500);
  if (!was07) { const card = p.locator('[aria-label^="Windows XP,"]').first(); await card.click(); await sleep(400); await card.getByRole('button', { name: /^Apply/ }).click(); await d.getByRole('button', { name: 'Apply pack' }).click(); await d.getByRole('button', { name: /^(Done|Close)$/ }).waitFor({ timeout: 120000 }); await d.getByRole('button', { name: /^(Done|Close)$/ }).click(); } else { await pack('Windows XP').click(); await bt(t('board.put')).click(); want('a antiga colocou o XP', await told(t('apply.done', { name: 'Windows XP' }))); await shot('antiga'); }
  await p.evaluate((own) => localStorage.setItem('sounddeck.customPacks', JSON.stringify([{ id: 'custom-antigo', name: 'Antigo', author: 'You', description: '2 sounds', origin: 'custom', cover: { gradientFrom: '#6a35e0', gradientTo: '#2b1a4a', glyph: 'A' }, assignments: [{ eventId: { app: '.Default', event: 'SystemHand' }, state: 'pack', fileName: 'ação miau.wav', filePath: own }, { eventId: { app: '.Default', event: 'SystemQuestion' }, state: 'disabled' }] }])), own);
  xp = using('xp-real').length; want('XP no registro', xp > 5, xp); await quit();
});
await step('a nova por cima', async () => {
  const was = scheme(); fact('versao', await install(NEW)); want('atualizar nao mexe nos sons', diff(was, scheme()).length === 0, diff(was, scheme())); fact('abriu em ms', await launch());
  want('sabe que e o XP', (await slot()) === 'Windows XP', await slot()); want('e que esta igual', (await about()) !== t('deck.changed'), await about()); await screen('abriu'); await p.keyboard.press('Escape'); await sleep(300); await shot('prateleiras');
  want('o pacote da pessoa esta na prateleira', await pack('Antigo').isVisible()); await pack('Antigo').click(); await pad('.Default\\SystemHand').click(); await sleep(900); want('o arquivo dela toca', !(await p.locator('main footer [role=alert]').count())); await shot('pacote-antigo'); await bt(t('common.back')).click();
});
await step('colocar, desfazer, mudar por fora', async () => {
  const before = scheme(); await pack('Windows 98').click(); await sleep(400); await shot('pacote'); const at = performance.now(); await bt(t('board.put')).click(); await sleep(250); await shot('colocando'); want('entrou', await told(t('apply.done', { name: 'Windows 98' }))); fact('ms', Math.round(performance.now() - at)); await shot('colocado'); await screen('colocado');
  const used = using('win98'); want('no registro', used.length >= 8, used.length); want('nada do XP sobrou', using('xp-real').length === 0); want('todo arquivo existe', used.every(([, v]) => fs.existsSync(JSON.parse(v)))); want('botao verde', await bt(t('board.inWindows')).isVisible());
  await bt(t('common.undo')).click(); want('desfazer avisa', await told(t('restore.done'))); want('desfazer traz o XP inteiro', diff(before, scheme()).length === 0, diff(before, scheme())); await sleep(500); fact('no aparelho depois de desfazer', `${await slot()} / ${await about()}`);
  await bt(t('board.put')).click(); await told(t('apply.done', { name: 'Windows 98' })); point('SystemHand', 'C:\\Windows\\Media\\chimes.wav'); win('[E]::ShowWindow($h, 6) | Out-Null; Start-Sleep 1; ' + FRONT); await sleep(1200); let saw = (await about()) === t('deck.changed'); if (!saw) { await p.evaluate(() => window.dispatchEvent(new Event('focus'))); await sleep(800); fact('sem foco de verdade nesta maquina', 'avisei a pagina'); saw = (await about()) === t('deck.changed'); }
  want('percebe o som trocado por fora', saw, await about()); await shot('mudou-por-fora'); await bt(t('deck.putAgain')).click(); await sleep(4000); want('coloca de novo', using('win98').some(([k]) => /SystemHand/.test(k)));
});
await step('montar o seu', async () => {
  await bt(t('common.back')).click(); await bt(t('shelves.make')).click(); await sleep(600); await shot('montar'); await p.getByRole('textbox').first().fill('Bagunça do gato'); await pad('.Default\\SystemHand').click(); await sleep(700); await p.locator('aside ul li button[aria-pressed=false]').nth(4).click(); await sleep(900); await shot('montar-gaveta');
  const drop = (path, key) => p.evaluate(({ path, key }) => { const r = document.querySelector(`[data-pad="${key.replace('\\', '\\\\')}"]`).getBoundingClientRect(); return window.__TAURI_INTERNALS__.invoke('plugin:event|emit', { event: 'tauri://drag-drop', payload: { paths: [path], position: { x: (r.x + r.width / 2) * devicePixelRatio, y: (r.y + r.height / 2) * devicePixelRatio } } }); }, { path, key });
  await drop('C:\\meus sons\\falso.wav', '.Default\\Notification.Mail'); want('recusa o que nao e som', await told(t('error.notWav'), 5000)); await shot('recusou'); await drop(own, '.Default\\Notification.Mail'); await sleep(1500); want('aceita o som da pessoa e toca', /ação miau/.test(await p.locator('main footer').innerText()) && !(await p.locator('main footer [role=alert]').count()), (await p.locator('main footer').innerText()).slice(0, 90));
  await pad('.Default\\Notification.Default').click(); await sleep(500); const keys = spawn('powershell', ['-NoProfile', '-Command', `Add-Type -AssemblyName System.Windows.Forms; $w = New-Object -ComObject WScript.Shell; for ($i = 0; $i -lt 80 -and -not $w.AppActivate('Open'); $i++) { Start-Sleep -Milliseconds 500 }; Start-Sleep 3; $w.AppActivate('Open') | Out-Null; [System.Windows.Forms.Clipboard]::SetText('${own}'); [System.Windows.Forms.SendKeys]::SendWait('^v'); Start-Sleep 1; [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')`], { stdio: 'ignore' }); win(FRONT); await bt(t('drawer.file')).click(); await new Promise((r) => keys.on('exit', r)); await sleep(2000); fact('pela janela de arquivos do Windows', (await p.locator('main footer').innerText()).replace(/\s+/g, ' ').slice(0, 80)); await screen('montando');
  await p.keyboard.press('Escape'); await sleep(400); if (!(await bt(t('maker.roll')).isVisible())) await bt(t('shelves.goOn')).click(); const close = p.locator('aside').last().getByRole('button', { name: t('common.close') }); if (await close.count()) await close.click(); await bt(t('maker.roll')).click(); await sleep(600); await shot('montar-cheio'); await bt(t('maker.save')).click(); await sleep(900); await bt(t('board.put')).click(); want('entrou', await told(t('apply.done', { name: 'Bagunça do gato' }))); await shot('meu-no-windows');
  const mine = Object.values(scheme()).filter((v) => /packs\\\\custom\\\\/.test(v)); want('o arquivo dela foi copiado para a pasta do programa', mine.length >= 1 && mine.every((v) => fs.existsSync(JSON.parse(v))), mine); want('botao verde', await bt(t('board.inWindows')).isVisible());
  let freed = false, held = []; const t0 = performance.now(); while (!freed && performance.now() - t0 < 20000) { try { fs.rmSync(own); freed = true; } catch (e) { held.push(`${Math.round(performance.now() - t0)} ms ${e.code}: ${holders(own)}`); await sleep(300); } }
  if (held.length) fact('quem segurava o arquivo da pessoa', held); want('a pessoa apaga o arquivo dela', freed && !held.some((x) => /chimer|msedgewebview2/i.test(x)), freed); if (!freed) throw new Error('o arquivo segue preso'); await pad('.Default\\Notification.Mail').click(); await sleep(900); want('apagou o original e o som ainda toca', !(await p.locator('main footer [role=alert]').count()));
});
await step('sem internet', async () => {
  const before = scheme(); ps(`New-NetFirewallRule -DisplayName prova -Direction Outbound -Program '${APP}' -Action Block | Out-Null`); await bt(t('common.back')).click(); await pack('Windows Vista').click(); await bt(t('board.put')).click(); const d = p.getByRole('dialog'); want('avisa', await d.first().waitFor({ timeout: 90000 }).then(() => true, () => false)); fact('texto', (await d.first().innerText()).replace(/\s+/g, ' ')); await shot('sem-internet'); want('nada mudou', diff(before, scheme()).length === 0); ps(`Remove-NetFirewallRule -DisplayName prova`); await bt(t('common.tryAgain'), d).click(); want('tentar de novo entra', await told(t('apply.done', { name: 'Windows Vista' }))); await bt(t('common.back')).click();
});
await step('guardados, ajustes, escuro', async () => {
  await place(1); await sleep(900); await shot('guardados'); fact('guardados', await p.locator('ol li h2').allInnerTexts()); await place(2); await shot('ajustes'); await p.getByRole('button', { name: t('settings.color.dark'), exact: true }).click().catch(() => {}); await shot('ajustes-escuro'); await place(0); await shot('prateleiras-escuro'); await pack('Windows 7').click(); await sleep(600); await shot('pacote-escuro'); await screen('escuro'); win('[E]::ShowWindow($h, 3) | Out-Null; Start-Sleep 1'); await sleep(900); await shot('maximizada'); win('[E]::ShowWindow($h, 9) | Out-Null'); await sleep(600);
});
await step('peso', async () => { await place(0); await sleep(15000); fact('parada, MB', weigh()); win('[E]::ShowWindow($h, 6) | Out-Null'); await sleep(8000); fact('minimizada, MB', weigh()); await sleep(60000); fact('minimizada um minuto depois, MB', weigh()); win(FRONT); await sleep(2500); await screen('voltou-da-barra'); });
await step('voltar aos sons da pessoa', async () => {
  await bt(t('deck.goBack')).click(); want('avisa', await told(t('restore.done'))); want('iguais aos de antes do Chimer, tipo e bytes', diff(start, scheme()).length === 0, diff(start, scheme())); await sleep(600); want('aparelho', (await slot()) === t('deck.own'), await slot()); await shot('voltou'); fact('erros na pagina', failed);
});
await step('fechar, abrir, desinstalar com um pacote dentro', async () => {
  want('fecha sozinho', await quit()); want('nada fica ligado', ps(`@(Get-Process chimer -EA SilentlyContinue).Count`) === '0'); const l = []; for (let i = 0; i < 3; i++) { l.push(await launch()); if (i < 2) await quit(); } fact('abrir, ms', l); await pack('Windows 7').click(); await bt(t('board.put')).click(); want('entrou', await told(t('apply.done', { name: 'Windows 7' }))); await quit();
  execFileSync(`${PROG}\\uninstall.exe`, ['/S'], { timeout: 120000 }); for (let i = 0; i < 60 && fs.existsSync(APP); i++) await sleep(500); await sleep(2500); want('desinstalar devolve os sons', diff(start, scheme()).length === 0, diff(start, scheme())); want('programa saiu', !fs.existsSync(APP));
});
console.log(`\n${bad ? bad + ' FALHARAM' : 'TUDO PASSOU'}`); process.exit(bad ? 1 : 0);
