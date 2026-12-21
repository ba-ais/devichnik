// Reel 20 — ancient adornments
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
const FILM = { vig: 0.6, warm: 0.04, ca: 0.0015 };
const fdraw = (sc, t, t0, o = {}) => K.draw(sc, { strength: 0.35, threshold: 0.88, radius: 0.5, ...o, film: { ...FILM, lift: flashLift(t, t0, 7), ...(o.film || {}) } });
const shellMat = K.phys(0xeadcc4, { roughness: 0.45, clearcoat: 0.4, sheen: 0.3 });
function shellBead(s = 1) { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.SphereGeometry(0.03 * s, 20, 14), shellMat); b.scale.set(1, 0.75, 1.35); g.add(b); const sp = new THREE.Mesh(new THREE.ConeGeometry(0.016 * s, 0.035 * s, 14), shellMat); sp.rotation.x = Math.PI / 2; sp.position.z = 0.045 * s; g.add(sp); const hole = new THREE.Mesh(new THREE.CircleGeometry(0.008 * s, 12), K.basic(0x2a1a10)); hole.position.set(0, 0.0226 * s, -0.005); hole.rotation.x = -Math.PI / 2; g.add(hole); return g; }
function necklace(n, R, make, arc = Math.PI * 1.2) { const g = new THREE.Group(); const pts = []; for (let i = 0; i < n; i++) { const a = -arc / 2 + (i / (n - 1)) * arc; const o = make(i); o.position.set(Math.sin(a) * R, 0, Math.cos(a) * R); o.rotation.y = a; g.add(o); } for (let i = 0; i <= 40; i++) { const a = -arc / 2 - 0.15 + (i / 40) * (arc + 0.3); pts.push(new THREE.Vector3(Math.sin(a) * R, 0.004, Math.cos(a) * R)); } g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.003, 6), K.std(0x8a6a44, { roughness: 0.9 }))); K.shadowAll(g); return g; }
function talon(s = 1) { const h = 0.12 * s; const geo = new THREE.ConeGeometry(0.018 * s, h, 16, 12); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + h / 2; p.setZ(i, p.getZ(i) + 4 * (y * y) / s); } geo.computeVertexNormals(); const m = new THREE.Mesh(geo, K.phys(0x1e1612, { roughness: 0.35, clearcoat: 0.6 })); const g = new THREE.Group(); m.rotation.x = Math.PI; m.position.y = 0; g.add(m); g.rotation.x = -Math.PI / 2; const w = new THREE.Group(); w.add(g); return w; }
const lapisBead = (r, i) => K.makeBead('lapis', r, 300 + i);

// ============================================================ cave (s1, s2)
const cave = new THREE.Scene();
cave.environment = K.envTex; cave.environmentIntensity = 0.12;
K.backdrop(cave, [[0, '#050302'], [1, '#0e0806']], 40);
{ const R = rng(2001); const m = K.std(0x5a4636, { roughness: 1, map: rockTex }); for (let i = 0; i < 26; i++) { const r = new THREE.Mesh(rough(0.6 + R() * 1.2, 2100 + i, 2), m); const a = (i / 26) * Math.PI * 2; const d = 2.6 + R() * 0.8; r.position.set(Math.cos(a) * d, R() * 2.6 - 0.2, Math.sin(a) * d * 0.9 - 0.6); r.rotation.set(R() * 3, R() * 3, R() * 3); r.receiveShadow = true; cave.add(r); } const roof = new THREE.Mesh(rough(3.5, 2199, 3), m); roof.position.set(0, 4.6, -0.6); roof.scale.set(1.2, 0.5, 1); cave.add(roof); }
const cFloor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), K.std(0x4a3a2c, { roughness: 1, map: rockTex })); cFloor.rotation.x = -Math.PI / 2; cFloor.receiveShadow = true; cave.add(cFloor);
const slab = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.16, 9), K.std(0x6a5644, { roughness: 0.95, map: rockTex })); slab.position.set(0, 0.08, 0.6); slab.castShadow = slab.receiveShadow = true; cave.add(slab);
const fire = new THREE.Group(); { for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.5, 8), K.std(0x3a2414)); l.rotation.set(Math.PI / 2, 0, i), l.position.y = 0.03; l.rotateZ(0.2); fire.add(l); } fire.position.set(-0.9, 0, 0.1); cave.add(fire); }
const flames = []; for (let i = 0; i < 10; i++) { const s = glow(i % 2 ? 0xff8a2a : 0xffc04a, 0.3, 0.8); cave.add(s); flames.push(s); }
const fireL = new THREE.PointLight(0xff9a40, 6, 7, 1.6); fireL.position.set(-0.9, 0.5, 0.1); fireL.castShadow = true; cave.add(fireL);
const mouthL = new THREE.SpotLight(0x9ab8e0, 6, 12, 0.5, 0.8, 1.2); mouthL.position.set(1.5, 3, 5); mouthL.target = slab; cave.add(mouthL, new THREE.HemisphereLight(0x6a5a4a, 0x100806, 0.25));
const caveDust = mkDust(cave, { n: 120, color: 0xffc890, size: 0.005, box: [3, 2, 2], center: [0, 1, 0.5], seed: 2003 });
const shells = necklace(13, 0.22, () => shellBead(1)); shells.position.set(0, 0.17, 0.6); cave.add(shells);
const talons = necklace(8, 0.24, () => talon(1), Math.PI * 0.9); talons.position.set(0, 0.17, 0.6); cave.add(talons);
const lbl150 = K.labelSprite('150 000 ЖЫЛ', { size: 0.09, color: '#ffd76a' }), lblMor = K.labelSprite('МАРОККО · ҮҢКҮР', { size: 0.07 }), lblShell = K.labelSprite('ДЕҢИЗ КАБЫКТАРЫ', { size: 0.055 });
const lblNea = K.labelSprite('НЕАНДЕРТАЛДЫКТАР', { size: 0.07 }), lblTal = K.labelSprite('БҮРКҮТТҮН ТЫРМАГЫ', { size: 0.06, color: '#ffd76a' });
cave.add(lbl150, lblMor, lblShell, lblNea, lblTal);
function caveCommon(t) { caveDust.userData.update(t, 1); flames.forEach((f, i) => { const u = (t * 1.3 + i / 10) % 1; f.position.set(-0.9 + 0.08 * Math.sin(i * 2.3 + t * 3), 0.1 + u * 0.45, 0.1 + 0.06 * Math.cos(i * 1.7)); f.scale.setScalar(0.35 * (1 - u) + 0.05); f.material.opacity = 0.8 * (1 - u); }); fireL.intensity = 6 + 1.5 * Math.sin(t * 13) * Math.sin(t * 7.3); }

