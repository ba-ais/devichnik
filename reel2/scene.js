// Original 3D reel "Корова и морковка" for @itaalaybekov.
// Everything is a pure function of time t, so frames can be rendered one by one.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const W = 1080, H = 1920;
const T = window.TIMELINE; // scene boundaries, set in index.html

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
const easeBack = (x) => { x = clamp(x); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0, ...o });

function shadowAll(obj) {
  obj.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return obj;
}

function labelSprite(text, { color = '#151515', bg = '#ffffff', size = 0.5 } = {}) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const font = '900 88px Inter';
  ctx.font = font;
  const tw = ctx.measureText(text).width;
  c.width = Math.ceil(tw + 110); c.height = 150;
  const g = c.getContext('2d');
  g.font = font; g.textBaseline = 'middle'; g.textAlign = 'center';
  g.fillStyle = bg;
  const r = 60;
  g.beginPath(); g.roundRect(6, 6, c.width - 12, c.height - 12, r); g.fill();
  g.fillStyle = color; g.fillText(text, c.width / 2, c.height / 2 + 4);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  s.renderOrder = 10;
  s.userData.base = [size * c.width / c.height, size];
  s.scale.set(...s.userData.base, 1);
  return s;
}

function spotTexture(seed) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#f6f3ec'; g.fillRect(0, 0, 1024, 512);
  const R = rng(seed);
  g.fillStyle = '#1d1d22';
  for (let i = 0; i < 9; i++) {
    const cx = R() * 1024, cy = 80 + R() * 352, base = 40 + R() * 70;
    for (let k = 0; k < 7; k++) {
      g.beginPath();
      g.ellipse(cx + (R() - .5) * base * 1.6, cy + (R() - .5) * base, base * (0.5 + R() * 0.6), base * (0.4 + R() * 0.5), R() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function gradientTexture(top, bottom) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 512;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, top); gr.addColorStop(1, bottom);
  g.fillStyle = gr; g.fillRect(0, 0, 4, 512);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ------------------------------------------------------------ renderer
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(46, W / H, 0.05, 400);

// ------------------------------------------------------------ cow
function makeCow() {
  const cow = new THREE.Group();
  const hide = std(0xffffff, { map: spotTexture(11), roughness: 0.7 });
  const hide2 = std(0xffffff, { map: spotTexture(23), roughness: 0.7 });
  const pink = std(0xf0a39b, { roughness: 0.5 });
  const dark = std(0x1a1a1f, { roughness: 0.4 });
  const horn = std(0xeadfc6, { roughness: 0.45 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.78, 1.5, 12, 32), hide);
  body.rotation.z = Math.PI / 2; body.position.set(0, 1.5, 0);
  cow.add(body);

  // legs
  for (const [x, z] of [[0.85, 0.38], [0.85, -0.38], [-0.85, 0.38], [-0.85, -0.38]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 1.05, 18), hide2);
    leg.position.set(x, 0.62, z); cow.add(leg);
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.16, 18), dark);
    hoof.position.set(x, 0.08, z); cow.add(hoof);
  }
  // udder
  const udder = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 16), pink);
  udder.scale.set(1.1, 0.75, 1); udder.position.set(-0.55, 0.85, 0); cow.add(udder);
  for (const [x, z] of [[0.12, 0.12], [0.12, -0.12], [-0.12, 0.12], [-0.12, -0.12]]) {
    const teat = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.16, 10), pink);
    teat.position.set(-0.55 + x, 0.6, z); cow.add(teat);
  }
  // tail
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.0, 8), hide2);
  tail.position.set(-1.62, 1.35, 0); tail.rotation.z = -0.25; cow.add(tail);
  const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), dark);
  tuft.scale.set(0.8, 1.5, 0.8); tuft.position.set(-1.74, 0.85, 0); cow.add(tuft);

  // head on a neck pivot
  const neck = new THREE.Group(); neck.position.set(1.25, 1.75, 0); cow.add(neck);
  const neckMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.45, 8, 24), hide2);
  neckMesh.rotation.z = Math.PI / 2; neckMesh.position.set(0.25, 0, 0); neck.add(neckMesh);
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), hide);
  head.scale.set(0.55, 0.5, 0.45); head.position.set(0.75, 0.08, 0); neck.add(head);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), pink);
  muzzle.scale.set(0.34, 0.29, 0.4); muzzle.position.set(1.17, -0.1, 0); neck.add(muzzle);
  for (const z of [0.13, -0.13]) {
    const n = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), dark);
    n.scale.set(0.6, 1, 1); n.position.set(1.49, -0.04, z); neck.add(n);
  }
  const eyes = [];
  for (const z of [0.3, -0.3]) {
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), std(0xffffff, { roughness: 0.2 }));
    white.position.set(0.98, 0.24, z); neck.add(white);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 16), std(0x111114, { roughness: 0.1 }));
    pupil.position.set(1.04, 0.25, z * 1.2); neck.add(pupil);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    glint.position.set(1.1, 0.29, z * 1.3); neck.add(glint);
    eyes.push(white);
  }
  for (const s of [1, -1]) {
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.38, 14), horn);
    h.position.set(0.62, 0.55, 0.22 * s); h.rotation.x = 0.55 * s; neck.add(h);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), pink);
    ear.scale.set(0.1, 0.06, 0.22); ear.position.set(0.5, 0.32, 0.52 * s); ear.rotation.x = -0.4 * s; neck.add(ear);
  }
  cow.userData = { neck, muzzle };
  return shadowAll(cow);
}

