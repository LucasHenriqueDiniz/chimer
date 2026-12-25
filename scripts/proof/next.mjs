// The same questions asked of the published 0.5.0, asked of the build with the fixes.
// Every line ends in ok or BAD, and the process fails if any is BAD.
import { createRequire } from 'node:module';
import { spawn, execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const T = process.env.RUNNER_TEMP, SHOTS = T + '\\shots', REL = T + '\\rel\\';
const { chromium } = createRequire(T + '\\pw\\')('playwright-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (t) => console.log('\n=== ' + t);
const fact = (k, v) => console.log(`  ${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
let bad = 0;
const want = (k, ok, v = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok ' : 'BAD'} ${k}${v === '' ? '' : ': ' + (typeof v === 'string' ? v : JSON.stringify(v))}`); };
const ps = (s) => execFileSync('pwsh', ['-NoProfile', '-Command', s], { encoding: 'utf8', maxBuffer: 1e8 }).trim();
const find = (dir, re) => { for (const e of fs.readdirSync(dir, { recursive: true })) if (re.test(e)) return path.join(dir, e); throw new Error('no ' + re); };
const NEW_EXE = find(T + '\\new', /setup\.exe$/), NEW_MSI = find(T + '\\new', /\.msi$/);
const DATA = process.env.APPDATA + '\\com.sounddeck.app', LOCAL = process.env.LOCALAPPDATA;
const APP = LOCAL + '\\Chimer\\chimer.exe', UNINST = LOCAL + '\\Chimer\\uninstall.exe';
const KEY = 'HKCU\\AppEvents\\Schemes\\Apps';
fs.mkdirSync(SHOTS, { recursive: true });
for (const h of ['HKCU', 'HKLM']) execFileSync('reg', ['add', h + '\\Software\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments', '/v', 'chimer.exe', '/t', 'REG_SZ', '/d', '--remote-debugging-port=9222', '/f'], { stdio: 'ignore' });

function currents() {
  const f = T + '\\x.reg';
  execFileSync('reg', ['export', 'HKCU\\AppEvents', f, '/y'], { stdio: 'ignore' });
  const out = {}; let key = null;
  for (const line of fs.readFileSync(f, 'utf16le').replace(/\\\r?\n\s*/g, '').split(/\r?\n/)) {
    const k = line.match(/^\[(.*)\]$/);
    if (k) { key = /\\\.current$/i.test(k[1]) ? k[1].split('\\Apps\\')[1].slice(0, -9) : null; if (key) out[key] = '(none)'; continue; }
    const v = line.match(/^@=(.*)$/);
    if (v && key) out[key] = v[1] === 'hex(2):' || v[1] === 'hex(2):00,00' ? '""' : v[1];
  }
  return out;
}
const diff = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => (a[k] ?? '(none)') !== (b[k] ?? '(none)')).map((k) => `${k}: ${a[k]} -> ${b[k]}`);
const using = () => Object.values(currents()).filter((v) => /sounddeck/.test(v) || /73,00,6f,00,75,00,6e,00,64,00,64,00,65,00,63,00,6b/.test(v)).length;
const setCur = (ev, val, type = 'REG_SZ') => execFileSync('reg', ['add', `${KEY}\\${ev}\\.Current`, '/ve', '/t', type, '/d', val, '/f'], { stdio: 'ignore' });
const backups = () => fs.existsSync(DATA + '\\backups') ? fs.readdirSync(DATA + '\\backups').filter((x) => x.endsWith('.json')).length : 0;
let app, b, p; const complaints = [];
async function connect() {
  for (let i = 0; i < 100; i++) {
    try {
      b = await chromium.connectOverCDP('http://127.0.0.1:9222'); p = b.contexts().flatMap((c) => c.pages())[0];
      if (p) { p.on('console', (m) => { if (/Content Security Policy|not allowed/i.test(m.text())) complaints.push(m.text().slice(0, 200)); }); await p.waitForTimeout(3500); return; }
      await b.close();
    } catch { /* not up */ }
    await sleep(500);
  }
  throw new Error('no webview');
}
const launch = async (exe = APP) => { app = spawn(exe, [], { stdio: 'ignore' }); await connect(); await closeTour(); };
const quit = async () => { try { await p.locator('header button').last().click({ timeout: 3000 }); } catch { /* gone */ } await sleep(2500); try { execSync('taskkill /F /IM chimer.exe', { stdio: 'ignore' }); } catch { /* gone */ } await sleep(1500); };
async function closeTour() { const d = p.locator('dialog[open]'); if (await d.count()) { await d.getByRole('button', { name: /Skip|Close|Done/ }).first().click().catch(() => {}); await sleep(400); } }
const shot = (n) => p.screenshot({ path: `${SHOTS}\\${n}.png` });
const card = (name) => p.locator(`[aria-label^="${name},"]`).first();
async function applyPack(name) {
  await p.getByRole('tab', { name: 'Library' }).click();
  await card(name).click(); await p.waitForTimeout(400);
  await card(name).getByRole('button', { name: /^Apply/ }).click();
  const d = p.locator('dialog[open]');
  await d.getByRole('button', { name: 'Apply pack' }).click();
  await d.getByRole('button', { name: /^(Done|Close)$/ }).waitFor({ timeout: 90000 });
  const text = (await d.innerText()).replace(/\n+/g, ' | ');
  await d.getByRole('button', { name: /^(Done|Close)$/ }).click(); await p.waitForTimeout(400);
  return text;
}
async function restore(button) {
  await p.getByRole('tab', { name: 'Backups' }).click(); await p.waitForTimeout(900);
  await p.locator('#panel-backups').getByRole('button', { name: button }).first().click();
  await p.locator('dialog[open]').getByRole('button', { name: 'Restore' }).click(); await p.waitForTimeout(1800);
}
const run = (exe, args) => execFileSync(exe, args);
async function silentUninstall() { run(UNINST, ['/S']); for (let i = 0; i < 40 && fs.existsSync(APP); i++) await sleep(500); await sleep(1500); }
const ONLY = (process.env.ONLY ?? '').split(',').filter(Boolean);
async function step(name, fn) { if (ONLY.length && !ONLY.includes(name.split(' ')[0])) return; say(name); try { await fn(); } catch (e) { bad++; console.log('  BAD step stopped: ' + String(e).slice(0, 700)); try { await shot('failed-' + name.slice(0, 2)); } catch { /* no window */ } } }

