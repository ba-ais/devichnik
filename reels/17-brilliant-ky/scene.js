// "Бриллиант" for Melek Tash — pencil -> graphite/diamond lattice morph, Earth cutaway (depth, pressure, kimberlite pipe, volcano), hardness/brittle/fire, cutting, Cullinan & sceptre, breath test, finale.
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
const MR = rng(1777);
const FILM = { vig: 0.55, warm: 0.0, ca: 0.0016 };
K.renderer.localClippingEnabled = true;
const goldM = (o = {}) => K.phys(0xf4c24e, { metalness: 1, roughness: 0.2, clearcoat: 0.5, envMapIntensity: 1.3, ...o });
const CROSS = (s) => K.iconSprite(K.ICON.cross, s), CHECK = (s) => K.iconSprite(K.ICON.check, s), QUEST = (s) => K.iconSprite(K.ICON.question, s);
function mkDust(scene, o) { const d = K.makeDust(o); scene.add(d); return d; }
const UP = new THREE.Vector3(0, 1, 0);

// ---- gem geometry & materials
function brilliantGeo(r = 0.26, seg = 16, phiStart = 0, phiLen = Math.PI * 2) {
  const pts = [[0.0005, 0.13], [0.15, 0.13], [0.21, 0.1], [0.255, 0.06], [0.26, 0.045], [0.26, 0.035], [0.18, -0.07], [0.0005, -0.24]].map(([x, y]) => new THREE.Vector2(x * r / 0.26, y * r / 0.26));
  const g = new THREE.LatheGeometry(pts, seg, phiStart, phiLen).toNonIndexed(); g.computeVertexNormals(); return g;
}
const diaMat = (o = {}) => K.phys(0xffffff, { transmission: 1, thickness: 0.35, ior: 2.42, roughness: 0, dispersion: 6, flatShading: true, envMapIntensity: 2.4, specularIntensity: 1, ...o });
const roughDiaMat = () => K.phys(0xe8eef2, { transmission: 0.7, thickness: 0.6, ior: 2.42, roughness: 0.42, flatShading: true, envMapIntensity: 1.2, clearcoat: 0.3 });
function roughGeo(r, seed) { let g = new THREE.OctahedronGeometry(r, 0); g = g.toNonIndexed(); const R = rng(seed); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.92 + R() * 0.02), p.getY(i) * 0.95, p.getZ(i) * (0.92 + R() * 0.02)); g = new THREE.OctahedronGeometry(r, 1); g = K.displace(g, 0.04 * r / 0.2, seed); g = g.toNonIndexed(); g.computeVertexNormals(); return g; }
function makeBrilliant(r = 0.26, mat = diaMat()) { const g = new THREE.Group(); const m = new THREE.Mesh(brilliantGeo(r), mat); m.castShadow = true; g.add(m); g.userData.mesh = m; return g; }
function glints(scene, n, color = 0xffffff) { const a = []; for (let i = 0; i < n; i++) { const s = glow(color, 0.1, 0); scene.add(s); a.push(s); } return a; }
function animGlints(arr, t, c, r, y, k = 1) { arr.forEach((g, i) => { const a = i * 2.1 + t * 0.7; g.position.set(c.x + Math.cos(a) * r, c.y + y * Math.sin(i * 1.7 + t), c.z + Math.sin(a) * r * 0.6 + r * 0.4); const f = Math.max(0, Math.sin(t * 2.6 + i * 2.3)); g.material.opacity = 0.9 * f * f * k; g.scale.setScalar(r * 0.5 * (0.6 + f)); }); }

// ============================================================ A: desk with a pencil (s1 start)
const desk = new THREE.Scene();
desk.environment = K.envTex; desk.environmentIntensity = 0.25;
K.backdrop(desk, [[0, '#0b0f14'], [0.5, '#1c2530'], [1, '#0b0f14']], 30);
const paperTex = K.canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#f2efe6'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,130,200,0.35)'; g.lineWidth = 2; for (let y = 60; y < h; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.strokeStyle = 'rgba(220,80,80,0.5)'; g.beginPath(); g.moveTo(120, 0); g.lineTo(120, h); g.stroke(); });
const deskTop = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), K.std(0x3a2a1c, { roughness: 0.6 })); deskTop.rotation.x = -Math.PI / 2; deskTop.receiveShadow = true; desk.add(deskTop);
const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.0), K.std(0xffffff, { map: paperTex, roughness: 0.9 })); paper.rotation.x = -Math.PI / 2; paper.rotation.z = 0.15; paper.position.y = 0.002; paper.receiveShadow = true; desk.add(paper);
const pencil = new THREE.Group();
{ const body = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), K.phys(0xf2c12e, { roughness: 0.35, clearcoat: 0.6 })); body.position.y = 0.25 + 0.05; pencil.add(body);
  const wood = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.05, 6, 1, true), K.std(0xe0b07a, { roughness: 0.8, side: THREE.DoubleSide })); wood.rotation.x = Math.PI; wood.position.y = 0.025; pencil.add(wood);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0062, 0.0155, 12), K.phys(0x2a2a2e, { metalness: 0.6, roughness: 0.35 })); tip.rotation.x = Math.PI; tip.position.y = 0.0078; pencil.add(tip);
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.04, 20), K.phys(0xc0c4c8, { metalness: 1, roughness: 0.3 })); ferrule.position.y = 0.57; pencil.add(ferrule);
  const eraser = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.035, 20), K.std(0xe48a9a)); eraser.position.y = 0.605; pencil.add(eraser);
  K.shadowAll(pencil); desk.add(pencil); }
const strokePts = []; for (let i = 0; i <= 200; i++) { const u = i / 200; strokePts.push(new THREE.Vector3(-0.22 + u * 0.44, 0.003, 0.05 * Math.sin(u * 18) + 0.06 * Math.sin(u * 5) - 0.05)); }
const strokeCurve = new THREE.CatmullRomCurve3(strokePts);
const strokeMesh = new THREE.Mesh(new THREE.TubeGeometry(strokeCurve, 400, 0.0025, 6), K.std(0x2a2a30, { roughness: 0.4, metalness: 0.4 })); desk.add(strokeMesh);
const deskGem = makeBrilliant(0.05); desk.add(deskGem);
const deskKey = new THREE.SpotLight(0xfff2e0, 3, 6, 0.6, 0.5, 1.5); deskKey.position.set(0.8, 1.8, 1.0); deskKey.target.position.set(0, 0, 0); deskKey.castShadow = true; deskKey.shadow.mapSize.set(2048, 2048); desk.add(deskKey, deskKey.target);
desk.add(new THREE.HemisphereLight(0xdfe8ff, 0x201810, 0.25));
const deskBokeh = bokehField(desk, { n: 30, colors: [0xffffff, 0xbfd8ff, 0xffe0b0], center: [0, 0.6, -2.5], box: [4, 1.5, 1], size: [0.12, 0.35], seed: 171 });
const deskGl = glints(desk, 5);