function s1(t) {
  const ty = mark('y150', 1, 1), tc = mark('cave', 1, 3.5), ts = mark('shells', 1, 6);
  caveCommon(t); shells.visible = true; talons.visible = false; lblNea.visible = lblTal.visible = false;
  shells.rotation.y = 0.2 * Math.sin(t * 0.3);
  lbl150.position.set(0, 0.62, 0.6); K.popSprite(lbl150, t, ty, tc - 0.1);
  lblMor.position.set(0, 0.62, 0.6); K.popSprite(lblMor, t, tc, ts - 0.1);
  lblShell.position.set(0, 0.45, 0.6); K.popSprite(lblShell, t, ts);
  const k = smooth(t / T.s2);
  K.look(lerp(0.4, 0.15, k), lerp(1.3, 0.75, k), lerp(2.3, 1.6, k), 0, lerp(0.4, 0.2, k), 0.6, 40);
  fdraw(cave, t, -1, { dof: { focus: lerp(1.9, 1.05, k), aperture: 0.004, maxblur: 0.01 } });
}
function s2(t) {
  const tn = mark('neand', 2, 0), tt = mark('talons', 2, 3);
  caveCommon(t); shells.visible = false; talons.visible = true; lbl150.visible = lblMor.visible = lblShell.visible = false;
  talons.rotation.y = 0.25 * Math.sin(t * 0.4);
  lblNea.position.set(0, 0.6, 0.6); K.popSprite(lblNea, t, tn + 0.1, tt - 0.2);
  lblTal.position.set(0, 0.5, 0.6); K.popSprite(lblTal, t, tt);
  const k = smooth((t - T.s2) / (T.s3 - T.s2));
  K.orbit(lerp(-0.5, 0.3, k), lerp(1.3, 1.0, k), lerp(0.75, 0.6, k), 0, 0.2, 0.6, 40);
  fdraw(cave, t, T.s2, { dof: { focus: 1.05, aperture: 0.004, maxblur: 0.01 } });
}

