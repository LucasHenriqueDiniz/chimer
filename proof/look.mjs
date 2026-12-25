// Photographs the program in the browser, screen by screen. Only for choosing its next look.
//   node proof/look.mjs <today|one|two> <folder with the build>
import { chromium } from 'playwright'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const [look, raiz] = process.argv.slice(2);
await new Promise((ok) => http.createServer((q, r) => { let f = path.join(raiz, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(5200, ok));
const b = await chromium.launch(); fs.mkdirSync('look', { recursive: true });
const passos = JSON.parse(fs.readFileSync(`proof/${look}.json`)); const ruim = [];
for (const theme of ['light', 'dark']) {
  const c = await b.newContext({ viewport: { width: 1280, height: 800 }, locale: 'pt-BR', colorScheme: theme }); const p = await c.newPage(); p.on('pageerror', (e) => ruim.push(e.message)); p.on('console', (m) => m.type() === 'error' && ruim.push(m.text().slice(0, 160)));
  await p.goto('http://localhost:5200/'); await p.waitForTimeout(1200); await p.screenshot({ path: `look/${look}-${theme}-0-abre.jpg`, type: 'jpeg', quality: 85 }); await p.keyboard.press('Escape'); await p.waitForTimeout(2500);
  for (const [i, x] of passos.entries()) { if (theme === 'dark' && !x.dark) { if (!x.sempre) continue; } for (const s of x.faz) { try { if (s.espera) await p.waitForTimeout(s.espera); else if (s.tecla) await p.keyboard.press(s.tecla); else if (s.rola) await p.locator(s.rola).first().evaluate((e) => e.scrollTo(0, 900)); else { const l = s.css ? p.locator(s.css) : p.getByRole(s.papel ?? 'button', { name: s.nome, exact: s.exato ?? false }); await (s.ultimo ? l.last() : l.first()).click({ timeout: 4000, ...(s.canto ? { position: { x: 24, y: 24 } } : {}) }); } } catch (e) { console.log(look, theme, x.nome, 'NAO', JSON.stringify(s), e.message.split('\n')[0]); } } await p.waitForTimeout(x.espera ?? 700); await p.screenshot({ path: `look/${look}-${theme}-${i + 1}-${x.nome}.jpg`, type: 'jpeg', quality: 85 }); }
  await c.close(); }
console.log(look, 'erros', JSON.stringify([...new Set(ruim)])); await b.close(); process.exit(0);