// ============================================================ B: atoms — graphite sheets morph into the diamond lattice (s1)
const atomS = new THREE.Scene();
atomS.environment = K.envTex; atomS.environmentIntensity = 0.6;
K.backdrop(atomS, [[0, '#04060c'], [0.5, '#0e1a30'], [1, '#04060c']], 40);
const atomBokeh = bokehField(atomS, { n: 40, colors: [0x8ab4ff, 0xffffff, 0x6a8cff], center: [0, 0, -6], box: [8, 8, 2], size: [0.2, 0.6], seed: 173 });
const NA = 216;
const gPos = [], dPos = [];
{ // graphite: 3 honeycomb layers
  const b = 0.142, a = b * Math.sqrt(3); const cand = [];
  for (let L = 0; L < 3; L++) for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) {
    const x = a * (i + j * 0.5), z = a * j * Math.sqrt(3) / 2; const off = L % 2 ? b : 0;
    for (const [dx, dz] of [[0, 0], [0, b]]) cand.push([x, (L - 1) * 0.335, z + dz + off]);
  }
  for (let L = -1; L <= 1; L++) { const lay = cand.filter((p) => Math.abs(p[1] - L * 0.335) < 1e-6).sort((p, q) => Math.hypot(p[0], p[2]) - Math.hypot(q[0], q[2])).slice(0, NA / 3); gPos.push(...lay); }
  // diamond cubic
  const A = 0.357, basis = [[0, 0, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0], [0.25, 0.25, 0.25], [0.25, 0.75, 0.75], [0.75, 0.25, 0.75], [0.75, 0.75, 0.25]];
  const dc = []; for (let i = -3; i < 3; i++) for (let j = -3; j < 3; j++) for (let k = -3; k < 3; k++) for (const bb of basis) dc.push([(i + bb[0]) * A, (j + bb[1]) * A, (k + bb[2]) * A]);
  dc.sort((p, q) => Math.hypot(...p) - Math.hypot(...q)); dPos.push(...dc.slice(0, NA));
  const key = (p) => p[1] * 10 + Math.atan2(p[2], p[0]) * 0.01; gPos.sort((p, q) => key(p) - key(q)); dPos.sort((p, q) => key(p) - key(q));
}
const atomMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 20, 14), K.phys(0xffffff, { roughness: 0.25, clearcoat: 1, envMapIntensity: 1.2 }), NA); atomS.add(atomMesh);
function bondsFor(P, maxd) { const out = []; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const d = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1], P[i][2] - P[j][2]); if (d < maxd) out.push([i, j]); } return out; }
const gB = bondsFor(gPos, 0.15), dB = bondsFor(dPos, 0.16);
const bondGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 8); bondGeo.translate(0, 0.5, 0);
const gBond = new THREE.InstancedMesh(bondGeo, K.phys(0x8a8f99, { roughness: 0.4, transparent: true }), gB.length); atomS.add(gBond);
const dBond = new THREE.InstancedMesh(bondGeo, K.phys(0x9ac0f0, { roughness: 0.2, emissive: new THREE.Color(0x0a1a3a), transparent: true }), dB.length); atomS.add(dBond);
function setBonds(mesh, B, P, scale) { const a = new THREE.Vector3(), b = new THREE.Vector3(); B.forEach(([i, j], n) => { a.fromArray(P[i]); b.fromArray(P[j]); const d = b.clone().sub(a); const L = d.length(); Q.setFromUnitVectors(UP, d.normalize()); M4.compose(a, Q, S.set(scale, L, scale)); mesh.setMatrixAt(n, M4); }); mesh.instanceMatrix.needsUpdate = true; }
setBonds(gBond, gB, gPos, 1); setBonds(dBond, dB, dPos, 1);
const cG = new THREE.Color(0x3a3d44), cD = new THREE.Color(0x9ec4f0), cTmp = new THREE.Color();
atomS.add(new THREE.HemisphereLight(0xcfe0ff, 0x101820, 0.8));
const atomKey = new THREE.DirectionalLight(0xffffff, 2.2); atomKey.position.set(2, 3, 3); atomS.add(atomKey);
const lblC = K.textSprite('C', { size: 0.5, color: '#ffffff', font: '800 130px Lora' }), lblCarbon = K.labelSprite('ТАЗА КӨМҮРТЕК', { size: 0.16 });
const lblGr = K.labelSprite('ГРАФИТ', { size: 0.15 }), lblDi = K.labelSprite('АЛМАЗ', { size: 0.15, color: '#bfe0ff' });
atomS.add(lblC, lblCarbon, lblGr, lblDi);

// ============================================================ C: cutaway block of the Earth — depth, pressure, kimberlite pipe, volcano (s2, s3)
const earthS = new THREE.Scene();
earthS.environment = K.envTex; earthS.environmentIntensity = 0.4;
K.backdrop(earthS, [[0, '#0a1020'], [0.45, '#3a5680'], [0.5, '#e0a070'], [0.55, '#1a1410'], [1, '#050302']], 400);
earthS.fog = new THREE.Fog(0x2a2030, 80, 300);
const DEPTH = 50; // 1 unit = 5 km
const faceTex = K.canvasTex(512, 2048, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#5a4a30'); gr.addColorStop(0.02, '#6e5232'); gr.addColorStop(0.14, '#5a3a24'); gr.addColorStop(0.16, '#8a3a18'); gr.addColorStop(0.5, '#b8441a'); gr.addColorStop(0.75, '#d85a1c'); gr.addColorStop(1, '#f08a2a');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const R = rng(181); for (let i = 0; i < 3000; i++) { const y = R() * h; g.fillStyle = `rgba(${y > h * 0.15 ? 255 : 30},${y > h * 0.15 ? 140 + R() * 60 : 20},${20},${0.04 + R() * 0.06})`; g.fillRect(R() * w, y, 2 + R() * 18, 2); }
  for (let i = 0; i < 40; i++) { const y = h * 0.16 + R() * h * 0.84; g.strokeStyle = `rgba(255,${150 + R() * 60},60,0.12)`; g.lineWidth = 2; g.beginPath(); g.moveTo(0, y); for (let x = 0; x < w; x += 30) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 14); g.stroke(); }
});
const face = new THREE.Mesh(new THREE.PlaneGeometry(40, DEPTH), K.std(0x8a8a8a, { map: faceTex, emissiveMap: faceTex, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.12, roughness: 0.9 })); face.position.set(0, -DEPTH / 2, 0); earthS.add(face);
const sideFace = new THREE.Mesh(new THREE.PlaneGeometry(40, DEPTH), face.material); sideFace.rotation.y = Math.PI / 2; sideFace.position.set(20, -DEPTH / 2, -20); earthS.add(sideFace);
const grassTex = K.canvasTex(1024, 1024, (g, w, h) => { const R = rng(183); g.fillStyle = '#3a4a2a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${50 + R() * 50},${70 + R() * 50},${30 + R() * 20},0.5)`; g.beginPath(); g.arc(R() * w, R() * h, 3 + R() * 12, 0, 7); g.fill(); } }, [6, 6]);
const surf = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), K.std(0xffffff, { map: grassTex, roughness: 0.95 })); surf.rotation.x = -Math.PI / 2; surf.position.set(0, 0, -20); surf.receiveShadow = true; earthS.add(surf);
const zone = new THREE.Mesh(new THREE.PlaneGeometry(40, 10), new THREE.MeshBasicMaterial({ color: 0x9ad0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); zone.position.set(0, -35, 0.02); earthS.add(zone);
const ruler = new THREE.Group(); earthS.add(ruler);
{ const m = K.basic(0xffffff); const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, DEPTH, 0.05), m); bar.position.set(0, -DEPTH / 2, 0); ruler.add(bar);
  for (let d = 0; d <= 200; d += 50) { const tk = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.05), m); tk.position.set(0.35, -d / 5, 0); ruler.add(tk); const tx = K.textSprite(`${d} КМ`, { size: 0.9 }); tx.position.set(2.3, -d / 5, 0.1); ruler.add(tx); }
  ruler.position.set(-6.5, 0, 0.2); }
