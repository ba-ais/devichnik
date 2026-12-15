// Original 3D reel "Корова и морковка" for @itaalaybekov  (v2: nicer look).
// Everything is a pure function of time t, so frames can be rendered one by one.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const W = 1080, H = 1920;
const T = window.TIMELINE;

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
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
const phys = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, metalness: 0, ...o });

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

function labelSprite(text, { color = '#151515', bg = '#ffffff', size = 0.5 } = {}) {
  const font = '900 88px Inter';
  const m = document.createElement('canvas').getContext('2d'); m.font = font;
  const tw = m.measureText(text).width;
  const tex = canvasTex(Math.ceil(tw + 120), 160, (g, w, h) => {
    g.shadowColor = 'rgba(0,0,0,0.18)'; g.shadowBlur = 14; g.shadowOffsetY = 5;
    g.fillStyle = bg; g.beginPath(); g.roundRect(10, 8, w - 20, h - 26, 60); g.fill();
    g.shadowColor = 'transparent';
    g.font = font; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillStyle = color; g.fillText(text, w / 2, (h - 18) / 2 + 9);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false }));
  s.renderOrder = 10;
  const a = tex.image.width / tex.image.height;
  s.userData.base = [size * a, size];
  s.scale.set(...s.userData.base, 1);
  return s;
}

