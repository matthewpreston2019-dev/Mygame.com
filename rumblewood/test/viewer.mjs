// Dev helper: renders the cast (or a pose sheet) to PNG. node test/viewer.mjs out.png [mode]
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
if(MODE==='cast'||MODE==='game'||MODE==='back'){HERO_IDS.forEach((id,i)=>{const h=new HeroModel(id);h.setWeapon(MODE==='cast'?'':guns[i]||'scatter',i%4);h.group.position.set((i%4-1.5)*2.35,0,i<4?0:3.0);sc.add(h.group);for(let k=0;k<30;k++)h.update(1/60,S({yaw:MODE==='back'?Math.PI-.6:(MODE==='cast'?-.0:.5),vz:MODE==='cast'?0:3}));});}
else{const id=MODE.split(':')[0],what=MODE.split(':')[1];for(let i=0;i<8;i++){const h=new HeroModel(id);h.setWeapon(what==='swing'?'hammer':what==='claw'?'':'rattle',2);h.group.position.set((i%4-1.5)*2.35,0,i<4?0:3.0);sc.add(h.group);for(let k=0;k<40+i*4;k++)h.update(1/60,S({yaw:.5,vx:what==='run'?3.2:0,vz:what==='run'?5.6:0,swing:what==='swing'||what==='claw'?i/7:-1,act:['run','swing','claw','dance','fall'].includes(what)?null:what,actT:i/7,dance:what==='dance',fall:what==='fall'?i/7:undefined}));}}
if(MODE==='game'||MODE==='back'){cam.fov=30;cam.position.set(0,15,13);cam.lookAt(0,.6,1.5);}else{cam.position.set(0,4.4,12.2);cam.lookAt(0,1.0,1.4);}
cam.updateProjectionMatrix();cam.updateMatrixWorld();U.uSunV.value.copy(SUN_DIR).transformDirection(cam.matrixWorldInverse);
const t1=performance.now();r.render(sc,cam);console.log('build ms',Math.round(t1-t0),'tris',r.info.render.triangles,'verts',HERO_IDS.map(i=>heroGeometry(i).attributes.position.count).join());document.title='ok';
</script>`;
const f = join(mkdtempSync(join(tmpdir(), 'rw-')), 'v.html'); writeFileSync(f, page);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
p.on('console', m => console.log(m.text())); p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('file://' + f); await p.waitForFunction(() => document.title === 'ok' || window.__err, null, { timeout: 40000 }).catch(() => console.log('timeout')); if (await p.evaluate(() => window.__err)) { await b.close(); process.exit(1); }
await p.screenshot({ path: out }); await b.close();