// ============================================================ Varna grave (s3)
const varna = new THREE.Scene();
varna.environment = K.envTex; varna.environmentIntensity = 0.35;
K.backdrop(varna, [[0, '#0a0805'], [1, '#1a120a']], 40);
const earthT = K.canvasTex(1024, 1024, (g, w, h) => { const R = rng(2011); g.fillStyle = '#4a3220'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const c = R() * 40; g.fillStyle = `rgba(${60 + c},${40 + c * 0.7},${24 + c * 0.4},0.6)`; g.beginPath(); g.arc(R() * w, R() * h, 1 + R() * 5, 0, 7); g.fill(); } }, [3, 3]);
const pit = new THREE.Mesh(K.displace(new THREE.PlaneGeometry(6, 6, 120, 120), 0.04, 2012), K.std(0xffffff, { map: earthT, roughness: 1 })); pit.rotation.x = -Math.PI / 2; pit.receiveShadow = true; varna.add(pit);
{ const R = rng(2013); const m = K.std(0x5a4230, { roughness: 1, map: earthT }); for (let i = 0; i < 18; i++) { const w = new THREE.Mesh(rough(0.5 + R() * 0.5, 2020 + i, 2), m); const a = (i / 18) * 6.28; w.position.set(Math.cos(a) * 2.6, 0.2, Math.sin(a) * 2.3); varna.add(w); } }
const golds = new THREE.Group(); varna.add(golds);
{ const R = rng(2014); for (let i = 0; i < 7; i++) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.006, 40), goldM({ roughness: 0.3 })); d.position.set((R() - 0.5) * 1.0, 0.01, (R() - 0.5) * 0.8); d.rotation.set((R() - 0.5) * 0.3, 0, (R() - 0.5) * 0.3); golds.add(d); }
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 16, 48), goldM()); b.rotation.x = Math.PI / 2 + (R() - 0.5) * 0.4; b.position.set((R() - 0.5) * 1.0, 0.015, (R() - 0.5) * 0.8); golds.add(b); }
  for (let i = 0; i < 30; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.004, 0.035), goldM()); p.position.set((R() - 0.5) * 1.2, 0.006, (R() - 0.5) * 1.0); p.rotation.y = R() * 3; golds.add(p); }
  const sc = new THREE.Group(); const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 16), goldM()); rod.rotation.z = Math.PI / 2; sc.add(rod); const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.04, 1), goldM({ flatShading: true })); head.position.x = 0.31; sc.add(head); sc.position.set(0.1, 0.02, 0.25); sc.rotation.y = 0.4; golds.add(sc); K.shadowAll(golds); }
const brush = new THREE.Group(); { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.25, 12), K.std(0x8a5a30)); h.rotation.z = 1.2; brush.add(h); const br = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.02), K.std(0x2a2018, { roughness: 1 })); br.position.set(0.12, -0.05, 0); brush.add(br); varna.add(brush); }
const vKey = new THREE.SpotLight(0xffe0b0, 14, 8, 0.45, 0.6, 1.4); vKey.position.set(0.6, 3.6, 0.8); vKey.target = golds; vKey.castShadow = true; varna.add(vKey, new THREE.HemisphereLight(0x8a7a6a, 0x100806, 0.25));
const vDust = mkDust(varna, { n: 140, color: 0xffe0b0, size: 0.004, box: [1.5, 2, 1.5], center: [0.2, 1, 0], seed: 2015 });
const vGl = glints(varna, 8);
const lblGold = K.labelSprite('ЭҢ БАЙЫРКЫ АЛТЫН', { size: 0.07, color: '#ffd76a' }), lblVar = K.labelSprite('ВАРНА · БОЛГАРИЯ', { size: 0.07 }), lbl6000 = K.labelSprite('6000+ ЖЫЛ', { size: 0.1, color: '#ffd76a' }); varna.add(lblGold, lblVar, lbl6000);
function s3(t) {
  const tg = mark('gold', 3, 0.5), tv = mark('varna', 3, 2.5), ty = mark('y6000', 3, 5.5);
  vDust.userData.update(t, 1); animGlints(vGl, t, new THREE.Vector3(0, 0.05, 0), 0.5, 0.02);
  // brush sweeps earth off the gold
  const kb = (t - T.s3) * 1.6; brush.position.set(0.25 + 0.12 * Math.sin(kb * 3), 0.12, 0.05 + 0.06 * Math.cos(kb * 2)); brush.visible = t < tv + 1;
  lblGold.position.set(0, 0.62, 0); K.popSprite(lblGold, t, tg, tv - 0.1);
  lblVar.position.set(0, 0.62, 0); K.popSprite(lblVar, t, tv, ty - 0.1);
  lbl6000.position.set(0, 0.62, 0); K.popSprite(lbl6000, t, ty);
  const k = smooth((t - T.s3) / (T.s4 - T.s3));
  K.orbit(lerp(0.4, -0.4, k), lerp(1.05, 1.15, k), lerp(1.0, 1.2, k), 0, 0.05, 0, 40);
  fdraw(varna, t, T.s3, { dof: { focus: lerp(1.5, 1.75, k), aperture: 0.004, maxblur: 0.01 } });
}