const mine = T + '\\Meus sons é ção 日本\\olá.wav';
let original;
await step('1 own sounds, 0.4.0 with a pack, update, two more packs', async () => {
  fs.mkdirSync(path.dirname(mine), { recursive: true }); fs.copyFileSync('C:\\Windows\\Media\\Windows Ding.wav', mine);
  setCur('.Default\\SystemAsterisk', mine);
  setCur('.Default\\SystemHand', '%SystemRoot%\\Media\\chord.wav', 'REG_EXPAND_SZ');
  setCur('.Default\\SystemQuestion', '');
  execFileSync('reg', ['delete', `${KEY}\\.Default\\MenuCommand\\.Current`, '/ve', '/f'], { stdio: 'ignore' });
  original = currents();
  run(REL + 'Chimer_0.4.0_x64-setup.exe', ['/S']); await sleep(1500);
  await launch(); fact('0.4.0', await applyPack('Windows XP')); await quit();
  run(NEW_EXE, ['/S']); await sleep(1500);
  want('the pack is still applied after updating', using() > 0, using());
  want('probe.exe is gone after updating', !fs.existsSync(LOCAL + '\\Chimer\\probe.exe'), fs.readdirSync(LOCAL + '\\Chimer'));
  await launch(); fact('new', await applyPack('Windows 98')); await applyPack('Windows Vista');
  await p.getByRole('tab', { name: 'Backups' }).click(); await p.waitForTimeout(900); await shot('backups');
  fact('list', (await p.locator('#panel-backups').innerText()).replace(/\n+/g, ' | '));
});
await step('2 bring the own sounds back', async () => {
  const n = backups(); await restore('Bring them back'); await shot('restored');
  want('everything as it was', diff(original, currents()).length === 0, diff(original, currents()));
  want('what was replaced is saved', backups() === n + 1, [n, backups()]);
  await p.getByRole('tab', { name: 'Library' }).click(); await p.waitForTimeout(500);
  await card('Windows Vista').click(); await p.waitForTimeout(600);
  const label = await card('Windows Vista').getAttribute('aria-label');
  want('the library stops calling it applied', !/applied/.test(label), label);
  want('it can be applied again', await p.getByRole('button', { name: 'Apply pack' }).first().isEnabled());
});
await step('3 a sound chosen by hand survives a restore', async () => {
  await applyPack('Windows Vista'); setCur('.Default\\DeviceConnect', mine);
  await restore('Bring them back');
  await p.locator('#panel-backups').getByRole('button', { name: 'Restore' }).first().click();
  await p.locator('dialog[open]').getByRole('button', { name: 'Restore' }).click(); await p.waitForTimeout(1800);
  want('undoing the restore brings it back', currents()['.Default\\DeviceConnect']?.includes('olá.wav'), currents()['.Default\\DeviceConnect']);
  await restore('Bring them back');
});
await step('4 changing the scheme outside the app is noticed', async () => {
  await applyPack('Windows 98');
  for (const [k, v] of Object.entries(currents())) if (/sounddeck/.test(v)) setCur(k, '');
  await p.evaluate(() => window.dispatchEvent(new Event('focus'))); await p.waitForTimeout(1200);
  const label = await card('Windows 98').getAttribute('aria-label'); want('no longer called applied', !/applied/.test(label), label);
  await restore('Bring them back');
});
await step('5 files', async () => {
  const mk = (n, c) => { const f = T + '\\' + n; fs.writeFileSync(f, c); return f; };
  const imp = (f) => p.evaluate((x) => window.__TAURI_INTERNALS__.invoke('import_sound', { path: x }).catch((e) => e), f);
  const big = T + '\\enorme.wav'; execSync(`fsutil file createnew "${big}" 2147483648`, { stdio: 'ignore' });
  for (const [f, code] of [[mk('texto.wav', 'this is not audio'), 'not-wav'], [mk('vazio.wav', ''), 'not-wav'], [big, 'too-big'], [T + '\\nada.wav', 'file-missing']]) { const r = await imp(f); want(path.basename(f), r.code === code, r); }
  await p.evaluate((f) => localStorage.setItem('sounddeck.customPacks', JSON.stringify([{ id: 'custom-meu', name: 'Meu pacote', author: 'You', origin: 'custom', description: 'x', cover: { gradientFrom: '#a33', gradientTo: '#300', glyph: 'MP' }, assignments: [{ eventId: { app: '.Default', event: 'SystemHand' }, state: 'pack', fileName: 'olá.wav', filePath: f }] }])), mine);
  await p.reload(); await p.waitForTimeout(3500);
  fact('own pack', await applyPack('Meu pacote'));
  want('own pack is called applied', /applied/.test(await card('Meu pacote').getAttribute('aria-label')));
  const cur = currents()['.Default\\SystemHand']; want('Windows plays the copy', /packs\\\\custom/.test(cur), cur);
  fs.renameSync(mine, mine + '.moved');
  fact('applied again after moving the file', await applyPack('Meu pacote'));
  want('the sound still exists', fs.existsSync(JSON.parse(currents()['.Default\\SystemHand'])));
  fs.renameSync(mine + '.moved', mine);
  await p.route('**/catalog.json', (r) => r.abort()); await p.reload(); await p.waitForTimeout(3500); await shot('offline');
  want('offline: own pack and catalog visible', await card('Meu pacote').count() === 1 && await card('Windows XP').count() === 1);
  await p.unroute('**/catalog.json'); await p.reload(); await p.waitForTimeout(3000);
  await restore('Bring them back');
});
await step('6 keyboard, screen reader, links, blocked content', async () => {
  await p.getByRole('tab', { name: 'Library' }).click(); await p.waitForTimeout(300);
  await card('Windows XP').getByRole('button', { name: /^Select/ }).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  await p.keyboard.press('Enter'); await p.waitForTimeout(700);
  want('Enter twice on the card button opens the dialog', await p.locator('dialog[open]').count() === 1);
  const name = await p.evaluate(() => { const d = document.querySelector('dialog[open]'); return [document.getElementById(d.getAttribute('aria-labelledby'))?.innerText, d.querySelector('h2')?.innerText]; });
  want('announced with its own title', name[0] === name[1], name); await shot('dialog');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.getByRole('tab', { name: 'Settings' }).click(); await p.waitForTimeout(400); await shot('settings');
  const dup = await p.evaluate(() => { const m = {}; document.querySelectorAll('[id]').forEach((e) => { m[e.id] = (m[e.id] ?? 0) + 1; }); return Object.entries(m).filter(([, n]) => n > 1); });
  want('no repeated ids', dup.length === 0, dup);
  const edge = () => Number(ps('(Get-Process msedge -EA SilentlyContinue).Count')); const e0 = edge();
  await p.getByRole('link', { name: 'Donate' }).click(); await sleep(6000);
  want('Donate opens the browser', edge() > e0, [e0, edge()]);
  try { execSync('taskkill /F /IM msedge.exe', { stdio: 'ignore' }); } catch { /* none */ }
  await p.getByRole('tab', { name: 'Library' }).click();
  await card('Windows 7').getByRole('button', { name: /Windows 7$/ }).first().click(); await p.waitForTimeout(1500);
  want('covers load', await p.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0).length) === 0);
  want('nothing the app needs is blocked', complaints.length === 0, complaints.slice(0, 4));
});
await step('7 silent uninstall with a pack applied', async () => {
  await applyPack('Windows XP'); await quit(); want('applied', using() > 0, using());
  await silentUninstall();
  want('program gone', !fs.existsSync(APP));
  want('own sounds are back', diff(original, currents()).length === 0, diff(original, currents()));
});
const ui = (tick, answer, shotName) => ps(`
  Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Drawing
  Add-Type -Namespace U -Name W -MemberDefinition '[DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, IntPtr l); [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, int m, IntPtr w, IntPtr l);'
  function Top { [Windows.Automation.AutomationElement]::RootElement.FindAll('Children', [Windows.Automation.Condition]::TrueCondition) | Where-Object { $_.Current.Name -match 'Chimer' } }
  function Click($e) { [U.W]::PostMessage([IntPtr]$e.Current.NativeWindowHandle, 0xF5, 0, 0) | Out-Null }
  Start-Process '${UNINST}'; Start-Sleep 5
  $all = Top | ForEach-Object { $_.FindAll('Descendants', [Windows.Automation.Condition]::TrueCondition) }
  if (${tick ? '$true' : '$false'}) { Click ($all | Where-Object { $_.Current.Name -match 'application data' } | Select-Object -First 1); Start-Sleep 1 }
  Click ($all | Where-Object { $_.Current.Name -match '^&?Uninstall$' } | Select-Object -First 1); Start-Sleep 4
  $bmp = New-Object Drawing.Bitmap 1024, 768; [Drawing.Graphics]::FromImage($bmp).CopyFromScreen(0, 0, 0, 0, $bmp.Size); $bmp.Save('${SHOTS}\\${shotName}.png')
  $q = Top | ForEach-Object { $_.FindAll('Descendants', [Windows.Automation.Condition]::TrueCondition) } | Where-Object { $_.Current.Name -match '^&?${answer}$' } | Select-Object -First 1
  "question shown: $($null -ne $q)"
  if ($q) { Click $q }
  Start-Sleep 7`);
