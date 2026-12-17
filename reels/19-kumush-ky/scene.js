// Reel 19 — silver (Күмүш): tarnish, sulfur, foil cleaning, conduction, 925, mirror, Mexico, storage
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
const MR = rng(9191);
// ---- common kit for reels 18-22
K.renderer.localClippingEnabled = true;
const UP = new THREE.Vector3(0, 1, 0);
const goldM = (o = {}) => K.phys(0xf4c24e, { metalness: 1, roughness: 0.2, clearcoat: 0.5, envMapIntensity: 1.3, ...o });
const silverM = (o = {}) => K.phys(0xdfe3e8, { metalness: 1, roughness: 0.18, clearcoat: 0.4, envMapIntensity: 1.3, ...o });
const CROSS = (s) => K.iconSprite(K.ICON.cross, s), CHECK = (s) => K.iconSprite(K.ICON.check, s), QUEST = (s) => K.iconSprite(K.ICON.question, s);
function mkDust(scene, o) { const d = K.makeDust(o); scene.add(d); return d; }
function glints(scene, n, color = 0xffffff) { const a = []; for (let i = 0; i < n; i++) { const s = glow(color, 0.1, 0); scene.add(s); a.push(s); } return a; }
function animGlints(arr, t, c, r, y, k = 1) { arr.forEach((g, i) => { const a = i * 2.1 + t * 0.7; g.position.set(c.x + Math.cos(a) * r, c.y + y * Math.sin(i * 1.7 + t), c.z + Math.sin(a) * r * 0.6 + r * 0.4); const f = Math.max(0, Math.sin(t * 2.6 + i * 2.3)); g.material.opacity = 0.9 * f * f * k; g.scale.setScalar(r * 0.5 * (0.6 + f)); }); }
/** dark podium studio with bokeh and dust; returns {scene, base, bokeh, dust} */
function podiumStudio({ sky = [[0, '#06080c'], [0.45, '#18222e'], [1, '#06080c']], floor = 0x0a0d12, top = 0x22262c, key = 12, env = 0.45, bok = [0xffffff, 0xbfd8ff, 0xf2c97a], seed = 1 } = {}) {
  const sc = K.makeStudio({ keyI: key, env, sky, floor });
  const pod = K.makePodium(1.1, 0.5); sc.add(pod);
  const tm = pod.children[0].material; tm.color.setHex(top); tm.roughness = 0.75; tm.clearcoat = 0;
  sc.userData.floor.material.color.setHex(floor);
  const bokeh = bokehField(sc, { n: 48, colors: bok, center: [0, 2, -5], box: [9, 4, 2], size: [0.25, 0.8], seed: seed * 7 + 1 });
  const dust = mkDust(sc, { n: 100, color: 0xfff0d8, size: 0.005, box: [3, 2, 2], center: [0, 1.4, 0.5], seed: seed * 7 + 3 });
  return { scene: sc, base: pod.userData.top, bokeh, dust, pod };
}
/** show only `objs` among `all` */
const only = (all, objs) => { for (const o of all) o.visible = objs.includes(o); };
const flashLift = (t, t0, k = 8, w = 10) => k * Math.exp(-Math.abs(t - t0) * w);
const pearlMat = (o = {}) => K.phys(0xf6efe6, { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [250, 650], sheen: 0.6, sheenColor: new THREE.Color(0xffd6e0), envMapIntensity: 1.3, ...o });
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
const FILM = { vig: 0.55, warm: -0.01, ca: 0.0015 };
const tarnTex = K.canvasTex(512, 256, (g, w, h) => { const R = rng(701); g.clearRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const x = R() * w, y = R() * h, r = 10 + R() * 50; const gr = g.createRadialGradient(x, y, 0, x, y, r); const c = R() < 0.5 ? '20,16,14' : R() < 0.5 ? '70,50,30' : '40,30,60'; gr.addColorStop(0, `rgba(${c},${0.5 + R() * 0.4})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } });
tarnTex.wrapS = tarnTex.wrapT = THREE.RepeatWrapping;
function makeRing(r = 0.1, tube = 0.024) {
  const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 48, 160), silverM()); band.scale.z = 1.5; g.add(band);
  const tar = new THREE.Mesh(new THREE.TorusGeometry(r, tube * 1.02, 48, 160), K.std(0xffffff, { map: tarnTex, transparent: true, opacity: 0, roughness: 0.9, depthWrite: false })); tar.scale.z = 1.5; g.add(tar);
  K.shadowAll(g); g.userData = { band, tar }; return g;
}
function setTarnish(ring, k) { ring.userData.tar.material.opacity = k; ring.userData.band.material.color.setHex(0xdfe3e8).lerp(new THREE.Color(0x4a4038), k * 0.75); ring.userData.band.material.roughness = 0.18 + 0.4 * k; }

// ============================================================ studio (s1, s2, s5, s8)
const ST = podiumStudio({ sky: [[0, '#06080c'], [0.45, '#1a2230'], [1, '#06080c']], bok: [0xffffff, 0xbfd8ff, 0xdfe6ee], seed: 41 });
const studio = ST.scene, BASE = ST.base;
const ring = makeRing(); studio.add(ring);
const atomsS = []; for (let i = 0; i < 24; i++) { const g = new THREE.Group(); const s = new THREE.Mesh(new THREE.SphereGeometry(0.012, 16, 12), K.phys(0xf2d32a, { roughness: 0.3, emissive: new THREE.Color(0x5a4a00) })); g.add(s); const lbl = K.textSprite('S', { size: 0.016, color: '#3a2a00', stroke: null }); lbl.position.z = 0.013; g.add(lbl); studio.add(g); atomsS.push(g); }
const lblOxy = K.labelSprite('КЫЧКЫЛТЕК?', { size: 0.05 }), xOxy = CROSS(0.06), lblSul = K.labelSprite('КҮКҮРТ', { size: 0.06, color: '#f2d32a' });
// lattice (s2): silver surface atoms, sulfur lands, black sulfide grows
const LAT = new THREE.Group(); studio.add(LAT);
const AGN = 11 * 11, agMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 20, 14), silverM({ roughness: 0.25 }), AGN); LAT.add(agMesh);
for (let i = 0; i < 11; i++) for (let j = 0; j < 11; j++) { M4.compose(V.set((i - 5) * 0.042, 0, (j - 5) * 0.042), Q.identity(), S.setScalar(1)); agMesh.setMatrixAt(i * 11 + j, M4); }
const SN = 40, sMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.016, 16, 12), K.phys(0xf2d32a, { roughness: 0.3 }), SN); LAT.add(sMesh);
const sD = []; { const R = rng(703); for (let i = 0; i < SN; i++) sD.push([(Math.floor(R() * 10) - 4.5) * 0.042, (Math.floor(R() * 10) - 4.5) * 0.042, R()]); }
const blackL = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), K.std(0xffffff, { map: tarnTex, transparent: true, opacity: 0, roughness: 1, depthWrite: false })); blackL.rotation.x = -Math.PI / 2; blackL.position.y = 0.03; LAT.add(blackL);
const lblAg2S = K.labelSprite('КҮМҮШ СУЛЬФИДИ', { size: 0.045 });
// egg, onion, rubber band
const egg = new THREE.Mesh(new THREE.SphereGeometry(0.06, 32, 24), K.phys(0xf2e6d4, { roughness: 0.6 })); egg.scale.set(1, 1.3, 1);
const onion = new THREE.Group(); { const pts = []; for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push(new THREE.Vector2(Math.sin(u * Math.PI) * 0.065 * (1 - 0.5 * Math.pow(u, 3)), -0.06 + u * 0.15)); } const b = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), K.phys(0x9a4a6a, { roughness: 0.35, clearcoat: 0.8, sheen: 0.5 })); onion.add(b); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.05, 8), K.std(0xb89a70)); tip.position.y = 0.11; onion.add(tip); }
const band = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.006, 10, 64), K.phys(0xc8282a, { roughness: 0.6 })); band.rotation.x = Math.PI / 2;
const fumes = []; for (let i = 0; i < 24; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xe8d84a, transparent: true, opacity: 0, depthWrite: false })); studio.add(s); fumes.push(s); }
const lblEgg = K.textSprite('ЖУМУРТКА', { size: 0.028 }), lblOn = K.textSprite('ПИЯЗ', { size: 0.028 }), lblRub = K.textSprite('РЕЗИНА', { size: 0.028 });
studio.add(egg, onion, band);
// 925 (s5)
const stampT = K.canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#b8bcc2'; g.fillRect(0, 0, w, h); g.font = '800 90px Montserrat'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#5a5e64'; g.fillText('925', w / 2 + 2, h / 2 + 4); g.fillStyle = '#e8ecf0'; g.fillText('925', w / 2 - 1, h / 2 + 1); });
const bigRing = makeRing(0.14, 0.03); studio.add(bigRing);
const stamp = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.02), K.phys(0xffffff, { map: stampT, bumpMap: stampT, bumpScale: 2, metalness: 1, roughness: 0.3 })); bigRing.add(stamp);
function pie(frac, colA, colB) { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.CircleGeometry(0.12, 96, Math.PI / 2, -Math.PI * 2 * frac), K.basic(colA, { side: THREE.DoubleSide }))); g.add(new THREE.Mesh(new THREE.CircleGeometry(0.12, 96, Math.PI / 2 - Math.PI * 2 * frac, -Math.PI * 2 * (1 - frac)), K.basic(colB, { side: THREE.DoubleSide }))); return g; }
const pie925 = pie(0.925, 0xdfe3e8, 0xc87533); studio.add(pie925);
const lbl925 = K.textSprite('925', { size: 0.07, color: '#ffffff' }), lblAg = K.labelSprite('92,5% КҮМҮШ', { size: 0.04 }), lblCu = K.labelSprite('7,5% ЖЕЗ', { size: 0.04, color: '#e8a070' }), lblSoft = K.labelSprite('ТАЗА КҮМҮШ — ЖУМШАК', { size: 0.04 });
const softBar = new THREE.Mesh((() => { const g = new THREE.BoxGeometry(0.36, 0.03, 0.06, 40, 2, 2); return g; })(), silverM({ roughness: 0.15 })); const softBase = Float32Array.from(softBar.geometry.attributes.position.array); softBar.castShadow = true; studio.add(softBar);
// finale
const brac = new THREE.Group(); { const N = 22; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; const m = new THREE.Mesh(new THREE.SphereGeometry(0.03, 32, 24), silverM({ roughness: 0.12 })); m.position.set(Math.cos(a) * 0.2, 0.03, Math.sin(a) * 0.2); m.castShadow = true; brac.add(m); } studio.add(brac); }
const lblCom = K.labelSprite('КОММЕНТАРИЙГЕ ЖАЗ', { size: 0.045, color: '#ffd76a' }), qIcon = QUEST(0.11);
const stGl = glints(studio, 6);
const LBL = [lblOxy, xOxy, lblSul, lblAg2S, lblEgg, lblOn, lblRub, lbl925, lblAg, lblCu, lblSoft, lblCom, qIcon]; studio.add(...LBL);
const ST_ALL = [ring, LAT, egg, onion, band, bigRing, pie925, softBar, brac, ...atomsS, ...fumes, ...LBL, ...stGl];

// ============================================================ kitchen: foil + hot water + soda (s3)
const kit = new THREE.Scene();
kit.environment = K.envTex; kit.environmentIntensity = 0.3;
K.backdrop(kit, [[0, '#1a1410'], [0.5, '#3a2a1e'], [1, '#120c08']], 30);
const tileT = K.canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#dcd6cc'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b8b0a4'; g.lineWidth = 6; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } }, [4, 2]);
const wallK = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), K.std(0x8a847c, { map: tileT, roughness: 0.5 })); wallK.position.set(0, 1.5, -1.2); kit.add(wallK);
const counter = new THREE.Mesh(new THREE.BoxGeometry(4, 0.06, 2), K.phys(0x3a3a40, { roughness: 0.3, clearcoat: 0.6 })); counter.position.set(0, 0.87, 0); counter.receiveShadow = true; kit.add(counter);
const bowl = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.18, 0.005], [0.24, 0.06], [0.26, 0.13], [0.255, 0.13], [0.235, 0.065], [0.175, 0.012], [0, 0.008]].map(([x, y]) => new THREE.Vector2(x, y)), 64), K.phys(0xffffff, { transmission: 1, roughness: 0.04, thickness: 0.01, ior: 1.5, side: THREE.DoubleSide })); bowl.position.set(0, 0.9, 0); kit.add(bowl);
const foilGeo = (() => { let g = new THREE.LatheGeometry([[0, 0.01], [0.17, 0.014], [0.225, 0.065], [0.245, 0.125]].map(([x, y]) => new THREE.Vector2(x, y)), 64, 0, Math.PI * 2); g = K.displace(g, 0.008, 705); g.computeVertexNormals(); return g; })();
const foil = new THREE.Mesh(foilGeo, K.phys(0xd8dce0, { metalness: 1, roughness: 0.35, flatShading: true, side: THREE.DoubleSide })); foil.position.copy(bowl.position); kit.add(foil);
const water = new THREE.Mesh(new THREE.CircleGeometry(0.235, 64), K.phys(0xbfd8e8, { transmission: 0.9, roughness: 0.03, ior: 1.33, thickness: 0.05, transparent: true, opacity: 0 })); water.rotation.x = -Math.PI / 2; water.position.set(0, 0.9 + 0.1, 0); kit.add(water);
const kettle = new THREE.Group(); { const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 32, 24), silverM({ color: new THREE.Color(0xb8bcc2), roughness: 0.25 })); b.scale.y = 0.85; kettle.add(b); const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.22, 16), silverM()); sp.rotation.z = -1.0; sp.position.set(0.17, 0.04, 0); kettle.add(sp); const h = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 10, 30, Math.PI), K.std(0x1a1a1a)); h.position.y = 0.13; kettle.add(h); kit.add(kettle); }
const pour = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 1, 12, 1, true), K.phys(0xd0e8f8, { transmission: 0.8, roughness: 0.05, transparent: true, opacity: 0.8 })); pour.geometry.translate(0, -0.5, 0); kit.add(pour);
const spoon = new THREE.Group(); { const bowlS = new THREE.Mesh(new THREE.SphereGeometry(0.03, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), silverM()); bowlS.scale.set(1, 0.5, 1.4); spoon.add(bowlS); const hd = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 0.2), silverM()); hd.position.set(0, 0.012, -0.12); spoon.add(hd); const pile = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), K.std(0xffffff, { roughness: 1 })); pile.scale.set(1, 0.6, 1.3); spoon.add(pile); spoon.userData.pile = pile; kit.add(spoon); }
const powder = []; for (let i = 0; i < 30; i++) { const s = glow(0xffffff, 0.006, 0); kit.add(s); powder.push(s); }
const steam = []; for (let i = 0; i < 18; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); kit.add(s); steam.push(s); }
const kRing = makeRing(0.05, 0.012); kit.add(kRing);
const bubK = []; for (let i = 0; i < 30; i++) { const s = glow(0xffffff, 0.008, 0); kit.add(s); bubK.push(s); }
const kitKey = new THREE.SpotLight(0xfff2e0, 6, 6, 0.6, 0.5, 1.5); kitKey.position.set(0.8, 2.6, 1.2); kitKey.target.position.set(0, 0.9, 0); kitKey.castShadow = true; kit.add(kitKey, kitKey.target);
kit.add(new THREE.HemisphereLight(0xfff0e0, 0x201810, 0.25));
const lblFoil = K.labelSprite('ФОЛЬГА', { size: 0.05 }), lblHot = K.labelSprite('ЫСЫК СУУ', { size: 0.05, color: '#ffb080' }), lblSoda = K.labelSprite('+ СОДА', { size: 0.05 }), lblClean = K.labelSprite('ЖАРКЫРАЙТ', { size: 0.05, color: '#bfe0ff' });
kit.add(lblFoil, lblHot, lblSoda, lblClean);

// ============================================================ wires: conduction (s4)
const wireS = new THREE.Scene();
wireS.environment = K.envTex; wireS.environmentIntensity = 0.5;
K.backdrop(wireS, [[0, '#03060c'], [0.5, '#0c1a2e'], [1, '#03060c']], 30);
const wireBok = bokehField(wireS, { n: 40, colors: [0x6aa8ff, 0xffffff, 0xffc070], center: [0, 0, -5], box: [8, 8, 2], size: [0.2, 0.6], seed: 707 });
const wAg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4, 32), silverM()), wCu = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4, 32), K.phys(0xc87533, { metalness: 1, roughness: 0.22 }));
for (const w of [wAg, wCu]) wireS.add(w);
wAg.position.x = -0.28; wCu.position.x = 0.28;
const eAg = [], eCu = []; for (let i = 0; i < 26; i++) { const a = glow(0x8ac8ff, 0.07, 0.9), b = glow(0x8ac8ff, 0.07, 0.9); wireS.add(a, b); eAg.push(a); eCu.push(b); }
const bulbAg = glow(0xfff0c0, 0.45, 0), bulbCu = glow(0xfff0c0, 0.45, 0); bulbAg.position.set(-0.28, 0.62, 0.1); bulbCu.position.set(0.28, 0.62, 0.1); wireS.add(bulbAg, bulbCu);
wireS.add(new THREE.HemisphereLight(0xcfe0ff, 0x101820, 0.7)); const wKey = new THREE.DirectionalLight(0xffffff, 2); wKey.position.set(1, 3, 3); wireS.add(wKey);
const lblAgW = K.labelSprite('КҮМҮШ', { size: 0.075 }), lblCuW = K.labelSprite('ЖЕЗ', { size: 0.075, color: '#e8a070' }), lbl1 = K.labelSprite('№1 ӨТКӨРГҮЧ', { size: 0.12, color: '#ffd76a' }); wireS.add(lblAgW, lblCuW, lbl1);

// ============================================================ mirror (s6)
const mir = new THREE.Scene();
mir.environment = K.envTex; mir.environmentIntensity = 0.25;
K.backdrop(mir, [[0, '#0a0806'], [0.5, '#2a2018'], [1, '#0a0806']], 30);
const wallM = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), K.std(0x3a2a24, { roughness: 0.9, map: K.canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#4a3428'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(200,160,100,0.15)'; g.lineWidth = 2; for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16, h); g.stroke(); } }, [6, 4]) })); wallM.position.set(0, 1.5, -0.3); mir.add(wallM);
const mirror = new THREE.Group(); { const frame = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 20, 96), goldM({ roughness: 0.3 })); frame.scale.y = 1.35; mirror.add(frame); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), goldM()); b.position.set(Math.cos(a) * 0.62, Math.sin(a) * 0.62 * 1.35, 0.02); mirror.add(b); } const glass = new THREE.Mesh(new THREE.CircleGeometry(0.55, 96), K.phys(0xffffff, { metalness: 1, roughness: 0.02, envMapIntensity: 1.5 })); glass.scale.y = 1.35; glass.position.z = -0.005; mirror.add(glass); mirror.position.set(0, 1.4, -0.2); mir.add(mirror); }
const beamIn = shaft(0xfff4e0, 0.015, 0.02, 1, 0.35), beamOut = shaft(0xfff4e0, 0.015, 0.025, 1, 0.35); mir.add(beamIn, beamOut);
const candle = new THREE.Group(); { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 20), K.std(0xf2e8d4)); candle.add(c); const f = glow(0xffb050, 0.12, 0.9); f.position.y = 0.13; candle.add(f); const L = new THREE.PointLight(0xffb050, 1, 3); L.position.y = 0.15; candle.add(L); candle.position.set(-0.45, 0.7, 0.7); mir.add(candle); }
const shelf = new THREE.Mesh(new THREE.BoxGeometry(2, 0.05, 0.6), K.std(0x2a1a10, { roughness: 0.6 })); shelf.position.set(0, 0.58, 0.5); mir.add(shelf);
// cross-section inset: glass + silver layer
const layers = new THREE.Group(); { const gl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.3), K.phys(0xcfeaf2, { transmission: 0.9, roughness: 0.05, thickness: 0.04 })); gl.position.y = 0.03; layers.add(gl); const ag = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.01, 0.3), silverM({ roughness: 0.05 })); layers.add(ag); layers.position.set(0.25, 1.0, 0.6); layers.rotation.set(0.5, -0.4, 0); mir.add(layers); }
mir.add(new THREE.HemisphereLight(0xffe8d0, 0x100806, 0.4)); const mKey = new THREE.SpotLight(0xfff0e0, 4, 6, 0.5, 0.5, 1.5); mKey.position.set(1, 3, 2); mKey.target = mirror; mir.add(mKey);
const lblRef = K.labelSprite('ЭҢ ЖАКШЫ ЧАГЫЛДЫРАТ', { size: 0.11, color: '#bfe0ff' }), lblMir = K.labelSprite('КҮЗГҮ = АЙНЕК + КҮМҮШ', { size: 0.1, color: '#ffd76a' }); mir.add(lblRef, lblMir);
const mirDust = mkDust(mir, { n: 100, color: 0xffe0b0, size: 0.004, box: [2, 1.5, 1.5], center: [0, 1.2, 0.6], seed: 709 });

// ============================================================ Mexico desert mine, then the jewellery box (s7)
const des = new THREE.Scene();
des.environment = K.envTex; des.environmentIntensity = 0.5;
K.backdrop(des, [[0, '#2a5a9a'], [0.4, '#7ab0e0'], [0.5, '#f8d8a8'], [0.52, '#c89060'], [1, '#6a4028']], 300);
des.fog = new THREE.Fog(0xe8c090, 60, 260);
const dsT = K.canvasTex(1024, 1024, (g, w, h) => { const R = rng(711); g.fillStyle = '#c8945a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 20000; i++) { const c = R() * 50; g.fillStyle = `rgba(${170 + c},${120 + c},${70 + c * 0.5},0.4)`; g.fillRect(R() * w, R() * h, 2, 2); } }, [10, 10]);
const dGround = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), K.std(0xffffff, { map: dsT, roughness: 1 })); dGround.rotation.x = -Math.PI / 2; dGround.receiveShadow = true; des.add(dGround);
mountains(des, { w: 300, d: 70, z: -90, amp: 22, seed: 31, snow: 99, col: [0.55, 0.32, 0.2] });
const cacti = []; { const R = rng(713); for (let i = 0; i < 22; i++) { const g = new THREE.Group(); const m = K.std(0x3a6a3a, { roughness: 0.8 }); const h = 1.5 + R() * 2.5; const tr = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, h, 6, 12), m); tr.position.y = h / 2; g.add(tr); for (const s of [-1, 1]) if (R() < 0.8) { const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.7, 6, 10), m); arm.position.set(s * 0.38, h * 0.55 + 0.3, 0); g.add(arm); const el = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.25, 6, 10), m); el.rotation.z = Math.PI / 2; el.position.set(s * 0.22, h * 0.45, 0); g.add(el); } const a = R() * 6.28, d = 6 + R() * 30; g.position.set(Math.cos(a) * d, 0, Math.sin(a) * d - 10); K.shadowAll(g); des.add(g); cacti.push(g); } }
const mine = new THREE.Group(); { const hill = new THREE.Mesh(rough(5, 715, 3), K.std(0x9a6a44, { roughness: 1, map: rockTex })); hill.scale.set(1.4, 0.8, 1); hill.position.y = 1; mine.add(hill); const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.2), K.basic(0x0a0604)); hole.position.set(0, 1.1, 4.6); mine.add(hole); const wood = K.std(0x5a3a1e, { roughness: 0.8 }); for (const x of [-0.85, 0.85]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.4, 0.2), wood); p.position.set(x, 1.2, 4.7); mine.add(p); } const top = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.22, 0.24), wood); top.position.set(0, 2.4, 4.7); mine.add(top); for (let i = 0; i < 2; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 6), K.phys(0x6a6a70, { metalness: 1, roughness: 0.4 })); r.position.set(-0.35 + i * 0.7, 0.03, 7.5); mine.add(r); } const cart = new THREE.Mesh(new K.RoundedBoxGeometry(0.9, 0.5, 0.7, 3, 0.05), K.phys(0x4a4a50, { metalness: 0.8, roughness: 0.4 })); cart.position.set(0, 0.4, 6.5); mine.add(cart); const ore = new THREE.Mesh(rough(0.35, 717, 2), silverM({ roughness: 0.35, flatShading: true })); ore.scale.set(1, 0.5, 0.8); ore.position.set(0, 0.7, 6.5); mine.add(ore); K.shadowAll(mine); mine.position.set(0, 0, -6); des.add(mine); }
const oreGl = glints(des, 8);
const desSun = new THREE.DirectionalLight(0xfff0d8, 3); desSun.position.set(30, 40, 20); desSun.castShadow = true; desSun.shadow.mapSize.set(2048, 2048); Object.assign(desSun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15 }); des.add(desSun);
des.add(new THREE.HemisphereLight(0xbfd8ff, 0x8a5a30, 0.7));
const lblMex = K.labelSprite('МЕКСИКА', { size: 0.9, color: '#ffd76a' }), lblTop = K.labelSprite('№1 КҮМҮШ', { size: 0.6 }); des.add(lblMex, lblTop);
// jewellery box lives in the studio
const box = new THREE.Group(); { const wood = K.phys(0x5a2a1a, { roughness: 0.35, clearcoat: 1 }); const vel = K.phys(0x1d3f6a, { roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0x6aa8ff) }); const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.36), wood); b.position.y = 0.07; box.add(b); const inside = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.01, 0.32), vel); inside.position.y = 0.135; box.add(inside); const lidP = new THREE.Group(); lidP.position.set(0, 0.14, -0.18); const lid = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.36), wood); lid.position.set(0, 0.03, 0.18); lidP.add(lid); const ins = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.005, 0.32), vel); ins.position.set(0, 0.0, 0.18); lidP.add(ins); box.add(lidP); const latch = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.01), goldM()); latch.position.set(0, 0.14, 0.185); box.add(latch); box.userData.lid = lidP; K.shadowAll(box); studio.add(box); }
const boxRing = makeRing(0.05, 0.012); studio.add(boxRing);
const lblDry = K.labelSprite('КУРГАК · ЖАБЫК', { size: 0.045, color: '#bfe0ff' }); studio.add(lblDry);
ST_ALL.push(box, boxRing, lblDry);

// ============================================================ timeline
function renderAt(t) {
  if (t < T.s2) return s1(t);
  if (t < T.s3) return s2(t);
  if (t < T.s4) return s3(t);
  if (t < T.s5) return s4(t);
  if (t < T.s6) return s5(t);
  if (t < T.s7) return s6(t);
  if (t < T.s8) return s7(t);
  return s8(t);
}
const stDraw = (t, dist, extra = {}) => K.draw(studio, { strength: 0.4, threshold: 0.85, radius: 0.6, dof: { focus: dist, aperture: 0.005, maxblur: 0.011 }, film: { ...FILM, lift: 0, ...extra } });

function s1(t) {
  const to = mark('oxy', 1, 0.8), ts = mark('sulfur', 1, 2.8);
  ST.bokeh(t); ST.dust.userData.update(t, 1);
  only(ST_ALL, [ring, lblOxy, xOxy, lblSul, ...atomsS]);
  ring.position.set(0, BASE + 0.125, 0); ring.rotation.set(0.15, t * 0.4, 0);
  setTarnish(ring, smooth((t - 0.3) / 4.5));
  atomsS.forEach((a, i) => { const R = rng(800 + i); const k = clamp((t - ts - R() * 0.6) / 1.2); const ang = R() * 6.28 + t * (0.6 + R()); const r = lerp(0.5, 0.13, easeOut(k)); a.visible = k > 0; a.position.set(Math.cos(ang) * r, BASE + 0.125 + (R() - 0.5) * 0.2 * (1 - k), Math.sin(ang) * r * 0.6); a.lookAt(K.camera.position); a.scale.setScalar(Math.min(1, k * 4)); });
  lblOxy.position.set(0, BASE + 0.34, 0); K.popSprite(lblOxy, t, to, ts - 0.1);
  xOxy.position.set(0.15, BASE + 0.34, 0.02); K.popSprite(xOxy, t, to + 0.6, ts - 0.1);
  lblSul.position.set(0, BASE + 0.34, 0); K.popSprite(lblSul, t, ts);
  const k = smooth(t / T.s2);
  K.orbit(lerp(-0.3, 0.2, k), lerp(1.0, 0.85, k), BASE + 0.3, 0, BASE + 0.16, 0, 40);
  stDraw(t, 0.9);
}

function s2(t) {
  const tj = mark('join', 2, 1.4), tl = mark('layer', 2, 3), tsu = mark('sulfide', 2, 5), te = mark('egg', 2, 6.4), tn = mark('onion', 2, 7.3), tr = mark('rubber', 2, 8.2);
  ST.bokeh(t); ST.dust.userData.update(t, 1);
  const kitchen = t >= te - 0.3;
  only(ST_ALL, kitchen ? [ring, egg, onion, band, lblEgg, lblOn, lblRub, ...fumes] : [LAT, lblAg2S]);
  // lattice part
  LAT.position.set(0, BASE + 0.12, 0); LAT.rotation.y = t * 0.1;
  for (let i = 0; i < SN; i++) { const d = sD[i]; const k = clamp((t - tj + 0.8 - d[2] * 1.2) / 0.7); M4.compose(V.set(d[0], lerp(0.45, 0.03, easeIn(k)), d[1]), Q.identity(), S.setScalar(k > 0 ? 1 : 0.001)); sMesh.setMatrixAt(i, M4); }
  sMesh.instanceMatrix.needsUpdate = true;
  const kb = smooth((t - tl) / 1.4); blackL.material.opacity = 0.95 * kb; sMesh.material.color.setHex(0xf2d32a).lerp(new THREE.Color(0x1a1612), kb); agMesh.material.color.setHex(0xdfe3e8).lerp(new THREE.Color(0x3a3430), kb * 0.6);
  lblAg2S.position.set(0, BASE + 0.42, 0); K.popSprite(lblAg2S, t, tsu, te - 0.3);
  // kitchen part: sulfur sources fume at the ring
  ring.position.set(0, BASE + 0.125, 0); ring.rotation.set(0.15, t * 0.4, 0); setTarnish(ring, 0.6 + 0.3 * smooth((t - te) / 3));
  const P = [[egg, -0.22, te, lblEgg], [onion, 0.22, tn, lblOn], [band, 0, tr, lblRub]];
  P.forEach(([o, x, t0, l]) => { o.position.set(x, BASE + (o === band ? 0.006 : 0.075), 0.22); K.popObj(o, t, t0, 1e9, o === egg ? 1 : 1); if (o === egg) o.scale.set(o.scale.x, o.scale.x * 1.3, o.scale.x); l.position.set(x, BASE + 0.22, 0.25); K.popSprite(l, t, t0 + 0.1); });
  fumes.forEach((f, i) => { const src = P[i % 3]; const u = ((t * 0.4 + i / 24) % 1); const on = t > src[2] + 0.3 ? 1 : 0; f.position.set(lerp(src[1], 0, u) + 0.03 * Math.sin(t * 2 + i), BASE + 0.1 + 0.08 * Math.sin(u * Math.PI), lerp(0.22, 0, u)); f.scale.setScalar(0.06 + u * 0.08); f.material.opacity = on * 0.25 * Math.sin(u * Math.PI); });
  if (!kitchen) { const k = smooth((t - T.s2) / (te - T.s2)); K.orbit(lerp(0.4, -0.2, k), 0.9, BASE + 0.55, 0, BASE + 0.12, 0, 40); stDraw(t, 0.9, { lift: flashLift(t, T.s2, 6) }); }
  else { const k = smooth((t - te) / (T.s3 - te)); K.orbit(lerp(-0.15, 0.15, k), 1.45, BASE + 0.5, 0, BASE + 0.14, 0.1, 40); stDraw(t, 1.45, { lift: flashLift(t, te - 0.3, 7) }); }
}

function s3(t) {
  const tc = mark('clean', 3, 0.8), tf = mark('foil', 3, 2.6), tw = mark('water', 3, 3.6), tso = mark('soda', 3, 4.5), tt = mark('touch', 3, 6.5), tg = mark('gone', 3, 7.8);
  const kf = smooth((t - tf) / 0.5); foil.visible = kf > 0.01; foil.scale.setScalar(0.6 + 0.4 * easeBack((t - tf) / 0.5));
  // kettle pours
  const kp = clamp((t - tw + 0.4) / 0.4) * (1 - clamp((t - tso + 0.3) / 0.3));
  kettle.position.set(0.34, 1.32, 0); kettle.rotation.z = 0.6 * kp; kettle.visible = t > tw - 1 && t < tso + 0.5;
  pour.visible = kp > 0.3; pour.position.set(0.18, 1.28, 0); pour.scale.set(1, 0.32, 1); pour.rotation.z = 0.15;
  const lvl = smooth((t - tw) / 1.6); water.material.opacity = 0.85 * lvl; water.position.y = 0.9 + lerp(0.02, 0.1, lvl); water.scale.setScalar(lerp(0.75, 1, lvl));
  steam.forEach((s, i) => { const u = ((t * 0.3 + i / 18) % 1); s.position.set((i % 6 - 2.5) * 0.06 + 0.05 * Math.sin(t + i), 1.02 + u * 0.4, (Math.floor(i / 6) - 1) * 0.06); s.scale.setScalar(0.08 + u * 0.15); s.material.opacity = 0.22 * lvl * Math.sin(u * Math.PI); });
  // soda
  const ks = clamp((t - tso + 0.4) / 1.2); spoon.visible = t > tso - 0.8 && t < tso + 1.4; spoon.position.set(-0.05, 1.12, 0.05); spoon.rotation.set(0, 0, 0.9 * smooth(ks * 2)); spoon.userData.pile.visible = ks < 0.5;
  powder.forEach((p, i) => { const u = clamp(ks * 2 - 0.5 - i * 0.02); p.position.set(-0.05 + (i % 5 - 2) * 0.008, lerp(1.1, 1.0, u), 0.05 + (i % 3 - 1) * 0.01); p.material.opacity = u > 0 && u < 1 ? 0.8 : 0; p.scale.setScalar(0.01); });
  // ring dropped onto the foil, bubbles, tarnish fades
  const kr = easeIn(clamp((t - tt + 0.6) / 0.6));
  kRing.visible = t > tt - 1.5; kRing.position.set(0.02, lerp(1.25, 0.93, kr), 0.02); kRing.rotation.set(Math.PI / 2 - 0.2 * (1 - kr), 0, t * 0.1 * (1 - kr));
  setTarnish(kRing, 0.85 * (1 - smooth((t - tg) / 1.8)));
  bubK.forEach((b, i) => { const R = rng(900 + i); const u = ((t * 1.2 + R()) % 1); const on = t > tt ? 1 : 0; b.position.set(0.02 + (R() - 0.5) * 0.1, 0.94 + u * 0.08, 0.02 + (R() - 0.5) * 0.1); b.material.opacity = on * 0.7 * (1 - u); b.scale.setScalar(0.006 + R() * 0.006); });
  lblFoil.position.set(0, 1.25, 0); K.popSprite(lblFoil, t, tf, tw - 0.1);
  lblHot.position.set(0, 1.25, 0); K.popSprite(lblHot, t, tw, tso - 0.1);
  lblSoda.position.set(0, 1.25, 0); K.popSprite(lblSoda, t, tso, tg - 0.1);
  lblClean.position.set(0, 1.25, 0); K.popSprite(lblClean, t, tg + 0.8);
  const k = smooth((t - T.s3) / (T.s4 - T.s3));
  const zoom = smooth((t - tt + 0.8) / 1.2);
  const r = lerp(1.25, 0.6, zoom);
  K.orbit(lerp(-0.25, 0.25, k), r, lerp(1.45, 1.2, zoom), 0, 0.98, 0, 40);
  K.draw(kit, { strength: 0.4, threshold: 0.85, radius: 0.6, dof: { focus: r * 1.1, aperture: 0.006, maxblur: 0.011 }, film: { ...FILM, warm: 0.05, lift: flashLift(t, T.s3, 7) } });
}

function s4(t) {
  const tcu = mark('current', 4, 0.8), tb = mark('best', 4, 1.7), tco = mark('copper', 4, 3.6);
  wireBok(t);
  const on = smooth((t - tcu) / 0.4);
  eAg.forEach((e, i) => { const u = ((t * 0.9 + i / 26) % 1); e.position.set(-0.28 + 0.02 * Math.sin(i * 3), -2 + u * 2.6, 0.06); e.material.opacity = 0.9 * on; });
  eCu.forEach((e, i) => { const u = ((t * 0.55 + i / 26) % 1); e.position.set(0.28 + 0.02 * Math.sin(i * 3), -2 + u * 2.6, 0.06); e.material.opacity = 0.6 * on; });
  bulbAg.material.opacity = 0.9 * on * (0.9 + 0.1 * Math.sin(t * 9)); bulbCu.material.opacity = 0.5 * on;
  lblAgW.position.set(-0.28, 0.32, 0.12); K.popSprite(lblAgW, t, T.s4 + 0.2);
  lblCuW.position.set(0.28, 0.32, 0.12); K.popSprite(lblCuW, t, tco);
  lbl1.position.set(0, 0.95, 0.1); K.popSprite(lbl1, t, tb + 0.3);
  const k = smooth((t - T.s4) / (T.s5 - T.s4));
  K.look(lerp(-0.25, 0.25, k), 0.35, 3.0, 0, 0.35, 0, 40);
  K.draw(wireS, { strength: 0.5, threshold: 0.7, radius: 0.6, film: { ...FILM, lift: flashLift(t, T.s4, 7) } });
}

function s5(t) {
  const tm = mark('mark', 5, 1.8), tp = mark('pct', 5, 3.3), tcu = mark('cu', 5, 6.7), tso = mark('soft', 5, 9.1);
  ST.bokeh(t); ST.dust.userData.update(t, 1);
  const phB = t >= tso - 0.6;
  only(ST_ALL, phB ? [softBar, lblSoft] : [bigRing, pie925, lbl925, lblAg, lblCu]);
  bigRing.position.set(0, BASE + 0.17, 0); bigRing.rotation.set(0, lerp(0.6, Math.PI + 0.1, easeInOut((t - T.s5) / (tm - T.s5 + 0.6))), 0);
  stamp.position.set(0, -0.108, 0); stamp.rotation.set(-Math.PI / 2, 0, 0);
  lbl925.position.set(0, BASE + 0.4, 0); K.popSprite(lbl925, t, tm, tp - 0.1);
  pie925.position.set(0, BASE + 0.48, 0); pie925.scale.multiplyScalar(0.75); pie925.lookAt(K.camera.position); K.popObj(pie925, t, tp, tso - 0.6, 1);
  lblAg.position.set(0, BASE + 0.62, 0); K.popSprite(lblAg, t, tp + 0.3, tso - 0.6);
  lblCu.position.set(0.16, BASE + 0.4, 0.1); K.popSprite(lblCu, t, tcu, tso - 0.6);
  // soft pure silver bar bends under a finger-like press
  softBar.position.set(0, BASE + 0.06, 0);
  const kb = smooth((t - tso) / 1.2); const p = softBar.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = softBase[i * 3]; p.setY(i, softBase[i * 3 + 1] - 0.08 * kb * (1 - Math.pow(x / 0.18, 2))); } p.needsUpdate = true; softBar.geometry.computeVertexNormals();
  lblSoft.position.set(0, BASE + 0.3, 0); K.popSprite(lblSoft, t, tso - 0.3);
  const k = smooth((t - T.s5) / (T.s6 - T.s5));
  K.orbit(lerp(-0.2, 0.2, k), phB ? 0.95 : 1.35, BASE + (phB ? 0.3 : 0.4), 0, BASE + (phB ? 0.1 : 0.3), 0, 40);
  stDraw(t, 1.1, { lift: flashLift(t, T.s5, 7) + flashLift(t, tso - 0.6, 6) });
}

function s6(t) {
  const tr = mark('reflect', 6, 3), tm = mark('mirror', 6, 5.4);
  mirDust.userData.update(t, 1);
  candle.children[1].material.opacity = 0.85 + 0.15 * Math.sin(t * 11);
  const kb = smooth((t - tr + 0.6) / 0.6);
  const hit = new THREE.Vector3(0.05, 1.35, -0.19);
  beamIn.visible = beamOut.visible = kb > 0.01;
  beamIn.position.set(-0.45, 0.85, 0.7); beamIn.lookAt(hit); beamIn.rotateX(-Math.PI / 2); beamIn.scale.set(1, beamIn.position.distanceTo(hit) * kb, 1);
  beamOut.position.copy(hit); beamOut.lookAt(0.6, 1.0, 1.3); beamOut.rotateX(-Math.PI / 2); beamOut.scale.set(1, 1.2 * smooth((t - tr) / 0.5), 1);
  lblRef.position.set(0, 2.25, 0); K.popSprite(lblRef, t, tr + 0.2, tm - 0.1);
  lblMir.position.set(0, 2.25, 0); K.popSprite(lblMir, t, tm);
  K.popObj(layers, t, tm + 0.2, 1e9, 1); layers.rotation.y = -0.4 + t * 0.2;
  const k = smooth((t - T.s6) / (T.s7 - T.s6));
  K.look(lerp(0.6, -0.2, k), lerp(1.4, 1.5, k), lerp(3.4, 3.0, k), 0, 1.4, 0, 40);
  K.draw(mir, { strength: 0.3, threshold: 0.9, radius: 0.6, film: { ...FILM, warm: 0.06, lift: flashLift(t, T.s6, 7) } });
}

function s7(t) {
  const tmx = mark('mexico', 7, 2.9), tbx = mark('box', 7, 6.9);
  const phB = t >= tbx - 1.4;
  if (!phB) {
    animGlints(oreGl, t, new THREE.Vector3(0, 0.75, 0.5), 0.4, 0.1);
    lblMex.position.set(0, 4.3, -1); K.popSprite(lblMex, t, tmx);
    lblTop.position.set(0, 3.4, -1); K.popSprite(lblTop, t, tmx + 0.4);
    const k = smooth((t - T.s7) / (tbx - 1.4 - T.s7));
    K.look(lerp(-6, 2.5, k), lerp(4, 2.2, k), lerp(16, 6.5, k), 0, 1.6, -1, 42);
    K.draw(des, { strength: 0.35, threshold: 0.9, radius: 0.5, film: { ...FILM, warm: 0.06, lift: flashLift(t, T.s7, 7) } });
    return;
  }
  ST.bokeh(t); ST.dust.userData.update(t, 1);
  only(ST_ALL, [box, boxRing, lblDry]);
  box.position.set(0, BASE, 0); box.rotation.y = -0.3;
  boxRing.position.set(0, BASE + 0.15, 0.02); boxRing.rotation.set(Math.PI / 2 - 0.3, 0, 0);
  const kl = smooth((t - tbx - 0.6) / 1.0); box.userData.lid.rotation.x = lerp(-1.9, 0, kl);
  lblDry.position.set(0, BASE + 0.42, 0); K.popSprite(lblDry, t, tbx + 0.2);
  K.orbit(-0.2, 1.0, BASE + 0.5, 0, BASE + 0.12, 0, 40);
  stDraw(t, 1.0, { lift: flashLift(t, tbx - 1.4, 7) });
}

function s8(t) {
  const tc = mark('comment', 8, 2.3);
  ST.bokeh(t); ST.dust.userData.update(t, 1);
  only(ST_ALL, [brac, ring, qIcon, lblCom, ...stGl]);
  brac.position.set(0, BASE, 0); brac.rotation.y = t * 0.3;
  ring.position.set(0, BASE + 0.125, 0); ring.rotation.set(0.15, t * 0.6, 0); setTarnish(ring, 0);
  animGlints(stGl, t, new THREE.Vector3(0, BASE + 0.1, 0), 0.22, 0.05);
  qIcon.position.set(0, BASE + 0.38, 0); K.popSprite(qIcon, t, T.s8 + 0.3);
  lblCom.position.set(0, BASE + 0.5, 0); K.popSprite(lblCom, t, tc);
  const k = smooth((t - T.s8) / (T.card - T.s8));
  K.orbit(lerp(-0.3, 0.3, k), lerp(1.0, 1.2, k), BASE + 0.45, 0, BASE + 0.2, 0, 40);
  stDraw(t, 1.1, { lift: flashLift(t, T.s8, 6) });
}

window.renderAt = renderAt;
window.READY = true;