// ============================================================ Egypt (s4)
const egy = new THREE.Scene();
egy.environment = K.envTex; egy.environmentIntensity = 0.4;
K.backdrop(egy, [[0, '#2a1a4a'], [0.35, '#d0704a'], [0.5, '#ffcf8a'], [0.52, '#b07040'], [1, '#3a2010']], 300);
egy.fog = new THREE.Fog(0xe0a070, 40, 220);
const sandT = K.canvasTex(1024, 1024, (g, w, h) => { const R = rng(2031); g.fillStyle = '#c89058'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16000; i++) { const c = R() * 50; g.fillStyle = `rgba(${170 + c},${120 + c},${70 + c * 0.5},0.4)`; g.fillRect(R() * w, R() * h, 2, 2); } }, [20, 20]);
const eG = new THREE.Mesh(K.displace(new THREE.PlaneGeometry(400, 400, 100, 100), 0.6, 2032), K.std(0xffffff, { map: sandT, roughness: 1 })); eG.rotation.x = -Math.PI / 2; eG.receiveShadow = true; egy.add(eG);
const pyrT = K.canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#c8a070'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,60,30,0.5)'; for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }, [4, 4]);
[[0, -60, 30], [-45, -90, 24], [40, -110, 18]].forEach(([x, z, s]) => { const p = new THREE.Mesh(new THREE.ConeGeometry(s, s * 0.95, 4), K.std(0xffffff, { map: pyrT, roughness: 0.9, flatShading: true })); p.position.set(x, s * 0.47, z); p.rotation.y = Math.PI / 4; p.castShadow = true; egy.add(p); });
const eSun = new THREE.DirectionalLight(0xffc080, 3); eSun.position.set(-60, 25, -80); egy.add(eSun, new THREE.HemisphereLight(0xffd0a0, 0x5a3010, 0.6));
const sunG = glow(0xffd090, 40, 0.9); sunG.position.set(-80, 18, -200); egy.add(sunG);
const lblEgy = K.labelSprite('БАЙЫРКЫ ЕГИПЕТ', { size: 1.4, color: '#ffd76a' }); egy.add(lblEgy);
// lapis collar on studio podium
const ST = podiumStudio({ sky: [[0, '#05060c'], [0.45, '#141a34'], [1, '#05060c']], bok: [0xffffff, 0x6a8aff, 0xf2c97a], seed: 61 });
const studio = ST.scene, BASE = ST.base;
const collar = new THREE.Group(); { let k = 0; for (let row = 0; row < 3; row++) { const R = 0.16 + row * 0.055, n = 15 + row * 4; for (let i = 0; i < n; i++) { const a = -1.3 + (i / (n - 1)) * 2.6; const gold = (i + row) % 3 === 0; const b = gold ? new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 16), goldM()) : lapisBead(0.017, k++); if (gold) b.rotation.z = Math.PI / 2; b.position.set(Math.sin(a) * R, 0.02, Math.cos(a) * R); b.rotation.y = a; collar.add(b); } } const scar = new THREE.Mesh(new THREE.SphereGeometry(0.045, 32, 20), goldM()); scar.scale.set(1, 0.5, 1.3); scar.position.set(0, 0.03, 0.34); collar.add(scar); K.shadowAll(collar); studio.add(collar); }
const route = new THREE.Group(); studio.add(route);
const mapT = K.canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#0e1626'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a3a52'; const R = rng(2033); for (let i = 0; i < 40; i++) { g.beginPath(); g.ellipse(80 + R() * 880, 80 + R() * 360, 40 + R() * 90, 30 + R() * 60, R() * 3, 0, 7); g.fill(); } g.fillStyle = '#ffd76a'; g.font = '700 34px Montserrat'; g.fillText('ЕГИПЕТ', 120, 330); g.fillText('ООГАНСТАН', 720, 200); g.beginPath(); g.arc(200, 290, 10, 0, 7); g.fill(); g.beginPath(); g.arc(800, 230, 10, 0, 7); g.fill(); });
const mapP = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.4), K.basic(0xffffff, { map: mapT, transparent: true })); route.add(mapP);
const rCurve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.225, 0.02, 0.002), new THREE.Vector3(0.0, 0.16, 0.002), new THREE.Vector3(-0.244, -0.027, 0.002));
const rLine = new THREE.Mesh(new THREE.TubeGeometry(rCurve, 60, 0.005, 8), K.basic(0x4a7aff)); route.add(rLine);
const rDot = glow(0x8ab0ff, 0.05, 1); route.add(rDot);
const lblLap = K.labelSprite('ЛАЗУРИТ', { size: 0.06, color: '#8ab0ff' }), lblKm = K.labelSprite('МИҢДЕГЕН ЧАКЫРЫМ', { size: 0.045, color: '#ffd76a' }); studio.add(lblLap, lblKm);
function s4(t) {
  const te = mark('egypt', 4, 0.5), tl = mark('lapis', 4, 1.6), ta = mark('afg', 4, 2.6), tk = mark('km', 4, 4.5);
  if (t < tl - 0.3) {
    lblEgy.position.set(0, 18, -40); K.popSprite(lblEgy, t, te);
    const k = smooth((t - T.s4) / (tl - T.s4));
    K.look(lerp(-8, 6, k), lerp(4, 6, k), 30, 0, 12, -60, 42);
    return fdraw(egy, t, T.s4, { film: { warm: 0.08 } });
  }
  ST.bokeh(t); ST.dust.userData.update(t, 1);
  only(ST_ALL, [collar, route, lblLap, lblKm]);
  collar.position.set(0, BASE, -0.05); collar.rotation.y = 0.15 * Math.sin(t * 0.5);
  const kr = smooth((t - ta) / 0.6);
  route.position.set(0, BASE + 0.5, -0.1); route.scale.setScalar(0.6 * Math.max(0.001, easeBack(clamp((t - ta) / 0.4))));
  const u = clamp((t - ta - 0.3) / 1.8); rLine.geometry.setDrawRange(0, Math.floor(u * 60) * 8 * 6); rDot.position.copy(rCurve.getPoint(u)).add(V.set(0, 0, 0.005)); rDot.material.opacity = u > 0 && u < 1 ? 1 : 0;
  mapP.material.opacity = kr;
  lblLap.position.set(0, BASE + 0.25, 0.25); K.popSprite(lblLap, t, tl, ta - 0.1);
  lblKm.position.set(0, BASE + 0.27, 0); K.popSprite(lblKm, t, tk);
  const k = smooth((t - tl) / (T.s5 - tl));
  K.orbit(lerp(-0.2, 0.15, k), 1.25, BASE + 0.55, 0, BASE + 0.25, 0, 40);
  K.draw(studio, { strength: 0.4, threshold: 0.85, radius: 0.6, film: { ...FILM, warm: 0, lift: flashLift(t, tl - 0.3, 7) } });
}