const killUn = async () => { try { execSync('taskkill /F /IM Un_A.exe /IM uninstall.exe', { stdio: 'ignore' }); } catch { /* closed */ } await sleep(1000); };
await step('8 uninstall, "delete the application data"', async () => {
  run(NEW_EXE, ['/S']); await sleep(1500); await launch(); await applyPack('Windows 98'); await quit();
  const out = ui(true, 'Yes', 'uninstall-delete'); want('no question', /False/.test(out), out); await killUn();
  want('program and data gone', !fs.existsSync(APP) && !fs.existsSync(DATA), [fs.existsSync(APP), fs.existsSync(DATA)]);
  want('own sounds are back', diff(original, currents()).length === 0, diff(original, currents()));
});
await step('9 uninstall, asked, Yes / No', async () => {
  run(NEW_EXE, ['/S']); await sleep(1500); await launch();
  const l7 = await card('Windows 7').getAttribute('aria-label'); want('a fresh install does not claim Windows 7 is applied', !/applied/.test(l7), l7);
  await applyPack('Windows 98'); await quit();
  let out = ui(false, 'No', 'uninstall-question'); want('asked', /True/.test(out), out); await killUn();
  want('No keeps the pack', using() > 0 && !fs.existsSync(APP), using());
  run(NEW_EXE, ['/S']); await sleep(1500);
  out = ui(false, 'Yes', 'uninstall-question-2'); want('asked', /True/.test(out), out); await killUn();
  want('Yes brings the own sounds back', diff(original, currents()).length === 0, diff(original, currents()));
});
await step('10 MSI: update keeps the pack, uninstall gives the sounds back', async () => {
  const msi = (a) => ps(`(Start-Process msiexec -ArgumentList '${a} /qn /l*v ${T}\\msi.log' -Wait -PassThru).ExitCode`);
  fact('0.5.0', msi(`/i "${REL}Chimer_0.5.0_x64_en-US.msi"`));
  const PF = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], LOCAL].map((d) => d + '\\Chimer\\chimer.exe').find((x) => fs.existsSync(x));
  fact('installed in', PF ?? fs.readFileSync(T + '\\msi.log', 'utf16le').split('\n').filter((l) => /INSTALLDIR|error|1603|1925/i.test(l)).slice(0, 20).join('\n'));
  await launch(PF); await applyPack('Windows 98'); await quit(); const n = using();
  fact('new', msi(`/i "${NEW_MSI}"`)); want('still applied after updating', using() === n, [n, using()]);
  fact('uninstall', msi(`/x "${NEW_MSI}"`)); want('program gone', !fs.existsSync(PF));
  want('own sounds are back', diff(original, currents()).length === 0, diff(original, currents()));
  if (using()) console.log(fs.readFileSync(T + '\\msi.log', 'utf16le').split('\n').filter((l) => /PutBackSounds/i.test(l)).slice(0, 12).join('\n'));
});
await step('11 standard user, folder with accents', async () => {
  console.log(ps(`
    $pw = ConvertTo-SecureString ([guid]::NewGuid().ToString() + 'Aa1!') -AsPlainText -Force
    New-LocalUser 'Zé Ação' -Password $pw | Out-Null; Add-LocalGroupMember -Group 'Users' -Member 'Zé Ação' -EA SilentlyContinue
    $c = [pscredential]::new('Zé Ação', $pw); $dir = 'C:\\pub'; New-Item -ItemType Directory -Force $dir | Out-Null; Copy-Item '${NEW_EXE}' "$dir\\setup.exe"
    $p = Start-Process "$dir\\setup.exe" '/S' -Credential $c -LoadUserProfile -UseNewEnvironment -WorkingDirectory $dir -PassThru; $p.WaitForExit(90000) | Out-Null; "  setup exit: $($p.ExitCode)"; Start-Sleep 3
    $h = (Get-ChildItem C:\\Users | Where-Object Name -match 'Zé').FullName; $exe = "$h\\AppData\\Local\\Chimer\\chimer.exe"; "  installed in $h : $(Test-Path $exe)"
    $p = Start-Process $exe -Credential $c -LoadUserProfile -UseNewEnvironment -WorkingDirectory $dir -PassThru; Start-Sleep 8; "  running: $(-not $p.HasExited)"`));
  await connect(); await closeTour();
  const inUse = () => p.evaluate(() => window.__TAURI_INTERNALS__.invoke('scan_events').then((e) => e.filter((x) => (x.current_sound ?? '').includes('sounddeck')).map((x) => x.current_sound)));
  fact('dialog', await applyPack('Windows XP'));
  const u = await inUse(); want('applied, in the accented folder', u.length > 0 && u[0].includes('Zé Ação'), u[0]);
  await restore('Bring them back'); want('restored', (await inUse()).length === 0);
});

