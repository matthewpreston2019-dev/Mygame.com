// Dev helper: renders spots of a generated map. node test/world.mjs outPrefix [seed]
import { readFileSync, readdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module'; import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), [,, out = 'w', seed = '4242'] = process.argv;
const src = readdirSync(join(root, 'src')).filter(f => /^\d\d-.*js$/.test(f) && +f.slice(0, 2) <= 30).sort().map(f => readFileSync(join(root, 'src', f), 'utf8')).join('\n');
const f = join(mkdtempSync(join(tmpdir(), 'rw-')), 'v.html');
writeFileSync(f, `<body style="margin:0"><canvas id=c></canvas><script>addEventListener('error',e=>window.__err=1)</script><script>${readFileSync(join(root, 'vendor/three.min.js'), 'utf8')}</script><script>${src}
const r=new THREE.WebGLRenderer({canvas:c,antialias:true,preserveDrawingBuffer:true});r.setSize(1280,720);r.shadowMap.enabled=true;
const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(33,16/9,1,400);
const sun=new THREE.DirectionalLight(0xfff0d0,3.3);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.09;sc.add(sun,sun.target,new THREE.HemisphereLight(0xbfdcff,0x7a8a4a,1.5));
const map=new GameMap(${+seed}),t0=performance.now(),wv=new WorldView(map,sc,'high');for(const _ of wv.build());console.log('worldview ms',Math.round(performance.now()-t0));
window.look=(x,z,dist=1,ext=24)=>{cam.position.set(x,21*dist,z+15.5*dist);cam.lookAt(x,.4,z);cam.updateMatrixWorld();Object.assign(sun.shadow.camera,{left:-ext,right:ext,top:ext,bottom:-ext,near:1,far:200});sun.shadow.camera.updateProjectionMatrix();sun.target.position.set(x,0,z);sun.position.copy(SUN_DIR).multiplyScalar(80).add(sun.target.position);U.uSunV.value.copy(SUN_DIR).transformDirection(cam.matrixWorldInverse);r.render(sc,cam);return r.info.render.calls+' calls '+r.info.render.triangles+' tris';};
window.spots={ruins:[0,0],cabin:map.pois.find(p=>p.kind==='cabin'),camp:map.pois.find(p=>p.kind==='camp'),bridge:map.bridges[0],snow:[16,-54],dune:[-34,48],glow:[54,10],ford:map.fords[0],pine:[-50,-14],beach:[0,78]};document.title='ok';
</script>`);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('console', m => /GL Driver/.test(m.text()) || console.log(m.text().slice(0, 900))); p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('file://' + f); await p.waitForFunction(() => document.title === 'ok' || window.__err, null, { timeout: 40000 }).catch(() => console.log('timeout')); if (await p.evaluate(() => window.__err)) { await b.close(); process.exit(1); }
const names = (process.argv[4] || 'ruins,cabin,bridge,snow,dune,glow').split(',');
for (const n of names) { console.log(n, await p.evaluate(n => { const s = spots[n]; return n === 'all' ? look(0, 0, 8, 120) : look(s.x ?? s[0], s.z ?? s[1]); }, n)); await p.screenshot({ path: `${out}-${n}.png` }); }
await b.close();
