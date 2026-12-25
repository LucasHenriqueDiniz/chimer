// Second pass: a standard user whose folder has accents, the MSI, links, and clean pictures.
import { createRequire } from 'node:module';
import { spawn, execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
const T = process.env.RUNNER_TEMP, SHOTS = T + '\\shots', REL = T + '\\rel\\';
const { chromium } = createRequire(T + '\\pw\\')('playwright-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (t) => console.log('\n=== ' + t);
const fact = (k, v) => console.log(`  ${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
const ps = (s) => execFileSync('pwsh', ['-NoProfile', '-Command', s], { encoding: 'utf8', maxBuffer: 1e8 }).trim();
fs.mkdirSync(SHOTS, { recursive: true });
for (const h of ['HKCU', 'HKLM']) execFileSync('reg', ['add', h + '\\Software\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments', '/v', 'chimer.exe', '/t', 'REG_SZ', '/d', '--remote-debugging-port=9222', '/f'], { stdio: 'ignore' });
let b, p;
async function connect() {
  for (let i = 0; i < 100; i++) {
    try { b = await chromium.connectOverCDP('http://127.0.0.1:9222'); p = b.contexts().flatMap((c) => c.pages())[0]; if (p) { await p.waitForTimeout(3000); return; } await b.close(); } catch { /* not up */ }
    await sleep(500);
  }
  throw new Error('no webview');
}
async function closeTour() { const d = p.locator('dialog[open]'); if (await d.count()) { await d.getByRole('button', { name: /Skip|Close|Done/ }).first().click().catch(() => {}); await sleep(400); } }
async function applyPack(name) {
  const card = p.locator(`[role=button][aria-label^="${name},"]`).first();
  await card.click(); await p.waitForTimeout(400);
  await card.getByRole('button', { name: 'Apply' }).click();
  const d = p.locator('dialog[open]');
  await d.getByRole('button', { name: 'Apply pack' }).click();
  await d.getByRole('button', { name: /^(Done|Close)$/ }).waitFor({ timeout: 90000 });
  const text = (await d.innerText()).replace(/\n+/g, ' | ');
  await d.getByRole('button', { name: /^(Done|Close)$/ }).click();
  return text;
}
async function step(name, fn) { say(name); try { await fn(); } catch (e) { console.log('  STEP FAILED: ' + String(e).slice(0, 900)); } }

await step('A which catalogued events Windows itself hides from its Sound panel', async () => {
  console.log(ps(`Get-ChildItem HKCU:\\AppEvents\\EventLabels | Where-Object { $_.GetValue('ExcludeFromCPL') -eq 1 } | ForEach-Object { "  hidden: $($_.PSChildName)" }`));
  fact('startup sound switch', ps(`(Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Authentication\\LogonUI\\BootAnimation' -EA SilentlyContinue | Out-String)`));
});

await step('B standard user, no administrator rights, folder with accents', async () => {
  const out = ps(`
    $pw = ConvertTo-SecureString ([guid]::NewGuid().ToString() + 'Aa1!') -AsPlainText -Force
    New-LocalUser 'Zé Ação' -Password $pw | Out-Null
    Add-LocalGroupMember -Group 'Users' -Member 'Zé Ação' -EA SilentlyContinue
    $c = [pscredential]::new('Zé Ação', $pw)
    $dir = 'C:\\pub'; New-Item -ItemType Directory -Force $dir | Out-Null; Copy-Item '${REL}Chimer_0.5.0_x64-setup.exe' $dir
    $p = Start-Process "$dir\\Chimer_0.5.0_x64-setup.exe" '/S' -Credential $c -LoadUserProfile -WorkingDirectory $dir -PassThru; $p.WaitForExit(60000) | Out-Null
    Start-Sleep 3
    $home2 = (Get-ChildItem C:\\Users | Where-Object Name -match 'Ação|Zé').FullName; "  home: $home2"
    $exe = "$home2\\AppData\\Local\\Chimer\\chimer.exe"; "  installed: $(Test-Path $exe)"
    "  is administrator: $((Get-LocalGroupMember Administrators).Name -match 'Zé')"
    $p = Start-Process $exe -Credential $c -LoadUserProfile -WorkingDirectory $dir -PassThru; Start-Sleep 8
    "  running: $(-not $p.HasExited)"`);
  console.log(out);
  await connect(); await closeTour();
  fact('settings check', await p.evaluate(() => window.__TAURI_INTERNALS__.invoke('scan_events').then((e) => e.length + ' events')));
  fact('dialog', await applyPack('Windows XP'));
  fact('what Windows has now', await p.evaluate(() => window.__TAURI_INTERNALS__.invoke('scan_events').then((e) => e.filter((x) => (x.current_sound ?? '').includes('sounddeck')).slice(0, 2).map((x) => x.current_sound))));
  fact('file exists', ps(`(Get-ChildItem 'C:\\Users' -Directory | Where-Object Name -match 'Zé' | ForEach-Object { (Get-ChildItem "$($_.FullName)\\AppData\\Roaming\\com.sounddeck.app\\packs" -Recurse -File).Count })`));
  await p.getByRole('tab', { name: 'Backups' }).click(); await p.waitForTimeout(800);
  await p.locator('#panel-backups').getByRole('button', { name: 'Restore' }).first().click();
  await p.locator('dialog[open]').getByRole('button', { name: 'Restore' }).click(); await p.waitForTimeout(1500);
  fact('after restoring, events using Chimer files', await p.evaluate(() => window.__TAURI_INTERNALS__.invoke('scan_events').then((e) => e.filter((x) => (x.current_sound ?? '').includes('sounddeck')).length)));
  try { execSync('taskkill /F /IM chimer.exe', { stdio: 'ignore' }); } catch { /* gone */ }
  await sleep(2500);
});

await step('C the MSI', async () => {
  ps(`Start-Process msiexec -ArgumentList '/i "${REL}Chimer_0.5.0_x64_en-US.msi" /qn' -Wait`);
  const exe = process.env.ProgramFiles + '\\Chimer\\chimer.exe';
  fact('installed files', fs.readdirSync(process.env.ProgramFiles + '\\Chimer'));
  spawn(exe, [], { stdio: 'ignore' }); await connect(); await closeTour();
  await applyPack('Windows 98');
  const using = () => ps(`(reg query HKCU\\AppEvents\\Schemes\\Apps /s /f com.sounddeck.app /d | Select-String 'com.sounddeck').Count`);
  fact('events using Chimer files', using());

  say('D links');
  const wins = () => ps('Get-Process | Where-Object MainWindowTitle | ForEach-Object { "$($_.ProcessName): $($_.MainWindowTitle)" }').split(/\r?\n/);
  const edge = () => Number(ps('(Get-Process msedge -EA SilentlyContinue).Count'));
  const w0 = wins(), e0 = edge();
  await p.locator('header a[target=_blank], header a[href*="donate"]').first().click(); await sleep(6000);
  fact('heart icon in the header: new browser processes / windows', [edge() - e0, wins().filter((x) => !w0.includes(x))]);
  try { execSync('taskkill /F /IM msedge.exe', { stdio: 'ignore' }); } catch { /* none */ } await sleep(1500);
  await p.getByRole('tab', { name: 'Settings' }).click(); await p.waitForTimeout(400);
  const e1 = edge(), w1 = wins(); const pages = b.contexts().flatMap((c) => c.pages()).length;
  await p.getByRole('button', { name: 'Donate' }).click(); await sleep(6000);
  fact('Donate button in Settings: new browser processes / windows / pages inside the app', [edge() - e1, wins().filter((x) => !w1.includes(x)), b.contexts().flatMap((c) => c.pages()).length - pages]);

  say('E offline, with a pack of their own');
  await p.evaluate(() => localStorage.setItem('sounddeck.customPacks', JSON.stringify([{ id: 'custom-meu', name: 'Meu pacote', author: 'You', origin: 'custom', description: 'x', cover: { gradientFrom: '#a33', gradientTo: '#300', glyph: 'MP' }, assignments: [] }])));
  await p.reload(); await p.waitForTimeout(3500); fact('online, visible', await p.locator('[role=button][aria-label^="Meu pacote"]').count());
  await p.route('**/catalog.json', (r) => r.abort()); await p.reload(); await p.waitForTimeout(3500);
  fact('offline, visible', await p.locator('[role=button][aria-label^="Meu pacote"]').count());
  await p.unroute('**/catalog.json');

  say('F pictures');
  const s = await p.context().newCDPSession(p);
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 2, mobile: false });
  const packs = [['win98', 'Windows 98'], ['xp-real', 'Windows XP'], ['vista', 'Windows Vista'], ['win7', 'Windows 7'], ['win10', 'Windows 10'], ['plus95-jungle', 'Jungle']];
  for (const lang of ['en', 'pt']) for (const [id, name] of packs) {
    await p.evaluate(([l, i]) => { localStorage.setItem('sounddeck.lang', l); localStorage.setItem('sounddeck.theme', 'light'); localStorage.removeItem('sounddeck.customPacks'); localStorage.setItem('sounddeck.appliedPackId', 'none'); }, [lang, id]);
    await p.reload(); await p.waitForTimeout(3500);
    await p.locator(`[role=button][aria-label^="${name},"]`).first().click(); await p.waitForTimeout(1200);
    const { data } = await s.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${SHOTS}\\app-${lang}-${id}.png`, Buffer.from(data, 'base64'));
  }
  await p.close().catch(() => {});
  try { execSync('taskkill /F /IM chimer.exe', { stdio: 'ignore' }); } catch { /* gone */ }
  await sleep(2000);

  say('G uninstall the MSI');
  ps(`Start-Process msiexec -ArgumentList '/x "${REL}Chimer_0.5.0_x64_en-US.msi" /qn' -Wait`);
  fact('program left', fs.existsSync(exe));
  fact('events still using Chimer files', using());
});
process.exit(0);