await step('12 new version notice', async () => {
  try { execSync('taskkill /F /IM chimer.exe', { stdio: 'ignore' }); } catch { /* none */ } await sleep(1500);
  if (!fs.existsSync(APP)) { run(NEW_EXE, ['/S']); await sleep(1500); }
  await launch(); let asked = 0, answer = null; const errors = []; p.on('pageerror', (e) => errors.push(String(e)));
  await p.route('https://api.github.com/**', (r) => { asked++; return answer === 'offline' ? r.abort('internetdisconnected') : r.fulfill({ status: answer.status ?? 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: typeof answer.body === 'string' ? answer.body : JSON.stringify(answer.body) }); });
  const rel = (tag_name, more = {}) => ({ tag_name, html_url: 'https://github.com/LucasHenriqueDiniz/chimer/releases/tag/' + tag_name, body: 'First change.\nSecond change.', draft: false, prerelease: false, ...more });
  const notice = p.locator('section[aria-label="New version"]');
  const open = async (a, keep = false) => { answer = a; asked = 0; if (!keep) await p.evaluate(() => { for (const k of ['releaseCheck', 'updateNoticeClosed', 'updateCheck']) localStorage.removeItem('sounddeck.' + k); }); await p.reload(); await p.waitForTimeout(2200); return notice.count(); };
  const now = (await p.evaluate(() => window.__TAURI_INTERNALS__.invoke('plugin:app|version').catch(() => null))) ?? '0.5.0'; fact('running', now);
  for (const [name, a] of [['same version', { body: [rel('v' + now)] }], ['older', { body: [rel('v0.1.0')] }], ['draft', { body: [rel('v9.9.9', { draft: true })] }], ['pre-release', { body: [rel('v9.9.9', { prerelease: true })] }], ['broken answer', { body: '<html>' }], ['refused', { status: 403, body: { message: 'rate limit' } }], ['no network', 'offline']]) want(`${name}: nothing shown`, (await open(a)) === 0 && asked === 1 && (await p.locator('[aria-label^="Windows XP,"]').count()) === 1, { asked });
  want('no network is asked again next time', (await open({ body: [rel('v9.9.9')] }, true)) === 1 && asked === 1, asked);
  want('newer: shown', (await open({ body: [rel('v0.2.0'), rel('v9.9.9')] })) === 1); await notice.locator('summary').click(); await shot('update-notice'); fact('text', (await notice.innerText()).replace(/\n+/g, ' | '));
  fact('goes to', await notice.getByRole('link').getAttribute('href'));
  const edge = () => Number(ps('(Get-Process msedge -EA SilentlyContinue).Count')); const e0 = edge(); await notice.getByRole('link').click(); await sleep(6000); want('the button opens the browser', edge() > e0, [e0, edge()]); try { execSync('taskkill /F /IM msedge.exe', { stdio: 'ignore' }); } catch { /* none */ }
  want('second launch the same day does not ask', (await open({ body: [] }, true)) === 1 && asked === 0, asked);
  await notice.getByRole('button', { name: 'Close this notice' }).click(); want('closed', (await notice.count()) === 0); want('a small icon stays', (await p.locator('header a[aria-label^="Chimer 9.9.9 is out"]').count()) === 1);
  want('stays closed', (await open({ body: [] }, true)) === 0);
  await p.evaluate(() => localStorage.setItem('sounddeck.releaseCheck', JSON.stringify({ ...JSON.parse(localStorage.getItem('sounddeck.releaseCheck')), fetchedAt: Date.now() - 25 * 3600e3 })));
  want('the next day a newer one is shown again', (await open({ body: [rel('v10.0.0')] }, true)) === 1 && asked === 1, asked);
  await p.getByRole('tab', { name: 'Settings' }).click(); await p.getByRole('tab', { name: 'Off', exact: true }).click(); await p.waitForTimeout(400); await shot('update-settings'); want('turning it off hides it', (await notice.count()) === 0);
  await p.evaluate(() => localStorage.removeItem('sounddeck.releaseCheck')); want('off: GitHub is not asked', (await open({ body: [rel('v10.0.0')] }, true)) === 0 && asked === 0, asked);
  want('no errors', errors.length === 0, errors); await p.unroute('https://api.github.com/**');
});
await step('13 sounds Windows no longer plays', async () => {
  await p.getByRole('tab', { name: 'Library' }).click(); await card('Windows XP').click(); await p.waitForTimeout(500); const side = await p.getByText('Windows 10 and 11 no longer play a sound for this.').count(); want('said in the pack', side >= 1, side); await shot('unheard-pack');
  await card('Windows XP').getByRole('button', { name: /^Apply/ }).click(); await p.waitForTimeout(500); const d = p.locator('dialog[open]'); await shot('unheard-dialog'); const text = await d.innerText(); want('said before applying', /won't hear these on Windows 10 or 11: .*Windows logon/.test(text), text.split('\n').filter((l) => /hear/.test(l))); await d.getByRole('button', { name: 'Cancel' }).click(); await quit();
});
console.log(`\n${bad ? bad + ' BAD' : 'ALL OK'}`);
process.exit(bad ? 1 : 0);