function makeCarrot(R) {
  const g = new THREE.Group();
  const len = 0.45 + R() * 0.2;
  const root = new THREE.Mesh(new THREE.ConeGeometry(0.075, len, 14), std(0xff7a1a, { roughness: 0.5 }));
  root.rotation.z = Math.PI; g.add(root);
  for (let i = 0; i < 3; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.22, 6), std(0x3f9e3a));
    leaf.position.set((i - 1) * 0.025, len / 2 + 0.1, 0); leaf.rotation.z = (i - 1) * 0.35; g.add(leaf);
  }
  return shadowAll(g);
}

// ------------------------------------------------------------ farm scene
const farm = new THREE.Scene();
const daySky = gradientTexture('#7fc3ff', '#dff1ff');
const nightSky = gradientTexture('#060c2e', '#24346e');
farm.background = daySky;
farm.fog = new THREE.Fog(0xdff1ff, 25, 90);
const hemi = new THREE.HemisphereLight(0xdff1ff, 0x6c9a45, 1.1); farm.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2dc, 2.4);
sun.position.set(8, 14, 9); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
sun.shadow.bias = -0.0005;
farm.add(sun);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), std(0x79c15a, { roughness: 0.95 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; farm.add(ground);

// grass tufts
{
  const R = rng(5);
  const geo = new THREE.ConeGeometry(0.035, 0.22, 4);
  const mat = std(0x5ea945, { roughness: 0.9 });
  const n = 5000;
  const inst = new THREE.InstancedMesh(geo, mat, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < n; i++) {
    const r = 1 + Math.pow(R(), 0.8) * 14, a = R() * Math.PI * 2;
    e.set((R() - .5) * 0.5, R() * 3, (R() - .5) * 0.5); q.setFromEuler(e);
    const s = 0.6 + R() * 0.9;
    m.compose(new THREE.Vector3(Math.cos(a) * r + 1, 0.08 * s, Math.sin(a) * r), q, new THREE.Vector3(s, s, s));
    inst.setMatrixAt(i, m);
    inst.setColorAt(i, new THREE.Color().setHSL(0.29 + R() * 0.04, 0.5, 0.38 + R() * 0.12));
  }
  inst.receiveShadow = true; farm.add(inst);
}

const cow = makeCow(); farm.add(cow);

// carrot pile in front of the cow
const pile = new THREE.Group(); farm.add(pile);
{
  const R = rng(9);
  for (let i = 0; i < 26; i++) {
    const c = makeCarrot(R);
    const r = Math.sqrt(R()) * 0.5, a = R() * Math.PI * 2;
    const layer = i < 16 ? 0 : 1;
    c.position.set(2.1 + Math.cos(a) * r, 0.08 + layer * 0.12, Math.sin(a) * r * 0.9);
    c.rotation.set(Math.PI / 2 + (R() - .5) * 0.6, 0, R() * Math.PI * 2);
    c.rotation.order = 'YXZ';
    pile.add(c);
  }
}

// fence
{
  const wood = std(0xc59160, { roughness: 0.8 });
  const fence = new THREE.Group();
  for (let i = -10; i <= 10; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, 0.14), wood);
    p.position.set(i * 1.6, 0.55, -4.5); fence.add(p);
  }
  for (const y of [0.45, 0.85]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(32, 0.12, 0.08), wood);
    rail.position.set(0, y, -4.45); fence.add(rail);
  }
  farm.add(shadowAll(fence));
}

