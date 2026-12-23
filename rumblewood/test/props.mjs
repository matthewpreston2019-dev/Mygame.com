// Dev helper: renders every scenery prop to one PNG. node test/props.mjs out.png
import { readFileSync, readdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [,, out = 'out.png', mode = 'cast'] = process.argv;
const src = readdirSync(join(root, 'src')).filter(f => /^\d\d-.*js$/.test(f) && +f.slice(0, 2) < 30 && !/^1/.test(f)).sort().map(f => readFileSync(join(root, 'src', f), 'utf8')).join('\n');
const page = `<body style="margin:0;background:#7fb98a"><canvas id=c></canvas><script>addEventListener('error',e=>window.__err=1)</script><script>${readFileSync(join(root, 'vendor/three.min.js'), 'utf8')}</script><script>${src}
const MODE=${JSON.stringify(mode)};
const r=new THREE.WebGLRenderer({canvas:c,antialias:true,preserveDrawingBuffer:true});r.setSize(1600,900);r.setClearColor(0x8cc48f);r.shadowMap.enabled=true;
const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(26,16/9,.1,200);
const sun=new THREE.DirectionalLight(0xfff0d0,3.4);sun.position.copy(SUN_DIR).multiplyScalar(20);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9});sun.shadow.normalBias=.03;sc.add(sun,new THREE.HemisphereLight(0xbfdcff,0x6a7a3a,1.5));
const gg=new GeoBuilder();gg.add(new THREE.PlaneGeometry(60,60),{mat:M4(0,0,0,-Math.PI/2),color:hexLin('#7cb35a')});const gm=new THREE.Mesh(gg.build(),litMaterial({rim:0}));gm.receiveShadow=true;sc.add(gm);
const t0=performance.now();const guns=['','scatter','rattle','longfang','gourd','hive','hammer',''];
const S=(o)=>Object.assign({yaw:0,vx:0,vz:0,aim:true,swing:-1,swingN:0,reload:-1},o);
const pm=litMaterial({sway:true,rim:.25,side:THREE.DoubleSide});const K=Object.keys(PROPS).flatMap(k=>['oak','mushroom','birch','redrock','pillar','tent'].includes(k)?[[k,0],[k,1]]:[[k,0]]);const cnt=[];
K.forEach(([k,v],i)=>{const g=propGeometry(k,v);const m=new THREE.Mesh(g,pm);const big=i;m.castShadow=m.receiveShadow=true;const row=Math.floor(i/12);m.position.set((i%12-5.5)*3.3,0,row*4.6-8);if(['flower','fern','clover','pebble','smallshroom','glowbud','snowtuft','icicle','drygrass','bone','reed','lily','shell'].includes(k))m.scale.setScalar(2);sc.add(m);cnt.push(k+g.attributes.position.count);});console.log(cnt.join(' '));
Object.assign(sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24});sun.shadow.camera.updateProjectionMatrix();sun.position.multiplyScalar(3);sun.shadow.camera.far=200;
cam.fov=32;cam.position.set(0,30,26);cam.lookAt(0,0,-.5);cam.updateProjectionMatrix();cam.updateMatrixWorld();U.uSunV.value.copy(SUN_DIR).transformDirection(cam.matrixWorldInverse);
const t1=performance.now();r.render(sc,cam);console.log('build ms',Math.round(t1-t0),'tris',r.info.render.triangles,'verts',HERO_IDS.map(i=>heroGeometry(i).attributes.position.count).join());document.title='ok';
</script>`;
const f = join(mkdtempSync(join(tmpdir(), 'rw-')), 'v.html'); writeFileSync(f, page);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
p.on('console', m => console.log(m.text())); p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('file://' + f); await p.waitForFunction(() => document.title === 'ok' || window.__err, null, { timeout: 40000 }).catch(() => console.log('timeout')); if (await p.evaluate(() => window.__err)) { await b.close(); process.exit(1); }
await p.screenshot({ path: out }); await b.close();
