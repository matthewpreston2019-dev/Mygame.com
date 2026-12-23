// Loads the pure simulation modules (0x and 1x) in Node, without rendering.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
export function loadSim(names) {
  const code = readdirSync(dir).filter(f => /^[01]\d-.*\.js$/.test(f)).sort().map(f => readFileSync(join(dir, f), 'utf8')).join('\n');
  return new Function(`'use strict';${code}\nreturn {${names.join(',')}};`)();
}