// barn with the channel sign
{
  const barn = new THREE.Group();
  const red = std(0xc23b32, { roughness: 0.7 }), white = std(0xf7f3ea);
  const box = new THREE.Mesh(new THREE.BoxGeometry(5, 3.2, 4), red); box.position.y = 1.6; barn.add(box);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 4.3, 3, 1), std(0x5b3a2e));
  roof.rotation.x = Math.PI / 2; roof.rotation.y = Math.PI / 2; roof.scale.set(1.05, 1, 0.55); roof.position.y = 3.95;
  roof.rotation.order = 'YXZ'; barn.add(roof);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.0, 0.05), white); door.position.set(0, 1.0, 2.01); barn.add(door);
  const doorIn = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.8, 0.06), red); doorIn.position.set(0, 1.0, 2.02); barn.add(doorIn);
  // sign
  const c = document.createElement('canvas'); c.width = 1024; c.height = 220;
  const g = c.getContext('2d');
  g.fillStyle = '#f7f3ea'; g.beginPath(); g.roundRect(0, 0, 1024, 220, 40); g.fill();
  g.fillStyle = '#c23b32'; g.font = '900 120px Inter'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('itaalaybekov', 512, 118);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.73), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
  sign.position.set(0, 2.55, 2.04); barn.add(sign);
  barn.position.set(-4.5, 0, -9); barn.rotation.y = 0.45;
  farm.add(shadowAll(barn));
}

// trees
{
  const R = rng(3);
  for (const [x, z, s] of [[-11, -7, 1.3], [3.5, -9, 1.1], [7, -6, 1.4], [-1, -13, 1.6], [10, -12, 1.5], [-8, -15, 1.4]]) {
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 1.6, 10), std(0x8a5a3a)); trunk.position.y = 0.8; t.add(trunk);
    for (let k = 0; k < 3; k++) {
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1 - k * 0.15, 0), std(new THREE.Color().setHSL(0.3, 0.45, 0.33 + R() * 0.08), { flatShading: true }));
      crown.position.set((R() - .5) * 0.8, 2.1 + k * 0.6, (R() - .5) * 0.8); t.add(crown);
    }
    t.position.set(x, 0, z); t.scale.setScalar(s); farm.add(shadowAll(t));
  }
}

// night: background stars, edible stars, milky way
const starField = (() => {
  const R = rng(77), n = 1500, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, el = 0.05 + R() * 1.4, r = 120;
    pos.set([Math.cos(a) * Math.cos(el) * r, Math.sin(el) * r, Math.sin(a) * Math.cos(el) * r], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, fog: false, transparent: true }));
  p.visible = false; farm.add(p); return p;
})();

function starShape(r1, r2) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? r2 : r1, a = Math.PI / 2 + i * Math.PI / 5;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath(); return s;
}
const edible = [];
{
  const geo = new THREE.ExtrudeGeometry(starShape(0.22, 0.1), { depth: 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
  geo.center();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffd45a, emissive: 0xffb800, emissiveIntensity: 1.6, roughness: 0.3 });
  const R = rng(41);
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.userData = { from: new THREE.Vector3(1.5 + R() * 3, 5 + R() * 3, -1.5 + (R() - .5) * 3), t0: T.s5 + 0.15 + i * 0.22, spin: R() * 6 };
    m.visible = false; farm.add(m); edible.push(m);
  }
}
const moonLight = new THREE.PointLight(0x9fb8ff, 0, 30);
moonLight.position.set(4, 6, 4); farm.add(moonLight);

