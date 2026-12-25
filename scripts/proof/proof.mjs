// Drives the published installer and the real window (WebView2 over CDP) and reads the registry
// before and after, to tell apart what the code seems to do from what it does.
import { createRequire } from 'node:module';
import { spawn, execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const T = process.env.RUNNER_TEMP, SHOTS = T + '\\shots';
const { chromium } = createRequire(T + '\\pw\\')('playwright-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (t) => console.log('\n=== ' + t);
const fact = (k, v) => console.log(`  ${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
const ps = (s) => execFileSync('pwsh', ['-NoProfile', '-Command', s], { encoding: 'utf8', maxBuffer: 1e8 }).trim();
const APPDATA = process.env.APPDATA, LOCAL = process.env.LOCALAPPDATA;
const DATA = APPDATA + '\\com.sounddeck.app';
const APP = LOCAL + '\\Chimer\\chimer.exe';
const REL = T + '\\rel\\';
const KEY = 'HKCU\\AppEvents\\Schemes\\Apps';
fs.mkdirSync(SHOTS, { recursive: true });
// The runner is elevated, and WebView2 ignores the environment variable there; the policy key works.
for (const h of ['HKCU', 'HKLM']) execFileSync('reg', ['add', h + '\\Software\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments', '/v', 'chimer.exe', '/t', 'REG_SZ', '/d', '--remote-debugging-port=9222 --autoplay-policy=no-user-gesture-required', '/f'], { stdio: 'ignore' });

// Exact registry content: `reg export` keeps type and bytes.
function exportReg() {
  const f = T + '\\x.reg';
  execFileSync('reg', ['export', 'HKCU\\AppEvents', f, '/y'], { stdio: 'ignore' });
  return parse(fs.readFileSync(f, 'utf16le'));
}
function parse(txt) {
  const out = {};
  let key = null;
  for (const line of txt.replace(/\\\r?\n\s*/g, '').split(/\r?\n/)) {
    const k = line.match(/^\[(.*)\]$/);
    if (k) { key = k[1].replace(/^HKEY_CURRENT_USER/, 'HKCU'); out[key] ??= '(no value)'; continue; }
    const v = line.match(/^@=(.*)$/);
    if (v && key) out[key] = v[1];
  }
  return out;
}
const currents = (r) => Object.fromEntries(Object.entries(r).filter(([k]) => k.endsWith('\\.Current')).map(([k, v]) => [k.slice(KEY.length + 1, -9), v]));
function diff(a, b) {
  const ks = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...ks].filter((k) => a[k] !== b[k]).map((k) => `${k.replace(KEY + '\\', '')}: ${short(a[k])} -> ${short(b[k])}`);
}
const short = (v) => v === undefined ? '(no key)' : v.startsWith('hex(2):') ? 'EXPAND:' + Buffer.from(v.slice(7).split(',').map((h) => parseInt(h, 16))).toString('utf16le').replace(/\0/g, '') : v.replace(/\\\\/g, '\\');
const setCur = (ev, val, type = 'REG_SZ') => execFileSync('reg', ['add', `${KEY}\\${ev}\\.Current`, '/ve', '/t', type, '/d', val, '/f'], { stdio: 'ignore' });
const backups = () => fs.existsSync(DATA + '\\backups') ? fs.readdirSync(DATA + '\\backups').sort() : [];
const pointsNowhere = () => Object.entries(currents(exportReg())).filter(([, v]) => { const p = short(v).replace(/^"|"$/g, '').replace(/^EXPAND:/, '').replace(/%SystemRoot%/i, process.env.SystemRoot); return p && p !== '(no value)' && !fs.existsSync(p); }).map(([k]) => k);

let app, b, p, errors = [];
async function launch(exe = APP) {
  app = spawn(exe, [], { stdio: 'ignore' });
  for (let i = 0; i < 80; i++) {
    try {
      b = await chromium.connectOverCDP('http://127.0.0.1:9222');
      p = b.contexts().flatMap((c) => c.pages())[0];
      if (p) { await p.waitForTimeout(2500); return p; }
      await b.close();
    } catch { /* not up yet */ }
    await sleep(500);
  }
  throw new Error('no webview');
}
async function quit() {
  try { await p.locator('header button').last().click({ timeout: 3000 }); } catch { /* fall through */ }
  await sleep(2500);
  if (app.exitCode === null) app.kill();
  await sleep(1500);
}
const inv = (c, a) => p.evaluate(([c, a]) => window.__TAURI_INTERNALS__.invoke(c, a), [c, a]);
const shot = (n) => p.screenshot({ path: `${SHOTS}\\${n}.png` });
async function closeTour() {
  const d = p.locator('dialog[open]');
  if (await d.count()) { await d.getByRole('button', { name: /Skip|Close|Done|Got it/ }).first().click().catch(() => {}); await sleep(400); }
}
async function applyPack(name, { noBackup = false } = {}) {
  await p.getByRole('tab', { name: 'Library' }).click();
  await p.locator(`[role=button][aria-label^="${name},"]`).first().click();
  await p.waitForTimeout(400);
  await p.locator(`[role=button][aria-label^="${name},"]`).first().getByRole('button', { name: 'Apply' }).click();
  const d = p.locator('dialog[open]');
  await d.waitFor();
  if (noBackup) await d.getByRole('switch').click({ force: true });
  await d.getByRole('button', { name: 'Apply pack' }).click();
  await d.getByRole('button', { name: /^(Done|Close)$/ }).waitFor({ timeout: 90000 });
  const text = (await d.innerText()).replace(/\n+/g, ' | ');
  await shot('applied-' + name.replace(/\W/g, ''));
  await d.getByRole('button', { name: /^(Done|Close)$/ }).click();
  await p.waitForTimeout(500);
  return text;
}
async function restoreNth(which) {
  await p.getByRole('tab', { name: 'Backups' }).click();
  await p.waitForTimeout(800);
  const btns = p.locator('#panel-backups').getByRole('button', { name: 'Restore' });
  const n = await btns.count();
  await (which === 'oldest' ? btns.last() : btns.first()).click();
  await p.locator('dialog[open]').getByRole('button', { name: 'Restore' }).click();
  await p.waitForTimeout(1500);
  return n;
}
async function step(name, fn) {
  say(name);
  try { await fn(); } catch (e) { console.log('  STEP FAILED: ' + String(e).slice(0, 700)); try { await shot('failed-' + name.replace(/\W+/g, '-').slice(0, 30)); } catch { /* window gone */ } }
}

// ---------------------------------------------------------------------------------------------
await step('0 this Windows, before anything', async () => {
  const r = exportReg(), c = currents(r);
  fact('events', Object.keys(c).length);
  fact('silent (empty)', Object.values(c).filter((v) => v === '""' || v === 'hex(2):' ).length);
  fact('types', Object.values(c).reduce((m, v) => { const t = v === '(no value)' ? v : v.startsWith('hex(2)') ? 'EXPAND' : v.startsWith('"') ? 'SZ' : v.slice(0, 7); m[t] = (m[t] ?? 0) + 1; return m; }, {}));
  const cat = fs.readFileSync('src/mocks/soundEventCatalog.ts', 'utf8').matchAll(/app: "([^"]+)", event: "([^"]+)"/g);
  const all = [...cat].map((m) => `${m[1]}\\${m[2]}`);
  fact('catalogued events this Windows does not have', all.filter((k) => !(k in c)));
  const lower = new Set(Object.keys(c).map((k) => k.toLowerCase()));
  fact('of those, only the letter case differs', all.filter((k) => !(k in c) && lower.has(k.toLowerCase())));
  fact('scheme name', short(r['HKCU\\AppEvents\\Schemes'] ?? '?'));
});

const mine = T + '\\Meus sons é ção 日本\\olá.wav';
let original;
await step('1 the person already has their own sounds (accents, odd values, missing value and missing key)', async () => {
  fs.mkdirSync(path.dirname(mine), { recursive: true });
  fs.copyFileSync('C:\\Windows\\Media\\Windows Ding.wav', mine);
  setCur('.Default\\SystemAsterisk', mine);
  setCur('.Default\\SystemHand', '%SystemRoot%\\Media\\chord.wav', 'REG_EXPAND_SZ');
  setCur('.Default\\SystemQuestion', '');
  execFileSync('reg', ['delete', `${KEY}\\.Default\\MenuCommand\\.Current`, '/ve', '/f'], { stdio: 'ignore' });
  execFileSync('reg', ['delete', `${KEY}\\.Default\\Notification.SMS\\.Current`, '/f'], { stdio: 'ignore' });
  original = exportReg();
  for (const k of ['SystemAsterisk', 'SystemHand', 'SystemQuestion', 'MenuCommand', 'Notification.SMS']) fact(k, short(currents(original)['.Default\\' + k]));
});

await step('2 install the published 0.4.0, silent, no administrator prompt', async () => {
  execFileSync(REL + 'Chimer_0.4.0_x64-setup.exe', ['/S']); await sleep(1500);
  fact('installed files', fs.readdirSync(LOCAL + '\\Chimer'));
  await launch(); await closeTour();
  fact('version', await p.evaluate(() => document.body.innerText.match(/\d+\.\d+\.\d+/)?.[0] ?? '?'));
  fact('dialog', await applyPack('Windows XP'));
  fact('events changed', diff(currents(original), currents(exportReg())).length);
  fact('backups', backups());
  await quit();
});

let firstBackup;
await step('3 update to 0.5.0 over it with a pack applied', async () => {
  firstBackup = backups()[0];
  const h = ps(`(Get-FileHash '${DATA}\\backups\\${firstBackup}').Hash`);
  execFileSync(REL + 'Chimer_0.5.0_x64-setup.exe', ['/S']); await sleep(1500);
  await launch(); await shot('whatsnew'); await closeTour();
  fact('backups after the update', backups());
  fact('dialog, second pack', await applyPack('Windows 98'));
  fact('dialog, third pack', await applyPack('Windows Vista'));
  fact('backups', backups());
  fact('first backup untouched', ps(`(Get-FileHash '${DATA}\\backups\\${firstBackup}').Hash`) === h);
  await p.getByRole('tab', { name: 'Backups' }).click(); await p.waitForTimeout(700); await shot('backups');
  fact('what the list says', (await p.locator('#panel-backups').innerText()).replace(/\n+/g, ' | '));
});

await step('4 restore the oldest backup: is it exactly what it was?', async () => {
  await restoreNth('oldest'); await shot('restored');
  const d = diff(original, exportReg());
  fact('differences to the original registry', d);
  await p.getByRole('tab', { name: 'Library' }).click(); await p.waitForTimeout(500);
  await p.locator('[role=button][aria-label^="Windows Vista,"]').first().click(); await p.waitForTimeout(500);
  await shot('after-restore-library');
  fact('library still calls it applied', await p.locator('[role=button][aria-label^="Windows Vista,"]').first().getAttribute('aria-label'));
  fact('apply button in the side panel', await p.getByRole('button', { name: /^(Already applied|Apply pack)$/ }).first().evaluate((e) => `${e.innerText} disabled=${e.disabled}`));
});

await step('5 restoring does not save what it replaces', async () => {
  const n = backups().length;
  setCur('.Default\\DeviceConnect', mine);
  await restoreNth('oldest');
  fact('backups before and after a restore', [n, backups().length]);
  fact('the sound set in between', short(currents(exportReg())['.Default\\DeviceConnect']));
});

await step('6 backup switched off', async () => {
  const n = backups().length;
  fact('dialog', await applyPack('Windows 8', { noBackup: true }));
  fact('backups before and after', [n, backups().length]);
  await restoreNth('oldest');
});

await step('7 pack made by the person: one sound, the rest "will not be touched"', async () => {
  setCur('.Default\\DeviceConnect', mine);
  await p.evaluate((f) => {
    const base = ['SystemAsterisk', 'DeviceConnect', 'DeviceDisconnect'];
    const packs = [{ id: 'custom-meu', name: 'Meu pacote', author: 'You', origin: 'custom', description: 'x', cover: { gradientFrom: '#a33', gradientTo: '#300', glyph: 'MP' },
      assignments: base.map((e, i) => i === 0 ? { eventId: { app: '.Default', event: e }, state: 'pack', fileName: 'olá.wav', filePath: f } : { eventId: { app: '.Default', event: e }, state: 'default' }) }];
    localStorage.setItem('sounddeck.customPacks', JSON.stringify(packs));
  }, mine);
  await p.reload(); await p.waitForTimeout(3000); await closeTour();
  fact('dialog', await applyPack('Meu pacote'));
  fact('SystemAsterisk', short(currents(exportReg())['.Default\\SystemAsterisk']));
  fact('DeviceConnect, set by the person and left as Windows default in the pack', short(currents(exportReg())['.Default\\DeviceConnect']));
  fs.renameSync(mine, mine + '.moved');
  await p.evaluate(() => localStorage.setItem('sounddeck.appliedPackId', 'x')); await p.reload(); await p.waitForTimeout(3000);
  fact('dialog after the person moved the file', await applyPack('Meu pacote'));
  fact('events pointing to a file that is gone', pointsNowhere());
  fs.renameSync(mine + '.moved', mine);
});

await step('8 broken, empty and huge WAV', async () => {
  const mk = (n, c) => { const f = T + '\\' + n; fs.writeFileSync(f, c); return f; };
  const one = (f) => inv('apply_sound_pack', { entries: [{ app: '.Default', event: 'SystemAsterisk', action: 'pack', wav_path: f }], createBackup: false, backupLabel: 'x', packName: 'x', createdAt: new Date().toISOString() }).then((r) => 'accepted ' + JSON.stringify(r), (e) => 'refused: ' + e);
  fact('text file called .wav', await one(mk('texto.wav', 'this is not audio')));
  fact('empty file', await one(mk('vazio.wav', '')));
  const big = T + '\\enorme.wav'; execSync(`fsutil file createnew "${big}" 2147483648`, { stdio: 'ignore' });
  fact('2 GB file', await one(big)); fs.rmSync(big);
  fact('mp3 renamed', await one(mk('musica.wav', Buffer.from([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, 0]))));
});

await step('9 a download cut in the middle', async () => {
  const dir = DATA + '\\packs\\win98';
  const f = fs.readdirSync(dir).filter((x) => x.endsWith('.wav')).map((x) => dir + '\\' + x).sort((a, b) => fs.statSync(b).size - fs.statSync(a).size)[0];
  const full = fs.statSync(f).size;
  fs.truncateSync(f, 1000);
  fact('dialog', await applyPack('Windows 98'));
  fact('file, full size / size now', [path.basename(f), full, fs.statSync(f).size]);
  fs.rmSync(f);
});

await step('9b the disk fills up during a download', async () => {
  const vhd = T + '\\small.vhd', dp = T + '\\dp.txt';
  fs.writeFileSync(dp, `create vdisk file="${vhd}" maximum=20 type=fixed\nselect vdisk file="${vhd}"\nattach vdisk\ncreate partition primary\nformat fs=ntfs quick label=small\nassign letter=S\n`);
  execSync(`diskpart /s "${dp}"`, { stdio: 'ignore' }); await sleep(2000);
  fs.renameSync(DATA + '\\packs', DATA + '\\packs-real'); fs.mkdirSync('S:\\packs');
  execSync(`cmd /c mklink /J "${DATA}\\packs" S:\\packs`, { stdio: 'ignore' });
  const free = Number(ps('(Get-PSDrive S).Free'));
  execSync(`fsutil file createnew S:\\fill.bin ${free - 150 * 1024}`, { stdio: 'ignore' });
  const before = currents(exportReg());
  fact('dialog, disk full', await applyPack('Windows Vista'));
  fact('registry changed', diff(before, currents(exportReg())).length);
  const left = fs.existsSync('S:\\packs\\vista') ? fs.readdirSync('S:\\packs\\vista').map((x) => [x, fs.statSync('S:\\packs\\vista\\' + x).size]) : [];
  fs.rmSync('S:\\fill.bin');
  fact('dialog, space freed, same pack again', await applyPack('Windows Vista'));
  const real = DATA + '\\packs-real\\vista\\';
  fact('files that stayed cut (name, size on disk, real size)', fs.readdirSync('S:\\packs\\vista').map((x) => [x, fs.statSync('S:\\packs\\vista\\' + x).size, fs.existsSync(real + x) ? fs.statSync(real + x).size : null]).filter(([, a, c]) => a !== c));
  fact('left behind while full', left);
  execSync(`cmd /c rmdir "${DATA}\\packs"`); fs.renameSync(DATA + '\\packs-real', DATA + '\\packs');
});

await step('10 closing and killing in the middle of an apply', async () => {
  await restoreNth('oldest');
  fs.rmSync(DATA + '\\packs\\win7', { recursive: true, force: true });
  const before = currents(exportReg()), n = backups().length;
  await p.locator('[role=tab]').first().click();
  await p.locator('[role=button][aria-label^="Windows 7,"]').first().click(); await p.waitForTimeout(300);
  await p.locator('[role=button][aria-label^="Windows 7,"]').first().getByRole('button', { name: 'Apply' }).click();
  await p.locator('dialog[open]').getByRole('button', { name: 'Apply pack' }).click();
  await sleep(500); app.kill(); await sleep(2000);
  fact('killed while downloading: registry changed / new backups', [diff(before, currents(exportReg())).length, backups().length - n]);
  const d = DATA + '\\packs\\win7'; fact('files so far', fs.existsSync(d) ? fs.readdirSync(d).length : 0);
  await launch(); await closeTour();
  // Now the write itself: fire it and kill at once, several times.
  const seen = [];
  for (let i = 0; i < 6; i++) {
    const all = Object.keys(before).filter((k) => k.startsWith('.Default\\')).map((k) => ({ app: '.Default', event: k.slice(9), action: 'pack', wav_path: 'C:\\Windows\\Media\\chimes.wav' }));
    const nb = backups().length;
    p.evaluate((a) => { void window.__TAURI_INTERNALS__.invoke('apply_sound_pack', a); }, { entries: all, createBackup: true, backupLabel: 'kill', packName: 'k', createdAt: new Date().toISOString() }).catch(() => {});
    await sleep(3 + i * 4); execSync(`taskkill /F /PID ${app.pid}`, { stdio: 'ignore' }); await sleep(1500);
    seen.push([Object.values(currents(exportReg())).filter((v) => v.includes('chimes.wav')).length, all.length, backups().length - nb]);
    await launch(); await closeTour(); await restoreNth('oldest');
  }
  fact('killed while writing: [events written, of, backups saved]', seen);
});

await step('11 without internet', async () => {
  await p.route('**/catalog.json', (r) => r.abort());
  await p.reload(); await p.waitForTimeout(3000); await shot('offline');
  fact('library says', (await p.locator('#panel-library').innerText()).replace(/\n+/g, ' | ').slice(0, 300));
  fact('own pack visible', await p.getByText('Meu pacote').count());
  await p.unroute('**/catalog.json'); await p.reload(); await p.waitForTimeout(3000);
});

await step('12 keyboard and screen reader', async () => {
  const card = p.locator('[role=button][aria-label^="Windows XP,"]').first();
  await card.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  fact('Enter on the card selects it', await card.getAttribute('aria-pressed'));
  await card.getByRole('button', { name: 'Apply' }).focus();
  await p.keyboard.press('Enter'); await p.waitForTimeout(800);
  fact('Enter on its Apply button opens the dialog', await p.locator('dialog[open]').count());
  if (await p.locator('dialog[open]').count()) await p.keyboard.press('Escape');
  await card.getByRole('button', { name: 'Apply' }).focus();
  await p.keyboard.press('Space'); await p.waitForTimeout(800);
  fact('Space on its Apply button opens the dialog', await p.locator('dialog[open]').count());
  if (await p.locator('dialog[open]').count()) await p.keyboard.press('Escape');
  await card.getByRole('button', { name: 'Apply' }).click(); await p.waitForTimeout(500);
  fact('ids repeated in the page', await p.evaluate(() => { const m = {}; document.querySelectorAll('[id]').forEach((e) => { m[e.id] = (m[e.id] ?? 0) + 1; }); return Object.entries(m).filter(([, n]) => n > 1); }));
  fact('dialog name a screen reader gets', await p.evaluate(() => { const d = document.querySelector('dialog[open]'); return [document.getElementById(d.getAttribute('aria-labelledby'))?.innerText, d.querySelector('h2')?.innerText]; }));
  await p.keyboard.press('Escape');
  fact('controls with no name', await p.evaluate(() => [...document.querySelectorAll('button,a,input,[role=button]')].filter((e) => !(e.getAttribute('aria-label') || e.innerText?.trim() || e.labels?.length || e.title)).map((e) => e.outerHTML.slice(0, 120))));
  fact('buttons inside buttons', await p.evaluate(() => document.querySelectorAll('[role=button] button').length));
});

await step('13 links that leave the app', async () => {
  await p.getByRole('tab', { name: 'Settings' }).click(); await p.waitForTimeout(500); await shot('settings');
  const win = () => ps('Get-Process | Where-Object MainWindowTitle | ForEach-Object { "$($_.ProcessName): $($_.MainWindowTitle)" }').split(/\r?\n/);
  const w0 = win(), pages = b.contexts().flatMap((c) => c.pages()).length;
  await p.getByRole('button', { name: 'Donate' }).click(); await sleep(4000);
  fact('new windows', win().filter((x) => !w0.includes(x)));
  fact('new pages inside the app', b.contexts().flatMap((c) => c.pages()).length - pages);
});
await step('14 real pictures of the app', async () => {
  const s = await p.context().newCDPSession(p);
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 2, mobile: false });
  for (const lang of ['en', 'pt']) for (const theme of ['light', 'dark']) {
    await p.evaluate(([l, t]) => { for (const k of Object.keys(localStorage)) console.log(k); localStorage.setItem('sounddeck.lang', l); localStorage.setItem('sounddeck.theme', t); localStorage.removeItem('sounddeck.customPacks'); }, [lang, theme]);
    await p.reload(); await p.waitForTimeout(4500);
    fact('storage keys', await p.evaluate(() => Object.keys(localStorage)));
    await p.locator('[role=button][aria-pressed]').nth(2).click(); await p.waitForTimeout(1500);
    await shot(`app-${lang}-${theme}`);
  }
});

await step('15 uninstall with a pack applied, silent', async () => {
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('sounddeck.lastSeenVersion', '0.5.0'); }); await p.reload(); await p.waitForTimeout(3500);
  await applyPack('Windows XP'); await quit();
  const packs = () => Object.values(currents(exportReg())).filter((v) => v.includes('com.sounddeck.app')).length;
  fact('events using Chimer files before', packs());
  execFileSync(LOCAL + '\\Chimer\\uninstall.exe', ['/S']); await sleep(6000);
  fact('program left', fs.existsSync(APP));
  fact('events still using Chimer files after uninstall', packs());
  fact('data left behind', fs.existsSync(DATA) ? ps(`"{0} files, {1:N1} MB" -f (Get-ChildItem '${DATA}' -Recurse -File).Count, ((Get-ChildItem '${DATA}' -Recurse -File | Measure-Object Length -Sum).Sum/1MB)`) : 'none');
});

await step('16 uninstall ticking "delete the application data"', async () => {
  execFileSync(REL + 'Chimer_0.5.0_x64-setup.exe', ['/S']); await sleep(1500);
  await launch(); await closeTour(); await applyPack('Windows 98'); await quit();
  const u = LOCAL + '\\Chimer\\uninstall.exe';
  const out = ps(`
    Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Windows.Forms, System.Drawing
    Start-Process '${u}'; Start-Sleep 5
    $root = [Windows.Automation.AutomationElement]::RootElement
    $any = [Windows.Automation.Condition]::TrueCondition
    $w = $root.FindAll('Children', $any) | Where-Object { $_.Current.Name -match 'Chimer' -and $_.Current.Name -match 'ninstall' } | Select-Object -First 1
    "window: $($w.Current.Name)"
    $all = $w.FindAll('Descendants', $any); $all | ForEach-Object { "  [$($_.Current.ControlType.ProgrammaticName)] $($_.Current.Name)" }
    $c = $all | Where-Object { $_.Current.Name -match 'application data|app data' } | Select-Object -First 1
    $h = [IntPtr]$c.Current.NativeWindowHandle
    Add-Type -Namespace U -Name W -MemberDefinition '[DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, IntPtr l);'
    [U.W]::SendMessage($h, 0xF5, 0, 0) | Out-Null
    $bmp = New-Object Drawing.Bitmap 1024, 768; [Drawing.Graphics]::FromImage($bmp).CopyFromScreen(0, 0, 0, 0, $bmp.Size); $bmp.Save('${SHOTS}\\uninstall.png')
    $b = $all | Where-Object { $_.Current.Name -match '^&?Uninstall$' } | Select-Object -First 1
    [U.W]::SendMessage([IntPtr]$b.Current.NativeWindowHandle, 0xF5, 0, 0) | Out-Null
    Start-Sleep 8`);
  console.log(out);
  fact('program left / data left', [fs.existsSync(APP), fs.existsSync(DATA)]);
  fact('events pointing to a file that no longer exists', pointsNowhere());
  fact('way back (backups)', backups().length);
  fact('differences to the sounds the person had', diff(currents(original), currents(exportReg())).length);
  try { execSync('taskkill /F /IM uninstall.exe /IM Un_A.exe /T', { stdio: 'ignore' }); } catch { /* already closed */ }
});
process.exit(0);