const lblDepth = K.labelSprite('150–200 КМ', { size: 1.4, color: '#bfe0ff' }); earthS.add(lblDepth);
const cluster = new THREE.Group(); { const R = rng(185); for (let i = 0; i < 26; i++) { const a = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), K.phys(0x30333a, { roughness: 0.3, clearcoat: 1, emissive: new THREE.Color(0x000000) })); a.position.set((R() - 0.5) * 2.4, (R() - 0.5) * 2.4, (R() - 0.5) * 1.2); cluster.add(a); } cluster.position.set(1.5, -35, 2.5); earthS.add(cluster); }
const arrows = []; for (let i = 0; i < 6; i++) { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.0, 16), K.basic(0xffffff)); c.position.y = -0.5; g.add(c); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.6, 12), K.basic(0xffffff)); sh.position.y = 0.6; g.add(sh); earthS.add(g); arrows.push(g); }
const ARD = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0.7, 0.7, 0], [-0.7, -0.7, 0]];
const heatGlow = glow(0xff5a20, 9, 0); heatGlow.position.set(1.5, -35, 2.0); earthS.add(heatGlow);
const lblPress = K.labelSprite('ЗОР БАСЫМ', { size: 0.6 }), lblHeat = K.labelSprite('ЫСЫК', { size: 0.6, color: '#ffb080' }), lblBil = K.labelSprite('МИЛЛИАРД ЖЫЛ', { size: 0.6, color: '#ffd76a' });
earthS.add(lblPress, lblHeat, lblBil);
const crystals = []; { const R = rng(187); for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(roughGeo(0.5, 300 + i), K.phys(0xdff0ff, { transmission: 0.6, roughness: 0.2, flatShading: true, emissive: new THREE.Color(0x4a7ab0), emissiveIntensity: 0.6, ior: 2.42 })); m.position.set(-2 + R() * 7, -33 - R() * 5, 1.2 + R() * 2); m.userData = { d: R() * 1.2, r: R() * 6 }; earthS.add(m); crystals.push(m); } }
// kimberlite pipe: carrot-shaped glowing channel on the cut face
const pipeTex = K.canvasTex(256, 1024, (g, w, h) => { const R = rng(189); g.fillStyle = '#ff7a20'; g.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { const y = R() * h, x = R() * w; const gr = g.createRadialGradient(x, y, 0, x, y, 30); gr.addColorStop(0, `rgba(255,${200 + R() * 55},120,0.5)`); gr.addColorStop(1, 'rgba(255,120,20,0)'); g.fillStyle = gr; g.fillRect(x - 30, y - 30, 60, 60); } for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(60,20,10,${0.2 + R() * 0.3})`; g.beginPath(); g.ellipse(R() * w, R() * h, 4 + R() * 14, 3 + R() * 8, R(), 0, 7); g.fill(); } }, [1, 2]);
pipeTex.wrapT = THREE.RepeatWrapping;
const pipeShape = new THREE.Shape(); pipeShape.moveTo(-3.2, 0); pipeShape.quadraticCurveTo(-1.2, -14, -0.35, -44); pipeShape.lineTo(0.35, -44); pipeShape.quadraticCurveTo(1.2, -14, 3.2, 0); pipeShape.lineTo(-3.2, 0);
const pipeGeo = new THREE.ShapeGeometry(pipeShape, 40); { const p = pipeGeo.attributes.position, uv = pipeGeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 3.2) / 6.4, p.getY(i) / 22); }
const pipe = new THREE.Mesh(pipeGeo, new THREE.MeshBasicMaterial({ map: pipeTex, transparent: true, opacity: 0, toneMapped: false })); pipe.position.set(-2, 0, 0.05); earthS.add(pipe);
const riseD = []; for (let i = 0; i < 22; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), K.phys(0xeef6ff, { transmission: 0.5, roughness: 0.15, flatShading: true, emissive: new THREE.Color(0x9ac8ff), emissiveIntensity: 1.2 })); const gl = glow(0xcfe6ff, 1.0, 0.8); s.add(gl); s.userData = { ph: i / 22, x: (rng(190 + i)() - 0.5) }; earthS.add(s); riseD.push(s); }
const volc = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 9, 7, 64, 8, true), K.std(0x3a2e28, { map: rockTex, roughness: 0.95 })); volc.position.set(-2, 3.5, -6); volc.castShadow = volc.receiveShadow = true; earthS.add(volc);
const crater = glow(0xff8a30, 5, 0); crater.position.set(-2, 7.2, -6); earthS.add(crater);
const LAVA = 120, lava = new THREE.InstancedMesh(new THREE.SphereGeometry(0.18, 8, 6), K.basic(0xff8a30), LAVA); earthS.add(lava);
const lavaD = []; { const R = rng(191); for (let i = 0; i < LAVA; i++) lavaD.push([R() * 6.28, 2 + R() * 4, 6 + R() * 6, R()]); }
const smoke = []; for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0x50464a, transparent: true, opacity: 0, depthWrite: false })); earthS.add(s); smoke.push(s); }
const lblKimb = K.labelSprite('КИМБЕРЛИТ ТҮТҮГҮ', { size: 1.3, color: '#ffd0a0' }); earthS.add(lblKimb);
const earthSun = new THREE.DirectionalLight(0xffe0c0, 2.4); earthSun.position.set(20, 30, 30); earthSun.castShadow = true; earthS.add(earthSun);
earthS.add(new THREE.HemisphereLight(0xbfd0ff, 0x402010, 0.6));
const magmaL = new THREE.PointLight(0xff7a30, 120, 40); magmaL.position.set(-2, -10, 6); earthS.add(magmaL);

// ============================================================ D: studio — hardness, brittle, fire; cut; breath test; finale (s4, s5, s7, s8)
const studio = K.makeStudio({ keyI: 16, env: 0.45, sky: [[0, '#06080c'], [0.45, '#18222e'], [1, '#06080c']], floor: 0x10151c });
const pod = K.makePodium(1.1, 0.5); studio.add(pod); pod.children[0].material.color.setHex(0x22262c); pod.children[0].material.roughness = 0.8; pod.children[0].material.clearcoat = 0; studio.userData.key.intensity = 10; studio.userData.floor.material.color.setHex(0x0a0d12);
const BASE = pod.userData.top;
const stBokeh = bokehField(studio, { n: 50, colors: [0xffffff, 0xbfd8ff, 0xf2c97a], center: [0, 2, -5], box: [9, 4, 2], size: [0.25, 0.8], seed: 193 });
const stDust = mkDust(studio, { n: 100, color: 0xdfe8ff, size: 0.005, box: [3, 2, 2], center: [0, 1.4, 0.5], seed: 195 });
const hero = makeBrilliant(0.16); studio.add(hero);
const heroGl = glints(studio, 6);
const glass = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.012, 0.35), K.phys(0xdfefff, { transmission: 1, thickness: 0.02, roughness: 0.02, ior: 1.5 })); studio.add(glass);
const scratchPts = []; for (let i = 0; i <= 60; i++) scratchPts.push(new THREE.Vector3(-0.18 + i * 0.006, 0.0075, 0.02 * Math.sin(i * 0.2)));
const scratch = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(scratchPts), 120, 0.0016, 5), K.basic(0xffffff)); glass.add(scratch);
const halfA = new THREE.Mesh(brilliantGeo(0.16, 16, 0, Math.PI), diaMat()), halfB = new THREE.Mesh(brilliantGeo(0.16, 16, Math.PI, Math.PI), diaMat()); studio.add(halfA, halfB);
const shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.012), diaMat(), 40); studio.add(shards);
const hammer = new THREE.Group(); { const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 24), K.phys(0x55585e, { metalness: 1, roughness: 0.3 })); hd.rotation.z = Math.PI / 2; hammer.add(hd); const hn = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.8, 12), K.std(0x7a4a22, { roughness: 0.6 })); hn.position.y = 0.4; hammer.add(hn); K.shadowAll(hammer); studio.add(hammer); }
const torch = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.28, 16), K.phys(0x2a2e34, { metalness: 0.8, roughness: 0.3 })); b.rotation.z = Math.PI / 2; torch.add(b); const n = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.08, 12), K.phys(0xb08a40, { metalness: 1, roughness: 0.3 })); n.rotation.z = Math.PI / 2; n.position.x = 0.18; torch.add(n); studio.add(torch); }
const flames = []; for (let i = 0; i < 10; i++) { const f = glow(i < 4 ? 0x3a68cc : 0xcc5a20, 0.1, 0); studio.add(f); flames.push(f); }
const fireL = new THREE.PointLight(0xff7a30, 0, 2); studio.add(fireL);
const roughSt = new THREE.Mesh(roughGeo(0.17, 401), roughDiaMat()); roughSt.castShadow = true; studio.add(roughSt);
const wheel = new THREE.Group(); { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.02, 64), K.phys(0x9aa0a8, { metalness: 1, roughness: 0.25 })); d.rotation.x = Math.PI / 2; wheel.add(d); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 24), K.phys(0x30343a, { metalness: 1, roughness: 0.3 })); hub.rotation.x = Math.PI / 2; wheel.add(hub); studio.add(wheel); }
const cutSparks = []; for (let i = 0; i < 18; i++) { const s = glow(0xffe0a0, 0.02, 0); studio.add(s); cutSparks.push(s); }
const edges = new THREE.LineSegments(new THREE.EdgesGeometry(brilliantGeo(0.16), 10), new THREE.LineBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0, toneMapped: false })); studio.add(edges);
const czMat = diaMat({ ior: 2.15, dispersion: 9 });
const stoneD = makeBrilliant(0.12), stoneZ = makeBrilliant(0.12, czMat); studio.add(stoneD, stoneZ);
const fogM = () => K.phys(0xffffff, { transparent: true, opacity: 0, roughness: 1, transmission: 0, depthWrite: false });
const fogD = new THREE.Mesh(brilliantGeo(0.122), fogM()), fogZ = new THREE.Mesh(brilliantGeo(0.122), fogM()); stoneD.add(fogD); stoneZ.add(fogZ);
const breath = []; for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xe8f0ff, transparent: true, opacity: 0, depthWrite: false })); studio.add(s); breath.push(s); }
const loupe = new THREE.Group(); { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 12, 48), goldM()); loupe.add(ring); const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 48), K.phys(0xffffff, { transmission: 1, roughness: 0, thickness: 0.05, ior: 1.5 })); loupe.add(lens); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.18, 12), K.std(0x2a1a10)); h.position.set(0.12, -0.12, 0); h.rotation.z = 0.8; loupe.add(h); studio.add(loupe); }
const lblHard = K.labelSprite('ЭҢ КАТУУ', { size: 0.07 }), lblBrit = K.labelSprite('МОРТ', { size: 0.07, color: '#ffb0a0' }), lblFire = K.labelSprite('КҮЙӨТ', { size: 0.07, color: '#ffb080' });
const lblRough = K.labelSprite('АЛМАЗ', { size: 0.07 }), lblBril = K.labelSprite('БРИЛЛИАНТ', { size: 0.07, color: '#bfe0ff' }), lbl57 = K.labelSprite('57 КЫР', { size: 0.07, color: '#ffd76a' });
const lblD = K.labelSprite('БРИЛЛИАНТ', { size: 0.045, color: '#bfe0ff' }), lblZ = K.labelSprite('ФИАНИТ', { size: 0.045 }), okD = CHECK(0.07), xZ = CROSS(0.07), lblLab = K.labelSprite('ЛАБОРАТОРИЯ', { size: 0.07, color: '#ffd76a' });
const lblCom = K.labelSprite('КОММЕНТАРИЙГЕ ЖАЗ', { size: 0.045, color: '#ffd76a' }), qIcon = QUEST(0.12);
const LBLS = [lblHard, lblBrit, lblFire, lblRough, lblBril, lbl57, lblD, lblZ, okD, xZ, lblLab, lblCom, qIcon]; studio.add(...LBLS);
const ST_ALL = [hero, glass, halfA, halfB, shards, hammer, torch, roughSt, wheel, edges, stoneD, stoneZ, loupe, ...LBLS, ...heroGl, ...flames, ...cutSparks, ...breath];
const stOnly = (objs) => { for (const o of ST_ALL) o.visible = objs.includes(o); };

// ============================================================ E: Cullinan — museum velvet, then the sceptre (s6)
const mus = new THREE.Scene();
mus.environment = K.envTex; mus.environmentIntensity = 0.5;
K.backdrop(mus, [[0, '#08040a'], [0.45, '#2a0e1a'], [1, '#08040a']], 30);
const velTex = K.canvasTex(512, 512, (g, w, h) => { const R = rng(197); g.fillStyle = '#4a0f22'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const c = R() * 30; g.fillStyle = `rgba(${90 + c},${20 + c / 2},${40 + c / 2},0.25)`; g.fillRect(R() * w, R() * h, 1, 2); } }, [3, 3]);
const velvet = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), K.phys(0xffffff, { map: velTex, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0xff6a8a), sheenRoughness: 0.4 })); velvet.rotation.x = -Math.PI / 2; velvet.receiveShadow = true; mus.add(velvet);
const cull = new THREE.Mesh((() => { let g = new THREE.IcosahedronGeometry(0.12, 2); g = K.displace(g, 0.025, 501); g.scale(1, 0.62, 0.78); g = g.toNonIndexed(); g.computeVertexNormals(); return g; })(), K.phys(0xeef4f8, { transmission: 0.8, thickness: 0.6, ior: 2.42, roughness: 0.3, flatShading: true, envMapIntensity: 1.4, clearcoat: 0.6 })); cull.castShadow = true; mus.add(cull);
const oneCt = makeBrilliant(0.0032); mus.add(oneCt);
const sceptre = new THREE.Group();
{ const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.92, 24), goldM()); rod.position.y = -0.46; sceptre.add(rod);
  for (let i = 0; i < 5; i++) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.006, 10, 30), goldM()); band.rotation.x = Math.PI / 2; band.position.y = -0.15 - i * 0.17; sceptre.add(band); }
  const mount = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.01, 12, 48), goldM()); mount.position.y = 0.075; sceptre.add(mount);
  const pts = [[0.0005, -0.07], [0.04, -0.06], [0.065, -0.02], [0.07, 0.02], [0.055, 0.07], [0.025, 0.11], [0.0005, 0.125]].map(([x, y]) => new THREE.Vector2(x, y));
  const pg = new THREE.LatheGeometry(pts, 14).toNonIndexed(); pg.computeVertexNormals(); const pear = new THREE.Mesh(pg, diaMat({ thickness: 0.15 })); pear.position.y = 0.08; pear.scale.z = 0.55; sceptre.add(pear);
  const cr = new THREE.Group(); const v = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.08, 0.018), goldM()); const h = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.018), goldM()); h.position.y = 0.01; cr.add(v, h); cr.position.y = 0.26; sceptre.add(cr);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 24, 16), goldM()); orb.position.y = 0.21; sceptre.add(orb);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; const gem = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), K.phys(i % 2 ? 0xc0182a : 0x1a6a3a, { roughness: 0.1, clearcoat: 1 })); gem.position.set(Math.cos(a) * 0.075, 0.075 + Math.sin(a) * 0.075, 0.012); sceptre.add(gem); }
  K.shadowAll(sceptre); mus.add(sceptre); }
const musKey = new THREE.SpotLight(0xfff2e8, 22, 6, 0.4, 0.6, 1.5); musKey.position.set(0.6, 2.2, 1.2); musKey.target.position.set(0, 0.1, 0); musKey.castShadow = true; mus.add(musKey, musKey.target);
mus.add(new THREE.HemisphereLight(0xffe8f0, 0x200810, 0.4));
const musBokeh = bokehField(mus, { n: 36, colors: [0xffd0e0, 0xf2c97a, 0xffffff], center: [0, 0.8, -3], box: [5, 2, 1], size: [0.12, 0.4], seed: 199 });
const musGl = glints(mus, 6);
const lblCull = K.labelSprite('КУЛЛИНАН', { size: 0.036 }), lblCt = K.labelSprite('3106 КАРАТ ≈ 621 Г', { size: 0.026, color: '#ffd76a' }), lbl1ct = K.textSprite('1 КАРАТ', { size: 0.014 }), lblSc = K.labelSprite('ПАДЫШАНЫН ТАЯГЫ', { size: 0.065, color: '#ffd76a' });
mus.add(lblCull, lblCt, lbl1ct, lblSc);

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

function s1(t) {
  const tg = mark('graph', 1, 1.5), tc = mark('carbon', 1, 3.8), ta = mark('atoms', 1, 5.8);
  const sw = tg + 0.9;
  if (t < sw) {
    // pencil writing; a brilliant lies next to the paper
    const u = clamp((t + 0.3) / (sw + 0.2));
    const p = strokeCurve.getPoint(u);
    strokeMesh.geometry.setDrawRange(0, Math.floor(u * 400) * 6 * 6);
    pencil.position.set(p.x, 0.004, p.z); pencil.rotation.set(0.35, 0, -0.25);
    deskGem.position.set(0.26, 0.05 * 0.92, 0.18); deskGem.rotation.y = t * 0.6;
    animGlints(deskGl, t, deskGem.position, 0.05, 0.03);
    deskBokeh(t);
    const k = easeInOut(t / sw);
    const tgt = new THREE.Vector3(lerp(0.12, p.x, k), 0.03, lerp(0.08, p.z, k));
    const d = lerp(0.85, 0.16, easeIn(k));
    K.look(tgt.x + d * 0.45, tgt.y + d * 0.75, tgt.z + d * 0.75, tgt.x, tgt.y, tgt.z, 40);
    K.draw(desk, { strength: 0.4, threshold: 0.9, radius: 0.6, dof: { focus: d * 1.1, aperture: 0.02, maxblur: 0.012 }, film: { ...FILM, lift: 9 * clamp((t - sw + 0.25) / 0.25) } });
    return;
  }
  // atoms
  const km = easeInOut((t - ta) / 1.6);
  for (let i = 0; i < NA; i++) {
    V.fromArray(gPos[i]).lerp(new THREE.Vector3().fromArray(dPos[i]), km);
    const w = Math.sin(km * Math.PI) * 0.15; V.y += w * Math.sin(i * 1.3);
    M4.compose(V, Q.identity(), S.setScalar(1 + 0.15 * Math.sin(km * Math.PI))); atomMesh.setMatrixAt(i, M4);
    cTmp.copy(cG).lerp(cD, km); if (t > tc && t < tc + 1.2) cTmp.lerp(new THREE.Color(0xffffff), 0.5 * Math.sin(((t - tc) / 1.2) * Math.PI)); atomMesh.setColorAt(i, cTmp);
  }
  atomMesh.instanceMatrix.needsUpdate = true; atomMesh.instanceColor.needsUpdate = true;
  gBond.material.opacity = 1 - smooth(km * 4); gBond.visible = gBond.material.opacity > 0.01;
  dBond.material.opacity = smooth((km - 0.75) * 4); dBond.visible = dBond.material.opacity > 0.01;
  atomBokeh(t);
  lblGr.position.set(0, 0.95, 0); K.popSprite(lblGr, t, sw + 0.2, ta + 0.4);
  lblDi.position.set(0, 0.95, 0); K.popSprite(lblDi, t, ta + 1.3);
  lblC.position.set(0, 0.0, 1.4); K.popSprite(lblC, t, tc, ta - 0.1);
  lblCarbon.position.set(0, -1.15, 0); K.popSprite(lblCarbon, t, tc + 0.2);
  const k = smooth((t - sw) / (T.s2 - sw));
  K.orbit(lerp(0.3, 1.6, k), lerp(2.2, 3.4, easeOut((t - sw) / 1.5)), lerp(1.2, 0.9, k), 0, 0, 0, 40);
  K.draw(atomS, { strength: 0.45, threshold: 0.85, radius: 0.6, dof: { focus: 3.0, aperture: 0.002, maxblur: 0.008 }, film: { ...FILM, lift: 9 * clamp(1 - (t - sw) / 0.3) } });
}

function earthCommon(t) {
  pipeTex.offset.y = -t * 0.4;
  crater.material.opacity = 0.5 + 0.2 * Math.sin(t * 5);
  for (let i = 0; i < LAVA; i++) { const d = lavaD[i]; const ph = (t * 0.7 + d[3]) % 1; const y = 7.2 + d[2] * ph - 9 * ph * ph; M4.compose(V.set(-2 + Math.cos(d[0]) * d[1] * ph, y, -6 + Math.sin(d[0]) * d[1] * ph), Q.identity(), S.setScalar(1 - ph * 0.5)); lava.setMatrixAt(i, M4); }
  lava.instanceMatrix.needsUpdate = true;
  smoke.forEach((s, i) => { const ph = (t * 0.15 + i / 14) % 1; s.position.set(-2 + Math.sin(i * 2) * 2 * ph, 8 + ph * 18, -6 + Math.cos(i) * 2 * ph); s.scale.setScalar(4 + ph * 10); s.material.opacity = 0.5 * Math.sin(ph * Math.PI); });
}
function s2(t) {
  const td = mark('deep', 2, 2.5), tp = mark('press', 2, 4), th = mark('heat', 2, 4.8), tb = mark('billion', 2, 6.8);
  earthCommon(t); pipe.material.opacity = 0; riseD.forEach((s) => (s.visible = false)); lblKimb.visible = false;
  zone.material.opacity = 0.06 * smooth((t - td) / 0.6) * (0.8 + 0.2 * Math.sin(t * 3));
  lblDepth.position.set(1.5, -29.5, 1.5); K.popSprite(lblDepth, t, td + 0.3, tp - 0.1);
  const kp = smooth((t - tp) / 0.5);
  arrows.forEach((a, i) => { const d = new THREE.Vector3(...ARD[i]).normalize(); const dist = 3.2 - 0.5 * Math.sin(t * 6) * kp; a.position.copy(cluster.position).addScaledVector(d, dist); a.quaternion.setFromUnitVectors(UP, d); a.visible = kp > 0.01; a.scale.setScalar(kp * 0.6); });
  const sq = 1 - 0.25 * kp - 0.05 * Math.sin(t * 6) * kp; cluster.scale.setScalar(sq); cluster.rotation.y = t * 0.5;
  const kh = smooth((t - th) / 0.6); heatGlow.material.opacity = 0.7 * kh;
  cluster.children.forEach((a) => a.material.emissive.setHex(0x000000).lerp(new THREE.Color(0xff5a10), 0.6 * kh));
  lblPress.position.set(1.0, -32.4, 2.5); K.popSprite(lblPress, t, tp + 0.1, th);
  lblHeat.position.set(1.0, -32.4, 2.5); K.popSprite(lblHeat, t, th, tb - 0.1);
  const kb = t - tb;
  crystals.forEach((m) => { K.popObj(m, t, tb + m.userData.d, 1e9, 1); m.rotation.set(t * 0.4 + m.userData.r, t * 0.6, 0); });
  cluster.visible = kb < 0.5;
  lblBil.position.set(1.0, -32.4, 2.5); K.popSprite(lblBil, t, tb + 0.2);
  // camera: from the surface straight down the cut face
  const k = easeInOut((t - T.s2) / (tp - T.s2 + 0.3));
  const y = lerp(3, -35, k);
  K.look(lerp(4, 2, k), y + lerp(5, 1, k), lerp(26, 14, k), lerp(0, 1, k), y, 0, 42);
  K.draw(earthS, { strength: 0.45, threshold: 0.88, radius: 0.6, film: { vig: 0.6, warm: 0.05, ca: 0.0016 } });
}
function s3(t) {
  const tv = mark('volc', 3, 1.2), tk = mark('kimb', 3, 2.9);
  earthCommon(t);
  crystals.forEach((m) => (m.visible = false)); cluster.visible = false; arrows.forEach((a) => (a.visible = false)); heatGlow.material.opacity = 0; zone.material.opacity = 0.03;
  for (const l of [lblDepth, lblPress, lblHeat, lblBil]) l.visible = false;
  pipe.material.opacity = smooth((t - T.s3) / 0.6) * 0.95;
  riseD.forEach((s, i) => { const ph = (t * 0.35 + s.userData.ph) % 1; const y = -44 + ph * 46; const w = lerp(0.35, 3.0, Math.pow(ph, 2)); s.position.set(-2 + s.userData.x * w * 1.6, y, 0.6); s.rotation.set(t * 2 + i, t * 3, 0); s.visible = y < 1; });
  lblKimb.position.set(-2, -16, 1.5); K.popSprite(lblKimb, t, tk);
  const k = easeInOut((t - T.s3) / (T.s4 - T.s3 - 0.5));
  const y = lerp(-30, -4, k);
  K.look(lerp(3, 4, k), y + lerp(2, 9, k), lerp(26, 30, k), -2, y + lerp(0, 3, k), -1, 42);
  magmaL.position.set(-2, y, 6);
  K.draw(earthS, { strength: 0.55, threshold: 0.8, radius: 0.6, film: { vig: 0.6, warm: 0.08, ca: 0.0016 } });
}

function s4(t) {
  const th = mark('hard', 4, 1), tb = mark('brittle', 4, 3.6), thm = mark('hammer', 4, 4.5), tcr = mark('crack', 4, 6), tf = mark('fire', 4, 9);
  stBokeh(t); stDust.userData.update(t, 1);
  const crack = t >= tcr;
  stOnly(t < tf - 0.4 ? [hero, glass, hammer, halfA, halfB, shards, lblHard, lblBrit, ...heroGl] : [halfA, torch, lblFire, ...flames]);
  // 1) diamond scratches glass
  const ks = clamp((t - th) / 1.8);
  glass.position.set(0, BASE + 0.006, 0.05); glass.visible = t < thm;
  scratch.geometry.setDrawRange(0, Math.floor(ks * 120) * 5 * 6);
  const sp = new THREE.Vector3(-0.18 + ks * 0.36, 0, 0.02 * Math.sin(ks * 12) + 0.05);
  const heroY = t < thm ? BASE + 0.012 + 0.24 * 0.62 : BASE + 0.24 * 0.62;
  hero.visible = !crack;
  if (t < thm) { hero.position.set(sp.x, heroY - 0.02, sp.z); hero.rotation.set(Math.PI, t * 0.3, 0.2); }
  else { hero.position.set(0, BASE + 0.155, 0.05); hero.rotation.set(0, t * 0.3, 0); }
  animGlints(heroGl, t, hero.position, 0.13, 0.05, hero.visible ? 1 : 0);
  lblHard.position.set(0, BASE + 0.4, 0); K.popSprite(lblHard, t, th + 0.2, tb - 0.1);
  lblBrit.position.set(0, BASE + 0.4, 0); K.popSprite(lblBrit, t, tb, tf - 0.5);
  // 2) hammer swings down and splits it
  const sw = clamp((t - (tcr - 0.35)) / 0.35);
  hammer.visible = t > thm - 0.3 && t < tcr + 1.2;
  const up = t < tcr - 0.35 ? easeOut((t - thm + 0.3) / 0.6) : 1 - easeIn(sw);
  hammer.position.set(0.02, BASE + 0.28 + 0.24 * up + (crack ? 0.06 * easeOut((t - tcr) / 0.3) : 0), 0.05); hammer.rotation.set(0, 0.3, 0.9 * up);
  halfA.visible = halfB.visible = crack && (t < tf - 0.4 || true);
  const kc = easeOut((t - tcr) / 0.6);
  halfA.position.set(0.06 + 0.14 * kc, BASE + 0.155 - 0.06 * kc, 0.05); halfA.rotation.set(0, 0.3, -0.7 * kc);
  halfB.position.set(-0.06 - 0.14 * kc, BASE + 0.155 - 0.06 * kc, 0.05); halfB.rotation.set(0, 0.3, 0.7 * kc);
  { const R = rng(211); const ks2 = t - tcr; for (let i = 0; i < 40; i++) { const a = R() * 6.28, v = 0.3 + R() * 0.5, vy = 0.3 + R() * 0.6; M4.compose(V.set(Math.cos(a) * v * ks2, BASE + 0.16 + vy * ks2 - 1.6 * ks2 * ks2, 0.05 + Math.sin(a) * v * ks2), Q.setFromEuler(new THREE.Euler(R() * 6 + ks2 * 9, R() * 6, 0)), S.setScalar(crack && ks2 < 0.6 ? 1 : 0.0001)); shards.setMatrixAt(i, M4); } shards.instanceMatrix.needsUpdate = true; }
  // 3) blowtorch: the half glows and burns away
  if (t >= tf - 0.4) {
    halfB.visible = false; const kb = clamp((t - tf) / 2.2);
    halfA.position.set(0, BASE + 0.12, 0.05); halfA.rotation.set(0, t * 0.4, 0); halfA.scale.setScalar(Math.max(0.05, 1 - 0.75 * kb));
    halfA.material.emissive.setHex(0xff6a10); halfA.material.emissiveIntensity = 0.9 * smooth(kb * 3); halfA.material.transmission = 1 - 0.7 * smooth(kb * 3);
    torch.position.set(-0.36, BASE + 0.12, 0.05);
    flames.forEach((f, i) => { const u = ((t * 3 + i / 10) % 1); f.position.set(-0.2 + u * 0.2, BASE + 0.12 + 0.01 * Math.sin(t * 30 + i), 0.05); f.material.opacity = 0.5 * (1 - u); f.scale.setScalar(0.04 + u * 0.06); });
    fireL.intensity = 1; fireL.position.set(-0.1, BASE + 0.14, 0.15);
    lblFire.position.set(0, BASE + 0.4, 0); K.popSprite(lblFire, t, tf + 0.2);
  } else { halfA.scale.setScalar(1); halfA.material.emissiveIntensity = 0; halfA.material.transmission = 1; fireL.intensity = 0; }
  const k = smooth((t - T.s4) / (T.s5 - T.s4));
  const r = t < thm ? 1.05 : 1.15;
  K.orbit(lerp(-0.3, 0.3, k), r, BASE + 0.3, 0, BASE + 0.18, 0.05, 40);
  K.draw(studio, { strength: 0.4, threshold: 0.85, radius: 0.6, dof: { focus: r, aperture: 0.006, maxblur: 0.011 }, film: { ...FILM, lift: 6 * Math.exp(-Math.abs(t - tcr) * 12) } });
}

function s5(t) {
  const tr = mark('rough', 5, 0.8), tc = mark('cut', 5, 2.6), tb = mark('bril', 5, 4.1), t57 = mark('f57', 5, 7);
  stBokeh(t); stDust.userData.update(t, 1);
  const morph = t >= tb - 0.2;
  stOnly(morph ? [hero, edges, lblBril, lbl57, ...heroGl] : [roughSt, wheel, lblRough, ...cutSparks]);
  roughSt.position.set(0, BASE + 0.18, 0); roughSt.rotation.set(0.2, t * 0.4, 0);
  wheel.position.set(lerp(0.9, 0.4, easeOut((t - tc + 0.5) / 0.8)), BASE + 0.22, -0.05); wheel.rotation.z = -t * 20;
  cutSparks.forEach((s, i) => { const u = ((t * 2.5 + i / 18) % 1); const on = t > tc ? 1 : 0; s.position.set(0.12 + u * 0.3, BASE + 0.2 + 0.15 * u - 0.3 * u * u, 0.02 + (i % 3 - 1) * 0.04 * u); s.material.opacity = on * (1 - u); s.scale.setScalar(0.03); });
  hero.position.set(0, BASE + 0.155 + 0.02 * Math.sin(t * 1.2), 0); hero.rotation.set(0.15, t * 0.5, 0); K.popObj(hero, t, tb - 0.2, 1e9, 1);
  animGlints(heroGl, t, hero.position, 0.14, 0.05);
  edges.position.copy(hero.position); edges.rotation.copy(hero.rotation); edges.material.opacity = 0.9 * smooth((t - t57) / 0.4) * (0.7 + 0.3 * Math.sin(t * 5));
  lblRough.position.set(0, BASE + 0.45, 0); K.popSprite(lblRough, t, tr, tb - 0.25);
  lblBril.position.set(0, BASE + 0.45, 0); K.popSprite(lblBril, t, tb, t57 - 0.1);
  lbl57.position.set(0, BASE + 0.45, 0); K.popSprite(lbl57, t, t57);
  const k = smooth((t - T.s5) / (T.s6 - T.s5));
  K.orbit(lerp(-0.25, 0.25, k), 1.05, BASE + 0.28, 0, BASE + 0.2, 0, 40);
  K.draw(studio, { strength: 0.4, threshold: 0.85, radius: 0.6, dof: { focus: 1.05, aperture: 0.006, maxblur: 0.011 }, film: { ...FILM, lift: 8 * Math.exp(-Math.abs(t - (tb - 0.2)) * 10) } });
}

function s6(t) {
  const tcu = mark('cull', 6, 1.2), tca = mark('carat', 6, 3.6), tcr = mark('crown', 6, 6.6);
  const sw = tcr - 0.3, scp = t >= sw;
  musBokeh(t);
  cull.visible = oneCt.visible = !scp; sceptre.visible = scp;
  cull.position.set(0, 0.075, 0); cull.rotation.set(0, t * 0.15, 0);
  oneCt.position.set(0.11, 0.003, 0.1); oneCt.rotation.y = t;
  sceptre.position.set(0, 0.55, 0); sceptre.rotation.set(0.0, 0.4 * Math.sin(t * 0.5), 0.15);
  const gc = scp ? sceptre.position.clone().add(new THREE.Vector3(0, 0.08, 0)) : cull.position;
  animGlints(musGl, t, gc, scp ? 0.08 : 0.13, 0.05);
  lblCull.position.set(0, 0.24, 0); K.popSprite(lblCull, t, tcu, sw);
  lblCt.position.set(0, 0.19, 0.05); K.popSprite(lblCt, t, tca, sw);
  lbl1ct.position.set(0.11, 0.022, 0.1); K.popSprite(lbl1ct, t, tca + 0.6, sw);
  lblSc.position.set(0.05, 0.9, 0); K.popSprite(lblSc, t, tcr + 0.4);
  let cam, tgt;
  if (!scp) { const k = easeInOut((t - T.s6) / (sw - T.s6)); cam = new THREE.Vector3(lerp(0.1, 0.2, k), lerp(0.25, 0.3, k), lerp(0.8, 0.7, k)); tgt = new THREE.Vector3(0.03, 0.1, 0); }
  else { const k = easeOut((t - sw) / 2.5); cam = new THREE.Vector3(lerp(0.5, 0.25, k), lerp(0.75, 0.68, k), lerp(1.6, 1.3, k)); tgt = new THREE.Vector3(0, 0.62, 0); }
  K.look(cam.x, cam.y, cam.z, tgt.x, tgt.y, tgt.z, 40);
  K.draw(mus, { strength: 0.45, threshold: 0.85, radius: 0.6, dof: { focus: cam.distanceTo(tgt), aperture: 0.01, maxblur: 0.012 }, film: { ...FILM, warm: 0.05, lift: 8 * Math.exp(-Math.abs(t - sw) * 10) } });
}

function s7(t) {
  const tz = mark('cz', 7, 0), tbr = mark('breath', 7, 3), tg = mark('gone', 7, 5.2), tst = mark('stays', 7, 7.2), tl = mark('lab', 7, 9.8);
  stBokeh(t); stDust.userData.update(t, 1);
  stOnly([stoneD, stoneZ, lblD, lblZ, okD, xZ, lblLab, loupe, ...breath]);
  stoneD.position.set(-0.13, BASE + 0.115, 0); stoneZ.position.set(0.13, BASE + 0.115, 0);
  stoneD.rotation.y = t * 0.3; stoneZ.rotation.y = -t * 0.3;
  breath.forEach((s, i) => { const u = clamp((t - tbr - i * 0.04) / 1.4); s.position.set(lerp(-0.1, 0.1, (i % 4) / 3) + 0.05 * Math.sin(i), BASE + 0.12 + 0.04 * Math.cos(i * 2), lerp(0.7, 0.0, easeOut(u))); s.scale.setScalar(0.12 + 0.12 * u); s.material.opacity = 0.35 * Math.sin(u * Math.PI); });
  const fogOn = smooth((t - tbr - 0.6) / 0.5);
  fogD.material.opacity = 0.6 * fogOn * (1 - smooth((t - tg) / 0.35));
  fogZ.material.opacity = 0.6 * fogOn * (1 - smooth((t - tl - 0.8) / 1.2));
  lblD.position.set(-0.11, BASE + 0.36, 0); K.popSprite(lblD, t, T.s7 + 0.2);
  lblZ.position.set(0.11, BASE + 0.28, 0); K.popSprite(lblZ, t, T.s7 + 0.4);
  okD.position.set(-0.13, BASE + 0.215, 0.1); K.popSprite(okD, t, tg + 0.2, tl - 0.2);
  xZ.position.set(0.13, BASE + 0.215, 0.1); K.popSprite(xZ, t, tst + 0.2, tl - 0.2);
  lblLab.position.set(0, BASE + 0.44, 0); K.popSprite(lblLab, t, tl);
  const kl = easeOut((t - tl) / 0.8); loupe.visible = kl > 0.01; loupe.position.set(lerp(0.6, 0.0, kl), BASE + 0.16 + 0.02 * Math.sin(t * 1.5), 0.25); loupe.rotation.set(0, -0.2, 0.2);
  const k = smooth((t - T.s7) / (T.s8 - T.s7));
  K.orbit(lerp(-0.12, 0.12, k), 1.3, BASE + 0.26, 0, BASE + 0.2, 0, 40);
  K.draw(studio, { strength: 0.4, threshold: 0.85, radius: 0.6, dof: { focus: 1.15, aperture: 0.005, maxblur: 0.011 }, film: FILM });
}

function s8(t) {
  const tc = mark('comment', 8, 2.3);
  stBokeh(t); stDust.userData.update(t, 1);
  stOnly([hero, qIcon, lblCom, ...heroGl]);
  hero.scale.setScalar(1); hero.position.set(0, BASE + 0.17 + 0.02 * Math.sin(t * 1.4), 0); hero.rotation.set(0.2, t * 0.8, 0);
  animGlints(heroGl, t, hero.position, 0.14, 0.05);
  qIcon.position.set(0, BASE + 0.45, 0); K.popSprite(qIcon, t, T.s8 + 0.3);
  lblCom.position.set(0, BASE + 0.58, 0); K.popSprite(lblCom, t, tc);
  const k = smooth((t - T.s8) / (T.card - T.s8));
  K.orbit(lerp(-0.3, 0.3, k), lerp(1.1, 1.3, k), BASE + 0.3, 0, BASE + 0.26, 0, 40);
  K.draw(studio, { strength: 0.4, threshold: 0.85, radius: 0.6, dof: { focus: 1.1, aperture: 0.006, maxblur: 0.011 }, film: FILM });
}

window.renderAt = renderAt;
window.READY = true;