function spotTexture(seed) {
  return canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#fbf8f2'; g.fillRect(0, 0, w, h);
    const R = rng(seed);
    g.filter = 'blur(3px)';
    g.fillStyle = '#18181d';
    for (let i = 0; i < 8; i++) {
      const cx = R() * w, cy = 90 + R() * 330, base = 45 + R() * 70;
      for (let k = 0; k < 8; k++) {
        g.beginPath();
        g.ellipse(cx + (R() - .5) * base * 1.5, cy + (R() - .5) * base, base * (0.45 + R() * 0.55), base * (0.35 + R() * 0.45), R() * 3, 0, Math.PI * 2);
        g.fill();
      }
    }
    // subtle fur noise
    g.filter = 'none';
    const R2 = rng(seed + 1);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${R2() < .5 ? '0,0,0' : '255,255,255'},0.035)`;
      g.fillRect(R2() * w, R2() * h, 2, 6);
    }
  });
}

function vGradient(stops) {
  return canvasTex(4, 1024, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    stops.forEach(([o, c]) => gr.addColorStop(o, c));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}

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

const camera = new THREE.PerspectiveCamera(46, W / H, 0.05, 500);
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
const composer = new EffectComposer(renderer, rt);
const renderPass = new RenderPass(new THREE.Scene(), camera);
const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.3, 0.6, 0.9);
composer.addPass(renderPass);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ------------------------------------------------------------ cow
function makeCow() {
  const cow = new THREE.Group();
  const fur = (seed) => phys(0xffffff, { map: spotTexture(seed), roughness: 0.7, sheen: 0.25, sheenRoughness: 0.7, sheenColor: new THREE.Color(0xffffff) });
  const hide = fur(11), hide2 = fur(23);
  const pink = phys(0xf2a7a0, { roughness: 0.45, clearcoat: 0.2 });
  const dark = std(0x1b1b20, { roughness: 0.35 });
  const horn = phys(0xf0e6cf, { roughness: 0.35, clearcoat: 0.4 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), hide);
  body.scale.set(1.55, 0.84, 0.8); body.position.set(0, 1.5, 0); cow.add(body);

  for (const [x, z] of [[0.85, 0.36], [0.85, -0.36], [-0.85, 0.36], [-0.85, -0.36]]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.8, 8, 20), hide2);
    leg.position.set(x, 0.62, z); cow.add(leg);
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.16, 24), dark);
    hoof.position.set(x, 0.08, z); cow.add(hoof);
  }
  const udder = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 20), pink);
  udder.scale.set(1.1, 0.75, 1); udder.position.set(-0.55, 0.82, 0); cow.add(udder);
  for (const [x, z] of [[0.12, 0.12], [0.12, -0.12], [-0.12, 0.12], [-0.12, -0.12]]) {
    const teat = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.1, 4, 10), pink);
    teat.position.set(-0.55 + x, 0.58, z); cow.add(teat);
  }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 1.0, 10), hide2);
  tail.position.set(-1.58, 1.3, 0); tail.rotation.z = -0.22; cow.add(tail);
  const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), dark);
  tuft.scale.set(0.8, 1.6, 0.8); tuft.position.set(-1.69, 0.8, 0); cow.add(tuft);

  const neck = new THREE.Group(); neck.position.set(1.25, 1.75, 0); cow.add(neck);
  const neckMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.45, 10, 32), hide2);
  neckMesh.rotation.z = Math.PI / 2; neckMesh.position.set(0.25, 0, 0); neck.add(neckMesh);
  // red collar with a golden bell
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.055, 16, 64), phys(0xd8342c, { roughness: 0.4, clearcoat: 0.6 }));
  collar.rotation.y = Math.PI / 2; collar.position.set(0.38, 0, 0); neck.add(collar);
  const bellPts = [];
  for (let i = 0; i <= 12; i++) { const u = i / 12; bellPts.push(new THREE.Vector2(0.04 + 0.1 * Math.pow(u, 1.6), 0.2 - u * 0.2)); }
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc44d, metalness: 1, roughness: 0.22 });
  const bell = new THREE.Mesh(new THREE.LatheGeometry(bellPts, 32), gold);
  bell.material.side = THREE.DoubleSide;
  bell.position.set(0.4, -0.68, 0); neck.add(bell);
  const bellTop = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.015, 8, 20), gold);
  bellTop.position.set(0.4, -0.46, 0); neck.add(bellTop);
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), gold); clapper.position.set(0.4, -0.7, 0); neck.add(clapper);

  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), hide);
  head.scale.set(0.56, 0.5, 0.46); head.position.set(0.75, 0.08, 0); neck.add(head);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), pink);
  muzzle.scale.set(0.35, 0.29, 0.41); muzzle.position.set(1.17, -0.1, 0); neck.add(muzzle);
  for (const z of [0.13, -0.13]) {
    const n = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), std(0x6b2f35, { roughness: 0.4 }));
    n.scale.set(0.5, 1, 1); n.position.set(1.5, -0.03, z); neck.add(n);
  }
  // smile
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 8, 32, Math.PI * 0.8), std(0x7a3b3f));
  smile.rotation.set(0, Math.PI / 2, Math.PI + Math.PI * 0.1); smile.position.set(1.47, -0.2, 0); neck.add(smile);
  const eyeParts = [];
  for (const z of [0.3, -0.3]) {
    const eg = new THREE.Group(); eg.position.set(0.98, 0.24, z); neck.add(eg);
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.115, 32, 24), phys(0xffffff, { roughness: 0.15, clearcoat: 1 }));
    eg.add(white);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.078, 32, 24), phys(0x2a1a12, { roughness: 0.1, clearcoat: 1 }));
    pupil.position.set(0.055, 0.01, z * 0.18); eg.add(pupil);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    glint.position.set(0.12, 0.05, z * 0.3); eg.add(glint);
    // eyelid (top cap) for blinking
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.122, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2.3), phys(0xf7f3ea, { roughness: 0.7 }));
    lid.rotation.z = -0.5; eg.add(lid);
    eyeParts.push({ eg, lid });
  }
  for (const s of [1, -1]) {
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.38, 24), horn);
    h.position.set(0.62, 0.55, 0.22 * s); h.rotation.x = 0.55 * s; neck.add(h);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), pink);
    ear.scale.set(0.1, 0.06, 0.23); ear.position.set(0.5, 0.32, 0.53 * s); ear.rotation.x = -0.4 * s; neck.add(ear);
    // rosy cheek
    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.07, 24), new THREE.MeshBasicMaterial({ color: 0xff8f8f, transparent: true, opacity: 0.45 }));
    cheek.position.set(1.0, 0.03, 0.4 * s); cheek.lookAt(new THREE.Vector3(1.6, 0.03, 1.4 * s)); neck.add(cheek);
  }
  for (let i = 0; i < 4; i++) {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), dark);
    hair.position.set(0.66 + (i % 2) * 0.06, 0.52, (i - 1.5) * 0.06); neck.add(hair);
  }
  cow.userData = { neck, muzzle, eyeParts, bell };
  return shadowAll(cow);
}

function makeCarrot(R) {
  const g = new THREE.Group();
  const len = 0.45 + R() * 0.2;
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24; // 0 tip .. 1 top
    const r = 0.085 * Math.pow(u, 0.65) * (1 - 0.05 * Math.sin(u * 46)) * (u > 0.96 ? 1 - (u - 0.96) * 12 : 1);
    pts.push(new THREE.Vector2(Math.max(0.001, r), -len / 2 + u * len));
  }
  const root = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), phys(0xff7417, { roughness: 0.42, clearcoat: 0.25 }));
  g.add(root);
  const leafMat = phys(0x3aa13c, { roughness: 0.5, side: THREE.DoubleSide });
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), leafMat);
    leaf.scale.set(0.022, 0.15, 0.05);
    const a = (i / 5) * Math.PI * 2;
    leaf.position.set(Math.cos(a) * 0.03, len / 2 + 0.12, Math.sin(a) * 0.03);
    leaf.rotation.set(Math.sin(a) * 0.45, a, Math.cos(a) * 0.45);
    g.add(leaf);
  }
  return shadowAll(g);
}

// ------------------------------------------------------------ farm scene
const farm = new THREE.Scene();
farm.environment = envTex; farm.environmentIntensity = 0.35;
const daySky = vGradient([[0, '#5fb2ff'], [0.55, '#a9d8ff'], [1, '#fff3dc']]);
const nightSky = vGradient([[0, '#030620'], [0.6, '#0f1c4f'], [1, '#2b3b78']]);
farm.background = daySky;
farm.fog = new THREE.Fog(0xeaf4ff, 30, 110);
const hemi = new THREE.HemisphereLight(0xe8f4ff, 0x6c9a45, 0.9); farm.add(hemi);
const sun = new THREE.DirectionalLight(0xffe7c4, 2.8);
sun.position.set(9, 13, 8); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 45 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
farm.add(sun);

const groundTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#7cc35b'; g.fillRect(0, 0, w, h);
  const R = rng(8);
  for (let i = 0; i < 400; i++) {
    g.fillStyle = `hsla(${95 + R() * 20},${45 + R() * 15}%,${36 + R() * 18}%,0.35)`;
    g.beginPath(); g.ellipse(R() * w, R() * h, 10 + R() * 40, 6 + R() * 20, R() * 3, 0, 7); g.fill();
  }
}, 40);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), std(0xffffff, { map: groundTex, roughness: 0.95 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; farm.add(ground);

// grass blades with colour gradient
{
  const blade = new THREE.PlaneGeometry(0.045, 0.32, 1, 4);
  blade.translate(0, 0.16, 0);
  const pos = blade.attributes.position, col = [];
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 0.32;
    pos.setX(i, pos.getX(i) * (1 - y * 0.85));
    pos.setZ(i, y * y * 0.08);
    const c = new THREE.Color(0x2f7a2b).lerp(new THREE.Color(0x9be26a), y);
    col.push(c.r, c.g, c.b);
  }
  blade.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  blade.computeVertexNormals();
  const mat = std(0xffffff, { vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  const R = rng(5), n = 14000;
  const inst = new THREE.InstancedMesh(blade, mat, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s3 = new THREE.Vector3();
  const tint = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const r = 0.6 + Math.pow(R(), 0.9) * 15, a = R() * Math.PI * 2;
    v.set(Math.cos(a) * r + 1.5, 0, Math.sin(a) * r);
    e.set((R() - .5) * 0.35, R() * Math.PI * 2, (R() - .5) * 0.35); q.setFromEuler(e);
    const s = 0.6 + R() * 1.0; s3.set(s, s * (0.7 + R() * 0.6), s);
    m.compose(v, q, s3); inst.setMatrixAt(i, m);
    inst.setColorAt(i, tint.setHSL(0.26 + R() * 0.05, 0.4 + R() * 0.2, 0.75 + R() * 0.25));
  }
  inst.receiveShadow = true; farm.add(inst);
}
// daisies
{
  const R = rng(19);
  const petals = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 10, 6), phys(0xffffff, { roughness: 0.5 }), 260);
  const centres = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), phys(0xffc928, { roughness: 0.4 }), 260);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 260; i++) {
    const r = 1.8 + R() * 13, a = R() * Math.PI * 2;
    const x = Math.cos(a) * r + 1.5, z = Math.sin(a) * r, y = 0.18 + R() * 0.1;
    m.makeScale(1, 0.25, 1).setPosition(x, y, z); petals.setMatrixAt(i, m);
    m.makeScale(1, 0.6, 1).setPosition(x, y + 0.02, z); centres.setMatrixAt(i, m);
  }
  farm.add(petals, centres);
}
// clouds
const clouds = new THREE.Group(); farm.add(clouds);
{
  const R = rng(31);
  const mat = std(0xffffff, { roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.25, fog: false });
  for (let c = 0; c < 7; c++) {
    const g = new THREE.Group();
    for (let k = 0; k < 6; k++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), mat);
      s.scale.setScalar(1.2 + R() * 1.4); s.position.set(k * 1.4 - 3.5, R() * 0.8, (R() - .5) * 1.5); g.add(s);
    }
    g.position.set(-35 + c * 13 + R() * 6, 16 + R() * 8, -55 - R() * 20);
    g.scale.setScalar(1 + R() * 0.6);
    clouds.add(g);
  }
}

const cow = makeCow(); farm.add(cow);

const pile = new THREE.Group(); farm.add(pile);
{
  const R = rng(9);
  for (let i = 0; i < 28; i++) {
    const c = makeCarrot(R);
    const r = Math.sqrt(R()) * 0.5, a = R() * Math.PI * 2;
    const layer = i < 17 ? 0 : 1;
    c.position.set(2.1 + Math.cos(a) * r, 0.09 + layer * 0.13, Math.sin(a) * r * 0.9);
    c.rotation.order = 'YXZ';
    c.rotation.set(Math.PI / 2 + (R() - .5) * 0.5, R() * Math.PI * 2, 0);
    pile.add(c);
  }
}

// fence
{
  const wood = phys(0xc89462, { roughness: 0.7 });
  const fence = new THREE.Group();
  for (let i = -12; i <= 12; i++) {
    const p = new THREE.Mesh(new RoundedBoxGeometry(0.16, 1.15, 0.16, 2, 0.03), wood);
    p.position.set(i * 1.6, 0.57, -4.5); fence.add(p);
  }
  for (const y of [0.45, 0.88]) {
    const rail = new THREE.Mesh(new RoundedBoxGeometry(40, 0.13, 0.08, 2, 0.03), wood);
    rail.position.set(0, y, -4.42); fence.add(rail);
  }
  farm.add(shadowAll(fence));
}

// barn with the channel sign
const barnWindows = [];
{
  const barn = new THREE.Group();
  const red = phys(0xc8392f, { roughness: 0.65 }), white = phys(0xf8f4ec, { roughness: 0.6 });
  const box = new THREE.Mesh(new RoundedBoxGeometry(5, 3.2, 4, 2, 0.06), red); box.position.y = 1.6; barn.add(box);
  const roofShape = new THREE.Shape(); roofShape.moveTo(-2.75, 0); roofShape.lineTo(0, 1.7); roofShape.lineTo(2.75, 0); roofShape.closePath();
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: 4.3, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 }), phys(0x5a3a30, { roughness: 0.7 }));
  roof.position.set(0, 3.2, -2.15); barn.add(roof);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.15, 0.06), white); trim.position.set(0, 1.07, 2.01); barn.add(trim);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.9, 0.07), red); door.position.set(0, 1.0, 2.02); barn.add(door);
  for (const s of [1, -1]) {
    const x = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.3, 0.08), white);
    x.position.set(0, 1.0, 2.06); x.rotation.z = 0.66 * s; barn.add(x);
  }
  for (const x of [-1.7, 1.7]) {
    const wf = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.06), white); wf.position.set(x, 1.7, 2.01); barn.add(wf);
    const wm = new THREE.MeshStandardMaterial({ color: 0x2a3550, emissive: 0xffb347, emissiveIntensity: 0, roughness: 0.3 });
    const wg = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.07), wm); wg.position.set(x, 1.7, 2.02); barn.add(wg);
    barnWindows.push(wm);
  }
  const signTex = canvasTex(1024, 220, (g, w, h) => {
    g.fillStyle = '#f8f4ec'; g.beginPath(); g.roundRect(0, 0, w, h, 40); g.fill();
    g.strokeStyle = '#c8392f'; g.lineWidth = 12; g.beginPath(); g.roundRect(14, 14, w - 28, h - 28, 30); g.stroke();
    g.fillStyle = '#c8392f'; g.font = '900 118px Inter'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('itaalaybekov', w / 2, h / 2 + 8);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.73), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.12 }));
  sign.position.set(0, 2.62, 2.05); barn.add(sign);
  barn.position.set(-4.5, 0, -9); barn.rotation.y = 0.45;
  farm.add(shadowAll(barn));
}

// trees
{
  const R = rng(3);
  for (const [x, z, s] of [[-11, -7, 1.3], [3.5, -9, 1.1], [7, -6, 1.4], [-1, -13, 1.6], [10, -12, 1.5], [-8, -15, 1.4], [14, -8, 1.2]]) {
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 1.7, 12), phys(0x8a5a3a, { roughness: 0.8 })); trunk.position.y = 0.85; t.add(trunk);
    for (let k = 0; k < 5; k++) {
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.9 - k * 0.08, 24, 16), phys(new THREE.Color().setHSL(0.28 + R() * 0.04, 0.5, 0.34 + R() * 0.1), { roughness: 0.8 }));
      crown.position.set((R() - .5) * 1.1, 2.0 + R() * 1.0, (R() - .5) * 1.1); t.add(crown);
    }
    t.position.set(x, 0, z); t.scale.setScalar(s); farm.add(shadowAll(t));
  }
}

// ------------------------------------------------------------ night extras
const starField = (() => {
  const R = rng(77), n = 2500, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, el = 0.05 + R() * 1.4, r = 150;
    pos.set([Math.cos(a) * Math.cos(el) * r, Math.sin(el) * r, Math.sin(a) * Math.cos(el) * r], i * 3);
    const b = 0.5 + R() * 0.8; col.set([b, b, b * (0.9 + R() * 0.2)], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.6, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, depthWrite: false }));
  p.visible = false; farm.add(p); return p;
})();
const moon = new THREE.Mesh(new THREE.SphereGeometry(3, 32, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 1.05, 0.9), fog: false }));
moon.position.set(-36.7, 30.5, -35.6); moon.visible = false; farm.add(moon);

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
  const geo = new THREE.ExtrudeGeometry(starShape(0.22, 0.1), { depth: 0.06, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.035, bevelSegments: 3 });
  geo.center();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffd45a, emissive: 0xffb800, emissiveIntensity: 1.1, roughness: 0.3 });
  const R = rng(41);
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.userData = { from: new THREE.Vector3(1.5 + R() * 3, 5 + R() * 3, -1.5 + (R() - .5) * 3), t0: T.s5 + 0.15 + i * 0.22, spin: R() * 6 };
    m.visible = false; farm.add(m); edible.push(m);
  }
}
const fireflies = (() => {
  const R = rng(55), n = 60;
  const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.5, 0.6) }), n);
  inst.userData.d = Array.from({ length: n }, () => ({ x: (R() - .5) * 14 + 1, y: 0.3 + R() * 1.8, z: (R() - .5) * 10, p: R() * 6, s: 0.5 + R() }));
  inst.visible = false; farm.add(inst); return inst;
})();
const moonLight = new THREE.PointLight(0xa8c0ff, 0, 30);
moonLight.position.set(4, 6, 4); farm.add(moonLight);

const milky = (() => {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.55, 0.52, 0), new THREE.Vector3(-0.7, 0.42, 0.8), new THREE.Vector3(-1.5, 1.4, 1.7),
    new THREE.Vector3(-2.6, 4.2, 0.8), new THREE.Vector3(-2.4, 6.5, -2.5),
    new THREE.Vector3(-2, 10, -9), new THREE.Vector3(4, 15, -20), new THREE.Vector3(18, 19, -34), new THREE.Vector3(40, 22, -50),
  ]);
  const R = rng(99), n = 14000;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const p = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const u = i / n;
    curve.getPointAt(u, p);
    const spread = 0.04 + u * u * 6.5;
    const g = () => (R() + R() + R() - 1.5) * spread;
    pos.set([p.x + g(), p.y + g(), p.z + g()], i * 3);
    c.setHSL(0.6 + (R() - .5) * 0.35, 0.7, 0.7 + R() * 0.25);
    if (u < 0.1) c.set(0xffffff);
    const k = 0.85; col.set([c.r * k, c.g * k, c.b * k], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.11, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  pts.visible = false; pts.userData.n = n; farm.add(pts);
  return pts;
})();

// ------------------------------------------------------------ studio scene
const studio = new THREE.Scene();
studio.environment = envTex; studio.environmentIntensity = 0.4;
const CREAM = 0xf3e9da;
studio.background = canvasTex(1080, 1920, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h * 0.42, 50, w / 2, h * 0.45, h * 0.75);
  gr.addColorStop(0, '#fffaf1'); gr.addColorStop(1, '#e8d8c1');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
studio.fog = new THREE.Fog(0xece0cf, 8, 20);
studio.add(new THREE.HemisphereLight(0xffffff, 0xd9c7ad, 0.55));
const key = new THREE.SpotLight(0xfff1de, 38, 30, 0.6, 0.7, 1.6);
key.position.set(3, 8, 5); key.target.position.set(0, 0.8, 0); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.radius = 6;
studio.add(key, key.target);
const rim = new THREE.DirectionalLight(0xcfe2ff, 1.2); rim.position.set(-5, 4, -4); studio.add(rim);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), std(0xeadfce, { roughness: 1 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; studio.add(floor);

function podiumGeo(r, h, bevel = 0.06) {
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(r - bevel, 0)];
  for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * Math.PI / 2; pts.push(new THREE.Vector2(r - bevel + Math.cos(a) * bevel, bevel + Math.sin(a) * bevel)); }
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; pts.push(new THREE.Vector2(r - bevel + Math.cos(a) * bevel, h - bevel + Math.sin(a) * bevel)); }
  pts.push(new THREE.Vector2(0, h));
  return new THREE.LatheGeometry(pts, 96);
}
const woodTex = canvasTex(1024, 256, (g, w, h) => {
  g.fillStyle = '#cf8d4c'; g.fillRect(0, 0, w, h);
  const R = rng(6);
  for (let i = 0; i < 70; i++) {
    g.strokeStyle = `rgba(${120 + R() * 40},${60 + R() * 30},${20},${0.15 + R() * 0.2})`;
    g.lineWidth = 1 + R() * 3; g.beginPath();
    const y = R() * h; g.moveTo(0, y);
    for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.01 + i) * 6);
    g.stroke();
  }
});
const woodMat = phys(0xffffff, { map: woodTex, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3 });
const podium = new THREE.Mesh(podiumGeo(1.3, 0.5), woodMat);
studio.add(shadowAll(podium));

const glassGrp = new THREE.Group(); glassGrp.position.y = 0.5; studio.add(glassGrp);
const GH = 1.7;
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.2, side: THREE.DoubleSide, depthWrite: false });
const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.5, GH, 96, 1, true), glassMat);
glass.position.y = GH / 2; glassGrp.add(glass);
const glassBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 64), glassMat); glassBottom.position.y = 0.03; glassGrp.add(glassBottom);
const glassRim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.014, 12, 96), phys(0xffffff, { roughness: 0.05, transmission: 0, clearcoat: 1, transparent: true, opacity: 0.7 }));
glassRim.rotation.x = Math.PI / 2; glassRim.position.y = GH; glassGrp.add(glassRim);
const MH = 1.32;
const milkMat = new THREE.MeshPhysicalMaterial({ color: 0xfdfdf8, roughness: 0.3, sheen: 0.4, sheenColor: new THREE.Color(0xffffff), clearcoat: 0.3, transparent: true, opacity: 1 });
const milk = new THREE.Mesh(new THREE.CylinderGeometry(0.53, 0.49, MH, 96), milkMat);
milk.position.y = MH / 2 + 0.06; glassGrp.add(milk);
const fatMat = new THREE.MeshPhysicalMaterial({ color: 0xfffdf5, roughness: 0.25, clearcoat: 0.6, transparent: true, opacity: 1 });
const fat = new THREE.Mesh(new THREE.CylinderGeometry(0.535, 0.53, 0.2, 96), fatMat);
fat.position.y = MH + 0.06 + 0.1; glassGrp.add(fat);
shadowAll(glassGrp); glass.castShadow = false;

const studioCarrot = makeCarrot(rng(4)); studioCarrot.scale.setScalar(1.6);
studioCarrot.rotation.set(0, 0.5, Math.PI / 2 - 0.15);
studioCarrot.position.set(0.95, 0.62, 0.35); studio.add(studioCarrot);

const PART = 140;
const partMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.032, 12, 10),
  new THREE.MeshStandardMaterial({ color: 0xff8a1a, emissive: 0xff6a00, emissiveIntensity: 1.3, roughness: 0.4 }), PART);
partMesh.frustumCulled = false; studio.add(partMesh);
const partData = [];
{
  const R = rng(17);
  for (let i = 0; i < PART; i++) {
    const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 0.48;
    partData.push({
      from: new THREE.Vector3(0.95 + (R() - .5) * 0.6, 0.62 + (R() - .5) * 0.08, 0.35 + (R() - .5) * 0.15),
      to: new THREE.Vector3(Math.cos(a) * r, 0.5 + MH + 0.06 + R() * 0.17, Math.sin(a) * r),
      t0: T.s3 + 0.3 + R() * 2.0, dur: 0.75 + R() * 0.35, lift: 0.6 + R() * 0.5,
    });
  }
}
const lblCarotene = labelSprite('КАРОТИН', { color: '#ff6a00', size: 0.24 });
lblCarotene.position.set(0.7, 1.25, 0.7); studio.add(lblCarotene);
const lblFat = labelSprite('МОЛОЧНЫЙ ЖИР', { color: '#151515', size: 0.24 });
lblFat.position.set(-0.1, 2.6, 0.3); studio.add(lblFat);

const butterGrp = new THREE.Group(); studio.add(butterGrp);
const butters = [];
for (const [x, label] of [[-0.55, 'СЕНО'], [0.55, 'МОРКОВКА']]) {
  const g = new THREE.Group(); g.position.x = x;
  const stand = new THREE.Mesh(podiumGeo(0.48, 0.5), woodMat); g.add(stand);
  const plate = new THREE.Mesh(podiumGeo(0.43, 0.05, 0.02), phys(0xffffff, { roughness: 0.15, clearcoat: 1 })); plate.position.y = 0.5; g.add(plate);
  const bm = new THREE.MeshPhysicalMaterial({ color: 0xf6efdc, roughness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.4, sheen: 0.3 });
  const b = new THREE.Mesh(new RoundedBoxGeometry(0.55, 0.32, 0.38, 6, 0.06), bm); b.position.y = 0.72; b.rotation.y = 0.25; g.add(b);
  const l = labelSprite(label, { color: x > 0 ? '#ff6a00' : '#151515', size: 0.17 }); l.position.set(0, 1.2, 0); g.add(l);
  butters.push({ g, mat: bm, label: l });
  butterGrp.add(shadowAll(g));
}
const hay = new THREE.Group(); butterGrp.add(hay);
{
  const R = rng(21);
  const hm = phys(0xe5c46a, { roughness: 0.8 });
  for (let i = 0; i < 40; i++) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.35, 4), hm);
    s.position.set(-1.0 + (R() - .5) * 0.4, 0.03 + R() * 0.05, 0.9 + (R() - .5) * 0.3);
    s.rotation.set(Math.PI / 2 + (R() - .5) * 0.3, 0, R() * Math.PI); hay.add(s);
  }
}
const sideCarrots = new THREE.Group(); butterGrp.add(sideCarrots);
{
  const R = rng(12);
  for (let i = 0; i < 3; i++) {
    const c = makeCarrot(R); c.rotation.order = 'YXZ'; c.rotation.set(Math.PI / 2, 0.3 + i * 0.5, 0);
    c.position.set(0.55 + i * 0.22, 0.09, 1.0 - i * 0.08); sideCarrots.add(c);
  }
}

// ------------------------------------------------------------ per-scene state
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
function look(px, py, pz, tx, ty, tz) { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); }
function bezier(a, b, lift, k, out) {
  const m = tmp2.copy(a).lerp(b, 0.5); m.y += lift;
  const u = 1 - k;
  return out.set(u * u * a.x + 2 * u * k * m.x + k * k * b.x, u * u * a.y + 2 * u * k * m.y + k * k * b.y, u * u * a.z + 2 * u * k * m.z + k * k * b.z);
}
function popSprite(s, t, t0) {
  const k = easeBack((t - t0) / 0.3);
  s.visible = t >= t0 && k > 0.01;
  s.scale.set(s.userData.base[0] * k, s.userData.base[1] * k, 1);
}
function blink(t, times) {
  for (const b of times) { const d = Math.abs(t - b); if (d < 0.09) return 1 - d / 0.09; }
  return 0;
}

function setNight(on) {
  farm.background = on ? nightSky : daySky;
  farm.fog.color.set(on ? 0x1a2758 : 0xeaf4ff);
  farm.environmentIntensity = on ? 0.08 : 0.35;
  hemi.intensity = on ? 0.4 : 0.9;
  hemi.color.set(on ? 0x8aa4ff : 0xe8f4ff);
  hemi.groundColor.set(on ? 0x1b2a3a : 0x6c9a45);
  sun.intensity = on ? 0.9 : 2.8;
  sun.color.set(on ? 0xa8c0ff : 0xffe7c4);
  sun.position.set(on ? -6 : 9, on ? 12 : 13, on ? 6 : 8);
  moonLight.intensity = on ? 35 : 0;
  starField.visible = on; moon.visible = on; fireflies.visible = on; clouds.visible = !on;
  pile.visible = !on;
  barnWindows.forEach((w) => (w.emissiveIntensity = on ? 1.1 : 0));
  bloom.strength = on ? 0.55 : 0.15; bloom.threshold = on ? 0.75 : 0.95; bloom.radius = on ? 0.4 : 0.4;
}

function renderAt(t) {
  const { neck, muzzle, eyeParts, bell } = cow.userData;
  const bl = blink(t, [1.4, 11.3, 14.9]);
  eyeParts.forEach(({ lid }) => (lid.rotation.z = lerp(-0.5, 1.15, bl)));
  bell.rotation.x = 0.15 * Math.sin(t * 6);
  let scene;
  if (t < T.s2) {
    scene = farm; setNight(false); milky.visible = false; edible.forEach((e) => (e.visible = false));
    neck.rotation.z = -1.02 + 0.07 * Math.sin(t * 5.5);
    muzzle.position.y = -0.1 - 0.025 * Math.abs(Math.sin(t * 11));
    clouds.position.x = t * 0.4;
    const k = smooth(t / T.s2);
    look(lerp(5.4, 4.3, k), lerp(1.35, 1.0, k), lerp(3.3, 2.3, k), lerp(1.5, 1.8, k), lerp(0.85, 0.65, k), 0);
  } else if (t < T.s4) {
    scene = studio; glassGrp.visible = true; podium.visible = true; butterGrp.visible = false;
    bloom.strength = 0.12; bloom.threshold = 0.97; bloom.radius = 0.4;
    glassGrp.scale.setScalar(Math.max(0.001, easeBack((t - T.s2) / 0.35)));
    studioCarrot.visible = t >= T.s3;
    studioCarrot.scale.setScalar(1.6 * easeBack((t - T.s3) / 0.3));
    const k3 = clamp((t - T.s3) / (T.s4 - T.s3));
    milkMat.opacity = lerp(1, 0.55, smooth((t - T.s3) / 0.6));
    fatMat.color.set(0xfffdf5).lerp(new THREE.Color(0xf7cb55), smooth((t - T.s3 - 0.9) / 2.0));
    const m = new THREE.Matrix4();
    for (let i = 0; i < PART; i++) {
      const d = partData[i];
      const k = (t - d.t0) / d.dur;
      if (t < T.s3 || k <= 0 || k > 1.25) m.makeScale(0, 0, 0);
      else {
        bezier(d.from, d.to, d.lift, easeOut(Math.min(1, k)), tmp);
        const s = k >= 1 ? 1 - (k - 1) * 4 : 1;
        m.makeScale(s, s, s).setPosition(tmp);
      }
      partMesh.setMatrixAt(i, m);
    }
    partMesh.instanceMatrix.needsUpdate = true;
    partMesh.visible = true;
    popSprite(lblCarotene, t, T.s3 + 0.3);
    popSprite(lblFat, t, T.s3 + 1.6);
    if (t < T.s3) {
      const k = smooth((t - T.s2) / (T.s3 - T.s2));
      look(0, lerp(2.1, 1.95, k), lerp(6.6, 5.8, k), 0, 1.3, 0);
    } else {
      const a = lerp(0.35, -0.12, smooth(k3));
      const r = lerp(5.8, 5.1, k3);
      look(Math.sin(a) * r, lerp(1.9, 2.1, k3), Math.cos(a) * r, 0.3, 1.3, 0);
    }
  } else if (t < T.s5) {
    scene = studio; glassGrp.visible = false; podium.visible = false; studioCarrot.visible = false;
    partMesh.visible = false; lblCarotene.visible = false; lblFat.visible = false; butterGrp.visible = true;
    bloom.strength = 0.1; bloom.threshold = 0.98; bloom.radius = 0.4;
    const k = clamp((t - T.s4) / (T.s5 - T.s4));
    butters.forEach((b, i) => {
      b.g.scale.setScalar(Math.max(0.001, easeBack((t - T.s4 - i * 0.12) / 0.35)));
      popSprite(b.label, t, T.s4 + 0.45 + i * 0.25);
    });
    butters[1].mat.color.set(0xf6efdc).lerp(new THREE.Color(0xf6c43a), smooth((t - T.s4 - 0.7) / 0.8));
    sideCarrots.visible = t > T.s4 + 0.6; hay.visible = t > T.s4 + 0.4;
    look(lerp(0.2, -0.1, k), lerp(2.0, 1.8, k), lerp(4.6, 4.0, k), 0, 0.85, 0);
  } else {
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
    const fm = new THREE.Matrix4();
    fireflies.userData.d.forEach((f, i) => {
      const glow = 0.5 + 0.5 * Math.sin(t * 3 * f.s + f.p);
      fm.makeScale(glow, glow, glow).setPosition(f.x + Math.sin(t * 0.7 + f.p) * 0.3, f.y + Math.sin(t * 1.1 + f.p) * 0.2, f.z + Math.cos(t * 0.6 + f.p) * 0.3);
      fireflies.setMatrixAt(i, fm);
    });
    fireflies.instanceMatrix.needsUpdate = true;
    if (t < T.s6) {
      milky.visible = false;
      const k = smooth((t - T.s5) / (T.s6 - T.s5));
      look(lerp(5.6, 5.0, k), lerp(0.9, 0.8, k), lerp(5.0, 4.3, k), 1.2, lerp(2.4, 2.9, k), -0.5);
    } else {
      milky.visible = true;
      const g = smooth((t - T.s6 - 0.15) / 2.2);
      milky.geometry.setDrawRange(0, Math.floor(milky.userData.n * g));
      const k = smooth((t - T.s6) / (T.end - T.s6));
      look(lerp(0.4, 0.9, k), lerp(0.9, 1.3, k), lerp(12.0, 13.2, k), lerp(-0.6, -0.2, k), lerp(3.6, 5.4, k), -3);
    }
  }
  renderPass.scene = scene;
  composer.render();
  return true;
}

window.renderAt = renderAt;
window.READY = true;