const milky = (() => {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.55, 0.52, 0), new THREE.Vector3(-0.7, 0.42, 0.8), new THREE.Vector3(-1.5, 1.4, 1.7),
    new THREE.Vector3(-2.6, 4.2, 0.8), new THREE.Vector3(-2.4, 6.5, -2.5),
    new THREE.Vector3(-2, 10, -9), new THREE.Vector3(4, 15, -20), new THREE.Vector3(18, 19, -34), new THREE.Vector3(40, 22, -50),
  ]);
  const R = rng(99), n = 9000;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const p = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const u = i / n;
    curve.getPointAt(u, p);
    const spread = 0.05 + u * u * 6;
    const g = () => (R() + R() + R() - 1.5) * spread;
    pos.set([p.x + g(), p.y + g(), p.z + g()], i * 3);
    c.setHSL(0.58 + (R() - .5) * 0.25, 0.6, 0.75 + R() * 0.2);
    if (u < 0.08) c.set(0xffffff);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.12, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  pts.visible = false; pts.userData.n = n; farm.add(pts);
  return pts;
})();

// ------------------------------------------------------------ studio scene
const studio = new THREE.Scene();
const CREAM = 0xf1e7d8;
studio.background = new THREE.Color(CREAM);
studio.fog = new THREE.Fog(CREAM, 9, 22);
studio.add(new THREE.HemisphereLight(0xffffff, 0xd9c7ad, 1.25));
const key = new THREE.DirectionalLight(0xfff4e6, 2.3);
key.position.set(4, 8, 5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 30 });
key.shadow.radius = 6; key.shadow.bias = -0.0005;
studio.add(key);
const rim = new THREE.DirectionalLight(0xbfd8ff, 0.8); rim.position.set(-5, 4, -4); studio.add(rim);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), std(CREAM, { roughness: 1 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; studio.add(floor);

const woodMat = std(0xc98a4b, { roughness: 0.55 });
const podium = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.3, 0.5, 64), woodMat);
podium.position.y = 0.25; studio.add(shadowAll(podium));

// glass of milk
const glassGrp = new THREE.Group(); glassGrp.position.y = 0.5; studio.add(glassGrp);
const GH = 1.7;
const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.5, GH, 64, 1, true),
  new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }));
glass.position.y = GH / 2; glassGrp.add(glass);
const glassRim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.015, 8, 64), std(0xffffff, { roughness: 0.1 }));
glassRim.rotation.x = Math.PI / 2; glassRim.position.y = GH; glassGrp.add(glassRim);
const MH = 1.32;
const milkMat = new THREE.MeshStandardMaterial({ color: 0xfdfdf8, roughness: 0.35, transparent: true, opacity: 1 });
const milk = new THREE.Mesh(new THREE.CylinderGeometry(0.535, 0.49, MH, 64), milkMat);
milk.position.y = MH / 2 + 0.02; glassGrp.add(milk);
const fatMat = new THREE.MeshStandardMaterial({ color: 0xfffdf5, roughness: 0.3, transparent: true, opacity: 1 });
const fat = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.535, 0.2, 64), fatMat);
fat.position.y = MH + 0.02 + 0.1; glassGrp.add(fat);
shadowAll(glassGrp);
glass.castShadow = false;

const studioCarrot = makeCarrot(rng(4)); studioCarrot.scale.setScalar(1.6);
studioCarrot.rotation.set(0, 0.5, Math.PI / 2 - 0.15);
studioCarrot.position.set(0.95, 0.62, 0.35); studio.add(studioCarrot);

// carotene particles
const PART = 110;
const partMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 10, 8),
  new THREE.MeshStandardMaterial({ color: 0xff8a1a, emissive: 0xff6a00, emissiveIntensity: 0.9, roughness: 0.4 }), PART);
partMesh.frustumCulled = false; studio.add(partMesh);
const partData = [];
{
  const R = rng(17);
  for (let i = 0; i < PART; i++) {
    const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 0.48;
    partData.push({
      from: new THREE.Vector3(0.95 + (R() - .5) * 0.6, 0.62 + (R() - .5) * 0.08, 0.35 + (R() - .5) * 0.15),
      to: new THREE.Vector3(Math.cos(a) * r, 0.5 + MH + 0.02 + R() * 0.17, Math.sin(a) * r),
      t0: T.s3 + 0.35 + R() * 2.3, dur: 0.8 + R() * 0.4, lift: 0.6 + R() * 0.5,
    });
  }
}
const lblCarotene = labelSprite('КАРОТИН', { color: '#ff6a00', size: 0.24 });
lblCarotene.position.set(0.7, 1.25, 0.7); studio.add(lblCarotene);
const lblFat = labelSprite('МОЛОЧНЫЙ ЖИР', { color: '#151515', size: 0.24 });
lblFat.position.set(-0.1, 2.6, 0.3); studio.add(lblFat);

