// After the release is public: node aviso.mjs <old setup> <version now public> <en.json of the new one>
// The old version has to notice the new one by itself, and the file the site's button gives has to install over it.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
const [OLD, WANTED, TEXTS] = process.argv.slice(2);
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
const heard = (x, ms = 60000) => p.waitForFunction((x) => [...document.querySelectorAll('[role=status], [role=alert]')].some((e) => e.innerText.includes(x)), x, { timeout: ms }).then(() => true, () => false);
const place = (n) => p.locator('nav button').nth(n).click();
let n = 0; const shot = async (name) => { await sleep(500); await p.screenshot({ path: `${SHOTS}\\${String(++n).padStart(2, '0')}-${name}.png` }); };


const LATEST = 'https://github.com/LucasHenriqueDiniz/chimer/releases/latest/download/Chimer-setup.exe';
const step = async (name, fn) => { say(name); try { await fn(); } catch (e) { bad++; console.log('  FALHOU  parou aqui: ' + String(e).slice(0, 700)); try { await shot('parou'); } catch { /* no window */ } } };
fs.copyFileSync('C:\\Windows\\Media\\tada.wav', 'C:\\meu.wav'); point('SystemAsterisk', 'C:\\meu.wav');
const start = scheme();

await step('a versao antiga percebe a nova sozinha', async () => {
  const had = await install(OLD), was07 = !/^0\.[0-6]\./.test(had); fact('versao', had); await launch(); const d = p.locator('dialog[open]'); if (await d.count()) { await shot('primeira-vez'); await d.getByRole('button', { name: /Skip|Close|Done/ }).first().click(); await sleep(500); }
  const seen = () => p.evaluate((v) => document.body.innerText.split('\n').find((l) => l.includes(v)) ?? '', WANTED); let said = '';
  // GitHub counts anonymous questions per address, and these machines share theirs: ask again when it refuses.
  for (let i = 0; i < 6 && !said; i++) { if (i) { fact('GitHub respondeu', await p.evaluate(() => fetch('https://api.github.com/repos/LucasHenriqueDiniz/chimer/releases?per_page=10').then((r) => r.status + ' / sobram ' + r.headers.get('x-ratelimit-remaining'), String))); await sleep(20000); await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (/release|update/i.test(k)) localStorage.removeItem(k); }); await p.reload(); } await sleep(5000); said = await seen(); }
  want('avisa', !!said, said); fact('leva para', await p.locator('a[href]').evaluateAll((l) => l.map((a) => a.href).filter((h) => /download|releases/.test(h)))); const more = p.locator('section[aria-label="New version"] summary'); if (await more.count()) { await more.click(); fact('linhas das notas', await p.locator('section[aria-label="New version"] li').count()); } await shot('aviso');
  if (!was07) { const card = p.locator('[aria-label^="Windows XP,"]').first(); await card.click(); await sleep(400); await card.getByRole('button', { name: /^Apply/ }).click(); await d.getByRole('button', { name: 'Apply pack' }).click(); await d.getByRole('button', { name: /^(Done|Close)$/ }).waitFor({ timeout: 120000 }); await d.getByRole('button', { name: /^(Done|Close)$/ }).click(); } else { await p.locator('button[aria-label^="Windows XP, "]').first().click(); await bt(t('board.put')).click(); want('a antiga colocou o XP', await heard(t('apply.done', { name: 'Windows XP' }))); } want('XP no registro', using('xp-real').length > 5, using('xp-real').length); await quit();
});
await step('o arquivo do botao, baixado sem login, por cima', async () => {
  const r = await fetch(LATEST, { redirect: 'manual' }); fact('o link passa por', r.headers.get('location')); want('e o da versao nova', (r.headers.get('location') ?? '').includes(`/v${WANTED}/`));
  const file = `${process.env.CHIMER_WORK}\\Chimer-setup.exe`, bytes = Buffer.from(await (await fetch(LATEST)).arrayBuffer()); fs.writeFileSync(file, bytes); fact('baixado', [bytes.length, createHash('sha256').update(bytes).digest('hex')]);
  const was = scheme(); const v = await install(file); want('versao instalada', v === WANTED, v); want('atualizar nao mexe nos sons', diff(was, scheme()).length === 0, diff(was, scheme()));
  await launch(); await sleep(4000); const news = p.getByRole('dialog'); const told = (await news.count()) ? await news.first().innerText() : ''; want('conta o que mudou', told.includes(WANTED), told.split('\n').slice(0, 3)); await shot('novidades'); await p.keyboard.press('Escape'); await sleep(600);
  want('sabe que e o XP', (await slot()) === 'Windows XP', await slot()); want('nao oferece ela mesma', !(await p.getByText(t('update.title', { version: WANTED })).count())); const c = await p.evaluate(async () => { for (const e of document.querySelectorAll('main, main *')) if (e.scrollHeight > e.clientHeight + 200) { for (let y = 0; y < e.scrollHeight; y += 400) { e.scrollTop = y; await new Promise((r) => setTimeout(r, 200)); } e.scrollTop = 0; } await new Promise((r) => setTimeout(r, 1500)); return [...document.images].filter((i) => /packs/.test(i.src)).map((i) => [i.src.split('/').slice(-2).join('/'), i.complete && i.naturalWidth]); }); fact('capas abertas', c.length); want('nenhuma capa quebrada', c.length > 0 && c.every(([n, w]) => /cover-800/.test(n) && w > 0), c.filter(([n, w]) => !/cover-800/.test(n) || !w)); await shot('prateleiras'); fact('erros na pagina', failed);
  await bt(t('deck.goBack')).click(); want('volta aos sons da pessoa', (await heard(t('restore.done'))) && diff(start, scheme()).length === 0, diff(start, scheme())); await quit();
});
console.log(`\n${bad ? bad + ' FALHARAM' : 'TUDO PASSOU'}`); process.exit(bad ? 1 : 0);
