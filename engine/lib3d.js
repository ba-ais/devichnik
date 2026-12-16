// Shared three.js toolkit for the 3D explainer reels (Melek Tash look: deep green, gold, cream).
// A reel's scene.js does:  import * as K from '/engine/lib3d.js';  then builds scenes and sets window.renderAt.
// Everything is a pure function of time t (seconds); randomness only through rng(seed).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export { THREE, RoundedBoxGeometry, mergeGeometries };
export const T = window.TIMELINE;
export const [W, H] = T.render_size || [1080, 1920];
export const FOREST = 0x16211a, GOLD = 0xc9a45c, CREAM = 0xefe9df;

for (const [fam, url, weight] of [['Lora', '/engine/fonts/Lora-Bold.ttf', '700'], ['Montserrat', '/engine/fonts/Montserrat-ExtraBold.ttf', '800']]) {
  const f = new FontFace(fam, `url(${url})`, { weight }); await f.load(); document.fonts.add(f);
}

// ------------------------------------------------------------ math
export function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
export const easeIn = (x) => Math.pow(clamp(x), 3);
export const easeInOut = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const easeBack = (x) => { x = clamp(x); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
/** time of a timeline point: at('s3'), at('s3', 0.5), line start lineAt(4) (1-based) */
export const at = (k, d = 0) => T[k] + d;
export const lineAt = (i, d = 0) => T.lines[i - 1] + d;
export const lineEnd = (i) => T.lines[i - 1] + T.durs[i - 1];
/** 0..1 progress of t inside the scene [s_k, s_k+1) */
export function sceneK(t, k, next) { return clamp((t - T[k]) / ((T[next] ?? T.card) - T[k])); }

// ------------------------------------------------------------ materials + textures
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
export const phys = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, metalness: 0, ...o });
export const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...o });
export const goldMat = () => phys(GOLD, { metalness: 1, roughness: 0.28, clearcoat: 0.3 });
export function shadowAll(obj, cast = true, recv = true) {
  obj.traverse((m) => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = recv; } });
  return obj;
}
export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  if (repeat) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(...(Array.isArray(repeat) ? repeat : [repeat, repeat])); }
  return tex;
}
export function vGradient(stops) {
  return canvasTex(4, 1024, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    stops.forEach(([o, c]) => gr.addColorStop(o, c));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}
export function noise3(x, y, z, seed = 0) {
  return (Math.sin(x * 3.1 + seed) * Math.sin(y * 2.7 + seed * 1.3) * Math.sin(z * 3.7 + seed * 0.7)
    + 0.5 * Math.sin(x * 7.3 + z * 5.1 + seed) * Math.sin(y * 6.1 + seed * 2.1)) / 1.5;
}
export function displace(geo, amp, seed) {
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + amp * noise3(v.x, v.y, v.z, seed));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}
export const marbleTex = canvasTex(1024, 1024, (g, w, h) => {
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
export function crystalGeo(r, h, tip) {
  const body = new THREE.CylinderGeometry(r, r * 1.04, h, 6, 1, true); body.translate(0, h / 2, 0);
  const cone = new THREE.ConeGeometry(r, tip, 6, 1, true); cone.translate(0, h + tip / 2, 0);
  const g = mergeGeometries([body.toNonIndexed(), cone.toNonIndexed()]);
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------ stones
// [base colour, accent colour, kind of pattern]
export const STONES = {
  amethyst: ['#7d3fc4', '#c9a2f2', 'bands'],
  citrine: ['#d98a17', '#ffd27a', 'bands'],
  rose: ['#e9a9b8', '#fbe3ea', 'cloud'],
  turquoise: ['#2fb3a8', '#5a4a3a', 'web'],
  turquoise_green: ['#6fa86b', '#4c4030', 'web'],
  lapis: ['#1f3a9e', '#e8c45a', 'flecks'],
  tiger: ['#a8661c', '#f3c264', 'stripes'],
  obsidian: ['#141414', '#4a4a52', 'cloud'],
  jade: ['#2f8a55', '#9fd8a8', 'cloud'],
  howlite: ['#ecebe6', '#7d7a75', 'veins'],
  carnelian: ['#c8471c', '#f08a4a', 'cloud'],
  moonstone: ['#dfe3ea', '#b9d0ff', 'cloud'],
  quartz: ['#e9eef3', '#ffffff', 'cloud'],
  plastic: ['#8a4bd0', '#8a4bd0', 'flat'],
  glass: ['#8a4bd0', '#8a4bd0', 'flat'],
};
const _stoneTex = new Map();
/** equirectangular colour map for a sphere bead; `lit` = brighter inner structure (for back-light) */
export function stoneTex(kind, seed = 1, lit = false) {
  const key = `${kind}:${seed}:${lit}`;
  if (_stoneTex.has(key)) return _stoneTex.get(key);
  const [base, acc, pat] = STONES[kind];
  const R = rng(seed * 97 + kind.length * 13);
  const tex = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    if (pat === 'flat') {
      if (lit) { g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, 0, w, h); }
      return;
    }
    const wave = (y0, amp, f, ph) => (x) => y0 + amp * Math.sin(x * f + ph) + amp * 0.5 * Math.sin(x * f * 2.3 + ph * 1.7);
    if (pat === 'bands' || pat === 'stripes') {
      const n = pat === 'bands' ? 9 : 14;
      for (let i = 0; i < n; i++) {
        const f = wave(R() * h, 8 + R() * 20, (1 + R() * 3) * Math.PI * 2 / w, R() * 6);
        g.strokeStyle = acc; g.globalAlpha = (lit ? 0.5 : 0.22) + R() * 0.25; g.lineWidth = 3 + R() * (pat === 'stripes' ? 16 : 26);
        g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, f(x)); g.stroke();
      }
      g.globalAlpha = 1;
      if (pat === 'bands') { // darker zones + white streaks
        for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(40,10,70,${0.12 + R() * 0.15})`; g.beginPath(); g.ellipse(R() * w, R() * h, 40 + R() * 90, 20 + R() * 50, R() * 3, 0, 7); g.fill(); }
        for (let i = 0; i < 6; i++) {
          g.strokeStyle = `rgba(255,255,255,${lit ? 0.6 : 0.3})`; g.lineWidth = 1 + R() * 2;
          g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y);
          for (let k = 0; k < 6; k++) { x += (R() - 0.3) * 40; y += (R() - 0.5) * 30; g.lineTo(x, y); }
          g.stroke();
        }
      }
    }
    if (pat === 'cloud' || pat === 'veins') {
      for (let i = 0; i < 40; i++) {
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        gr.addColorStop(0, acc); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.save(); g.translate(R() * w, R() * h); g.scale(20 + R() * 70, 10 + R() * 40);
        g.globalAlpha = (lit ? 0.35 : 0.18) * (0.4 + R()); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
      }
      g.globalAlpha = 1;
      if (pat === 'veins' || kind === 'quartz' || kind === 'rose') {
        for (let i = 0; i < (pat === 'veins' ? 12 : 4); i++) {
          g.strokeStyle = pat === 'veins' ? acc : `rgba(255,255,255,${lit ? 0.8 : 0.35})`; g.lineWidth = 1 + R() * 2.5;
          g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y);
          for (let k = 0; k < 9; k++) { x += (R() - 0.5) * 50; y += (R() - 0.5) * 30; g.lineTo(x, y); }
          g.stroke();
        }
      }
    }
    if (pat === 'web') { // turquoise matrix
      g.strokeStyle = acc; g.lineCap = 'round';
      for (let i = 0; i < 26; i++) {
        g.lineWidth = 1 + R() * 3; g.globalAlpha = 0.5 + R() * 0.5;
        g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y);
        for (let k = 0; k < 5; k++) { x += (R() - 0.5) * 70; y += (R() - 0.5) * 50; g.lineTo(x, y); }
        g.stroke();
      }
      g.globalAlpha = 1;
      for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.12})`; g.beginPath(); g.arc(R() * w, R() * h, 4 + R() * 14, 0, 7); g.fill(); }
    }
    if (pat === 'flecks') { // lapis: calcite streaks + pyrite gold flecks
      for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(20,40,${130 + R() * 60},${0.3 + R() * 0.3})`; g.beginPath(); g.ellipse(R() * w, R() * h, 20 + R() * 60, 8 + R() * 30, R() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 6; i++) {
        g.strokeStyle = 'rgba(230,235,245,0.35)'; g.lineWidth = 2 + R() * 5;
        g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y);
        for (let k = 0; k < 4; k++) { x += (R() - 0.5) * 80; y += (R() - 0.5) * 30; g.lineTo(x, y); }
        g.stroke();
      }
      for (let i = 0; i < 160; i++) { g.fillStyle = acc; g.globalAlpha = 0.5 + R() * 0.5; g.fillRect(R() * w, R() * h, 1 + R() * 4, 1 + R() * 3); }
      g.globalAlpha = 1;
    }
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${R() * 0.05})`; g.fillRect(R() * w, R() * h, 2, 2); }
  });
  _stoneTex.set(key, tex);
  return tex;
}
export function beadMat(kind, seed = 1) {
  const translucent = ['amethyst', 'citrine', 'rose', 'quartz', 'moonstone'].includes(kind);
  const m = phys(0xffffff, {
    map: stoneTex(kind, seed), roughness: kind === 'plastic' ? 0.35 : 0.12, clearcoat: 1, clearcoatRoughness: kind === 'plastic' ? 0.3 : 0.06,
    envMapIntensity: 1.3, sheen: translucent ? 0.3 : 0,
  });
  if (kind === 'lapis') { m.emissiveMap = stoneTex(kind, seed); m.emissive = new THREE.Color(0x221a06); }
  if (translucent) { m.emissive = new THREE.Color(STONES[kind][0]).multiplyScalar(0.18); }
  if (kind === 'glass') { m.transparent = true; m.opacity = 0.62; m.depthWrite = false; m.roughness = 0.02; }
  return m;
}
const _beadGeo = new THREE.SphereGeometry(1, 40, 28);
export function makeBead(kind, r = 0.1, seed = 1) {
  const m = new THREE.Mesh(_beadGeo, beadMat(kind, seed));
  m.scale.setScalar(r); m.castShadow = true; m.receiveShadow = true;
  m.rotation.set(seed * 1.3, seed * 2.1, seed * 0.7);
  m.userData.kind = kind;
  return m;
}
/** ring of beads in the XZ plane (centre at 0), elastic cord, optional gold spacer bead */
export function makeBracelet({ kinds = ['amethyst'], n = 18, R = 0.42, r = null, seed = 1, spacer = true } = {}) {
  const g = new THREE.Group();
  r = r ?? Math.PI * R / n * 0.96;
  const beads = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const isSpacer = spacer && i === 0;
    const b = isSpacer ? new THREE.Mesh(_beadGeo, goldMat()) : makeBead(kinds[i % kinds.length], r, seed * 31 + i);
    if (isSpacer) { b.scale.setScalar(r * 0.75); b.castShadow = true; }
    b.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
    g.add(b); beads.push(b);
  }
  const cord = new THREE.Mesh(new THREE.TorusGeometry(R, r * 0.12, 8, 96), std(0xe8e2d6, { roughness: 0.8 }));
  cord.rotation.x = Math.PI / 2; g.add(cord);
  g.userData.beads = beads; g.userData.cord = cord;
  return g;
}