// ============================================================ Rome: hand + ring + vein to heart (s5)
const rome = new THREE.Scene();
rome.environment = K.envTex; rome.environmentIntensity = 0.45;
K.backdrop(rome, [[0, '#1a140e'], [0.5, '#3a2a1c'], [1, '#0e0a06']], 40);
for (let i = 0; i < 6; i++) { const c = new THREE.Group(); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 4, 20), K.std(0xe8e0d0, { map: K.marbleTex, roughness: 0.4 })); sh.position.y = 2; c.add(sh); const cap = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.15, 0.6), K.std(0xe8e0d0, { map: K.marbleTex })); cap.position.y = 4.05; c.add(cap); c.position.set(-3.5 + i * 1.4, -1, -3); rome.add(c); }
const rFloor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), K.phys(0xd8d0c0, { map: K.marbleTex, roughness: 0.25, clearcoat: 0.5 })); rFloor.rotation.x = -Math.PI / 2; rFloor.position.y = -1; rome.add(rFloor);
const skinM = K.phys(0xe8b896, { roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color(0xffc8b0) });
const hand = new THREE.Group(); rome.add(hand);
{ const palm = new THREE.Mesh(new K.RoundedBoxGeometry(0.34, 0.4, 0.1, 4, 0.05), skinM); palm.position.y = 0; hand.add(palm); const wrist = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.4, 8, 20), skinM); wrist.scale.z = 0.6; wrist.position.y = -0.4; hand.add(wrist);
  [[-0.12, 0.3, 0.2], [-0.04, 0.34, 0.24], [0.045, 0.33, 0.22], [0.125, 0.29, 0.17]].forEach(([x, y, l], i) => { const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, l, 8, 16), skinM); f.position.set(x, y + l / 2 - 0.05, 0); hand.add(f); if (i === 2) hand.userData.ringF = f; });
  const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.16, 8, 16), skinM); th.position.set(-0.2, -0.02, 0.03); th.rotation.z = 0.8; hand.add(th); K.shadowAll(hand); }