// butter comparison
const butterGrp = new THREE.Group(); studio.add(butterGrp);
const butters = [];
for (const [x, label] of [[-0.55, 'СЕНО'], [0.55, 'МОРКОВКА']]) {
  const g = new THREE.Group(); g.position.x = x;
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.5, 0.5, 48), woodMat); stand.position.y = 0.25; g.add(stand);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.39, 0.05, 48), std(0xffffff, { roughness: 0.25 })); plate.position.y = 0.53; g.add(plate);
  const bm = new THREE.MeshStandardMaterial({ color: 0xf6efdc, roughness: 0.45 });
  const b = new THREE.Mesh(new RoundedBoxGeometry(0.55, 0.32, 0.38, 4, 0.05), bm); b.position.y = 0.72; b.rotation.y = 0.25; g.add(b);
  const l = labelSprite(label, { color: x > 0 ? '#ff6a00' : '#151515', size: 0.17 }); l.position.set(0, 1.2, 0); g.add(l);
  butters.push({ g, mat: bm, label: l });
  butterGrp.add(shadowAll(g));
}
const sideCarrots = new THREE.Group(); butterGrp.add(sideCarrots);
{
  const R = rng(12);
  for (let i = 0; i < 3; i++) {
    const c = makeCarrot(R); c.rotation.set(Math.PI / 2, 0, 0.3 + i * 0.5); c.rotation.order = 'YXZ';
    c.position.set(0.55 + i * 0.22, 0.08, 1.0 - i * 0.08); sideCarrots.add(c);
  }
}

// ------------------------------------------------------------ per-scene state
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
function look(px, py, pz, tx, ty, tz) { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); }
function bezier(a, b, lift, k, out) {
  const m = tmp2.copy(a).lerp(b, 0.5); m.y += lift;
  const u = 1 - k;
  return out.set(
    u * u * a.x + 2 * u * k * m.x + k * k * b.x,
    u * u * a.y + 2 * u * k * m.y + k * k * b.y,
    u * u * a.z + 2 * u * k * m.z + k * k * b.z);
}
function popSprite(s, t, t0, t1 = 1e9) {
  const k = easeBack((t - t0) / 0.3) * (t > t1 ? 1 - smooth((t - t1) / 0.2) : 1);
  s.visible = t >= t0 && k > 0.01;
  s.scale.set(s.userData.base[0] * k, s.userData.base[1] * k, 1);
}

function setNight(on) {
  farm.background = on ? nightSky : daySky;
  farm.fog.color.set(on ? 0x24346e : 0xdff1ff);
  hemi.intensity = on ? 0.35 : 1.1;
  hemi.color.set(on ? 0x8aa4ff : 0xdff1ff);
  hemi.groundColor.set(on ? 0x1b2a3a : 0x6c9a45);
  sun.intensity = on ? 0.55 : 2.4;
  sun.color.set(on ? 0x9fb8ff : 0xfff2dc);
  moonLight.intensity = on ? 30 : 0;
  starField.visible = on;
  pile.visible = !on;
}

