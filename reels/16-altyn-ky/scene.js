// "Алтын" (gold) for Melek Tash — 22 m cube in a city, kilonova, young Earth core + meteors, tomb & mask, 1 g -> 1 m², medal cut open, Kumtor pit, karats + diamond teaser.
import * as K from '/engine/lib3d.js';
const { THREE, T, clamp, lerp, smooth, easeOut, easeIn, easeInOut, easeBack, lineAt, rng } = K;
const MK = T.marks || {};
const mark = (name, line, off = 0) => MK[name] ?? lineAt(line, off);
const V = new THREE.Vector3(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
const PINK = 0xf3b4c4;

// ------------------------------------------------------------ shared helpers
const softTex = K.canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
const discTex = K.canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, w * 0.3, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.8, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
function glow(color, size, opacity = 1, tex = softTex) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  s.scale.setScalar(size); return s;
}
/** out-of-focus light discs far behind the subject */
function bokehField(scene, { n = 40, colors = [0xffc6d4, 0xf2c97a, 0xffffff], center = [0, 1.6, -5], box = [7, 4, 2], size = [0.25, 0.7], seed = 3 } = {}) {
  const R = rng(seed), arr = [];
  for (let i = 0; i < n; i++) {
    const s = glow(colors[i % colors.length], lerp(size[0], size[1], R()), 0.12 + R() * 0.25, discTex);
    s.userData = { x: center[0] + (R() - 0.5) * box[0], y: center[1] + (R() - 0.5) * box[1], z: center[2] + (R() - 0.5) * box[2], p: R() * 6.28, o: s.material.opacity };
    scene.add(s); arr.push(s);
  }
  return (t, k = 1) => arr.forEach((s) => { const d = s.userData; s.position.set(d.x + 0.08 * Math.sin(t * 0.3 + d.p), d.y + 0.06 * Math.sin(t * 0.4 + d.p * 2), d.z); s.material.opacity = d.o * k * (0.75 + 0.25 * Math.sin(t * 0.8 + d.p)); });
}
/** volumetric-looking light shaft: additive cone, brightest at the source */
const shaftTex = K.canvasTex(8, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
function shaft(color, r0, r1, len, opacity) {
  const geo = new THREE.CylinderGeometry(r0, r1, len, 48, 1, true); geo.translate(0, -len / 2, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: shaftTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  m.userData.o = opacity; return m;
}
function rough(r, seed, detail = 3) {
  let g = new THREE.IcosahedronGeometry(r, detail);
  g = K.displace(g, 0.28, seed); g = K.displace(g, 0.08, seed + 7);
  return g;
}
const roseMat = (o = {}) => K.phys(PINK, { transmission: 0.55, thickness: 1.2, roughness: 0.32, ior: 1.54, attenuationColor: new THREE.Color(0xe77a9a), attenuationDistance: 0.8, clearcoat: 0.3, emissive: new THREE.Color(0x40101c), envMapIntensity: 1.2, ...o });
const cloudTex = (seed, base = '#f6c3cf') => K.canvasTex(512, 256, (g, w, h) => {
  const R = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const r = 10 + R() * 60; const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); const a = 0.05 + R() * 0.12; gr.addColorStop(0, R() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(214,90,130,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.save(); g.translate(R() * w, R() * h); g.scale(1.8, 1); g.fillStyle = gr; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); }
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(255,255,255,${0.05 + R() * 0.1})`; g.lineWidth = 1; g.beginPath(); const x = R() * w, y = R() * h; g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 80, y + (R() - 0.5) * 30); g.stroke(); }
});
const rockTex = K.canvasTex(512, 256, (g, w, h) => { const R = rng(6); g.fillStyle = '#2e3038'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { const c = 40 + R() * 50; g.fillStyle = `rgba(${c},${c + 4},${c + 12},0.5)`; g.fillRect(R() * w, R() * h, 2 + R() * 5, 1 + R() * 3); } }, [2, 1]);
function mountains(scene, { w = 140, d = 40, z = -45, amp = 9, seed = 2, snow = 6.5, col = [0.08, 0.1, 0.14], snowCol = [0.75, 0.8, 0.9] } = {}) {
  const geo = new THREE.PlaneGeometry(w, d, 220, 70); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), zz = p.getZ(i);
    let hgt = 0, f = 0.04, a = 1; for (let o = 0; o < 5; o++) { hgt += a * Math.abs(K.noise3(x * f, zz * f, seed + o, 0)); f *= 2.1; a *= 0.48; }
    hgt = Math.pow(hgt, 1.3) * amp * smooth((d / 2 - zz) / (d * 0.6) + 0.2);
    p.setY(i, hgt);
    const s = smooth((hgt - snow) / 1.5) * (0.7 + 0.3 * K.noise3(x * 0.5, zz * 0.5, 9, 0));
    for (let k = 0; k < 3; k++) c[i * 3 + k] = col[k] * (0.7 + 0.3 * MR()) * (1 - s) + snowCol[k] * s;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, K.std(0xffffff, { vertexColors: true, roughness: 0.95 })); m.position.z = z; m.receiveShadow = true; scene.add(m); return m;
}
const MR = rng(777);
const FILM = { vig: 0.55, warm: 0.04, ca: 0.0014 };
const GOLDC = 0xf4c24e;
K.renderer.localClippingEnabled = true;
const goldM = (o = {}) => K.phys(GOLDC, { metalness: 1, roughness: 0.2, clearcoat: 0.5, clearcoatRoughness: 0.08, envMapIntensity: 1.3, ...o });
const CROSS = (size) => K.iconSprite(K.ICON.cross, size), CHECK = (size) => K.iconSprite(K.ICON.check, size);
function mkDust(scene, o) { const d = K.makeDust(o); scene.add(d); return d; }

// ingot (square frustum stretched into a bar)
const ingotGeo = (() => { const g = new THREE.CylinderGeometry(0.62, 0.85, 0.35, 4, 1); g.rotateY(Math.PI / 4); g.scale(0.26, 0.25, 0.13); g.computeVertexNormals(); return g; })();

// ============================================================ A: city square at dusk, a 22 m gold cube (s1)
const plaza = new THREE.Scene();
plaza.environment = K.envTex; plaza.environmentIntensity = 0.55;
K.backdrop(plaza, [[0, '#05060c'], [0.38, '#141a33'], [0.47, '#5a3a52'], [0.5, '#e08a4a'], [0.53, '#2a2230'], [1, '#07070a']], 300);
plaza.fog = new THREE.Fog(0x2a2230, 80, 260);
const paveTex = K.canvasTex(512, 512, (g, w, h) => { const R = rng(11); g.fillStyle = '#3a3a40'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 64) { const c = 50 + R() * 22; g.fillStyle = `rgb(${c},${c},${c + 6})`; g.fillRect(x + ((y / 32) % 2) * 32 + 2, y + 2, 60, 28); } }, [30, 30]);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), K.phys(0xffffff, { map: paveTex, roughness: 0.55, clearcoat: 0.4, clearcoatRoughness: 0.3 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; plaza.add(ground);
const brickTex = K.canvasTex(1024, 1024, (g, w, h) => {
  const R = rng(21); g.fillStyle = '#7a5214'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) for (let x = -64; x < w; x += 128) {
    const ox = ((y / 32) % 2) * 64, c = R();
    const gr = g.createLinearGradient(0, y, 0, y + 30); gr.addColorStop(0, `rgb(${255},${210 + c * 30},${110 + c * 40})`); gr.addColorStop(0.5, `rgb(${235 + c * 15},${175 + c * 30},${60 + c * 30})`); gr.addColorStop(1, `rgb(${170},${115},${30})`);
    g.fillStyle = gr; g.fillRect(x + ox + 3, y + 3, 122, 26);
  }
}, [6, 6]);
const cubeMat = K.phys(0xffffff, { map: brickTex, metalness: 1, roughness: 0.22, clearcoat: 0.6, envMapIntensity: 1.4, bumpMap: brickTex, bumpScale: 0.6 });
const goldCube = new THREE.Mesh(new THREE.BoxGeometry(22, 22, 22), cubeMat); goldCube.castShadow = true; goldCube.receiveShadow = true;
const cubePivot = new THREE.Group(); cubePivot.add(goldCube); goldCube.position.y = 11; plaza.add(cubePivot);
const cubeGlow = K.basic(0xffb347, { transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
const cubeHalo = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ map: softTex, color: 0xffa040, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
cubeHalo.rotation.x = -Math.PI / 2; cubeHalo.position.y = 0.05; plaza.add(cubeHalo);
// buildings with lit windows
const winTex = (seed) => K.canvasTex(256, 512, (g, w, h) => { const R = rng(seed); g.fillStyle = '#15161c'; g.fillRect(0, 0, w, h); for (let y = 8; y < h; y += 26) for (let x = 8; x < w; x += 30) { const on = R() < 0.45; g.fillStyle = on ? `rgba(255,${190 + R() * 50},${110 + R() * 60},${0.7 + R() * 0.3})` : '#22242c'; g.fillRect(x, y, 20, 16); } });
{
  const R = rng(31);
  const spots = [[-38, -30], [-30, -48], [-8, -55], [16, -52], [38, -40], [52, -18], [-52, -6], [-46, 18], [55, 14], [-20, -70], [30, -75], [62, -48], [-64, -36]];
  spots.forEach(([x, z], i) => {
    const h = 14 + R() * 30, w = 10 + R() * 10, d = 10 + R() * 8;
    const wt = winTex(40 + i); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(w / 8, h / 12);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), K.std(0xffffff, { map: wt, emissiveMap: wt, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.9, roughness: 0.8 }));
    b.position.set(x, h / 2, z); b.rotation.y = (R() - 0.5) * 0.3; b.castShadow = b.receiveShadow = true; plaza.add(b);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.6, d + 0.6), K.std(0x101015)); roof.position.set(x, h + 0.3, z); roof.rotation.y = b.rotation.y; plaza.add(roof);
  });
}
// street lamps
const lampGlows = [];
{
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3, r = 26;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 5, 10), K.std(0x18181c, { metalness: 0.6, roughness: 0.4 })); pole.position.set(x, 2.5, z); plaza.add(pole);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), K.basic(0xffe0a8)); head.position.set(x, 5.1, z); plaza.add(head);
    const gl = glow(0xffc070, 3.2, 0.5); gl.position.copy(head.position); plaza.add(gl); lampGlows.push(gl);
  }
}
// people and a bus for scale
const people = [];
{
  const cols = [0x2f6e4f, 0x8a3b3b, 0x2d4a7a, 0xd9a441, 0x5a3d6e, 0x3b6e6e];
  [[13, 15], [15.5, 14], [-14, 17], [-12.5, 18.5], [18, -2], [3, 19], [6, 21]].forEach(([x, z], i) => {
    const p = K.makePerson({ shirt: cols[i % cols.length], bun: i % 2 === 1, h: 1.65 + (i % 3) * 0.08 });
    p.position.set(x, 0, z); p.lookAt(0, 0, 0); plaza.add(p); people.push(p);
    p.userData.head.rotation.x = -0.45;
  });
}
const bus = new THREE.Group();
{
  const body = new THREE.Mesh(new K.RoundedBoxGeometry(12, 3.1, 2.6, 4, 0.3), K.phys(0xd8382b, { roughness: 0.35, clearcoat: 1 })); body.position.y = 2.0; bus.add(body);
  const win = new THREE.Mesh(new THREE.BoxGeometry(11.2, 1.0, 2.64), K.phys(0x101418, { roughness: 0.05, metalness: 0.4, emissive: new THREE.Color(0x3a2a10) })); win.position.y = 2.7; bus.add(win);
  for (const x of [-4, 4]) for (const z of [-1.2, 1.2]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 20), K.std(0x111111)); wh.rotation.x = Math.PI / 2; wh.position.set(x, 0.55, z); bus.add(wh); }
  bus.position.set(-20, 0, 30); bus.rotation.y = 0.0; K.shadowAll(bus); plaza.add(bus);
}
// dimension line along the front-right vertical edge
const dimLine = new THREE.Group();
{
  const m = K.basic(0xffffff);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 22, 0.18), m); bar.position.y = 11; dimLine.add(bar);
  for (const y of [0.2, 21.8]) { const c = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.18, 0.18), m); c.position.y = y; dimLine.add(c); }
  dimLine.position.set(12.6, 0, 11); plaza.add(dimLine);
}
const lbl22 = K.textSprite('22 М', { size: 4.2, color: '#ffd76a' }); plaza.add(lbl22);
const lblTon = K.labelSprite('≈ 216 000 ТОННА', { size: 4.2 }); plaza.add(lblTon);
plaza.add(new THREE.HemisphereLight(0x8a9ad0, 0x2a1a10, 0.5));
const plazaSun = new THREE.DirectionalLight(0xffb070, 2.2); plazaSun.position.set(-60, 30, 50); plazaSun.castShadow = true; plazaSun.shadow.mapSize.set(2048, 2048);
Object.assign(plazaSun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 200 }); plazaSun.shadow.bias = -0.0005; plaza.add(plazaSun);
const cubeUp = new THREE.PointLight(0xffc070, 90, 50); cubeUp.position.set(6, 3, 30); plaza.add(cubeUp);
const plazaDust = mkDust(plaza, { n: 140, color: 0xffd890, size: 0.06, box: [60, 25, 60], center: [0, 12, 10], seed: 61 });
const fallBars = new THREE.InstancedMesh(ingotGeo, goldM(), 60); plaza.add(fallBars);

// ============================================================ B: space — Earth, then two neutron stars merging (s2)
const space = new THREE.Scene();
const nebTex = K.canvasTex(2048, 1024, (g, w, h) => {
  const R = rng(81); g.fillStyle = '#020308'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const x = R() * w, y = h * (0.3 + 0.4 * R()) + Math.sin(x / w * 6.28) * 120, r = 40 + R() * 200; const gr = g.createRadialGradient(x, y, 0, x, y, r); const c = R() < 0.5 ? '120,60,160' : R() < 0.5 ? '40,90,170' : '200,110,60'; gr.addColorStop(0, `rgba(${c},${0.05 + R() * 0.07})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let i = 0; i < 3500; i++) { const b = R(); g.fillStyle = `rgba(255,255,255,${0.2 + b * 0.8})`; const s = b > 0.97 ? 2.4 : 1.1; g.fillRect(R() * w, R() * h, s, s); }
});
const nebSky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), new THREE.MeshBasicMaterial({ map: nebTex, side: THREE.BackSide, toneMapped: false, fog: false })); space.add(nebSky);
const earthTex = K.canvasTex(1024, 512, (g, w, h) => {
  const R = rng(91); g.fillStyle = '#0d3c78'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { let x = R() * w, y = h * (0.2 + 0.6 * R()); const n = 30 + R() * 60; for (let j = 0; j < n; j++) { x += (R() - 0.5) * 30; y += (R() - 0.5) * 18; const r = 8 + R() * 26; g.fillStyle = R() < 0.6 ? `rgb(${50 + R() * 40},${100 + R() * 40},${50})` : `rgb(${150 + R() * 40},${120 + R() * 30},${70})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }
  g.fillStyle = '#e8eef4'; g.fillRect(0, 0, w, 22); g.fillRect(0, h - 26, w, 26);
});
const cloudTx = K.canvasTex(1024, 512, (g, w, h) => { const R = rng(93); g.clearRect(0, 0, w, h); for (let i = 0; i < 500; i++) { const x = R() * w, y = R() * h, r = 6 + R() * 30; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,255,255,${0.25 + R() * 0.3})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * 2, r * 0.7, 0, 0, 7); g.fill(); } });
const earth = new THREE.Group(); space.add(earth);
const earthBall = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), K.phys(0xffffff, { map: earthTex, roughness: 0.6, clearcoat: 0.3 })); earth.add(earthBall);
const earthCl = new THREE.Mesh(new THREE.SphereGeometry(1.015, 96, 64), new THREE.MeshStandardMaterial({ map: cloudTx, transparent: true, depthWrite: false })); earth.add(earthCl);
const atmo = glow(0x4aa0ff, 3.0, 0.35); earth.add(atmo);
const spaceSun = new THREE.DirectionalLight(0xffffff, 3.2); spaceSun.position.set(-4, 2, 3); space.add(spaceSun);
space.add(new THREE.AmbientLight(0x223355, 0.4));
const lblNotEarth = K.labelSprite('ЖЕРДЕ ЭМЕС', { size: 0.26 }); const xEarth = CROSS(0.5); space.add(lblNotEarth, xEarth);
// neutron stars
const NS_C = new THREE.Vector3(10, 3, -40);
const nsA = new THREE.Group(), nsB = new THREE.Group();
for (const n of [nsA, nsB]) {
  n.add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 32, 24), K.basic(0xdfeaff)));
  const g1 = glow(0x9cc4ff, 1.6, 0.9); n.add(g1); const g2 = glow(0x5a8cff, 4.0, 0.35); n.add(g2);
  space.add(n);
}
const trailN = 70, trails = [[], []];
for (let j = 0; j < 2; j++) for (let i = 0; i < trailN; i++) { const s = glow(0x8ab4ff, 0.5, 0.0); space.add(s); trails[j].push(s); }
const gwRings = []; for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.02, 8, 160), new THREE.MeshBasicMaterial({ color: 0x7aa8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); r.rotation.x = Math.PI / 2 - 0.25; r.position.copy(NS_C); space.add(r); gwRings.push(r); }
const blast = glow(0xffe2a0, 1, 0); blast.position.copy(NS_C); space.add(blast);
const blast2 = glow(0xff9a40, 1, 0); blast2.position.copy(NS_C); space.add(blast2);
const shock = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 200), new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
shock.position.copy(NS_C); shock.rotation.x = Math.PI / 2 - 0.25; space.add(shock);
const KN = 700, knMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 6, 4), K.basic(0xffd060), KN); space.add(knMesh);
const knDir = []; { const R = rng(97); for (let i = 0; i < KN; i++) { const u = R() * 2 - 1, a = R() * 6.283, s = Math.sqrt(1 - u * u); knDir.push([s * Math.cos(a), u * 0.6, s * Math.sin(a), 2.5 + R() * 5, R()]); } }
const knCols = [new THREE.Color(0xffd060), new THREE.Color(0xff9a30), new THREE.Color(0xfff0b0)];
for (let i = 0; i < KN; i++) knMesh.setColorAt(i, knCols[i % 3]);
const lblNS = K.labelSprite('НЕЙТРОН ЖЫЛДЫЗДАРЫ', { size: 0.42 }); space.add(lblNS);
const lblAu = K.textSprite('Au', { size: 1.6, color: '#ffd76a', font: '800 130px Lora' }); space.add(lblAu);

// ============================================================ C: young Earth in cross-section, gold sinks to the core; meteors (s3)
const deep = new THREE.Scene();
deep.add(nebSky.clone());
const lavaTex = K.canvasTex(1024, 512, (g, w, h) => {
  const R = rng(101); g.fillStyle = '#1a0d08'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { const x = R() * w, y = R() * h, r = 4 + R() * 26; g.fillStyle = `rgba(${40 + R() * 30},${22 + R() * 14},${16},0.8)`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.lineCap = 'round';
  for (let i = 0; i < 260; i++) { let x = R() * w, y = R() * h; g.strokeStyle = `rgba(255,${90 + R() * 80},20,${0.5 + R() * 0.5})`; g.lineWidth = 1 + R() * 3.5; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (R() - 0.5) * 50; y += (R() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
});
const clipZ = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
const youngMat = K.std(0xffffff, { map: lavaTex, emissiveMap: lavaTex, emissive: new THREE.Color(0xff8a40), emissiveIntensity: 1.1, roughness: 0.85, clippingPlanes: [clipZ], side: THREE.DoubleSide });
const youngE = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), youngMat); deep.add(youngE);
const secTex = K.canvasTex(1024, 1024, (g, w) => {
  const c = w / 2; const gr = g.createRadialGradient(c, c, 0, c, c, c);
  gr.addColorStop(0, '#ffde7a'); gr.addColorStop(0.28, '#ff9a2a'); gr.addColorStop(0.36, '#d8461a'); gr.addColorStop(0.62, '#a8260e'); gr.addColorStop(0.9, '#6a1808'); gr.addColorStop(0.97, '#2a120a'); gr.addColorStop(1, '#140a06');
  g.fillStyle = gr; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill();
  const R = rng(103); for (let i = 0; i < 1400; i++) { const a = R() * 6.283, r = (0.3 + R() * 0.62) * c; g.strokeStyle = `rgba(255,${120 + R() * 80},40,${0.08 + R() * 0.12})`; g.lineWidth = 2; g.beginPath(); g.arc(c, c, r, a, a + 0.1 + R() * 0.25); g.stroke(); }
});
const secDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 128), new THREE.MeshBasicMaterial({ map: secTex, color: 0x9a9a9a })); secDisc.position.z = 0.001; deep.add(secDisc);
const coreGold = new THREE.Mesh(new THREE.CircleGeometry(0.33, 96), new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0, toneMapped: false })); coreGold.position.z = 0.004; deep.add(coreGold);
const coreGlow = glow(0xffc040, 1.0, 0); coreGlow.position.z = 0.01; deep.add(coreGlow);
const DROPS = 160, drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 10, 8), goldM({ emissive: new THREE.Color(0x8a5a10), emissiveIntensity: 1 }), DROPS); deep.add(drops);
const dropD = []; { const R = rng(107); for (let i = 0; i < DROPS; i++) dropD.push([R() * 6.283, 0.42 + R() * 0.52, R() * 0.6, 0.6 + R() * 0.8]); }
const oldMat = K.std(0xffffff, { map: rockTex, roughness: 0.9, emissiveMap: lavaTex, emissive: new THREE.Color(0xff6a20), emissiveIntensity: 0.25 });
const oldE = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), oldMat); deep.add(oldE);
const METN = 9, meteors = [];
{
  const R = rng(111);
  for (let i = 0; i < METN; i++) {
    const g = new THREE.Group(); const rock = new THREE.Mesh(rough(0.05 + R() * 0.03, 200 + i, 2), K.std(0x4a4038, { roughness: 1 })); g.add(rock);
    const fire = glow(0xff8a30, 0.28, 0.9); g.add(fire);
    const tail = []; for (let j = 0; j < 10; j++) { const s = glow(j < 3 ? 0xffd080 : 0xff6a20, 0.22 - j * 0.015, 0.6 - j * 0.05); deep.add(s); tail.push(s); }
    const lat = (R() - 0.3) * 1.1, lon = -0.9 + R() * 1.8;
    const hit = new THREE.Vector3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon));
    const from = hit.clone().multiplyScalar(4.5).add(new THREE.Vector3(2.4, 1.6, 0.8));
    const spot = glow(0xffd060, 0.16, 0); spot.position.copy(hit).multiplyScalar(1.01); deep.add(spot);
    const flash = glow(0xfff0c0, 0.5, 0); flash.position.copy(spot.position); deep.add(flash);
    deep.add(g); meteors.push({ g, tail, hit, from, spot, flash, d: R() * 1.6 });
  }
}
const deepSun = new THREE.DirectionalLight(0xfff0e0, 2.6); deepSun.position.set(-3, 2, 4); deep.add(deepSun); deep.add(new THREE.AmbientLight(0x404050, 0.5));
const lblYoung = K.labelSprite('ЖАШ ЖЕР', { size: 0.3 }), lblCore = K.labelSprite('ЯДРО', { size: 0.28, color: '#ffd76a' }), lblMet = K.labelSprite('МЕТЕОРИТТЕР', { size: 0.28 });
deep.add(lblYoung, lblCore, lblMet);

// ============================================================ D: tomb — iron rusts, gold doesn't; the golden mask (s4)
const tomb = new THREE.Scene();
tomb.environment = K.envTex; tomb.environmentIntensity = 0.35;
tomb.background = new THREE.Color(0x0c0806);
tomb.fog = new THREE.Fog(0x0c0806, 6, 16);
const glyphTex = K.canvasTex(1024, 512, (g, w, h) => {
  const R = rng(121); g.fillStyle = '#8a6a44'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4000; i++) { const c = R() * 40; g.fillStyle = `rgba(${60 + c},${40 + c},${20 + c},0.25)`; g.fillRect(R() * w, R() * h, 2, 2); }
  g.strokeStyle = 'rgba(50,30,14,0.7)'; g.lineWidth = 3;
  for (let col = 0; col < 16; col++) { g.beginPath(); g.moveTo(col * 64, 0); g.lineTo(col * 64, h); g.stroke(); for (let y = 20; y < h - 30; y += 50) { const x = col * 64 + 32, t = Math.floor(R() * 6); g.beginPath();
    if (t === 0) { g.arc(x, y + 12, 12, 0, 7); } else if (t === 1) { g.moveTo(x - 14, y + 24); g.lineTo(x, y); g.lineTo(x + 14, y + 24); g.closePath(); } else if (t === 2) { g.moveTo(x - 16, y + 12); g.quadraticCurveTo(x, y - 4, x + 16, y + 12); g.moveTo(x - 6, y + 12); g.lineTo(x - 6, y + 26); } else if (t === 3) { g.ellipse(x, y + 12, 16, 8, 0, 0, 7); g.moveTo(x - 4, y + 12); g.arc(x, y + 12, 4, 0, 7); } else if (t === 4) { g.moveTo(x, y); g.lineTo(x, y + 26); g.moveTo(x - 10, y + 8); g.lineTo(x + 10, y + 8); g.arc(x, y + 4, 5, 0, 7); } else { g.moveTo(x - 14, y + 4); g.bezierCurveTo(x - 4, y + 30, x + 4, y - 6, x + 14, y + 20); }
    g.stroke(); } }
});
const tombWall = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), K.std(0xffffff, { map: glyphTex, bumpMap: glyphTex, bumpScale: 2, roughness: 0.9 })); tombWall.position.set(0, 3.2, -3); tombWall.receiveShadow = true; tomb.add(tombWall);
for (const s of [-1, 1]) { const sw = tombWall.clone(); sw.position.set(s * 5, 3.2, 1.5); sw.rotation.y = -s * Math.PI / 2; tomb.add(sw); }
const sandTex = K.canvasTex(512, 512, (g, w, h) => { const R = rng(123); g.fillStyle = '#5a4128'; g.fillRect(0, 0, w, h); for (let i = 0; i < 6000; i++) { const c = R() * 50; g.fillStyle = `rgba(${90 + c},${70 + c},${40 + c},0.3)`; g.fillRect(R() * w, R() * h, 2, 2); } }, [6, 6]);
const tombFloor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), K.std(0xffffff, { map: sandTex, roughness: 0.95 })); tombFloor.rotation.x = -Math.PI / 2; tombFloor.receiveShadow = true; tomb.add(tombFloor);
const stoneM = K.std(0x7a6040, { map: sandTex, roughness: 0.85 });
const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 1.0), stoneM); plinth.position.set(0, 0.5, -1.2); plinth.castShadow = plinth.receiveShadow = true; tomb.add(plinth);
const testTable = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 0.7), stoneM); testTable.position.set(0, 0.4, 1.6); testTable.castShadow = testTable.receiveShadow = true; tomb.add(testTable);
const ironBar = new THREE.Mesh(ingotGeo, K.phys(0x8a8c90, { metalness: 1, roughness: 0.3 })); ironBar.scale.setScalar(0.75); ironBar.position.set(-0.14, 0.8 + 0.033, 1.6); ironBar.castShadow = true; tomb.add(ironBar);
const goldBar = new THREE.Mesh(ingotGeo, goldM()); goldBar.scale.setScalar(0.75); goldBar.position.set(0.14, 0.8 + 0.033, 1.6); goldBar.castShadow = true; tomb.add(goldBar);
const rustFlakes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.003, 0.012), K.std(0x7a3a14, { roughness: 1 }), 50); tomb.add(rustFlakes);
const lblIron = K.labelSprite('ТЕМИР', { size: 0.05 }), lblGoldB = K.labelSprite('АЛТЫН', { size: 0.05, color: '#ffd76a' }); const xIron = CROSS(0.08), okGold = CHECK(0.08);
tomb.add(lblIron, lblGoldB, xIron, okGold);
// the mask
const stripeTex = (cols, n) => K.canvasTex(64, 512, (g, w, h) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(0, (i * h) / n, w, h / n + 1); } });
const nemesTex = stripeTex(['#e8b640', '#1d2f6e'], 28);
const mask = new THREE.Group();
{
  const faceM = goldM({ roughness: 0.16 });
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.3, 64, 48), faceM); face.scale.set(0.95, 1.22, 0.9); face.position.set(0, 0.05, 0.05); mask.add(face);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 16), faceM); nose.position.set(0, 0.04, 0.32); nose.rotation.x = -0.25; mask.add(nose);
  const pts = [[0.0, 0.5], [0.2, 0.49], [0.3, 0.42], [0.35, 0.3], [0.37, 0.12], [0.4, -0.06], [0.5, -0.26], [0.6, -0.46], [0.64, -0.6]].map(([r, y]) => new THREE.Vector2(r, y));
  const nemesGeo = new THREE.LatheGeometry(pts, 96, 0.75, Math.PI * 2 - 1.5);
  const nemes = new THREE.Mesh(nemesGeo, K.phys(0xffffff, { map: nemesTex, metalness: 0.7, roughness: 0.25, clearcoat: 0.8, side: THREE.DoubleSide })); nemes.position.y = 0.06; mask.add(nemes);
  const brow = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 10, 64, Math.PI * 0.9), K.phys(0xe8b640, { metalness: 1, roughness: 0.2 })); brow.rotation.z = Math.PI * 0.05; brow.position.set(0, 0.2, 0.06); brow.scale.set(1.05, 0.55, 1.0); mask.add(brow);
  const eyeTex = K.canvasTex(256, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#f4efe6'; g.beginPath(); g.ellipse(w / 2, h / 2, 90, 34, 0, 0, 7); g.fill(); g.fillStyle = '#1a120c'; g.beginPath(); g.arc(w / 2 + 4, h / 2, 26, 0, 7); g.fill(); g.strokeStyle = '#162452'; g.lineWidth = 12; g.beginPath(); g.ellipse(w / 2, h / 2, 92, 36, 0, 0, 7); g.moveTo(w / 2 + 88, h / 2); g.lineTo(w - 6, h / 2 + 10); g.stroke(); });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.065), new THREE.MeshBasicMaterial({ map: eyeTex, transparent: true })); e.position.set(s * 0.1, 0.12, 0.31); e.rotation.y = s * 0.28; if (s < 0) e.scale.x = -1; mask.add(e); const bw = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.016, 0.01), K.phys(0x1d2f6e, { metalness: 0.5, roughness: 0.3 })); bw.position.set(s * 0.1, 0.19, 0.3); bw.rotation.set(0, s * 0.28, -s * 0.12); mask.add(bw); }
  const lips = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.08, 6, 12), faceM); lips.rotation.z = Math.PI / 2; lips.position.set(0, -0.12, 0.29); mask.add(lips);
  const beard = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.3, 24), K.phys(0xffffff, { map: stripeTex(['#e8b640', '#1d2f6e'], 10), metalness: 0.7, roughness: 0.25 })); beard.position.set(0, -0.42, 0.22); beard.rotation.x = 0.35; mask.add(beard);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.78, 0.28, 96, 1, true), K.phys(0xffffff, { map: stripeTex(['#e8b640', '#1d2f6e', '#2aa39a', '#e8b640', '#b8322a'], 15), metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide })); collar.position.y = -0.62; mask.add(collar);
  const cobra = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.08, 6, 12), faceM); cobra.position.set(0, 0.46, 0.27); mask.add(cobra);
  mask.position.set(0, 1.0 + 0.78, -1.2); K.shadowAll(mask); tomb.add(mask);
}
const torches = [];
for (const s of [-1, 1]) {
  const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.5, 10), K.std(0x2a1a10)); holder.position.set(s * 2.0, 2.0, -2.8); tomb.add(holder);
  const fl = glow(0xff9a40, 0.9, 0.9); fl.position.set(s * 2.0, 2.35, -2.8); tomb.add(fl);
  const fl2 = glow(0xffe0a0, 0.35, 1); fl2.position.copy(fl.position); tomb.add(fl2);
  const L = new THREE.PointLight(0xff9a40, 14, 9, 1.6); L.position.set(s * 2.0, 2.4, -2.4); L.castShadow = s < 0; tomb.add(L);
  torches.push({ fl, fl2, L, s });
}
const maskKey = new THREE.SpotLight(0xfff0d8, 40, 12, 0.4, 0.6, 1.4); maskKey.position.set(1.5, 4.2, 2.5); maskKey.target = mask; maskKey.castShadow = true; tomb.add(maskKey);
tomb.add(new THREE.HemisphereLight(0xffe0b0, 0x201008, 0.35));
const tombDust = mkDust(tomb, { n: 160, color: 0xffd8a0, size: 0.006, box: [4, 3, 4], center: [0, 1.8, 0], seed: 125 });
const lblYears = K.labelSprite('3000+ ЖЫЛ', { size: 0.1, color: '#ffd76a' }), lblTut = K.labelSprite('ТУТАНХАМОН', { size: 0.08 }); tomb.add(lblYears, lblTut);

// ============================================================ E: goldsmith bench — 1 gram hammered into 1 m² (s5)
const forge = new THREE.Scene();
forge.environment = K.envTex; forge.environmentIntensity = 0.4;
K.backdrop(forge, [[0, '#0b0705'], [0.45, '#2a170c'], [0.55, '#3a2210'], [1, '#090605']], 40);
const woodTex = K.canvasTex(1024, 512, (g, w, h) => { const R = rng(131); g.fillStyle = '#4a2c18'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const y = R() * h; g.strokeStyle = `rgba(${30 + R() * 40},${16 + R() * 20},${8},${0.3 + R() * 0.3})`; g.lineWidth = 1 + R() * 3; g.beginPath(); g.moveTo(0, y); for (let x = 0; x < w; x += 40) g.lineTo(x, y + Math.sin(x * 0.01 + i) * 6); g.stroke(); } });
const bench = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 1.6), K.std(0xffffff, { map: woodTex, roughness: 0.7 })); bench.position.set(0, 0.86, 0); bench.receiveShadow = true; forge.add(bench);
const anvil = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.04, 40), K.phys(0x3a3c40, { metalness: 1, roughness: 0.35 })); anvil.position.set(0, 0.92, 0); anvil.castShadow = anvil.receiveShadow = true; forge.add(anvil);
const TOP = 0.94;
const gram = new THREE.Mesh(new K.RoundedBoxGeometry(1, 1, 1, 3, 0.15), goldM({ roughness: 0.15 })); gram.castShadow = true; forge.add(gram);
const hammer = new THREE.Group();
{ const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.09, 24), K.phys(0x55585e, { metalness: 1, roughness: 0.3 })); hd.rotation.z = Math.PI / 2; hammer.add(hd);
  const hn = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.32, 12), K.std(0x7a4a22, { roughness: 0.6 })); hn.position.y = 0.16; hammer.add(hn); K.shadowAll(hammer); forge.add(hammer); }
const leafGeo = new THREE.PlaneGeometry(1, 1, 60, 60); leafGeo.rotateX(-Math.PI / 2);
const leafBase = Float32Array.from(leafGeo.attributes.position.array);
const leaf = new THREE.Mesh(leafGeo, K.phys(0xffd060, { metalness: 1, roughness: 0.18, side: THREE.DoubleSide, transparent: true, opacity: 0.92, emissive: new THREE.Color(0x3a2a08) })); leaf.castShadow = true; forge.add(leaf);
const sparks = []; for (let i = 0; i < 24; i++) { const s = glow(0xffd080, 0.004, 0); forge.add(s); sparks.push(s); }
const ruler = new THREE.Group(); { const m = K.basic(0xffffff); const a = new THREE.Mesh(new THREE.BoxGeometry(1, 0.004, 0.004), m); a.position.set(0, 0, 0.56); ruler.add(a); const b = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.004, 1), m); b.position.set(0.56, 0, 0); ruler.add(b); for (const p of [[-0.5, 0.56], [0.5, 0.56]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.004, 0.05), m); c.position.set(p[0], 0, p[1]); ruler.add(c); } for (const p of [[0.56, -0.5], [0.56, 0.5]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.004, 0.004), m); c.position.set(p[0], 0, p[1]); ruler.add(c); } forge.add(ruler); }
const lbl1g = K.labelSprite('1 ГРАММ', { size: 0.0032 }), lbl1m = K.labelSprite('1 М²', { size: 0.17, color: '#ffd76a' }), lbl1mA = K.textSprite('1 М', { size: 0.11 }), lbl1mB = K.textSprite('1 М', { size: 0.11 });
forge.add(lbl1g, lbl1m, lbl1mA, lbl1mB);
const forgeKey = new THREE.SpotLight(0xffe8c8, 30, 8, 0.6, 0.5, 1.5); forgeKey.position.set(0.8, 2.6, 1.2); forgeKey.target.position.set(0, 0.9, 0); forgeKey.castShadow = true; forgeKey.shadow.mapSize.set(2048, 2048); forgeKey.shadow.camera.near = 0.3; forge.add(forgeKey, forgeKey.target);
const forgeFire = new THREE.PointLight(0xff7a30, 6, 6); forgeFire.position.set(-1.6, 1.3, -1.0); forge.add(forgeFire);
forge.add(new THREE.HemisphereLight(0xffe0c0, 0x201008, 0.4));
const forgeBokeh = bokehField(forge, { n: 36, colors: [0xffa040, 0xffd080, 0xff7030], center: [0, 1.6, -4], box: [6, 3, 1], size: [0.15, 0.5], seed: 133 });
const forgeDust = mkDust(forge, { n: 100, color: 0xffd8a0, size: 0.003, box: [2, 1, 1.5], center: [0, 1.3, 0], seed: 135 });

// ============================================================ F: Olympic-style medal, cut open: silver inside (s6)
const studio = K.makeStudio({ keyI: 28, env: 0.45 });
studio.userData.floor.material.color.setHex(0x0f1913);
const pod = K.makePodium(1.1, 0.5); studio.add(pod); pod.children[0].material.color.setHex(0x6a6e6a); pod.children[0].material.clearcoat = 0.4;
const studioBokeh = bokehField(studio, { n: 46, colors: [0xffffff, 0xf2c97a, 0xbfd8ff], center: [0, 2, -5], box: [9, 4, 2], size: [0.25, 0.8], seed: 141 });
const studioDust = mkDust(studio, { n: 90, color: 0xf2dca0, size: 0.006, box: [3, 2, 2], center: [0, 1.4, 0.5], seed: 143 });
const medalFaceTex = K.canvasTex(1024, 1024, (g, w) => {
  const c = w / 2; g.fillStyle = '#808080'; g.fillRect(0, 0, w, w);
  g.strokeStyle = '#d0d0d0'; g.lineWidth = 18; g.beginPath(); g.arc(c, c, c * 0.86, 0, 7); g.stroke();
  for (let i = 0; i < 34; i++) { const a = -Math.PI * 0.9 + (i / 33) * Math.PI * 1.8; const r = c * 0.7; const x = c + Math.cos(a + Math.PI / 2) * r, y = c + Math.sin(a + Math.PI / 2) * r; g.fillStyle = '#c8c8c8'; g.save(); g.translate(x, y); g.rotate(a + (i % 2 ? 0.6 : -0.6)); g.beginPath(); g.ellipse(0, 0, 30, 12, 0, 0, 7); g.fill(); g.restore(); }
  g.fillStyle = '#e8e8e8'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? c * 0.18 : c * 0.42; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); } g.closePath(); g.fill();
});
const MR_ = 0.32, MH = 0.05;
const medal = new THREE.Group();
const coreGeo = new THREE.CylinderGeometry(MR_ - 0.006, MR_ - 0.006, MH - 0.008, 96); coreGeo.rotateX(Math.PI / 2);
const silverFace = K.phys(0xd8dde4, { metalness: 1, roughness: 0.22, bumpMap: medalFaceTex, bumpScale: 3 });
const medalCore = new THREE.Mesh(coreGeo, [K.phys(0xd8dde4, { metalness: 1, roughness: 0.25 }), silverFace, silverFace]); medalCore.castShadow = true; medal.add(medalCore);
const foilGeo = new THREE.CylinderGeometry(MR_, MR_, 0.004, 96); foilGeo.rotateX(Math.PI / 2);
const foilM = goldM({ bumpMap: medalFaceTex, bumpScale: 3, roughness: 0.2 });
const foilF = new THREE.Mesh(foilGeo, foilM), foilB = new THREE.Mesh(foilGeo, foilM); foilF.castShadow = true;
const foilFP = new THREE.Group(); foilFP.add(foilF); foilF.position.y = -MR_; foilFP.position.set(0, MR_, MH / 2); medal.add(foilFP);
foilB.position.z = -MH / 2; medal.add(foilB);
const rimBand = new THREE.Mesh(new THREE.CylinderGeometry(MR_, MR_, MH, 96, 1, true), goldM()); rimBand.rotation.x = Math.PI / 2; medal.add(rimBand);
const ribbon = new THREE.Group();
{ const rt = K.canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#1d3f8a'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8c04a'; g.fillRect(w * 0.42, 0, w * 0.16, h); });
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.9), K.phys(0xffffff, { map: rt, roughness: 0.5, sheen: 1, side: THREE.DoubleSide })); st.position.set(s * 0.1, 0.72, -0.02); st.rotation.z = s * 0.2; ribbon.add(st); }
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 8, 24), goldM()); loop.position.y = MR_ + 0.03; ribbon.add(loop); medal.add(ribbon); }
studio.add(medal);
const lblSilver = K.labelSprite('КҮМҮШ', { size: 0.075, color: '#dfe6ee' }), lbl6g = K.labelSprite('6 Г АЛТЫН', { size: 0.075, color: '#ffd76a' }), lblMedal = K.labelSprite('АЛТЫН МЕДАЛЬ', { size: 0.09 });
studio.add(lblSilver, lbl6g, lblMedal);
const goldRim = new THREE.Mesh(new THREE.TorusGeometry(MR_ + 0.004, 0.004, 8, 120), new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, toneMapped: false })); medal.add(goldRim);

// karat bars and the diamond teaser also live in the studio (s8)
const bar24 = new THREE.Mesh(ingotGeo, goldM({ color: new THREE.Color(0xffbf2a) })); bar24.scale.setScalar(0.8);
const bar18 = new THREE.Mesh(ingotGeo, goldM({ color: new THREE.Color(0xe6c88a), roughness: 0.24 })); bar18.scale.setScalar(0.8);
for (const b of [bar24, bar18]) { b.castShadow = true; studio.add(b); }
function ringPie(frac, col) {
  const g = new THREE.Group();
  const a = new THREE.Mesh(new THREE.RingGeometry(0.075, 0.105, 96, 1, Math.PI / 2, -Math.PI * 2 * frac), K.basic(col, { side: THREE.DoubleSide }));
  g.add(a);
  if (frac < 1) { const b = new THREE.Mesh(new THREE.RingGeometry(0.075, 0.105, 96, 1, Math.PI / 2 - Math.PI * 2 * frac, -Math.PI * 2 * (1 - frac)), K.basic(0x5a5f66, { side: THREE.DoubleSide })); g.add(b); }
  studio.add(g); return g;
}
const pie24 = ringPie(1, 0xffc23a), pie18 = ringPie(0.75, 0xffc23a);
const lbl24 = K.textSprite('24K', { size: 0.09, color: '#ffd76a' }), lbl18 = K.textSprite('18K', { size: 0.09, color: '#f0dcae' });
const pct24 = K.textSprite('99,9%', { size: 0.035 }), pct18 = K.textSprite('75%', { size: 0.04 });
studio.add(lbl24, lbl18, pct24, pct18);
const diamond = new THREE.Group();
{
  const pts = [[0.001, 0.13], [0.16, 0.13], [0.25, 0.06], [0.26, 0.04], [0.0, -0.24]].map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, 16); geo.computeVertexNormals();
  const dm = new THREE.Mesh(geo.toNonIndexed(), K.phys(0xffffff, { transmission: 1, thickness: 0.4, ior: 2.42, roughness: 0, dispersion: 6, flatShading: true, envMapIntensity: 2.2, specularIntensity: 1 }));
  dm.geometry.computeVertexNormals(); diamond.add(dm); K.shadowAll(diamond); studio.add(diamond);
}
const dGlints = []; for (let i = 0; i < 6; i++) { const s = glow(0xffffff, 0.12, 0); studio.add(s); dGlints.push(s); }
const lblNext = K.labelSprite('КИЙИНКИ: БРИЛЛИАНТ', { size: 0.085 }), lblSub = K.labelSprite('ЖАЗЫЛЫП АЛ', { size: 0.075, color: '#ffd76a' });
studio.add(lblNext, lblSub);
const STUDIO_ALL = [medal, bar24, bar18, pie24, pie18, lbl24, lbl18, pct24, pct18, diamond, lblNext, lblSub, lblSilver, lbl6g, lblMedal, ...dGlints];
const studioOnly = (objs) => { for (const o of STUDIO_ALL) o.visible = objs.includes(o); };

// ============================================================ G: Tian Shan, Kumtor open pit at ~4000 m (s7)
const alps = new THREE.Scene();
alps.environment = K.envTex; alps.environmentIntensity = 0.5;
K.backdrop(alps, [[0, '#0f2a5a'], [0.35, '#3a6aa8'], [0.5, '#a9c6e6'], [0.53, '#d8e4ee'], [1, '#d8e4ee']], 400);
alps.fog = new THREE.Fog(0xb8cde0, 140, 520);
const mtnCol = [0.24, 0.22, 0.24], snowC = [0.93, 0.95, 0.98];
const rngA = mountains(alps, { w: 300, d: 120, z: -110, amp: 34, seed: 7, snow: 24, col: mtnCol, snowCol: snowC });
const rngL = mountains(alps, { w: 200, d: 80, z: 0, amp: 22, seed: 11, snow: 16, col: mtnCol, snowCol: snowC }); rngL.rotation.y = Math.PI / 2; rngL.position.set(-110, 0, -20);
const rngR = mountains(alps, { w: 200, d: 80, z: 0, amp: 22, seed: 13, snow: 16, col: mtnCol, snowCol: snowC }); rngR.rotation.y = -Math.PI / 2; rngR.position.set(110, 0, -20);
const tundraTex = K.canvasTex(1024, 1024, (g, w, h) => { const R = rng(151); g.fillStyle = '#6a6458'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const x = R() * w, y = R() * h, r = 10 + R() * 50; g.fillStyle = R() < 0.4 ? `rgba(150,150,150,${0.08 + R() * 0.1})` : `rgba(${80 + R() * 40},${76 + R() * 30},${64},0.4)`; g.beginPath(); g.ellipse(x, y, r, r * 0.6, R() * 3, 0, 7); g.fill(); } }, [8, 8]);
const plateau = new THREE.Mesh(new THREE.RingGeometry(9.2, 220, 96, 1), K.std(0xffffff, { map: tundraTex, roughness: 0.95 })); plateau.rotation.x = -Math.PI / 2; plateau.receiveShadow = true; alps.add(plateau);
const pit = new THREE.Group();
{
  const benchTex = K.canvasTex(512, 64, (g, w, h) => { const R = rng(153); g.fillStyle = '#7a6a58'; g.fillRect(0, 0, w, h); for (let i = 0; i < 800; i++) { const c = R() * 50; g.fillStyle = `rgba(${90 + c},${80 + c},${66 + c},0.5)`; g.fillRect(R() * w, R() * h, 3, 2); } }, [12, 1]);
  const wallTex = K.canvasTex(512, 64, (g, w, h) => { const R = rng(155); g.fillStyle = '#5a4c40'; g.fillRect(0, 0, w, h); for (let i = 0; i < 200; i++) { g.strokeStyle = `rgba(40,30,24,${0.3 + R() * 0.3})`; g.beginPath(); const x = R() * w; g.moveTo(x, 0); g.lineTo(x + (R() - 0.5) * 10, h); g.stroke(); } }, [16, 1]);
  const N = 10;
  for (let i = 0; i < N; i++) {
    const r0 = 9.2 - i * 0.82, r1 = r0 - 0.42, y = -i * 0.55;
    const ring = new THREE.Mesh(new THREE.RingGeometry(r1, r0, 120, 1), K.std(0xffffff, { map: benchTex, roughness: 0.95 })); ring.rotation.x = -Math.PI / 2; ring.position.y = y; ring.scale.set(1, 0.72, 1); ring.receiveShadow = true; pit.add(ring);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(r1, r1, 0.55, 120, 1, true), K.std(0xffffff, { map: wallTex, roughness: 0.95, side: THREE.BackSide })); wall.position.y = y - 0.275; wall.scale.set(1, 1, 0.72); wall.receiveShadow = true; pit.add(wall);
  }
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(9.2 - N * 0.82 + 0.4, 60), K.std(0x4a6a78, { roughness: 0.2, metalness: 0.2 })); bottom.rotation.x = -Math.PI / 2; bottom.position.y = -N * 0.55 + 0.02; bottom.scale.set(1, 0.72, 1); pit.add(bottom);
  alps.add(pit);
}
const trucks = [];
{ const R = rng(157); for (let i = 0; i < 9; i++) { const t = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.18), K.std(0xf2b417, { roughness: 0.5 })); b.position.y = 0.12; t.add(b); const c = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.18), K.std(0xf2b417)); c.position.set(0.2, 0.14, 0); t.add(c); K.shadowAll(t); alps.add(t); const lvl = 1 + Math.floor(R() * 7); trucks.push({ t, lvl, a: R() * 6.28, v: (0.08 + R() * 0.08) * (R() < 0.5 ? 1 : -1) }); } }
const flagTex = K.canvasTex(600, 360, (g, w, h) => {
  g.fillStyle = '#e8112d'; g.fillRect(0, 0, w, h); const cx = w / 2, cy = h / 2;
  g.fillStyle = '#ffef00'; for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; g.save(); g.translate(cx, cy); g.rotate(a); g.beginPath(); g.moveTo(-6, 52); g.lineTo(0, 118); g.lineTo(6, 52); g.fill(); g.restore(); }
  g.beginPath(); g.arc(cx, cy, 62, 0, 7); g.fill();
  g.strokeStyle = '#e8112d'; g.lineWidth = 7; g.beginPath(); g.arc(cx, cy, 36, 0, 7); g.stroke();
  for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * 60, cy, 60, Math.PI - 0.95, Math.PI + 0.95, false); if (s > 0) {} g.stroke(); }
  g.beginPath(); g.arc(cx - 66, cy, 66, -0.52, 0.52); g.stroke(); g.beginPath(); g.arc(cx + 66, cy, 66, Math.PI - 0.52, Math.PI + 0.52); g.stroke();
});
const flagGeo = new THREE.PlaneGeometry(1.5, 0.9, 30, 18); const flagBase = Float32Array.from(flagGeo.attributes.position.array);
const flag = new THREE.Mesh(flagGeo, K.std(0xffffff, { map: flagTex, side: THREE.DoubleSide, roughness: 0.7 })); flag.castShadow = true;
const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 4, 12), K.std(0xd0d0d0, { metalness: 0.8, roughness: 0.3 }));
const flagG = new THREE.Group(); flagPole.position.y = 2; flag.position.set(0.76, 3.5, 0); flagG.add(flagPole, flag); flagG.position.set(10.5, 0, 5); alps.add(flagG);
const cloudsBelow = []; { const R = rng(159); for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false })); s.scale.set(30 + R() * 30, 8 + R() * 6, 1); s.position.set((R() - 0.5) * 260, 4 + R() * 6, -60 - R() * 90); alps.add(s); cloudsBelow.push(s); } }
const alpSun = new THREE.DirectionalLight(0xfff4e0, 3.4); alpSun.position.set(40, 60, 30); alpSun.castShadow = true; alpSun.shadow.mapSize.set(2048, 2048); Object.assign(alpSun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 200 }); alps.add(alpSun);
alps.add(new THREE.HemisphereLight(0xbcd4f0, 0x50463c, 0.8));
const snowFx = mkDust(alps, { n: 200, color: 0xffffff, size: 0.025, box: [40, 14, 30], center: [0, 6, 10], seed: 161 });
const lblKG = K.labelSprite('КЫРГЫЗСТАН', { size: 4.5 }), lblKum = K.labelSprite('КУМТӨР', { size: 2.2, color: '#ffd76a' }), lblAlt = K.textSprite('≈ 4000 М', { size: 2.4, color: '#ffffff' });
alps.add(lblKG, lblKum, lblAlt);

// ============================================================ timeline
function renderAt(t) {
  CH_T = t;
  if (t < T.s2) return s1(t);
  if (t < T.s3) return s2(t);
  if (t < T.s4) return s3(t);
  if (t < T.s5) return s4(t);
  if (t < T.s6) return s5(t);
  if (t < T.s7) return s6(t);
  if (t < T.s8) return s7(t);
  return s8(t);
}
let CH_T = 0;

function s1(t) {
  const tc = mark('cube', 1, 3.4), t22 = mark('m22', 1, 6.8);
  // bars rain down at the start, then the monolith rises out of the square
  const R = rng(171);
  for (let i = 0; i < 60; i++) {
    const x = (R() - 0.5) * 20, z = (R() - 0.5) * 20 + 4, d = R() * 1.6, y0 = 30 + R() * 10;
    const k = clamp((t - d) / 1.3); const y = lerp(y0, 22.2, easeIn(k)) + (k >= 1 ? -0.0 : 0);
    M4.compose(V.set(x, y, z), Q.setFromEuler(new THREE.Euler(R() * 6 * (1 - k), R() * 6, R() * 6 * (1 - k))), S.setScalar(6 * (t < 3.6 ? 1 : 1 - clamp((t - 3.6) / 0.6))));
    fallBars.setMatrixAt(i, M4);
  }
  fallBars.instanceMatrix.needsUpdate = true;
  const rise = easeOut((t - 0.1) / (tc - 0.1));
  cubePivot.scale.set(1, Math.max(0.001, rise), 1);
  cubeHalo.material.opacity = 0.2 + 0.25 * rise;
  plazaDust.userData.update(t, 1);
  lampGlows.forEach((g, i) => (g.material.opacity = 0.45 + 0.05 * Math.sin(t * 3 + i)));
  people.forEach((p, i) => { p.userData.head.rotation.x = -0.25 - 0.35 * rise; K.blink(p, t, i); });
  bus.position.x = -40 + t * 4;
  const kd = easeOut((t - t22) / 0.8); dimLine.scale.set(1, Math.max(0.001, kd), 1); dimLine.visible = kd > 0.001;
  lbl22.position.set(16.5, 11, 11); K.popSprite(lbl22, t, t22 + 0.2);
  lblTon.position.set(0, 26.5, 6); K.popSprite(lblTon, t, tc + 0.6);
  // camera: start at the people's eye level, pull back and up to reveal the scale
  const k = easeInOut((t - 0.3) / (T.s2 - 0.6));
  const cam = new THREE.Vector3(lerp(22, 52, k), lerp(2.2, 24, k), lerp(34, 62, k));
  const tgt = new THREE.Vector3(lerp(2, 2, k), lerp(8, 10, k), 0);
  K.look(cam.x + 0.4 * Math.sin(t * 0.6), cam.y, cam.z, tgt.x, tgt.y, tgt.z, 42);
  K.draw(plaza, { strength: 0.4, threshold: 0.9, radius: 0.6, dof: { focus: cam.distanceTo(tgt), aperture: 0.0004, maxblur: 0.006 }, film: { vig: 0.6, warm: 0.06, ca: 0.0015 } });
}

function s2(t) {
  const tn = mark('notearth', 2, 1), tns = mark('neutron', 2, 5.8), tcol = mark('collide', 2, 6.8);
  earth.rotation.y = t * 0.12; earthCl.rotation.y = t * 0.03;
  lblNotEarth.position.set(0, 1.0, 0.9); K.popSprite(lblNotEarth, t, tn, tns - 0.8);
  xEarth.position.set(0, 0, 1.3); K.popSprite(xEarth, t, tn + 0.3, tns - 0.8); xEarth.material.opacity = 0.85;
  // inspiral
  const t0 = T.s2 - 0.5; const ki = clamp((t - t0) / (tcol - t0));
  const r = 1.8 * Math.pow(1 - ki, 0.55), ang = -6 * Math.log(1 - ki * 0.999) * 1.5 + t * 1.2;
  const merged = t >= tcol;
  const ax = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)).multiplyScalar(r).applyAxisAngle(new THREE.Vector3(1, 0, 0), 0.25);
  nsA.position.copy(NS_C).add(ax); nsB.position.copy(NS_C).sub(ax); nsA.visible = nsB.visible = !merged;
  for (let j = 0; j < 2; j++) trails[j].forEach((s, i) => { const kk = clamp((t - (i + 1) * 0.012 - t0) / (tcol - t0)); const rr = 1.8 * Math.pow(1 - kk, 0.55), aa = -6 * Math.log(1 - kk * 0.999) * 1.5 + (t - (i + 1) * 0.012) * 1.2; V.set(Math.cos(aa), 0, Math.sin(aa)).multiplyScalar(rr * (j ? -1 : 1)).applyAxisAngle(new THREE.Vector3(1, 0, 0), 0.25); s.position.copy(NS_C).add(V); s.material.opacity = merged ? 0 : 0.35 * (1 - i / trailN); s.scale.setScalar(0.5 * (1 - i / trailN) + 0.1); });
  gwRings.forEach((g, i) => { const ph = ((t * 0.9 + i / 5) % 1); g.scale.setScalar(1 + ph * 14); g.material.opacity = merged ? 0 : 0.35 * (1 - ph) * smooth((t - tns + 1) / 1); });
  // kilonova
  const kb = t - tcol;
  blast.material.opacity = merged ? Math.max(0, 1 - kb * 0.6) : 0; blast.scale.setScalar(merged ? 2 + kb * 10 : 1);
  blast2.material.opacity = merged ? 0.7 * Math.max(0, 1 - kb * 0.3) : 0; blast2.scale.setScalar(merged ? 4 + kb * 6 : 1);
  shock.material.opacity = merged ? Math.max(0, 0.9 - kb * 0.5) : 0; shock.scale.setScalar(merged ? 0.5 + kb * 6 : 0.01);
  for (let i = 0; i < KN; i++) { const d = knDir[i]; const s = merged ? d[3] * (1 - Math.exp(-kb * 1.4)) : 0; M4.compose(V.set(NS_C.x + d[0] * s, NS_C.y + d[1] * s, NS_C.z + d[2] * s), Q.identity(), S.setScalar(merged ? (0.6 + d[4]) * Math.max(0.2, 1 - kb * 0.15) : 0.0001)); knMesh.setMatrixAt(i, M4); }
  knMesh.instanceMatrix.needsUpdate = true;
  lblNS.position.copy(NS_C).add(new THREE.Vector3(0, 2.6, 0)); K.popSprite(lblNS, t, tns + 0.2, tcol - 0.1);
  lblAu.position.copy(NS_C).add(new THREE.Vector3(0, 2.4, 0)); K.popSprite(lblAu, t, tcol + 0.7);
  // camera: Earth close-up, then fly out to the binary
  const kf = easeInOut((t - (tn + 1.6)) / 2.6);
  const camE = new THREE.Vector3(0.6 + 0.2 * Math.sin(t * 0.3), 0.25, 4.4), tgtE = new THREE.Vector3(0, 0.15, 0);
  const camN = NS_C.clone().add(new THREE.Vector3(-1.5, 1.6, 9.5 + (merged ? kb * 1.5 : 0))), tgtN = NS_C.clone();
  const cam = camE.clone().lerp(camN, kf), tgt = tgtE.clone().lerp(tgtN, kf);
  const shake = merged ? 0.12 * Math.exp(-kb * 3) : 0;
  K.look(cam.x + shake * Math.sin(t * 80), cam.y + shake * Math.cos(t * 70), cam.z, tgt.x, tgt.y, tgt.z, 42);
  const flash = merged ? 9 * Math.exp(-kb * 5) : 0;
  K.draw(space, { strength: 0.9, threshold: 0.55, radius: 0.7, film: { vig: 0.6, warm: merged ? 0.08 : -0.02, lift: flash, ca: 0.002 } });
}

function s3(t) {
  const ty = mark('young', 3, 0.6), tco = mark('core', 3, 3), tm = mark('meteor', 3, 7);
  const sw = tm - 1.6; const phase2 = t >= sw;
  youngE.visible = secDisc.visible = coreGold.visible = coreGlow.visible = drops.visible = !phase2;
  oldE.visible = !!phase2; meteors.forEach((m) => { m.g.visible = phase2; m.tail.forEach((s) => (s.visible = phase2)); m.spot.visible = m.flash.visible = phase2; });
  youngE.rotation.y = t * 0.15;
  const kc = clamp((t - tco + 0.6) / 2.2);
  for (let i = 0; i < DROPS; i++) { const d = dropD[i]; const k = easeIn(clamp((kc - d[2] * 0.5) / 0.6)); const r = lerp(d[1], 0.05 + 0.25 * (i / DROPS), k); const a = d[0] + t * 0.1 * d[3]; M4.compose(V.set(Math.cos(a) * r, Math.sin(a) * r, 0.012), Q.identity(), S.setScalar(k >= 1 ? 0.6 : 1)); drops.setMatrixAt(i, M4); }
  drops.instanceMatrix.needsUpdate = true;
  coreGold.material.opacity = 0.85 * smooth((kc - 0.5) / 0.5); coreGlow.material.opacity = 0.45 * smooth((kc - 0.4) / 0.6); coreGlow.scale.setScalar(1.2 + 0.1 * Math.sin(t * 3));
  oldE.rotation.y = t * 0.1;
  meteors.forEach((m) => {
    const k = clamp((t - (tm - 0.9 + m.d * 0.7)) / 0.9);
    V.copy(m.from).lerp(m.hit, easeIn(k)); m.g.position.copy(V); m.g.visible = phase2 && k > 0 && k < 1;
    m.tail.forEach((s, j) => { const kk = clamp(k - (j + 1) * 0.025); s.position.copy(m.from).lerp(m.hit, easeIn(kk)); s.visible = m.g.visible; });
    const hk = t - (tm - 0.9 + m.d * 0.7 + 0.9);
    m.flash.material.opacity = hk > 0 ? Math.max(0, 1 - hk * 2.5) : 0; m.flash.scale.setScalar(0.3 + Math.max(0, hk) * 1.2);
    m.spot.material.opacity = hk > 0 ? 0.9 : 0; m.spot.scale.setScalar(0.12 + 0.03 * Math.sin(t * 4 + m.d * 9));
    m.spot.position.copy(m.hit).applyAxisAngle(new THREE.Vector3(0, 1, 0), oldE.rotation.y).multiplyScalar(1.01); m.flash.position.copy(m.spot.position);
  });
  lblYoung.position.set(0, 1.12, 0.3); K.popSprite(lblYoung, t, ty, sw);
  lblCore.position.set(0, -0.55, 0.3); K.popSprite(lblCore, t, tco + 0.2, sw);
  lblMet.position.set(0, 1.18, 0.3); K.popSprite(lblMet, t, tm);
  let cam, tgt = new THREE.Vector3(0, 0.05, 0);
  if (!phase2) { const k = easeInOut((t - T.s3) / (sw - T.s3)); cam = new THREE.Vector3(lerp(0.5, 0.15, k), lerp(0.4, 0.1, k), lerp(5.4, 4.6, k)); }
  else { const k = easeOut((t - sw) / 3); cam = new THREE.Vector3(lerp(1.6, 2.3, k), lerp(0.6, 0.9, k), lerp(4.6, 4.2, k)); }
  K.look(cam.x, cam.y, cam.z, tgt.x, tgt.y, tgt.z, 42);
  const fl = 10 * Math.exp(-Math.abs(t - sw) * 8);
  K.draw(deep, { strength: 0.5, threshold: 0.8, radius: 0.6, film: { vig: 0.6, warm: 0.05, lift: fl, ca: 0.002 } });
}

function s4(t) {
  const tr = mark('rust', 4, 0.6), tt = mark('tut', 4, 2), ty = mark('years', 4, 3.6);
  const kr = smooth((t - tr) / 1.6);
  ironBar.material.color.setHex(0x8a8c90).lerp(new THREE.Color(0x7a3a16), kr); ironBar.material.metalness = 1 - 0.85 * kr; ironBar.material.roughness = 0.3 + 0.65 * kr;
  { const R = rng(181); for (let i = 0; i < 50; i++) { const d = R() * 1.2, k = clamp((t - tr - 0.3 - d) / 1.2); M4.compose(V.set(-0.14 + (R() - 0.5) * 0.2, lerp(0.86, 0.802, easeIn(k)), 1.6 + (R() - 0.5) * 0.3), Q.setFromEuler(new THREE.Euler(R() * 3, R() * 3, 0)), S.setScalar(k > 0 ? 1 : 0.0001)); rustFlakes.setMatrixAt(i, M4); } rustFlakes.instanceMatrix.needsUpdate = true; }
  lblIron.position.set(-0.14, 0.93, 1.6); K.popSprite(lblIron, t, T.s4 + 0.2, tt + 0.6);
  lblGoldB.position.set(0.14, 0.93, 1.6); K.popSprite(lblGoldB, t, T.s4 + 0.35, tt + 0.6);
  xIron.position.set(-0.14, 1.01, 1.6); K.popSprite(xIron, t, tr + 1.0, tt + 0.6);
  okGold.position.set(0.14, 1.01, 1.6); K.popSprite(okGold, t, tr + 1.1, tt + 0.6);
  torches.forEach((o, i) => { const f = 0.85 + 0.15 * Math.sin(t * 13 + i * 2) * Math.sin(t * 7.3 + i); o.fl.material.opacity = 0.8 * f; o.fl2.material.opacity = f; o.L.intensity = 14 * f; o.fl.scale.setScalar(0.9 * (0.9 + 0.1 * f)); });
  tombDust.userData.update(t, 1);
  mask.rotation.y = 0.15 * Math.sin(t * 0.4);
  lblTut.position.set(0, 2.25, -0.3); K.popSprite(lblTut, t, tt + 0.3);
  lblYears.position.set(0, 1.5, -0.3); K.popSprite(lblYears, t, ty);
  const k = easeInOut((t - (tt - 0.7)) / 1.6);
  const cam = new THREE.Vector3(lerp(0.0, 0.25, k), lerp(1.35, 2.0, k), lerp(2.9, 0.95, k));
  const tgt = new THREE.Vector3(lerp(0, 0, k), lerp(0.9, 1.75, k), lerp(1.6, -1.2, k));
  K.look(cam.x + 0.05 * Math.sin(t * 0.5), cam.y, cam.z, tgt.x, tgt.y, tgt.z, 40);
  K.draw(tomb, { strength: 0.5, threshold: 0.75, radius: 0.6, dof: { focus: cam.distanceTo(tgt), aperture: 0.006, maxblur: 0.01 }, film: { vig: 0.7, warm: 0.08, ca: 0.0015 } });
}

function s5(t) {
  const tso = mark('soft', 5, 0.8), tg = mark('gram', 5, 2), tsh = mark('sheet', 5, 3.5);
  const hits = [tso + 0.1, tso + 0.65, tg + 0.2, tg + 0.75];
  let flat = 0; hits.forEach((h) => { if (t > h) flat++; });
  const side = 0.0037 * Math.pow(1.5, flat), hgt = 0.0037 / Math.pow(2.0, flat);
  const ks = easeOut((t - tsh) / 1.4);
  gram.visible = ks < 0.02;
  gram.scale.set(side, hgt, side); gram.position.set(0, TOP + hgt / 2, 0);
  // hammer: lifts and strikes before each hit
  let swing = 1; hits.forEach((h) => { const d = t - (h - 0.25); if (d > 0 && d < 0.5) swing = Math.min(swing, d < 0.25 ? 1 - easeIn(d / 0.25) : easeOut((d - 0.25) / 0.25)); });
  hammer.visible = ks < 0.05;
  hammer.position.set(0.0, TOP + 0.018 + 0.1 * swing + 0.002, 0.0); hammer.rotation.set(0, 0.4, -0.25 * swing);
  sparks.forEach((s, i) => { let best = 1e9; for (const h of hits) if (t > h && t - h < best) best = t - h; const a = i * 2.39, v = 0.03 + (i % 5) * 0.008; s.position.set(Math.cos(a) * v * best, TOP + 0.004 + 0.05 * best - 0.2 * best * best, Math.sin(a) * v * best); s.material.opacity = best < 0.5 ? (1 - best / 0.5) : 0; s.scale.setScalar(0.004); });
  // gold leaf grows from the flattened piece to 1 x 1 m, floating and waving
  leaf.visible = ks > 0.0;
  const sz = lerp(side, 1, ks);
  const p = leafGeo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = leafBase[i * 3], z = leafBase[i * 3 + 2]; p.setXYZ(i, x * sz, (0.04 * Math.sin(x * 5 + t * 2.2) + 0.03 * Math.sin(z * 6 - t * 1.7)) * ks, z * sz); }
  p.needsUpdate = true; leafGeo.computeVertexNormals();
  leaf.position.set(0, TOP + 0.002 + 0.28 * ks, 0); leaf.rotation.y = 0.3 * ks;
  ruler.position.copy(leaf.position); ruler.rotation.y = leaf.rotation.y; ruler.visible = ks > 0.8; ruler.scale.setScalar(1);
  lbl1g.position.set(0, TOP + 0.0075, 0); K.popSprite(lbl1g, t, tg - 0.1, tsh);
  lbl1m.position.set(0, leaf.position.y + 0.32, 0); K.popSprite(lbl1m, t, tsh + 1.1);
  V.set(0, 0.05, 0.62).applyAxisAngle(new THREE.Vector3(0, 1, 0), leaf.rotation.y); lbl1mA.position.copy(leaf.position).add(V); K.popSprite(lbl1mA, t, tsh + 1.3);
  V.set(0.66, 0.05, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), leaf.rotation.y); lbl1mB.position.copy(leaf.position).add(V); K.popSprite(lbl1mB, t, tsh + 1.4);
  forgeBokeh(t); forgeDust.userData.update(t, 1);
  forgeFire.intensity = 6 * (0.85 + 0.15 * Math.sin(t * 11));
  // camera: macro on the gram, then pull way back to show the square metre
  const kz = easeInOut((t - (tsh - 0.2)) / 1.8);
  const dist = Math.exp(lerp(Math.log(0.045), Math.log(3.5), kz));
  const tgtY = lerp(TOP + 0.002, TOP + 0.28, kz);
  const a = 0.5 + 0.1 * Math.sin(t * 0.4);
  K.look(Math.sin(a) * dist, tgtY + dist * 0.55, Math.cos(a) * dist, 0, tgtY, 0, 40);
  K.draw(forge, { strength: 0.55, threshold: 0.75, radius: 0.6, dof: { focus: dist * 1.15, aperture: lerp(0.06, 0.004, kz), maxblur: 0.012 }, film: { vig: 0.65, warm: 0.08, ca: 0.0015 } });
}

function s6(t) {
  const tme = mark('medal', 6, 2.5), ts = mark('silver', 6, 3.9), t6 = mark('six', 6, 6);
  studioOnly([medal, lblSilver, lbl6g, lblMedal]);
  studioBokeh(t); studioDust.userData.update(t, 1);
  const base = pod.userData.top + 0.48;
  const kin = easeOut((t - T.s6) / 1.2);
  medal.position.set(0, base + 0.04 * Math.sin(t * 1.2), 0);
  const ksp = easeInOut((t - ts) / 1.0);
  medal.rotation.y = lerp(-2.4, 0, kin) + 0.35 * Math.sin(t * 0.6) * (1 - ksp) - 0.35 * ksp;
  ribbon.visible = true;
  foilFP.rotation.x = -1.25 * ksp; foilFP.position.z = MH / 2 + 0.03 * ksp;
  const k6 = smooth((t - t6) / 0.4);
  goldRim.material.opacity = 0;
  lblMedal.position.set(0, base + 0.46, 0); K.popSprite(lblMedal, t, tme, ts);
  lblSilver.position.set(0, base - 0.1, 0.12); K.popSprite(lblSilver, t, ts + 0.6);
  lbl6g.position.set(0, base + 0.5, 0.2); K.popSprite(lbl6g, t, t6);
  foilM.emissive.setHex(0xffb020); foilM.emissiveIntensity = 0.3 * k6 * (0.6 + 0.4 * Math.sin(t * 6));
  const k = smooth((t - T.s6) / (T.s7 - T.s6));
  K.orbit(lerp(-0.25, 0.2, k), lerp(1.75, 1.6, ksp), base + 0.1 + 0.15 * ksp, 0, base + 0.05 * ksp, 0, 40);
  K.draw(studio, { strength: 0.5, threshold: 0.75, radius: 0.6, dof: { focus: 1.55, aperture: 0.005, maxblur: 0.011 }, film: FILM });
}

function s7(t) {
  const tk = mark('kg', 7, 0.5), tku = mark('kumtor', 7, 4.6), ta = mark('alt', 7, 6.9);
  trucks.forEach((o) => { const r = 9.2 - o.lvl * 0.82 - 0.2, a = o.a + t * o.v; o.t.position.set(Math.cos(a) * r, -o.lvl * 0.55 + 0.005, Math.sin(a) * r * 0.72); o.t.rotation.y = -a + (o.v > 0 ? -Math.PI / 2 : Math.PI / 2); });
  const p = flagGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = flagBase[i * 3], y = flagBase[i * 3 + 1]; const w = (x + 0.75) / 1.5; p.setZ(i, 0.12 * w * Math.sin(x * 4 - t * 6) + 0.04 * w * Math.sin(y * 5 - t * 4)); }
  p.needsUpdate = true; flagGeo.computeVertexNormals();
  cloudsBelow.forEach((c, i) => (c.position.x += 0)); snowFx.userData.update(t, 1);
  lblKG.position.set(0, 24, -30); K.popSprite(lblKG, t, tk, tku - 0.3);
  lblKum.position.set(0, 3.2, 0); K.popSprite(lblKum, t, tku + 0.1);
  lblAlt.position.set(0, 6.0, 0); K.popSprite(lblAlt, t, ta);
  const k = easeInOut((t - T.s7) / (tku + 0.6 - T.s7));
  const k2 = smooth((t - tku - 0.6) / (T.s8 - tku));
  const cam = new THREE.Vector3(lerp(-30, 14, k) + 4 * k2, lerp(32, 13, k) - 2 * k2, lerp(70, 22, k) - 4 * k2);
  const tgt = new THREE.Vector3(lerp(0, 0, k), lerp(12, -0.5, k), lerp(-60, 0, k));
  K.look(cam.x, cam.y, cam.z, tgt.x, tgt.y, tgt.z, 42);
  K.draw(alps, { strength: 0.35, threshold: 0.9, radius: 0.5, dof: { focus: cam.distanceTo(tgt), aperture: 0.0003, maxblur: 0.006 }, film: { vig: 0.45, warm: 0.0, ca: 0.0012 } });
}

function s8(t) {
  const t24 = mark('k24', 8, 0), t18 = mark('k18', 8, 2.9), tp = mark('pct', 8, 3.9), tn = mark('next', 8, 7), tsb = mark('sub', 8, 8.5);
  const sw = tn - 0.5; const showD = t >= sw;
  studioOnly(showD ? [diamond, lblNext, lblSub, ...dGlints] : [bar24, bar18, pie24, pie18, lbl24, lbl18, pct24, pct18]);
  studioBokeh(t); studioDust.userData.update(t, 1);
  const base = pod.userData.top;
  bar24.position.set(-0.12, base + 0.035, 0.1); bar18.position.set(0.12, base + 0.035, 0.1);
  bar24.rotation.y = 0.25 + 0.1 * Math.sin(t * 0.5); bar18.rotation.y = -0.25 - 0.1 * Math.sin(t * 0.5);
  K.popObj(bar24, t, T.s8 - 0.1, 1e9, 0.8); K.popObj(bar18, t, t18 - 0.2, 1e9, 0.8);
  if (showD) bar24.visible = bar18.visible = false;
  lbl24.position.set(-0.12, base + 0.15, 0.1); K.popSprite(lbl24, t, t24 + 0.1, sw);
  lbl18.position.set(0.12, base + 0.15, 0.1); K.popSprite(lbl18, t, t18 + 0.1, sw);
  for (const [pie, x] of [[pie24, -0.12], [pie18, 0.12]]) { pie.position.set(x, base + 0.42, 0.1); pie.lookAt(K.camera.position); K.popObj(pie, t, tp, sw, 0.75); }
  pct24.position.set(-0.12, base + 0.42, 0.11); K.popSprite(pct24, t, tp + 0.1, sw);
  pct18.position.set(0.12, base + 0.42, 0.11); K.popSprite(pct18, t, tp + 0.2, sw);
  if (showD) {
    const kd = easeBack((t - sw) / 0.6);
    diamond.position.set(0, base + 0.32 + 0.03 * Math.sin(t * 1.4), 0); diamond.rotation.set(0.25, t * 0.9, 0); diamond.scale.setScalar(Math.max(0.001, kd * 0.9));
    dGlints.forEach((g, i) => { const a = i * 1.05 + t * 0.9; g.position.set(Math.cos(a) * 0.18, base + 0.36 + 0.05 * Math.sin(i * 2), Math.sin(a) * 0.18 + 0.05); g.material.opacity = Math.max(0, Math.sin(t * 3 + i * 2.1)) * 0.9; g.scale.setScalar(0.08 + 0.05 * Math.sin(t * 5 + i)); });
    lblNext.position.set(0, base + 0.66, 0); K.popSprite(lblNext, t, tn);
    lblSub.position.set(0, base + 0.06, 0.32); K.popSprite(lblSub, t, tsb);
  }
  const k = smooth((t - T.s8) / (T.card - T.s8));
  K.orbit(lerp(-0.2, 0.25, k), showD ? 1.5 : 1.65, base + 0.42, 0, base + (showD ? 0.32 : 0.22), 0, 40);
  K.draw(studio, { strength: 0.55, threshold: 0.72, radius: 0.6, dof: { focus: 1.5, aperture: 0.005, maxblur: 0.011 }, film: { ...FILM, lift: 8 * Math.exp(-Math.abs(t - sw) * 10) } });
}

window.renderAt = renderAt;
window.READY = true;