// hand faces camera palm-out; ring finger is the 3rd from thumb side mirrored → index 2 here
const rRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.011, 20, 64), goldM()); rRing.rotation.x = Math.PI / 2; rome.add(rRing);
const vCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.045, 0.42, 0.06), new THREE.Vector3(0.04, 0.1, 0.06), new THREE.Vector3(0.0, -0.3, 0.07), new THREE.Vector3(0.1, -0.7, 0.08), new THREE.Vector3(0.45, -0.75, 0.1)]);
const vein = new THREE.Mesh(new THREE.TubeGeometry(vCurve, 120, 0.01, 8), K.basic(0xff3a4a, { transparent: true, opacity: 0.9 })); rome.add(vein);
const vPulse = glow(0xff5060, 0.12, 0); rome.add(vPulse);
const heartT = K.canvasTex(256, 256, (g, w) => { g.fillStyle = '#ff3a4a'; g.beginPath(); g.moveTo(128, 220); g.bezierCurveTo(10, 140, 20, 40, 90, 40); g.bezierCurveTo(115, 40, 128, 60, 128, 80); g.bezierCurveTo(128, 60, 141, 40, 166, 40); g.bezierCurveTo(236, 40, 246, 140, 128, 220); g.fill(); });
const heart = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartT, transparent: true, toneMapped: false })); rome.add(heart);
const heartG = glow(0xff4050, 0.5, 0); rome.add(heartG);
const rKey = new THREE.SpotLight(0xfff0e0, 10, 8, 0.5, 0.6, 1.4); rKey.position.set(1.2, 2.5, 2.5); rKey.target = hand; rome.add(rKey, new THREE.HemisphereLight(0xffe8d0, 0x201008, 0.4));
const lblRome = K.labelSprite('БАЙЫРКЫ РИМ', { size: 0.14 }), lblFin = K.labelSprite('АТЫ ЖОК МАНЖА', { size: 0.12, color: '#ffd76a' }), lblHeart = K.labelSprite('ЖҮРӨККӨ ТАМЫР?', { size: 0.12, color: '#ff8a96' }); rome.add(lblRome, lblFin, lblHeart);
function s5(t) {
  const tr = mark('rome', 5, 0), trg = mark('ring', 5, 0.9), tf = mark('finger', 5, 2.2), th = mark('heart', 5, 5);
  hand.position.set(0, 0.5, 0); hand.rotation.set(0, 0.25 * Math.sin(t * 0.4), 0);
  const kr = easeInOut(clamp((t - tf) / 1.2)); const f = hand.userData.ringF;
  rRing.visible = t > trg - 0.2; rRing.position.set(0.045, lerp(1.3, 0.94, kr), 0); rRing.rotation.set(Math.PI / 2, t * (1 - kr) * 2, 0);
  rRing.position.applyAxisAngle(UP, hand.rotation.y); rRing.rotation.y += hand.rotation.y;
  const kv = clamp((t - th + 0.2) / 1.2); vein.geometry.setDrawRange(0, Math.floor(kv * 120) * 8 * 6); vein.position.copy(hand.position); vein.rotation.copy(hand.rotation);
  const pu = ((t - th) * 0.6) % 1; vPulse.position.copy(vCurve.getPoint(clamp(pu))).applyAxisAngle(UP, hand.rotation.y).add(hand.position); vPulse.material.opacity = kv >= 1 ? 0.9 : 0;
  const kh = kv >= 1 ? 1 : 0; const beat = 1 + 0.12 * Math.max(0, Math.sin(t * 7)); heart.position.set(0.5, -0.2, 0.12); heart.scale.setScalar(0.18 * beat * easeBack(clamp((t - th - 1) / 0.4))); heart.visible = t > th + 1; heartG.position.copy(heart.position); heartG.material.opacity = 0.5 * kh;
  lblRome.position.set(0, 1.55, 0); K.popSprite(lblRome, t, tr, tf - 0.1);
  lblFin.position.set(0, 1.55, 0); K.popSprite(lblFin, t, tf, th - 0.1);
  lblHeart.position.set(0, 1.55, 0); K.popSprite(lblHeart, t, th);
  const k = smooth((t - T.s5) / (T.s6 - T.s5));
  K.look(lerp(-0.3, 0.3, k), lerp(0.7, 0.5, k), lerp(2.8, 3.1, k), 0, lerp(0.75, 0.55, k), 0, 40);
  fdraw(rome, t, T.s5, { dof: { focus: 3, aperture: 0.003, maxblur: 0.01 } });
}

