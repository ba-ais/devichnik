// Original 3D reel "Аметист в духовке" for Melek Tash (brand colours: deep green, gold, cream).
// Scenes: s1 crystal goes into the oven, s2 oven glows, s3 quartz + iron, s4 450° -> citrine, s5 geode in a cave.
// s6 onward is real product footage (added by engine/post.py), so nothing is rendered after T.render_until.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const W = 1080, H = 1920;
const T = window.TIMELINE;
const L = T.labels || {};
const lora = new FontFace('Lora', 'url(/engine/fonts/Lora-Bold.ttf)', { weight: '700' });
await lora.load(); document.fonts.add(lora);

const FOREST = 0x16211a, GOLD = 0xc9a45c, CREAM = 0xefe9df;
const AMETHYST = new THREE.Color(0x8e4fd1), CITRINE = new THREE.Color(0xe08a10), QUARTZ = new THREE.Color(0xe6ecf2);

// ------------------------------------------------------------ helpers
function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const easeInOut = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const easeBack = (x) => { x = clamp(x); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
const phys = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, metalness: 0, ...o });
const goldMat = () => phys(GOLD, { metalness: 1, roughness: 0.28, clearcoat: 0.3 });

function shadowAll(obj) {
  obj.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return obj;
}
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  if (repeat) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(repeat, repeat); }
  return tex;
}
function vGradient(stops) {
  return canvasTex(4, 1024, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    stops.forEach(([o, c]) => gr.addColorStop(o, c));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}
// brand label: deep-green pill, thin gold frame, cream Lora caps
function labelSprite(text, { size = 0.34, color = '#EFE9DF' } = {}) {
  const font = '700 84px Lora';
  const m = document.createElement('canvas').getContext('2d'); m.font = font;
  const tw = m.measureText(text).width;
  const tex = canvasTex(Math.ceil(tw + 150), 170, (g, w, h) => {
    g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 16; g.shadowOffsetY = 6;
    g.fillStyle = '#16211A'; g.beginPath(); g.roundRect(12, 10, w - 24, h - 30, 26); g.fill();
    g.shadowColor = 'transparent';
    g.strokeStyle = '#C9A45C'; g.lineWidth = 4; g.beginPath(); g.roundRect(24, 22, w - 48, h - 54, 18); g.stroke();
    g.font = font; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillStyle = color; g.fillText(text, w / 2, (h - 20) / 2 + 6);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false }));
  s.renderOrder = 10;
  const a = tex.image.width / tex.image.height;
  s.userData.base = [size * a, size];
  s.scale.set(...s.userData.base, 1);
  return s;
}
function popSprite(s, t, t0, t1 = 1e9) {
  const k = easeBack((t - t0) / 0.3);
  const out = clamp((t - t1) / 0.2);
  s.visible = t >= t0 && out < 1;
  const sc = Math.max(0.001, k * (1 - out));
  s.scale.set(s.userData.base[0] * sc, s.userData.base[1] * sc, 1);
}
function noise3(x, y, z, seed = 0) {
  return (Math.sin(x * 3.1 + seed) * Math.sin(y * 2.7 + seed * 1.3) * Math.sin(z * 3.7 + seed * 0.7)
    + 0.5 * Math.sin(x * 7.3 + z * 5.1 + seed) * Math.sin(y * 6.1 + seed * 2.1)) / 1.5;
}
function displace(geo, amp, seed) {
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = noise3(v.x, v.y, v.z, seed);
    v.multiplyScalar(1 + amp * n);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}
// hexagonal quartz point, base at y=0
function crystalGeo(r, h, tip) {
  const body = new THREE.CylinderGeometry(r, r * 1.04, h, 6, 1, true); body.translate(0, h / 2, 0);
  const cone = new THREE.ConeGeometry(r, tip, 6, 1, true); cone.translate(0, h + tip / 2, 0);
  const g = mergeGeometries([body.toNonIndexed(), cone.toNonIndexed()]);
  g.computeVertexNormals();
  return g;
}
const crystalMat = (color) => phys(color.getHex(), {
  flatShading: true, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, ior: 1.55, specularIntensity: 1,
  emissive: new THREE.Color(0x2a0d4d), emissiveIntensity: 0.6, envMapIntensity: 1.6, side: THREE.DoubleSide,
});

// ------------------------------------------------------------ renderer + post
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(42, W / H, 0.05, 500);
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
const composer = new EffectComposer(renderer, rt);
const renderPass = new RenderPass(new THREE.Scene(), camera);
const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.3, 0.5, 0.9);
composer.addPass(renderPass);
composer.addPass(bloom);
composer.addPass(new OutputPass());

