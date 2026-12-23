// Assembles src/ into one self-contained index.html. No dependencies: `node rumblewood/build.mjs`
// The game itself needs no build step to run; this only exists so the source can live in readable modules.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const read = f => readFileSync(join(here, f), 'utf8');
const b64 = f => readFileSync(join(here, f)).toString('base64');
const out = process.argv[2] || join(here, '..', 'index.html');

const modules = readdirSync(join(here, 'src')).filter(f => /^\d\d-.*\.js$/.test(f)).sort();
const game = modules.map(f => `// ${'='.repeat(74)}\n// ${f}\n// ${'='.repeat(74)}\n${read('src/' + f).trim()}\n`).join('\n');
new Script(`(() => {'use strict';\n${game}\n})`, { filename: 'game.js' });   // catches clashes between modules before they reach the page
const css = read('src/style.css')
  .replace('%%RAMMETTO%%', b64('vendor/rammetto-one-latin-400-normal.woff2'))
  .replace('%%FIGTREE%%', b64('vendor/figtree-latin-wght-normal.woff2'));

// The single file is what gets passed around, so it carries the licences of everything inside it.
const licences = [['three.js', 'THREE'], ['Rammetto One', 'RAMMETTO-ONE'], ['Figtree', 'FIGTREE']].map(([n, f]) => `=== ${n} ===\n\n${read(`vendor/${f}-LICENSE.txt`).trim()}`).join('\n\n\n');

// Function replacers: the payloads contain `$&`-like sequences that string replacement would expand.
const html = read('src/shell.html')
  .replace('/*%%CSS%%*/', () => css)
  .replace('/*%%THREE%%*/', () => read('vendor/three.min.js').replace(/<\/script/gi, '<\\/script'))
  .replace('%%LICENCES%%', () => licences)
  .replace('/*%%GAME%%*/', () => `(() => {\n'use strict';\n${game}\n})();`);

writeFileSync(out, html);
console.log(`${out}  ${(html.length / 1024).toFixed(0)} KB  (${modules.length} modules, ${game.split('\n').length} lines of game code)`);