// ============================================================ Issyk kurgan + golden warrior (s6)
const ste = new THREE.Scene();
ste.environment = K.envTex; ste.environmentIntensity = 0.5;
K.backdrop(ste, [[0, '#3a6ab0'], [0.42, '#a8c8e8'], [0.5, '#f0e0c0'], [0.52, '#7a8a50'], [1, '#3a4020']], 300);
ste.fog = new THREE.Fog(0xc8d8e8, 50, 260);
const grassT = K.canvasTex(1024, 1024, (g, w, h) => { const R = rng(2051); g.fillStyle = '#8a9a50'; g.fillRect(0, 0, w, h); for (let i = 0; i < 20000; i++) { const c = R() * 50; g.fillStyle = `rgba(${110 + c},${130 + c},${60 + c * 0.4},0.5)`; g.fillRect(R() * w, R() * h, 1, 3); } }, [30, 30]);
const sG = new THREE.Mesh(K.displace(new THREE.PlaneGeometry(400, 400, 100, 100), 0.8, 2052), K.std(0xffffff, { map: grassT, roughness: 1 })); sG.rotation.x = -Math.PI / 2; sG.receiveShadow = true; ste.add(sG);
mountains(ste, { w: 320, d: 70, z: -110, amp: 26, seed: 77, snow: 0.85, col: [0.35, 0.38, 0.45] });
const kurgan = new THREE.Mesh(new THREE.SphereGeometry(8, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), K.std(0xffffff, { map: grassT, roughness: 1 })); kurgan.scale.y = 0.35; kurgan.position.set(0, -0.2, -25); kurgan.castShadow = kurgan.receiveShadow = true; ste.add(kurgan);
const k2 = kurgan.clone(); k2.position.set(-22, -0.2, -45); k2.scale.set(0.7, 0.25, 0.7); ste.add(k2);
const sSun = new THREE.DirectionalLight(0xfff0d8, 3); sSun.position.set(30, 40, 20); sSun.castShadow = true; Object.assign(sSun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30 }); ste.add(sSun, new THREE.HemisphereLight(0xbfd8ff, 0x5a6a30, 0.7));
const lblIss = K.labelSprite('ЕСИК КОРГОНУ', { size: 2.4, color: '#ffd76a' }), lblKz = K.labelSprite('КАЗАКСТАН', { size: 1.4 }); ste.add(lblIss, lblKz);
// golden warrior in a dark museum
const mus = new THREE.Scene();
mus.environment = K.envTex; mus.environmentIntensity = 0.35;
K.backdrop(mus, [[0, '#040404'], [0.5, '#1a140a'], [1, '#040404']], 40);
const mFloor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), K.phys(0x0a0a0a, { roughness: 0.2, clearcoat: 1 })); mFloor.rotation.x = -Math.PI / 2; mus.add(mFloor);
const warrior = K.makePerson({ skin: 0x2a1a10, hair: 0x1a1008, shirt: 0x5a1a14, pants: 0x3a1410, h: 1.8 }); mus.add(warrior);
const hat = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.7, 24), K.phys(0x1a1010, { roughness: 0.7 })); mus.add(hat);
const plaqueN = 1400, plaques = new THREE.InstancedMesh(new THREE.BoxGeometry(0.028, 0.03, 0.004), goldM({ roughness: 0.25 }), plaqueN); mus.add(plaques);
const pData = []; { const R = rng(2061); for (let i = 0; i < plaqueN; i++) { const part = R(); let y, rad; if (part < 0.12) { y = 1.9 + R() * 0.6; rad = 0.13 * (1 - (y - 1.9) / 0.7); } else { y = 0.15 + R() * 1.25; rad = y > 0.8 ? 0.22 : 0.17; } pData.push([R() * Math.PI * 2, y, rad + 0.01, R()]); } }
const mSpot = new THREE.SpotLight(0xffe6b0, 20, 8, 0.35, 0.6, 1.4); mSpot.position.set(0.8, 4.2, 2.2); mSpot.target = warrior; mSpot.castShadow = true; mus.add(mSpot, new THREE.HemisphereLight(0x8a7a5a, 0x050403, 0.2));
const mGl = glints(mus, 10);
const lblSaka = K.labelSprite('САК ЖООКЕРИ', { size: 0.14 }), lbl4000 = K.labelSprite('4000+ АЛТЫН КООЗДУК', { size: 0.12, color: '#ffd76a' }); mus.add(lblSaka, lbl4000);
function s6(t) {
  const ti = mark('issyk', 6, 1.5), ts = mark('saka', 6, 3), tn = mark('n4000', 6, 4.9);
  if (t < ts - 0.4) {
    lblIss.position.set(0, 7.5, -25); K.popSprite(lblIss, t, ti);
    lblKz.position.set(0, 4.8, -25); K.popSprite(lblKz, t, ti + 0.4);
    const k = smooth((t - T.s6) / (ts - 0.4 - T.s6));
    K.look(lerp(-10, 4, k), lerp(5, 3.5, k), lerp(20, 10, k), 0, 2.5, -25, 42);
    return fdraw(ste, t, T.s6, { film: { warm: 0.02 } });
  }
  warrior.position.set(0, 0, 0); warrior.rotation.y = 0.3 * Math.sin(t * 0.3);
  const hd = warrior.userData.head; hd.updateWorldMatrix(true, false); hd.getWorldPosition(V); hat.position.set(V.x, V.y + 0.33, V.z);
  const kc = clamp((t - tn + 0.6) / 2.2);
  for (let i = 0; i < plaqueN; i++) { const [a0, y, r, ph] = pData[i]; const on = ph < 0.25 + 0.75 * kc ? 1 : 0; const a = a0 + warrior.rotation.y; M4.compose(V.set(Math.sin(a) * r, y, Math.cos(a) * r), Q.setFromAxisAngle(UP, a), S.setScalar(on ? 1 : 0.001)); plaques.setMatrixAt(i, M4); }
  plaques.instanceMatrix.needsUpdate = true;
  lblSaka.position.set(0, 2.5, 0.3); K.popSprite(lblSaka, t, ts, tn - 0.1);
  lbl4000.position.set(0, 2.5, 0.3); K.popSprite(lbl4000, t, tn);
  const k = smooth((t - ts) / (T.s7 - ts));
  K.orbit(lerp(-0.4, 0.4, k), lerp(4.0, 3.4, k), lerp(1.6, 1.8, k), 0, 1.35, 0, 40);
  K.draw(mus, { strength: 0.45, threshold: 0.82, radius: 0.6, film: { ...FILM, lift: flashLift(t, ts - 0.4, 7) } });
}