function renderAt(t) {
  const { neck, muzzle } = cow.userData;
  let scene;
  if (t < T.s2) {
    // S1: cow grazing carrots, push-in
    scene = farm; setNight(false); milky.visible = false; edible.forEach((e) => (e.visible = false));
    neck.rotation.z = -1.02 + 0.07 * Math.sin(t * 5.5);
    muzzle.position.y = -0.1 - 0.025 * Math.abs(Math.sin(t * 11));
    const k = smooth(t / T.s2);
    look(lerp(5.4, 4.3, k), lerp(1.35, 1.0, k), lerp(3.3, 2.3, k), lerp(1.5, 1.8, k), lerp(0.85, 0.65, k), 0);
  } else if (t < T.s4) {
    // S2 + S3: glass of milk, carotene goes into the fat layer
    scene = studio; glassGrp.visible = true; podium.visible = true; butterGrp.visible = false;
    const pop = easeBack((t - T.s2) / 0.35);
    glassGrp.scale.setScalar(Math.max(0.001, pop));
    studioCarrot.visible = t >= T.s3;
    studioCarrot.scale.setScalar(1.6 * easeBack((t - T.s3) / 0.3));
    const k3 = clamp((t - T.s3) / (T.s4 - T.s3));
    milkMat.opacity = lerp(1, 0.55, smooth((t - T.s3) / 0.6));
    fatMat.color.set(0xfffdf5).lerp(new THREE.Color(0xf7cf63), smooth((t - T.s3 - 1.0) / 2.2));
    const m = new THREE.Matrix4();
    for (let i = 0; i < PART; i++) {
      const d = partData[i];
      const k = (t - d.t0) / d.dur;
      if (t < T.s3 || k <= 0) { m.makeScale(0, 0, 0); }
      else {
        bezier(d.from, d.to, d.lift, easeOut(Math.min(1, k)), tmp);
        const s = k >= 1 ? 0.75 : 1;
        m.makeScale(s, s, s).setPosition(tmp);
      }
      partMesh.setMatrixAt(i, m);
    }
    partMesh.instanceMatrix.needsUpdate = true;
    partMesh.visible = true;
    popSprite(lblCarotene, t, T.s3 + 0.35);
    popSprite(lblFat, t, T.s3 + 1.9);
    if (t < T.s3) {
      const k = smooth((t - T.s2) / (T.s3 - T.s2));
      look(0, lerp(2.1, 1.95, k), lerp(6.6, 5.8, k), 0, 1.3, 0);
    } else {
      const a = lerp(0.35, -0.12, smooth(k3));
      const r = lerp(5.8, 5.1, k3);
      look(Math.sin(a) * r, lerp(1.9, 2.1, k3), Math.cos(a) * r, 0.3, 1.3, 0);
    }
  } else if (t < T.s5) {
    // S4: butter comparison
    scene = studio; glassGrp.visible = false; podium.visible = false; studioCarrot.visible = false;
    partMesh.visible = false; lblCarotene.visible = false; lblFat.visible = false; butterGrp.visible = true;
    const k = clamp((t - T.s4) / (T.s5 - T.s4));
    butters.forEach((b, i) => {
      b.g.scale.setScalar(Math.max(0.001, easeBack((t - T.s4 - i * 0.12) / 0.35)));
      popSprite(b.label, t, T.s4 + 0.5 + i * 0.25);
    });
    butters[1].mat.color.set(0xf6efdc).lerp(new THREE.Color(0xf6c63c), smooth((t - T.s4 - 0.8) / 0.8));
    sideCarrots.visible = t > T.s4 + 0.7;
    look(lerp(0.2, -0.1, k), lerp(2.0, 1.8, k), lerp(4.6, 4.0, k), 0, 0.85, 0);
  } else {
    // S5: night, cow eats stars; S6: milky way from the udder
    scene = farm; setNight(true);
    const up = smooth((t - T.s5) / 0.6);
    neck.rotation.z = lerp(-0.2, 0.55, up) + 0.04 * Math.sin(t * 4);
    muzzle.position.y = -0.1 - 0.03 * Math.abs(Math.sin(t * 10));
    cow.updateMatrixWorld(true);
    const mouth = muzzle.getWorldPosition(new THREE.Vector3());
    edible.forEach((e) => {
      const k = (t - e.userData.t0) / 0.9;
      e.visible = t < T.s6 && k > 0 && k < 1;
      if (e.visible) {
        e.position.copy(e.userData.from).lerp(mouth, easeOut(k) * 0.5 + k * 0.5);
        e.rotation.set(0.3, t * 3 + e.userData.spin, t * 2);
        e.scale.setScalar(k > 0.8 ? (1 - k) * 5 : 1);
      }
    });
    if (t < T.s6) {
      milky.visible = false;
      const k = smooth((t - T.s5) / (T.s6 - T.s5));
      look(lerp(5.6, 5.0, k), lerp(0.9, 0.8, k), lerp(5.0, 4.3, k), 1.2, lerp(2.4, 2.9, k), -0.5);
    } else {
      milky.visible = true;
      const g = smooth((t - T.s6 - 0.15) / 2.4);
      milky.geometry.setDrawRange(0, Math.floor(milky.userData.n * g));
      const k = smooth((t - T.s6) / (T.end - T.s6));
      look(lerp(0.4, 0.9, k), lerp(0.9, 1.3, k), lerp(12.0, 13.2, k), lerp(-0.6, -0.2, k), lerp(3.6, 5.4, k), -3);
    }
  }
  renderer.render(scene, camera);
  return true;
}

window.renderAt = renderAt;
window.READY = true;
