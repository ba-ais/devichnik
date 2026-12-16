// node engine/render.mjs reels/<slug> [t1,t2,...]   -> renders <reel>/frames/*.jpg (or test stills to <reel>/test/)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const reel = process.argv[2].replace(/\/$/, '');
const only = process.argv[3] ? process.argv[3].split(',').map(Number) : null;
const out = path.join(root, reel, only ? 'test' : 'frames');
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
}).listen(0);
const port = server.address().port;

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const rcfg = JSON.parse(fs.readFileSync(path.join(root, reel, 'reel.json'), 'utf8'));
const [VW, VH] = rcfg.render_size || [1080, 1920];
const page = await browser.newPage({ viewport: { width: VW, height: VH } });
page.on('console', (m) => console.log('[page]', m.text()));
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`http://127.0.0.1:${port}/engine/index.html?reel=${encodeURIComponent(reel)}`);
await page.waitForFunction(() => window.READY === true, null, { timeout: 120000 });
const end = await page.evaluate(() => window.TIMELINE.render_until ?? window.TIMELINE.end);
const FPS = 30;
// RENDER_FROM / RENDER_TO (seconds) re-render only part of the frames, keeping their numbering
const i0 = Math.round((Number(process.env.RENDER_FROM) || 0) * FPS);
const i1 = process.env.RENDER_TO ? Math.round(Number(process.env.RENDER_TO) * FPS) : Math.round(end * FPS);
const idx = only ? only.map((_, k) => k) : Array.from({ length: i1 - i0 }, (_, k) => i0 + k);
const times = only ?? idx.map((i) => i / FPS);
const t0 = Date.now();
for (let i = 0; i < times.length; i++) {
  await page.evaluate((t) => window.renderAt(t), times[i]);
  const name = only ? `t_${times[i].toFixed(2)}.jpg` : `f_${String(idx[i]).padStart(5, '0')}.jpg`;
  await page.screenshot({ path: path.join(out, name), type: 'jpeg', quality: 95 });
  if (i % 30 === 0) console.log(`frame ${i}/${times.length}  ${((Date.now() - t0) / (i + 1)).toFixed(0)} ms/frame`);
}
await browser.close();
server.close();