// ============================================================ lineup (s7) + finale (s8)
const line = new THREE.Group(); studio.add(line);
{ const items = [necklace(7, 0.06, () => shellBead(0.6), Math.PI), necklace(5, 0.07, () => talon(0.55), Math.PI * 0.8), (() => { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.008, 40), goldM()); return d; })(), lapisBead(0.04, 9), (() => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 16, 48), goldM()); r.rotation.x = Math.PI / 2 - 0.4; return r; })(), (() => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.008), goldM()); p.rotation.x = -0.9; return p; })()];
  items.forEach((o, i) => { const a = -1.0 + i * 0.4; o.position.set(Math.sin(a) * 0.32, 0.03, Math.cos(a) * 0.32 - 0.1); line.add(o); }); K.shadowAll(line); }
const brac = K.makeBracelet({ kinds: ['lapis', 'carnelian', 'turquoise'], n: 20, R: 0.2, seed: 7 }); studio.add(brac);
const lblHab = K.labelSprite('ЭҢ БАЙЫРКЫ АДАТ', { size: 0.055, color: '#ffd76a' }), lblCom = K.labelSprite('КОММЕНТАРИЙГЕ ЖАЗ', { size: 0.045, color: '#ffd76a' }), qIcon = QUEST(0.11);
const stGl = glints(studio, 6); studio.add(lblHab, lblCom, qIcon);
const ST_ALL = [collar, route, lblLap, lblKm, line, brac, lblHab, lblCom, qIcon, ...stGl];
function s7(t) {
  const th = mark('habit', 7, 3);
  ST.bokeh(t); ST.dust.userData.update(t, 1);
  only(ST_ALL, [line, lblHab]);
  line.position.set(0, BASE, 0);
  lblHab.position.set(0, BASE + 0.42, 0); K.popSprite(lblHab, t, th);
  const k = smooth((t - T.s7) / (T.s8 - T.s7));
  K.orbit(lerp(-0.7, 0.5, k), lerp(0.75, 1.0, k), BASE + 0.4, lerp(-0.15, 0.1, k), BASE + 0.08, 0.05, 40);
  K.draw(studio, { strength: 0.4, threshold: 0.85, radius: 0.6, dof: { focus: 0.9, aperture: 0.005, maxblur: 0.01 }, film: { ...FILM, lift: flashLift(t, T.s7, 7) } });
}
function s8(t) {
  const tc = mark('comment', 8, 2.2);
  ST.bokeh(t); ST.dust.userData.update(t, 1);
  only(ST_ALL, [brac, qIcon, lblCom]);
  brac.position.set(0, BASE + 0.03, 0); brac.rotation.y = t * 0.3;
  qIcon.position.set(0, BASE + 0.36, 0); K.popSprite(qIcon, t, T.s8 + 0.3);
  lblCom.position.set(0, BASE + 0.48, 0); K.popSprite(lblCom, t, tc);
  const k = smooth((t - T.s8) / (T.card - T.s8));
  K.orbit(lerp(-0.3, 0.3, k), lerp(1.0, 1.2, k), BASE + 0.45, 0, BASE + 0.18, 0, 40);
  K.draw(studio, { strength: 0.4, threshold: 0.85, radius: 0.6, dof: { focus: 1.1, aperture: 0.005, maxblur: 0.01 }, film: { ...FILM, lift: flashLift(t, T.s8, 6) } });
}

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
window.renderAt = renderAt;
window.READY = true;
