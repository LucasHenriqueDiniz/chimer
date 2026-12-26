// A short film of a real screen, with the sound Windows really plays: node video.mjs <setup> <en.json>
// The runner has no sound card. Scream is a virtual one that sends what it hears to the local network, and this listens to it.
import { createRequire } from 'node:module'; import { spawn, execFileSync } from 'node:child_process'; import dgram from 'node:dgram'; import fs from 'node:fs'; import os from 'node:os';
const [SETUP, TEXTS] = process.argv.slice(2), APP = `${process.env.LOCALAPPDATA}\\Chimer\\chimer.exe`, OUT = `${process.env.CHIMER_WORK}\\fotos`; fs.mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire(`${process.env.CHIMER_WORK}\\pw\\`)('playwright-core'); const T = JSON.parse(fs.readFileSync(TEXTS, 'utf8')); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// ---- the hand: one PowerShell that stays open, so a click takes no time to start
const hand = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'scripts/proof/mao.ps1'], { stdio: ['pipe', 'pipe', 'inherit'] }); let said = ''; const waiting = [];
hand.stdout.on('data', (d) => { said += d; let i; while ((i = said.indexOf('\n')) >= 0) { const l = said.slice(0, i).trim(); said = said.slice(i + 1); waiting.shift()?.(l); } });
const moves = []; const ask = (l) => new Promise((r) => { if (l.startsWith('vai')) moves.push([Date.now(), ...l.split(' ').slice(1).map(Number)]); waiting.push(r); hand.stdin.write(l + '\n'); });
// ---- what is heard, with the moment each piece arrived
const pieces = [], ear = dgram.createSocket({ type: 'udp4', reuseAddr: true }); let format = null;
ear.on('message', (m) => { format ??= { rate: ((m[0] & 128 ? 44100 : 48000) * Math.max(1, m[0] & 127)), bits: m[1], channels: m[2] }; pieces.push([Date.now(), Buffer.from(m.subarray(5))]); });
await new Promise((r) => ear.bind(4010, r)); for (const list of Object.values(os.networkInterfaces())) for (const a of list) if (a.family === 'IPv4') try { ear.addMembership('239.255.77.77', a.address); } catch { /* not that one */ }
execFileSync(SETUP, ['/S']); await sleep(2500);
const app = spawn(APP, [], { stdio: 'ignore' }); let p; for (let i = 0; i < 100 && !p; i++) { try { p = (await chromium.connectOverCDP('http://127.0.0.1:9222')).contexts().flatMap((c) => c.pages())[0]; } catch { await sleep(300); } }
await p.waitForSelector('[aria-label^="Windows XP,"]', { timeout: 60000 }); await sleep(1500); const skip = p.getByRole('dialog').getByRole('button', { name: T['common.close'], exact: true }).first(); if (await skip.count()) await skip.click(); await sleep(600);
console.log('ponteiro', await ask('ponteiro')); console.log('janela', await ask('janela Chimer 0 0')); await sleep(1500); await p.waitForTimeout(2500);
const size = JSON.parse(await ask('tela')); console.log('tela', size);
const at = async (where) => { const b = await where.boundingBox(), o = await p.evaluate(() => ({ x: window.screenX, y: window.screenY, k: devicePixelRatio })); return [Math.round(o.x + (b.x + b.width / 2) * o.k), Math.round(o.y + (b.y + b.height / 2) * o.k)]; };
const go = async (where, ms = 650) => { const [x, y] = await at(where); await ask(`vai ${x} ${y} ${ms}`); await sleep(120); await ask('clica'); };
const bt = (k) => p.getByRole('button', { name: T[k], exact: true }).first();
// ---- the camera
const cam = spawn('ffmpeg', ['-hide_banner', '-y', '-f', 'gdigrab', '-framerate', '30', '-draw_mouse', '1', '-i', 'desktop', '-copyts', '-vf', 'showinfo', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '12', '-pix_fmt', 'yuv420p', `${OUT}\\bruto.mkv`], { stdio: ['pipe', 'ignore', 'pipe'] }); let log = '', first = null;
cam.stderr.on('data', (d) => { if (first) return; log += d; const m = /pts_time:([\d.]+)/.exec(log); if (m) first = Number(m[1]) * 1000; }); for (let i = 0; i < 60 && !first; i++) await sleep(100); console.log('primeiro quadro', first, 'agora', Date.now());
const marks = [], mark = (n) => { marks.push([n, Date.now() - first]); console.log((Date.now() - first).toFixed(0), n); };
const error = async (n) => { mark(`erro ${n}`); await ask(`erro ${n}`); await sleep(1900); const [x, y] = (await ask('ok')).split(' ').map(Number); if (x) { await ask(`vai ${x} ${y} 450`); await sleep(100); await ask('fecha'); } await sleep(500); };
await sleep(700); await error('hoje');
mark('abre'); await go(p.locator('button[aria-label^="Windows XP, "]').first()); await sleep(900);
mark('coloca'); await go(bt('board.put')); await p.getByRole('button', { name: T['board.inWindows'], exact: true }).first().waitFor({ timeout: 60000 }); await sleep(2600);
await error('xp'); await sleep(500);
mark('volta'); await go(bt('deck.goBack')); await sleep(2000); await error('de volta'); mark('fim'); await sleep(500);
cam.stdin.write('q'); await new Promise((r) => cam.on('close', r)); const end = Date.now();
// ---- one track, with silence where nothing was playing
console.log('som', format, pieces.length, 'pedaços'); fs.writeFileSync(`${OUT}\\marcas.json`, JSON.stringify({ marks, format, moves: moves.map(([when, ...m]) => [when - first, ...m]) }));
if (format) { const frame = format.bits / 8 * format.channels, total = Math.ceil((end - first) / 1000 * format.rate) * frame, track = Buffer.alloc(total); let next = 0;
  for (const [when, data] of pieces) { let pos = Math.round((when - first) / 1000 * format.rate) * frame; if (pos < next + format.rate * frame * 0.08) pos = Math.max(next, 0); if (pos < 0 || pos + data.length > total) { if (pos < 0) continue; break; } data.copy(track, pos); next = pos + data.length; }
  const h = Buffer.alloc(44); h.write('RIFF'); h.writeUInt32LE(36 + total, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(format.channels, 22); h.writeUInt32LE(format.rate, 24); h.writeUInt32LE(format.rate * frame, 28); h.writeUInt16LE(frame, 32); h.writeUInt16LE(format.bits, 34); h.write('data', 36); h.writeUInt32LE(total, 40); fs.writeFileSync(`${OUT}\\som.wav`, Buffer.concat([h, track])); }
hand.stdin.end(); try { execFileSync('taskkill', ['/F', '/T', '/PID', String(app.pid)], { stdio: 'ignore' }); } catch { /* gone */ } process.exit(0);
