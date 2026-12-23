// Dev helper: opens the built game and runs steps. node test/shot.mjs outPrefix '<js steps using page, shot, ev>' [WxH] [quality] [touch]
import { createRequire } from 'node:module'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const [,, out, steps = '', size = '1280x720', q = 'high', touch = ''] = process.argv, [w, h] = size.split('x').map(Number), file = 'file://' + join(dirname(fileURLToPath(import.meta.url)), '../../index.html');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: !!touch, isMobile: !!touch }), page = await c.newPage(); let errs = 0;
page.on('console', m => { if (/GL Driver|GPU stall/.test(m.text())) return; if (m.type() === 'error' || m.type() === 'warning') errs++; console.log(m.type(), m.text().slice(0, 600)); }); page.on('pageerror', e => { errs++; console.log('PAGEERR', e.message, (e.stack || '').split('\n').slice(0, 4).join(' | ').slice(0, 600)); });
await page.addInitScript(q => { if (!localStorage.getItem('rumblewood.v1')) localStorage.setItem('rumblewood.v1', JSON.stringify({ settings: { quality: q } })); }, q);
const t0 = Date.now(), ev = (f, a) => page.evaluate(f, a), shot = n => page.screenshot({ path: `${out}-${n}.png` }), sleep = ms => page.waitForTimeout(ms), T = l => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${l}`);
await page.goto(file); await page.waitForFunction(() => window.__RW && __RW.state === 'menu' && !__RW.busy, null, { timeout: 60000 }).catch(() => T('menu timeout')); T('menu');
try { await new (Object.getPrototypeOf(async () => {}).constructor)('page', 'ev', 'shot', 'sleep', 'T', steps)(page, ev, shot, sleep, T); } catch (e) { errs++; console.log('STEP ERR', e.message.slice(0, 500)); }
T(`done, ${errs} errors`); await b.close();