function look(px, py, pz, tx, ty, tz) { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); }

function backdrop(scene, stops, r = 60) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24),
    new THREE.MeshBasicMaterial({ map: vGradient(stops), side: THREE.BackSide, toneMapped: false }));
  scene.add(sky);
  return sky;
}
const marbleTex = canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#efe9df'; g.fillRect(0, 0, w, h);
  const R = rng(7);
  for (let k = 0; k < 14; k++) {
    g.strokeStyle = `rgba(150,140,120,${0.08 + R() * 0.12})`; g.lineWidth = 1 + R() * 3;
    g.beginPath(); let x = R() * w, y = 0; g.moveTo(x, y);
    while (y < h) { x += (R() - 0.5) * 60; y += 20 + R() * 40; g.lineTo(x, y); }
    g.stroke();
  }
  for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(0,0,0,${R() * 0.03})`; g.fillRect(R() * w, R() * h, 2, 2); }
}, 2);

// ------------------------------------------------------------ amethyst cluster (shared by s1/s2)
const clusterMat = crystalMat(AMETHYST);
function makeCluster(seed = 3) {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(displace(new THREE.IcosahedronGeometry(0.5, 3), 0.22, seed), std(0x5d5a55, { roughness: 0.95, flatShading: true }));
  rock.scale.set(1.25, 0.5, 1.0); rock.position.y = 0.12; g.add(rock);
  const R = rng(seed);
  for (let i = 0; i < 13; i++) {
    const r = 0.07 + R() * 0.07, h = 0.25 + R() * 0.45;
    const c = new THREE.Mesh(crystalGeo(r, h, r * 1.8), clusterMat);
    const a = R() * Math.PI * 2, d = i === 0 ? 0 : 0.12 + R() * 0.32;
    c.position.set(Math.cos(a) * d * 1.2, 0.2, Math.sin(a) * d * 0.9);
    c.rotation.set(Math.sin(a) * d * 1.6, R() * 3, -Math.cos(a) * d * 1.6);
    if (i === 0) c.scale.setScalar(1.35);
    g.add(c);
  }
  return shadowAll(g);
}

// ------------------------------------------------------------ KITCHEN (s1, s2)
const kitchen = new THREE.Scene();
kitchen.environment = envTex; kitchen.environmentIntensity = 0.45;
backdrop(kitchen, [[0, '#0b120d'], [0.5, '#1d3024'], [1, '#0e1710']]);
kitchen.fog = new THREE.Fog(0x14201a, 14, 40);
{
  const counter = new THREE.Mesh(new RoundedBoxGeometry(12, 0.3, 5, 4, 0.06), phys(0xffffff, { map: marbleTex, roughness: 0.25, clearcoat: 0.6 }));
  counter.position.set(0, -0.15, 0.6); counter.receiveShadow = true; kitchen.add(counter);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), std(0x1c2e22, { roughness: 0.9 }));
  wall.position.set(0, 4, -2.2); wall.receiveShadow = true; kitchen.add(wall);
  // tiles on the wall (subtle)
  const tiles = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#21362a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(201,164,92,0.25)'; g.lineWidth = 3;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke(); g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.stroke(); }
  }, 6);
  wall.material.map = tiles; wall.material.color.set(0xffffff);
}
const hemiK = new THREE.HemisphereLight(0xfff4e0, 0x223322, 0.7); kitchen.add(hemiK);
const keyK = new THREE.DirectionalLight(0xfff1dc, 2.2);
keyK.position.set(4, 7, 6); keyK.castShadow = true; keyK.shadow.mapSize.set(2048, 2048);
Object.assign(keyK.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 30 }); keyK.shadow.bias = -0.0005; keyK.shadow.radius = 5;
kitchen.add(keyK);
const rimK = new THREE.PointLight(0xc9a45c, 18, 12); rimK.position.set(-3.5, 3.5, 2); kitchen.add(rimK);

// retro oven, front face at z = 0.85, cavity open at the front
const OV = { w: 2.5, h: 2.0, d: 1.7, front: 0.85 };
const oven = new THREE.Group(); kitchen.add(oven);
const enamel = phys(CREAM, { roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 });
function block(w, h, d, x, y, z, mat = enamel) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, 0.06), mat); m.position.set(x, y, z); oven.add(m); return m;
}
block(OV.w, 0.5, OV.d, 0, OV.h - 0.25, 0);          // top (control panel)
block(OV.w, 0.28, OV.d, 0, 0.14, 0);                // bottom
block(0.26, OV.h - 0.7, OV.d, -OV.w / 2 + 0.13, 0.28 + (OV.h - 0.78) / 2, 0); // sides
block(0.26, OV.h - 0.7, OV.d, OV.w / 2 - 0.13, 0.28 + (OV.h - 0.78) / 2, 0);
block(OV.w, OV.h - 0.7, 0.12, 0, 0.28 + (OV.h - 0.78) / 2, -OV.d / 2 + 0.06);
const cavityMat = std(0x1e1a17, { roughness: 0.7, emissive: new THREE.Color(0xff6a1a), emissiveIntensity: 0, side: THREE.BackSide });
const cavity = new THREE.Mesh(new THREE.BoxGeometry(OV.w - 0.58, OV.h - 0.8, 1.5), cavityMat);
cavity.position.set(0, 0.28 + (OV.h - 0.78) / 2, OV.front - 0.75); oven.add(cavity);
// heating element glow inside (top)
const coilMat = new THREE.MeshBasicMaterial({ color: 0x401000, toneMapped: false });
for (let i = 0; i < 3; i++) {
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.55 - i * 0.15, 0.02, 8, 40), coilMat);
  coil.rotation.x = Math.PI / 2; coil.position.set(0, OV.h - 0.58, 0); oven.add(coil);
}
const ovenLight = new THREE.PointLight(0xff8a2a, 0, 6, 1.5); ovenLight.position.set(0, 1.1, 0.1); oven.add(ovenLight);
// control panel: gold knobs + little dial
for (const x of [-0.85, -0.5, 0.5, 0.85]) {
  const k = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.1, 32), goldMat());
  k.rotation.x = Math.PI / 2; k.position.set(x, OV.h - 0.25, OV.front + 0.05); oven.add(k);
}
const dialKnob = oven.children[oven.children.length - 1];
const dial = new THREE.Mesh(new THREE.CircleGeometry(0.17, 48), new THREE.MeshBasicMaterial({
  map: canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#16211A'; g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, 7); g.fill();
    g.strokeStyle = '#C9A45C'; g.lineWidth = 8; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 8, 0, 7); g.stroke();
    g.fillStyle = '#EFE9DF'; g.font = '700 56px Lora'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('°C', w / 2, w / 2);
  }), toneMapped: false }));
dial.position.set(0, OV.h - 0.25, OV.front + 0.01); oven.add(dial);
// feet
for (const x of [-1, 1]) for (const z of [-0.6, 0.6]) {
  const f = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.06, 16), goldMat()); f.position.set(x, -0.0, z); oven.add(f);
}
// door: pivot on the bottom front edge
const door = new THREE.Group(); door.position.set(0, 0.28, OV.front); oven.add(door);
const DOOR_H = OV.h - 0.78;
{
  // panel with a real window hole (4 pieces), so the glowing cavity is visible through the glass
  const DW = OV.w - 0.04, WW = 1.56, WH = 0.6, WY = DOOR_H / 2 - 0.05;
  const piece = (w, h, x, y) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.1, 3, 0.03), enamel); m.position.set(x, y, 0.05); door.add(m); };
  piece(DW, WY - WH / 2, 0, (WY - WH / 2) / 2);
  piece(DW, DOOR_H - (WY + WH / 2), 0, (WY + WH / 2 + DOOR_H) / 2);
  piece((DW - WW) / 2, WH + 0.02, -(WW + (DW - WW) / 2) / 2, WY);
  piece((DW - WW) / 2, WH + 0.02, (WW + (DW - WW) / 2) / 2, WY);
  const gm = goldMat();
  for (const [w, h, x, y] of [[WW + 0.12, 0.05, 0, WY + WH / 2 + 0.035], [WW + 0.12, 0.05, 0, WY - WH / 2 - 0.035], [0.05, WH + 0.12, -WW / 2 - 0.035, WY], [0.05, WH + 0.12, WW / 2 + 0.035, WY]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), gm); b.position.set(x, y, 0.11); door.add(b);
  }
  const glassMat = phys(0x2a1608, { roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.22, depthWrite: false, emissive: new THREE.Color(0xff7a20), emissiveIntensity: 0 });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.6), glassMat);
  glass.position.set(0, DOOR_H / 2 - 0.05, 0.117); door.add(glass);
  door.userData.glassMat = glassMat;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.8, 24), goldMat());
  bar.rotation.z = Math.PI / 2; bar.position.set(0, DOOR_H - 0.1, 0.28); door.add(bar);
  for (const x of [-0.8, 0.8]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 12), goldMat());
    post.rotation.x = Math.PI / 2; post.position.set(x, DOOR_H - 0.1, 0.18); door.add(post);
  }
}
shadowAll(oven); cavity.castShadow = false; cavity.receiveShadow = false;
oven.position.set(0, 0, -0.3);

// tray with the cluster
const tray = new THREE.Group(); kitchen.add(tray);
{
  const pan = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.06, 1.1, 3, 0.03), phys(0x3a3633, { metalness: 0.8, roughness: 0.35 }));
  tray.add(pan);
  const cl = makeCluster(5); cl.position.y = 0.03; cl.scale.setScalar(1.15); tray.add(cl);
}
shadowAll(tray);

// ------------------------------------------------------------ STUDIO (s3, s4)
const studio = new THREE.Scene();
studio.environment = envTex; studio.environmentIntensity = 0.55;
const studioSky = backdrop(studio, [[0, '#0a110c'], [0.45, '#203628'], [1, '#0b130e']]);
{
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64), std(0x15221a, { roughness: 0.85 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; studio.add(floor);
}
const podium = new THREE.Group(); studio.add(podium);
{
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.3, 0.55, 96), phys(0xffffff, { map: marbleTex, roughness: 0.2, clearcoat: 0.8 }));
  top.position.y = 0.275; podium.add(top);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.255, 0.025, 12, 120), goldMat());
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.55; podium.add(rim);
  const rim2 = rim.clone(); rim2.position.y = 0.02; rim2.scale.setScalar(1.035); podium.add(rim2);
  shadowAll(podium);
}
const hemiS = new THREE.HemisphereLight(0xfff6e8, 0x1a2a1e, 0.6); studio.add(hemiS);
const keyS = new THREE.SpotLight(0xfff0dd, 60, 30, 0.5, 0.6, 1.4);
keyS.position.set(3, 7, 5); keyS.target.position.set(0, 1, 0); keyS.castShadow = true; keyS.shadow.mapSize.set(2048, 2048); keyS.shadow.bias = -0.0004;
studio.add(keyS, keyS.target);
const rimS = new THREE.PointLight(0xc9a45c, 25, 14); rimS.position.set(-3, 3, -2.5); studio.add(rimS);
const heatLight = new THREE.PointLight(0xff6a10, 0, 9, 1.4); heatLight.position.set(0.3, 1.8, 1.4); studio.add(heatLight);
const heatLight2 = new THREE.PointLight(0xff8a20, 0, 9, 1.4); heatLight2.position.set(-1.8, 2.5, -1.2); studio.add(heatLight2);

// big single crystal
const bigMat = phys(0xffffff, {
  flatShading: true, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04, specularIntensity: 1, ior: 1.55,
  transparent: true, opacity: 0.5, depthWrite: false, envMapIntensity: 2.0, side: THREE.DoubleSide,
  emissive: new THREE.Color(0x000000), emissiveIntensity: 0.7,
});
const bigCrystal = new THREE.Group(); studio.add(bigCrystal);
{
  const m = new THREE.Mesh(crystalGeo(0.42, 1.35, 0.62), bigMat); m.castShadow = true; m.renderOrder = 2; bigCrystal.add(m);
  // two small side points for a nicer silhouette
  const s1 = new THREE.Mesh(crystalGeo(0.2, 0.55, 0.32), bigMat); s1.position.set(0.42, 0, 0.12); s1.rotation.z = -0.45; s1.renderOrder = 2; bigCrystal.add(s1);
  const s2 = new THREE.Mesh(crystalGeo(0.16, 0.45, 0.26), bigMat); s2.position.set(-0.4, 0, -0.08); s2.rotation.z = 0.5; s2.renderOrder = 2; bigCrystal.add(s2);
}
bigCrystal.position.y = 0.55;
// iron atoms inside the crystal
const IRON = 46;
const ironMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.035, 0),
  phys(0xa2401c, { metalness: 0.7, roughness: 0.3, emissive: new THREE.Color(0x5a1606), emissiveIntensity: 0.8 }), IRON);
ironMesh.renderOrder = 1; bigCrystal.add(ironMesh);
const ironData = [];
{
  const R = rng(19);
  for (let i = 0; i < IRON; i++) ironData.push({ y: 0.15 + R() * 1.45, a: R() * 6.28, r: 0.05 + R() * 0.27, s: 0.4 + R() * 0.8, t0: R() * 1.2, p: R() * 6.28 });
}
// thermometer
const thermo = new THREE.Group(); studio.add(thermo);
const FLUID_H = 1.45;
const fluidMat = new THREE.MeshBasicMaterial({ color: 0xff5a1a, toneMapped: false });
const fluid = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1, 24), fluidMat);
{
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, FLUID_H + 0.2, 32, 1, true), phys(0xffffff, { transparent: true, opacity: 0.25, roughness: 0.05, clearcoat: 1, depthWrite: false }));
  tube.position.y = 0.3 + (FLUID_H + 0.2) / 2; thermo.add(tube);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 24), fluidMat); bulb.position.y = 0.22; thermo.add(bulb);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), goldMat()); cap.position.y = 0.3 + FLUID_H + 0.2; thermo.add(cap);
  for (let i = 0; i <= 8; i++) {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(i % 2 ? 0.08 : 0.14, 0.015, 0.015), goldMat());
    tick.position.set(0.16, 0.4 + (i / 8) * FLUID_H, 0); thermo.add(tick);
  }
  fluid.position.y = 0.4; thermo.add(fluid);
}
thermo.position.set(1.2, 0.55, 0.2); thermo.scale.setScalar(0.9);
// live temperature readout
const tempCanvas = document.createElement('canvas'); tempCanvas.width = 420; tempCanvas.height = 170;
const tempTex = new THREE.CanvasTexture(tempCanvas); tempTex.colorSpace = THREE.SRGBColorSpace;
const tempSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tempTex, transparent: true, depthTest: false, toneMapped: false }));
tempSprite.renderOrder = 10; tempSprite.scale.set(0.42 * 420 / 170, 0.42, 1); studio.add(tempSprite);
let lastTemp = -1;
function drawTemp(v) {
  if (v === lastTemp) return; lastTemp = v;
  const g = tempCanvas.getContext('2d'), w = 420, h = 170;
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#16211A'; g.beginPath(); g.roundRect(10, 10, w - 20, h - 30, 26); g.fill();
  g.strokeStyle = '#C9A45C'; g.lineWidth = 4; g.beginPath(); g.roundRect(22, 22, w - 44, h - 54, 18); g.stroke();
  g.font = '700 84px Lora'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = v >= 450 ? '#F0B04A' : '#EFE9DF'; g.fillText(`${v}°C`, w / 2, (h - 20) / 2 + 6);
  tempTex.needsUpdate = true;
}
// rising embers
const EMB = 60;
const embers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffa040, toneMapped: false }), EMB);
studio.add(embers);
const embData = [];
{ const R = rng(31); for (let i = 0; i < EMB; i++) embData.push({ x: (R() - 0.5) * 3.2, z: (R() - 0.5) * 2 + 0.3, sp: 0.4 + R() * 0.6, p: R() * 10, s: 0.5 + R() }); }

const lblQuartz = labelSprite(L.quartz ?? 'КВАРЦ'); studio.add(lblQuartz);
const lblIron = labelSprite(L.iron ?? 'ЖЕЛЕЗО', { color: '#E9B9A0' }); studio.add(lblIron);
const lblAmethyst = labelSprite(L.amethyst ?? 'АМЕТИСТ', { color: '#C9A8F0' }); studio.add(lblAmethyst);
const lblCitrine = labelSprite(L.citrine ?? 'ЦИТРИН', { color: '#F0B04A' }); studio.add(lblCitrine);

// ------------------------------------------------------------ CAVE + GEODE (s5)
const cave = new THREE.Scene();
cave.environment = envTex; cave.environmentIntensity = 0.12;
backdrop(cave, [[0, '#020403'], [0.5, '#0b1510'], [1, '#020403']]);
cave.fog = new THREE.FogExp2(0x050a07, 0.09);
{
  const ground = new THREE.Mesh(displace(new THREE.PlaneGeometry(30, 30, 80, 80).rotateX(-Math.PI / 2), 0, 0), std(0x2a2723, { roughness: 1 }));
  const p = ground.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, 0.15 * noise3(p.getX(i) * 0.6, 0, p.getZ(i) * 0.6, 4));
  ground.geometry.computeVertexNormals(); ground.receiveShadow = true; cave.add(ground);
  const R = rng(77);
  for (let i = 0; i < 26; i++) {
    const r = new THREE.Mesh(displace(new THREE.IcosahedronGeometry(0.3 + R() * 1.4, 2), 0.25, i), std(0x34302b, { roughness: 1, flatShading: true }));
    const a = R() * Math.PI * 2, d = 4 + R() * 9;
    r.position.set(Math.cos(a) * d, -0.2, Math.sin(a) * d - 3); r.scale.y = 0.6 + R(); cave.add(r);
  }
}
cave.add(new THREE.HemisphereLight(0x8a9ab0, 0x14120e, 0.6));
const caveKey = new THREE.DirectionalLight(0xd0dcff, 1.8); caveKey.position.set(-3, 6, 4); caveKey.castShadow = true; caveKey.shadow.mapSize.set(1024, 1024);
cave.add(caveKey);
const geodeLight = new THREE.PointLight(0xb070ff, 0, 7, 1.6); geodeLight.position.set(0, 1.3, 1.2); cave.add(geodeLight);
const geodeMat = crystalMat(AMETHYST); geodeMat.side = THREE.FrontSide;
function makeHalf(seed) {
  // half shell with its opening facing +z (cut plane z = 0)
  const half = new THREE.Group();
  const shell = new THREE.Mesh(displace(new THREE.SphereGeometry(1, 48, 32, Math.PI, Math.PI), 0.06, seed), std(0x8f8574, { roughness: 0.95, flatShading: true }));
  half.add(shell);
  const agate = new THREE.Mesh(new THREE.RingGeometry(0.78, 1.02, 96), phys(0xffffff, {
    roughness: 0.35, clearcoat: 0.5, side: THREE.DoubleSide,
    map: canvasTex(512, 512, (g, w) => {
      const c = w / 2;
      for (let r = c; r > 0; r -= 3) {
        const k = r / c; const band = Math.sin(r * 0.55) * 0.5 + 0.5;
        g.fillStyle = k > 0.9 ? `rgb(${120 + band * 30},${112 + band * 25},${100 + band * 20})` : `rgb(${215 + band * 30},${210 + band * 30},${225 + band * 25})`;
        g.beginPath(); g.arc(c, c, r, 0, 7); g.fill();
      }
    }),
  }));
  half.add(agate);
  const lining = new THREE.Mesh(new THREE.SphereGeometry(0.8, 48, 32, Math.PI, Math.PI), std(0x2a1145, { roughness: 0.6, side: THREE.BackSide, emissive: new THREE.Color(0x3a1060), emissiveIntensity: 0.5 }));
  half.add(lining);
  const N = 170, geo = crystalGeo(0.045, 0.1, 0.11);
  const inst = new THREE.InstancedMesh(geo, geodeMat, N);
  const R = rng(seed + 9), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    // random direction on the z<0 hemisphere
    do { dir.set(R() * 2 - 1, R() * 2 - 1, -R()); } while (dir.lengthSq() > 1 || dir.lengthSq() < 0.05);
    dir.normalize();
    pos.copy(dir).multiplyScalar(0.79);
    const inward = dir.clone().negate().add(new THREE.Vector3((R() - .5) * .5, (R() - .5) * .5, (R() - .5) * .5)).normalize();
    q.setFromUnitVectors(up, inward);
    const s = 0.7 + R() * 1.6; sc.set(s, s * (0.8 + R()), s);
    m.compose(pos, q, sc); inst.setMatrixAt(i, m);
  }
  half.add(inst);
  return shadowAll(half);
}
const geode = new THREE.Group(); cave.add(geode);
const halfL = makeHalf(1), halfR = makeHalf(2);
geode.add(halfL, halfR);
geode.position.set(0, 1.3, 0);
geode.scale.setScalar(0.95);
const DUST = 90;
const dust = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 6, 4), new THREE.MeshBasicMaterial({ color: 0xd8c8ff, toneMapped: false, transparent: true, opacity: 0.7 }), DUST);
cave.add(dust);
const dustData = [];
{ const R = rng(55); for (let i = 0; i < DUST; i++) dustData.push({ x: (R() - .5) * 5, y: R() * 3.5, z: (R() - .5) * 3 + 0.5, p: R() * 6.28, s: 0.3 + R() * 0.7 }); }

// ------------------------------------------------------------ timeline
const M = new THREE.Matrix4();
function renderAt(t) {
  let scene;
  if (t < T.s3) {
    // ---- KITCHEN: s1 crystal slides into the oven, s2 door shut + glow
    scene = kitchen;
    bloom.strength = 0.35; bloom.threshold = 0.85; bloom.radius = 0.5;
    const slide = easeInOut((t - 1.3) / 2.1);                       // tray goes in
    const shut = easeOut((t - T.s2) / 0.28);                          // door closes on "Смотри!"
    const heat = t < T.s2 ? 0 : smooth((t - T.s2 - 0.15) / 0.6);
    door.rotation.x = lerp(Math.PI / 2 * 0.98, 0, t < T.s2 ? 0 : shut);
    const g = door.userData.glassMat;
    const flick = 0.92 + 0.08 * Math.sin(t * 23);
    g.emissiveIntensity = 0.35 * heat * flick;
    cavityMat.emissiveIntensity = 0.9 * heat * flick;
    coilMat.color.setRGB(lerp(0.25, 1.0, heat), lerp(0.06, 0.32, heat), lerp(0, 0.05, heat));
    ovenLight.intensity = 16 * heat;
    dialKnob.rotation.z = -2.6 * shut;
    // tray: rests on the open door, then slides into the cavity
    const zOut = OV.front + 0.95 - 0.3, zIn = -0.3;
    tray.position.set(0, lerp(0.42, 0.42, slide), lerp(zOut, zIn, slide));
    tray.rotation.y = 0.0;
    tray.visible = true;
    if (t < T.s2) {
      const k = smooth(t / T.s2);
      const a = lerp(0.55, 0.15, k);
      const r = lerp(2.7, 5.8, easeInOut((t - 0.8) / 2.9));
      const ty = lerp(0.75, 0.95, k);
      const tz = lerp(zOut, -0.1, easeInOut((t - 0.8) / 2.9));
      look(Math.sin(a) * r, ty + lerp(0.55, 1.1, k), tz + Math.cos(a) * r, 0, ty, tz);
    } else {
      const k = smooth((t - T.s2) / (T.s3 - T.s2));
      look(lerp(0.9, 0.2, k), lerp(1.45, 1.05, k), lerp(4.6, 3.4, k), 0, 0.85, 0);
    }
  } else if (t < T.s5) {
    scene = studio;
    const s4 = t >= T.s4;
    bigCrystal.rotation.y = t * 0.35;
    // colour story
    if (!s4) {
      const k = smooth((t - T.s3 - 2.3) / 1.6);
      bigMat.color.copy(QUARTZ).lerp(AMETHYST, k);
      bigMat.emissive.setHex(0x2a0d4d).multiplyScalar(k);
      bigMat.opacity = lerp(0.42, 0.62, k);
    } else {
      const k = smooth((t - T.s4 - 0.9) / 2.0);
      bigMat.color.copy(AMETHYST).lerp(CITRINE, k);
      bigMat.emissive.setHex(0x2a0d4d).lerp(new THREE.Color(0x3a1a00), k);
      bigMat.opacity = lerp(0.62, 0.85, k);
    }
    // iron atoms (s3, second sentence)
    const ironOn = !s4;
    for (let i = 0; i < IRON; i++) {
      const d = ironData[i];
      const k = ironOn ? easeBack((t - T.s3 - 2.4 - d.t0 * 0.8) / 0.35) : 0;
      if (k <= 0.001) M.makeScale(0, 0, 0);
      else {
        const a = d.a + t * d.s;
        M.makeRotationY(t * 2 + d.p).scale(new THREE.Vector3(k, k, k)).setPosition(Math.cos(a) * d.r, d.y + 0.03 * Math.sin(t * 3 + d.p), Math.sin(a) * d.r);
      }
      ironMesh.setMatrixAt(i, M);
    }
    ironMesh.instanceMatrix.needsUpdate = true;
    // thermometer + heat (s4)
    thermo.visible = s4; tempSprite.visible = s4;
    const heat = s4 ? smooth((t - T.s4) / 2.4) : 0;
    const temp = Math.round(lerp(20, 450, easeInOut((t - T.s4 - 0.1) / 2.3)));
    if (s4) {
      thermo.scale.setScalar(0.9 * Math.max(0.001, easeBack((t - T.s4) / 0.35)));
      fluid.scale.y = lerp(0.05, FLUID_H * 0.98, (temp - 20) / 430);
      fluid.position.y = 0.4 + fluid.scale.y / 2;
      drawTemp(temp);
      tempSprite.position.set(1.05, 2.3, 0.3);
      const ts = easeBack((t - T.s4 - 0.1) / 0.3) * (temp >= 450 ? 1 + 0.08 * Math.max(0, 1 - (t - T.s4 - 2.4) / 0.3) : 1);
      tempSprite.scale.set(0.36 * 420 / 170 * ts, 0.36 * ts, 1);
    }
    heatLight.intensity = 4 * heat; heatLight2.intensity = 7 * heat;
    rimS.color.setHex(0xc9a45c).lerp(new THREE.Color(0xff7a20), heat);
    studioSky.material.color.setRGB(1, lerp(1, 0.78, heat), lerp(1, 0.6, heat));
    for (let i = 0; i < EMB; i++) {
      const d = embData[i];
      if (!s4 || heat < 0.05) { M.makeScale(0, 0, 0); embers.setMatrixAt(i, M); continue; }
      const y = ((t * d.sp + d.p) % 3.2);
      const s = d.s * heat * (1 - y / 3.2);
      M.makeScale(s, s, s).setPosition(d.x + 0.15 * Math.sin(t * 2 + d.p), 0.2 + y, d.z);
      embers.setMatrixAt(i, M);
    }
    embers.instanceMatrix.needsUpdate = true;
    bloom.strength = lerp(0.18, 0.4, heat); bloom.threshold = lerp(0.95, 0.88, heat); bloom.radius = 0.45;
    // labels
    lblQuartz.position.set(-0.4, 2.35, 0.3);
    lblIron.position.set(0.28, 1.5, 0.5);
    popSprite(lblQuartz, t, T.s3 + 0.35, s4 ? T.s3 : T.s4);
    popSprite(lblIron, t, T.s3 + 2.9, T.s4);
    lblAmethyst.position.set(0.3, 1.6, 0.9); lblCitrine.position.set(0.3, 1.6, 0.9);
    popSprite(lblAmethyst, t, T.s4 + 0.2, T.s4 + 3.0);
    popSprite(lblCitrine, t, T.s4 + 3.1);
    // camera
    if (!s4) {
      const k = clamp((t - T.s3) / (T.s4 - T.s3));
      const a = lerp(-0.35, 0.25, smooth(k));
      const r = lerp(5.4, 4.6, easeOut(k));
      look(Math.sin(a) * r, lerp(1.9, 1.75, k), Math.cos(a) * r, 0, 1.55, 0);
    } else {
      const k = clamp((t - T.s4) / (T.s5 - T.s4));
      const a = lerp(0.2, -0.15, smooth(k));
      const r = lerp(6.0, 5.3, easeOut(k));
      look(0.45 + Math.sin(a) * r, lerp(2.0, 1.85, k), Math.cos(a) * r, 0.45, 1.6, 0);
    }
  } else {
    // ---- CAVE: geode splits open
    scene = cave;
    bloom.strength = 0.6; bloom.threshold = 0.6; bloom.radius = 0.55;
    const open = easeInOut((t - T.s5 - 0.35) / 1.4);
    // closed: both cut planes face each other along x; opening turns them toward the camera
    // bottom half opens upward, top half downward; both tilt toward the camera like a clam
    halfL.rotation.x = lerp(-Math.PI / 2, -Math.PI / 2 + 1.05, open); halfL.position.y = lerp(-0.005, -0.62, open);
    halfR.rotation.x = lerp(Math.PI / 2, Math.PI / 2 - 1.05, open); halfR.position.y = lerp(0.005, 0.62, open);
    halfL.position.z = halfR.position.z = lerp(0, -0.15, open);
    geode.position.x = t < T.s5 + 0.35 ? 0.015 * Math.sin(t * 40) * clamp((t - T.s5) / 0.3) : 0;
    geodeLight.intensity = 14 * open * (0.9 + 0.1 * Math.sin(t * 3));
    geodeMat.emissiveIntensity = lerp(0.4, 1.1, open);
    for (let i = 0; i < DUST; i++) {
      const d = dustData[i];
      const s = 0.6 + 0.4 * Math.sin(t * 2 + d.p);
      M.makeScale(s, s, s).setPosition(d.x + 0.2 * Math.sin(t * 0.3 * d.s + d.p), d.y + 0.1 * Math.sin(t * 0.5 + d.p), d.z);
      dust.setMatrixAt(i, M);
    }
    dust.instanceMatrix.needsUpdate = true;
    const k = smooth((t - T.s5) / (T.render_until - T.s5));
    look(lerp(0.5, 0.0, k), lerp(1.7, 1.45, k), lerp(6.4, 5.2, k), 0, 1.3, -0.2);
  }
  renderPass.scene = scene;
  composer.render();
  return true;
}

window.renderAt = renderAt;
window.READY = true;