// ------------------------------------------------------------ renderer + post
export const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
export const camera = new THREE.PerspectiveCamera(42, W / H, 0.02, 500);
const pmrem = new THREE.PMREMGenerator(renderer);
export const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
export const composer = new EffectComposer(renderer, rt);
export const renderPass = new RenderPass(new THREE.Scene(), camera);
export const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.3, 0.5, 0.9);
// optional depth of field + film grade (off unless draw() asks for them)
export const bokeh = new BokehPass(new THREE.Scene(), camera, { focus: 3, aperture: 0.002, maxblur: 0.008 });
bokeh.enabled = false;
export const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, vig: { value: 0.35 }, warm: { value: 0.04 }, lift: { value: 0.0 }, ca: { value: 0.0012 }, aspect: { value: W / H } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float vig, warm, lift, ca, aspect; varying vec2 vUv;
    void main(){
      vec2 d = vUv - 0.5;
      vec3 c;
      c.r = texture2D(tDiffuse, vUv + d * ca).r; c.g = texture2D(tDiffuse, vUv).g; c.b = texture2D(tDiffuse, vUv - d * ca).b;
      float a = texture2D(tDiffuse, vUv).a;
      c += lift * vec3(0.06, 0.03, 0.05);
      c *= vec3(1.0 + warm, 1.0, 1.0 - warm);
      float r = length(vec2(d.x * aspect, d.y) * 1.6);
      c *= mix(1.0, smoothstep(1.25, 0.25, r), vig);
      gl_FragColor = vec4(c, a);
    }`,
});
grade.enabled = false;
composer.addPass(renderPass);
composer.addPass(bokeh);
composer.addPass(bloom);
composer.addPass(grade);
composer.addPass(new OutputPass());
export function look(px, py, pz, tx, ty, tz, fov = 42) {
  camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
}
/** orbit: angle a (rad) around target, radius r, height y */
export function orbit(a, r, y, tx, ty, tz, fov = 42) { look(tx + Math.sin(a) * r, y, tz + Math.cos(a) * r, tx, ty, tz, fov); }
/** dof: {focus (m from camera), aperture, maxblur};  film: {vig, warm, lift, ca} */
export function draw(scene, { strength = 0.3, threshold = 0.9, radius = 0.5, dof = null, film = null } = {}) {
  bloom.strength = strength; bloom.threshold = threshold; bloom.radius = radius;
  bokeh.enabled = !!dof;
  if (dof) { bokeh.scene = scene; const u = bokeh.uniforms; u.focus.value = dof.focus; u.aperture.value = dof.aperture ?? 0.002; u.maxblur.value = dof.maxblur ?? 0.008; u.nearClip.value = camera.near; u.farClip.value = camera.far; u.aspect.value = W / H; }
  grade.enabled = !!film;
  if (film) for (const k of ['vig', 'warm', 'lift', 'ca']) if (film[k] !== undefined) grade.uniforms[k].value = film[k];
  camera.updateMatrixWorld();
  renderPass.scene = scene;
  composer.render();
}

// ------------------------------------------------------------ scenes
export function backdrop(scene, stops, r = 60) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24),
    new THREE.MeshBasicMaterial({ map: vGradient(stops), side: THREE.BackSide, toneMapped: false, fog: false }));
  scene.add(sky);
  return sky;
}
export function makePodium(radius = 1.25, height = 0.55) {
  const podium = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.04, height, 96), phys(0xffffff, { map: marbleTex, roughness: 0.2, clearcoat: 0.8 }));
  top.position.y = height / 2; podium.add(top);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.004, 0.022, 12, 120), goldMat());
  rim.rotation.x = Math.PI / 2; rim.position.y = height; podium.add(rim);
  const rim2 = rim.clone(); rim2.position.y = 0.02; rim2.scale.setScalar(1.035); podium.add(rim2);
  podium.userData.top = height;
  return shadowAll(podium);
}
/** dark green brand studio: floor, gradient, soft key spot, gold rim light */
export function makeStudio({ sky = [[0, '#0a110c'], [0.45, '#203628'], [1, '#0b130e']], floor = 0x15221a, env = 0.55, keyPos = [3, 7, 5], keyI = 60 } = {}) {
  const s = new THREE.Scene();
  s.environment = envTex; s.environmentIntensity = env;
  s.userData.sky = backdrop(s, sky);
  const fl = new THREE.Mesh(new THREE.CircleGeometry(30, 64), std(floor, { roughness: 0.85 }));
  fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; s.add(fl); s.userData.floor = fl;
  s.add(new THREE.HemisphereLight(0xfff6e8, 0x1a2a1e, 0.6));
  const key = new THREE.SpotLight(0xfff0dd, keyI, 30, 0.55, 0.6, 1.4);
  key.position.set(...keyPos); key.target.position.set(0, 1, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004;
  s.add(key, key.target); s.userData.key = key;
  const rim = new THREE.PointLight(0xc9a45c, 25, 14); rim.position.set(-3, 3, -2.5); s.add(rim); s.userData.rim = rim;
  return s;
}

// ------------------------------------------------------------ sprites (labels, icons, HUD)
function spriteFromCanvas(tex, height) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false }));
  s.renderOrder = 10;
  const a = tex.image.width / tex.image.height;
  s.userData.base = [height * a, height];
  s.scale.set(height * a, height, 1);
  return s;
}
/** brand label: deep-green pill, thin gold frame, cream Lora caps */
export function labelSprite(text, { size = 0.34, color = '#EFE9DF', font = '700 84px Lora' } = {}) {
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
  return spriteFromCanvas(tex, size);
}
/** plain text with a dark outline (numbers, short words) */
export function textSprite(text, { size = 0.3, color = '#ffffff', font = '800 110px Montserrat', stroke = '#000000', lw = 14 } = {}) {
  const m = document.createElement('canvas').getContext('2d'); m.font = font;
  const tw = m.measureText(text).width;
  const tex = canvasTex(Math.ceil(tw + 60), 170, (g, w, h) => {
    g.font = font; g.textBaseline = 'middle'; g.textAlign = 'center'; g.lineJoin = 'round';
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.strokeText(text, w / 2, h / 2 + 6); }
    g.fillStyle = color; g.fillText(text, w / 2, h / 2 + 6);
  });
  return spriteFromCanvas(tex, size);
}
/** round icon: draw(g, w) on a 256x256 canvas */
export function iconSprite(drawFn, size = 0.4) {
  return spriteFromCanvas(canvasTex(256, 256, (g, w) => drawFn(g, w)), size);
}
export const ICON = {
  cross: (g, w) => { g.strokeStyle = '#E5262B'; g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.moveTo(50, 50); g.lineTo(w - 50, w - 50); g.moveTo(w - 50, 50); g.lineTo(50, w - 50); g.stroke(); },
  check: (g, w) => {
    g.fillStyle = '#16211A'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 8, 0, 7); g.fill();
    g.strokeStyle = '#C9A45C'; g.lineWidth = 8; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 14, 0, 7); g.stroke();
    g.strokeStyle = '#7CE08A'; g.lineWidth = 26; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(70, 132); g.lineTo(112, 176); g.lineTo(190, 86); g.stroke();
  },
  question: (g, w) => {
    g.fillStyle = '#16211A'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 8, 0, 7); g.fill();
    g.strokeStyle = '#C9A45C'; g.lineWidth = 8; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 14, 0, 7); g.stroke();
    g.fillStyle = '#EFE9DF'; g.font = '700 170px Lora'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', w / 2, w / 2 + 10);
  },
};
/** spring pop-in at t0, shrink-out at t1 */
export function popSprite(s, t, t0, t1 = 1e9, dur = 0.3) {
  const k = easeBack((t - t0) / dur);
  const out = clamp((t - t1) / 0.2);
  s.visible = t >= t0 && out < 1;
  const sc = Math.max(0.001, k * (1 - out));
  s.scale.set(s.userData.base[0] * sc, s.userData.base[1] * sc, 1);
  return s.visible;
}
/** same spring for meshes / groups (uniform scale `base`) */
export function popObj(o, t, t0, t1 = 1e9, base = 1, dur = 0.35) {
  const k = easeBack((t - t0) / dur), out = clamp((t - t1) / 0.2);
  o.visible = t >= t0 && out < 1;
  o.scale.setScalar(Math.max(0.001, base * k * (1 - out)));
  return o.visible;
}

// ------------------------------------------------------------ particles
/** instanced sparkle / dust field; update(t, k) with intensity k */
export function makeDust({ n = 80, color = 0xd8c8ff, size = 0.012, box = [5, 3.5, 3], center = [0, 1.7, 0.5], seed = 55 } = {}) {
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(size, 6, 4), basic(color, { transparent: true, opacity: 0.8 }), n);
  const R = rng(seed), data = [];
  for (let i = 0; i < n; i++) data.push({ x: (R() - .5) * box[0], y: (R() - .5) * box[1], z: (R() - .5) * box[2], p: R() * 6.28, s: 0.3 + R() * 0.7 });
  const M = new THREE.Matrix4();
  mesh.userData.update = (t, k = 1) => {
    for (let i = 0; i < n; i++) {
      const d = data[i], s = k * (0.6 + 0.4 * Math.sin(t * 2 + d.p));
      M.makeScale(s, s, s).setPosition(center[0] + d.x + 0.2 * Math.sin(t * 0.3 * d.s + d.p), center[1] + d.y + 0.1 * Math.sin(t * 0.5 + d.p), center[2] + d.z);
      mesh.setMatrixAt(i, M);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return mesh;
}

// ------------------------------------------------------------ simple cartoon people (round, friendly, like the house cow)
export function makePerson({ skin = 0xf1c7a3, hair = 0x3a2618, shirt = 0x2f6e4f, pants = 0x2b3245, bun = false, h = 1.7 } = {}) {
  const P = new THREE.Group();
  const s = h / 1.7;
  const skinM = phys(skin, { roughness: 0.55, sheen: 0.3 }), shirtM = phys(shirt, { roughness: 0.75 }), pantsM = phys(pants, { roughness: 0.8 }), hairM = phys(hair, { roughness: 0.6 });
  const cap = (r, l, m) => new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 8, 20), m);
  const hips = new THREE.Group(); hips.position.y = 0.82 * s; P.add(hips);
  const torso = cap(0.2 * s, 0.38 * s, shirtM); torso.position.y = 0.3 * s; torso.scale.z = 0.75; hips.add(torso);
  const chest = new THREE.Group(); chest.position.y = 0.55 * s; hips.add(chest);
  const head = new THREE.Group(); head.position.y = 0.3 * s; chest.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.17 * s, 40, 30), skinM); head.add(skull);
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.178 * s, 40, 30, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM);
  hairCap.rotation.x = -0.35; hairCap.position.z = -0.01 * s; head.add(hairCap);
  if (bun) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.075 * s, 24, 16), hairM); b.position.set(0, 0.15 * s, -0.09 * s); head.add(b); }
  const eyeM = basic(0x1a1410), hiM = basic(0xffffff);
  const eyes = [];
  for (const x of [-0.06, 0.06]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.024 * s, 16, 12), eyeM); e.position.set(x * s, 0.01 * s, 0.155 * s); head.add(e); eyes.push(e);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.007 * s, 8, 6), hiM); hl.position.set(x * s + 0.008 * s, 0.02 * s, 0.177 * s); head.add(hl);
  }
  const cheekM = basic(0xf28b8b, { transparent: true, opacity: 0.45 });
  for (const x of [-0.1, 0.1]) { const c = new THREE.Mesh(new THREE.CircleGeometry(0.025 * s, 16), cheekM); c.position.set(x * s, -0.04 * s, 0.15 * s); c.lookAt(x * 4, -0.2, 2); head.add(c); }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.035 * s, 0.007 * s, 8, 20, Math.PI), basic(0x5a2a22));
  mouth.rotation.z = Math.PI; mouth.position.set(0, -0.055 * s, 0.158 * s); head.add(mouth);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.018 * s, 12, 10), skinM); nose.position.set(0, -0.02 * s, 0.17 * s); head.add(nose);
  // arms: shoulder pivot -> upper arm -> elbow pivot -> forearm + hand
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(side * 0.25 * s, 0.05 * s, 0); chest.add(sh);
    const up = cap(0.06 * s, 0.22 * s, shirtM); up.position.y = -0.14 * s; sh.add(up);
    const el = new THREE.Group(); el.position.y = -0.3 * s; sh.add(el);
    const fo = cap(0.05 * s, 0.2 * s, skinM); fo.position.y = -0.13 * s; el.add(fo);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06 * s, 16, 12), skinM); hand.position.y = -0.28 * s; hand.scale.set(0.9, 1.1, 0.7); el.add(hand);
    sh.rotation.z = side * 0.12;
    arms.push({ sh, el, hand });
  }
  const legs = [];
  for (const side of [-1, 1]) {
    const hp = new THREE.Group(); hp.position.set(side * 0.1 * s, 0, 0); hips.add(hp);
    const th = cap(0.08 * s, 0.3 * s, pantsM); th.position.y = -0.2 * s; hp.add(th);
    const kn = new THREE.Group(); kn.position.y = -0.4 * s; hp.add(kn);
    const sh = cap(0.07 * s, 0.28 * s, pantsM); sh.position.y = -0.18 * s; kn.add(sh);
    const foot = new THREE.Mesh(new RoundedBoxGeometry(0.12 * s, 0.07 * s, 0.22 * s, 3, 0.03 * s), phys(0x2a2420, { roughness: 0.7 }));
    foot.position.set(0, -0.38 * s, 0.04 * s); kn.add(foot);
    legs.push({ hp, kn });
  }
  P.userData = { hips, chest, head, arms, legs, eyes, mouth };
  return shadowAll(P);
}
/** blink: call every frame */
export function blink(p, t, seed = 0) {
  const ph = (t + seed * 1.7) % 3.1;
  const k = ph < 0.12 ? 0.15 : 1;
  for (const e of p.userData.eyes) e.scale.y = k;
}
