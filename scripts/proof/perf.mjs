// What Chimer costs a PC: node perf.mjs <setup.exe> <out.json>
// Time to open, memory and processor (in use, still, minimized, closed), what it downloads, the covers in memory, time to apply.
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
const [setup, out] = process.argv.slice(2);
const APP = `${process.env.LOCALAPPDATA}\\Chimer\\chimer.exe`, DATA = `${process.env.APPDATA}\\com.sounddeck.app`, WEB = `${process.env.LOCALAPPDATA}\\com.sounddeck.app`;
const { chromium } = createRequire(`${process.env.CHIMER_WORK}\\pw\\`)('playwright-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), R = { setup: fs.statSync(setup).size };
const ps = (s) => execFileSync('powershell', ['-NoProfile', '-Command', s], { encoding: 'utf8', maxBuffer: 1e8 }).trim();
const med = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
execFileSync(setup, ['/S'], { timeout: 180000 }); await sleep(2000);
R.program = Math.round(fs.statSync(APP).size / 1024) + ' KB';
let app, browser, p;
// Every process of the app: chimer.exe and the WebView2 ones below it.
const TREE = (pid) => `$all = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, Name; $ids = @(${pid}); do { $n = $ids.Count; $ids = @($ids + ($all | Where-Object { $ids -contains $_.ParentProcessId } | ForEach-Object ProcessId) | Select-Object -Unique) } while ($ids.Count -gt $n);`;
function weigh(pid) {
  const j = ps(`${TREE(pid)} $w = @{}; Get-CimInstance Win32_PerfRawData_PerfProc_Process | ForEach-Object { $w[[int]$_.IDProcess] = $_.WorkingSetPrivate }; ConvertTo-Json -Compress @(Get-Process -Id $ids -EA SilentlyContinue | ForEach-Object { [pscustomobject]@{ name = $_.ProcessName; priv = $w[$_.Id]; ws = $_.WorkingSet64; cpu = $_.TotalProcessorTime.TotalMilliseconds } })`);
  const l = [JSON.parse(j)].flat(); return { processos: l.length, mb: Math.round(l.reduce((a, x) => a + Number(x.priv), 0) / 1048576), cpu: l.reduce((a, x) => a + x.cpu, 0) };
}
const SHOW = `Add-Type -Name W -Namespace U -MemberDefinition '[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c); [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);';`;
async function open() {
  const t0 = performance.now(); app = spawn(APP, [], { stdio: 'ignore' });
  browser = null; p = null;
  while (!p && performance.now() - t0 < 60000) { try { browser = await chromium.connectOverCDP('http://127.0.0.1:9222'); p = browser.contexts().flatMap((c) => c.pages())[0]; if (!p) await browser.close(); } catch { await sleep(40); } }
  await p.waitForURL(/tauri\.localhost/, { timeout: 60000 });
  // Read from the page's own clock, so the time the debugger took to connect doesn't count.
  await p.waitForSelector('[aria-label*=" sounds"], [aria-label*=" sons"]', { timeout: 60000 });
  const t = await p.evaluate(() => ({ nav: performance.timeOrigin, paint: performance.getEntriesByName('first-contentful-paint')[0]?.startTime, now: performance.now() }));
  return { janela: Math.round(t.nav - (performance.timeOrigin + t0)), pintou: Math.round(t.nav + (t.paint ?? 0) - (performance.timeOrigin + t0)), pacotes: Math.round(performance.now() - t0) };
}
async function close() { try { await p.locator('[data-tauri-drag-region] button').last().click({ timeout: 3000 }); } catch { /* closing */ } for (let i = 0; i < 40 && app.exitCode === null; i++) await sleep(250); const ok = app.exitCode !== null; if (!ok) try { execFileSync('taskkill', ['/F', '/T', '/PID', String(app.pid)]); } catch { /* gone */ } await sleep(2500); return ok; }
const over = async (ms) => { const a = weigh(app.pid), t = performance.now(); await sleep(ms); const b = weigh(app.pid); return { mb: b.mb, processos: b.processos, 'cpu %': +(((b.cpu - a.cpu) / (performance.now() - t)) * 100).toFixed(2) }; };
const net = () => p.evaluate(() => { const l = performance.getEntriesByType('resource').filter((e) => /^https/.test(e.name) && !/ipc\.localhost|tauri\.localhost/.test(e.name)); const g = {}; for (const e of l) { const k = /catalog/.test(e.name) ? 'catalogo' : /\.(jpg|webp|png)/.test(e.name) ? 'capas' : /api\.github/.test(e.name) ? 'github' : /\.wav/.test(e.name) ? 'sons' : 'outros'; (g[k] ??= { n: 0 }).n++; } return g; });
async function watch() { const s = await p.context().newCDPSession(p); const seen = new Map(); await s.send('Network.enable'); s.on('Network.responseReceived', (e) => seen.set(e.requestId, { u: e.response.url, c: e.response.fromDiskCache || e.response.fromPrefetchCache, b: 0 })); s.on('Network.requestServedFromCache', (e) => { const x = seen.get(e.requestId); if (x) x.c = true; }); s.on('Network.loadingFinished', (e) => { const x = seen.get(e.requestId); if (x) x.b = e.encodedDataLength; }); return () => { const l = [...seen.values()].filter((x) => /^https/.test(x.u)); return { pedidos: l.length, baixados: l.filter((x) => !x.c && x.b > 0).length, KB: Math.round(l.reduce((a, x) => a + (x.c ? 0 : x.b), 0) / 1024) }; }; }
const covers = () => p.evaluate(async () => { const l = [...document.images].filter((i) => /^https/.test(i.currentSrc) && i.complete && i.naturalWidth); return { capas: l.length, 'MB abertas': Math.round(l.reduce((a, i) => a + i.naturalWidth * i.naturalHeight * 4, 0) / 1048576) }; });
const skip = async () => { await p.keyboard.press('Escape'); await sleep(300); const d = p.locator('dialog[open] button').first(); if (await d.count()) await d.click().catch(() => {}); };

// 1. first time on this PC: everything has to come from the internet
R.primeira = await open(); await skip(); await sleep(8000); R.rede1 = await net(); R.capas = await covers(); 
{ const read = await watch(); await p.reload(); await sleep(8000); R.recarregou = read(); }
{ const s = await p.context().newCDPSession(p); await s.send('Network.clearBrowserCache'); const read = await watch(); await p.reload(); await sleep(12000); R.semCache = read(); }
await p.evaluate(() => { const g = document.querySelector('#panel-library [class*=scroll], #panel-library'); g?.scrollTo?.(0, 1e6); }); await sleep(3000); R.capasRolou = await covers();
R.parada = await over(30000);
const WINS = `Add-Type -TypeDefinition 'using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices; public class E { delegate bool F(IntPtr h, IntPtr l); [DllImport("user32.dll")] static extern bool EnumWindows(F f, IntPtr l); [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p); [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h); [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h); [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c); [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n); public static List<string> All(uint pid) { var r = new List<string>(); EnumWindows((h, l) => { uint p; GetWindowThreadProcessId(h, out p); if (p == pid && IsWindowVisible(h)) { var s = new StringBuilder(99); GetWindowText(h, s, 99); r.Add(h + "|" + s + "|" + IsIconic(h)); } return true; }, IntPtr.Zero); return r; } }';`;
const wins = () => ps(`${WINS} [E]::All(${app.pid})`).split(/\r?\n/).filter(Boolean);
R.janelas = wins(); const main = R.janelas.map((x) => x.split('|')).find((x) => /chimer/i.test(x[1])) ?? R.janelas[0].split('|');
ps(`${WINS} [E]::ShowWindow([IntPtr]${main[0]}, 6) | Out-Null`); await sleep(5000); R.minimizouMesmo = wins(); R.paginaMinimizada = await p.evaluate(() => document.visibilityState); R.minimizada = await over(30000); await sleep(60000); R.minimizada90s = await over(10000);
ps(`${WINS} [E]::ShowWindow([IntPtr]${main[0]}, 9) | Out-Null`); await sleep(3000); R.voltouDaBarra = await p.evaluate(() => document.visibilityState + ' ' + document.querySelectorAll('#panel-library [role=group]').length);
{ const c = p.locator('[aria-label^="Windows 98,"]').first(); await c.scrollIntoViewIfNeeded(); await c.click({ position: { x: 25, y: 25 } }); await sleep(1200); await p.evaluate(() => document.querySelectorAll('[class*=PackSoundList] , [class*=_list_]').forEach((e) => e.scrollTo(0, 1e5))); await sleep(500); await p.screenshot({ path: out.replace('.json', '.98.png') }); }

// 2. applying: with the sounds to download, and again with them on disk
const apply = async (name) => { const c = p.locator(`[aria-label^="${name},"]`).first(); await c.scrollIntoViewIfNeeded(); await c.click({ position: { x: 25, y: 25 } }); await sleep(400); await c.locator('button').last().click(); const d = p.locator('dialog[open]'); const b = d.getByRole('button').filter({ hasText: /Apply|Aplicar/ }).last(); await b.waitFor(); const t = performance.now(); await b.click(); await d.getByRole('button', { name: /^(Done|Close|Concluir|Fechar|Pronto)$/ }).first().waitFor({ timeout: 120000 }); const ms = Math.round(performance.now() - t); await d.getByRole('button', { name: /^(Done|Close|Concluir|Fechar|Pronto)$/ }).first().click(); await sleep(1200); return ms; };
R.aplicar = {}; for (const w of ['Windows XP', 'Windows Vista', 'Windows XP', 'Windows Vista']) (R.aplicar[w] ??= []).push(await apply(w));
R.depoisDeAplicar = await over(10000);

// 2b. minimized halfway through an apply: the pack still has to land whole, and the window has to come back drawn (the real screen, not the page's own picture)
const screen = (file) => ps(`Add-Type -AssemblyName System.Windows.Forms, System.Drawing; $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object System.Drawing.Bitmap $b.Width, $b.Height; $g = [System.Drawing.Graphics]::FromImage($i); $g.CopyFromScreen(0, 0, 0, 0, $i.Size); $i.Save('${process.cwd()}\\${file}')`);
const show = (n) => ps(`${WINS} [E]::ShowWindow([IntPtr]${main[0]}, ${n}) | Out-Null`);
const using = (id) => Number(ps(`@(Get-ChildItem HKCU:\\AppEvents\\Schemes\\Apps -Recurse | Where-Object PSChildName -eq '.Current' | Where-Object { "$($_.GetValue(''))" -like '*\\packs\\${id}\\*' }).Count`));
R.minimizarNoMeio = {};
for (const [name, id] of [['Windows 7', 'win7'], ['Windows 8', 'win8']]) {
  const c = p.locator(`[aria-label^="${name},"]`).first(); await c.scrollIntoViewIfNeeded(); await c.click({ position: { x: 25, y: 25 } }); await sleep(400); await c.locator('button').last().click();
  const d = p.locator('dialog[open]'), b = d.getByRole('button').filter({ hasText: /Apply|Aplicar/ }).last(); await b.waitFor();
  // The helper that minimizes takes a second to start, so it goes first and waits for the click.
  const helper = spawn('powershell', ['-NoProfile', '-Command', `${WINS} while (-not (Test-Path '${process.cwd()}\\go.${id}')) { Start-Sleep -Milliseconds 10 }; [E]::ShowWindow([IntPtr]${main[0]}, 6) | Out-Null`], { stdio: 'ignore' }); await sleep(4000);
  await b.click(); await sleep(150); const before = using(id); fs.writeFileSync(`go.${id}`, ''); await new Promise((r) => helper.on('exit', r)); const min = wins(); await sleep(15000); const written = using(id);
  show(9); await sleep(2500); screen(`${out.replace('.json', '')}.${id}.png`); R.minimizarNoMeio[name] = { antes: before, minimizada: min.find((x) => /chimer/i.test(x)), eventos: written, tela: (await d.innerText()).replace(/\s+/g, ' ').slice(0, 160) };
  await d.getByRole('button', { name: /^(Done|Close|Concluir|Fechar|Pronto)$/ }).first().click(); await sleep(1000);
}
for (let i = 0; i < 5; i++) { show(6); await sleep(700); show(9); await sleep(700); } screen(`${out.replace('.json', '')}.volta.png`);

// 3. closed: nothing may be left, and nothing may start with Windows
R.fechouSozinho = await close();
R.sobrou = ps(`@(Get-Process chimer -EA SilentlyContinue).Count; @(Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" | Where-Object CommandLine -match 'sounddeck').Count`).split(/\s+/).join(' chimer, ') + ' webview';
R.comecaComWindows = ps(`$n = @(); foreach ($k in 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run','HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run','HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\RunOnce') { (Get-ItemProperty $k -EA SilentlyContinue).PSObject.Properties | Where-Object { "$($_.Value)" -match 'chimer|sounddeck' } | ForEach-Object { $n += "$k $($_.Name)" } }; $n += Get-ScheduledTask -EA SilentlyContinue | Where-Object { "$($_.TaskName) $($_.Actions.Execute)" -match 'chimer|sounddeck' } | ForEach-Object TaskName; $n += Get-Service -EA SilentlyContinue | Where-Object { $_.Name -match 'chimer|sounddeck' } | ForEach-Object Name; $n += Get-ChildItem "$env:APPDATA\\Microsoft\\Windows\\Start Menu\\Programs\\Startup" -EA SilentlyContinue | Where-Object Name -match 'chimer' | ForEach-Object Name; if ($n) { $n -join '; ' } else { 'nada' }`);

// 4. the next openings, which is what a person lives with
const l = []; for (let i = 0; i < 5; i++) { l.push(await open()); if (i === 4) { await sleep(6000); R.redeDepois = await net(); } await close(); }
R.abrir = Object.fromEntries(['janela', 'pintou', 'pacotes'].map((k) => [k, { mediana: med(l.map((x) => x[k])), todas: l.map((x) => x[k]) }]));
const size = (d) => { let n = 0; try { for (const f of fs.readdirSync(d, { recursive: true, withFileTypes: true })) if (f.isFile()) try { n += fs.statSync(`${f.parentPath}\\${f.name}`).size; } catch { /* in use */ } } catch { /* none */ } return (n / 1048576).toFixed(1) + ' MB'; };
R.disco = { dados: size(DATA), webview: size(WEB) };
fs.writeFileSync(out, JSON.stringify(R, null, 1)); console.log(JSON.stringify(R, null, 1));
