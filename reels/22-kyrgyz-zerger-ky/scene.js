// Reel 22 — Kyrgyz jewellery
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
// ram-horn (кочкор мүйүз) motif
function oyu(g, cx, cy, s, col, lw) { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx, cy + s); g.lineTo(cx, cy - s * 0.2); g.stroke(); for (const sd of [-1, 1]) { g.beginPath(); for (let i = 0; i <= 60; i++) { const u = i / 60, a = u * Math.PI * 2.2, r = s * 0.55 * (1 - u * 0.75); const x = cx + sd * (s * 0.55 - Math.cos(a) * r), y = cy - s * 0.2 - Math.sin(a) * r; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } }
function wing(g, cx, cy, s, col) { g.fillStyle = col; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + sd * s * 0.6, cy - s * 0.9, cx + sd * s * 1.2, cy - s * 0.4); g.quadraticCurveTo(cx + sd * s * 0.6, cy - s * 0.2, cx, cy); g.fill(); } }
const oyuBump = K.canvasTex(1024, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) oyu(g, 85 + i * 170, 140, 70, '#fff', 14); g.fillStyle = '#fff'; g.fillRect(0, 10, w, 10); g.fillRect(0, h - 20, w, 10); });
const silverEng = (o = {}) => silverM({ bumpMap: oyuBump, bumpScale: 3, roughness: 0.28, ...o });
const gem = (col, r, o = {}) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), K.phys(col, { roughness: 0.25, clearcoat: 1, ...o })); m.scale.y = 0.6; return m; };
const CARN = 0xc8471c, CORAL = 0xe0604a, TURQ = 0x2fb3a8;
function bezel(col, r) { const g = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.05, r * 0.18, 12, 40), silverM()); ring.rotation.x = Math.PI / 2; g.add(ring); const st = gem(col, r); g.add(st); return g; }

// ============================================================ felt studio
const ST = podiumStudio({ sky: [[0, '#0a0504'], [0.45, '#2a1210'], [1, '#0a0504']], top: 0x6a1a16, bok: [0xffd0a0, 0xff9a6a, 0xffffff], seed: 81, key: 11 });
const studio = ST.scene, BASE = ST.base;
const feltT = K.canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#8a1a14'; g.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) oyu(g, 128 + x * 256, 150 + y * 256, 90, '#f0e6d4', 22); g.strokeStyle = '#f0e6d4'; g.lineWidth = 16; g.strokeRect(20, 20, w - 40, h - 40); }, [1, 1]);
ST.pod.children[0].material.map = K.canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#5a1410'; g.fillRect(0, 0, w, h); oyu(g, 256, 270, 150, 'rgba(240,230,212,0.5)', 14); }); ST.pod.children[0].material.needsUpdate = true;
const wall = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.2), K.std(0xffffff, { map: feltT, roughness: 1 })); wall.position.set(0, 1.6, -2.2); studio.add(wall);
// pieces
const cuff = new THREE.Group(); { const band = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 96, 1, true, 0.35, Math.PI * 2 - 0.7), silverEng({ side: THREE.DoubleSide })); cuff.add(band); for (const sg of [-1, 1]) { const edge = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.008, 8, 96, Math.PI * 2 - 0.7), silverM()); edge.rotation.set(Math.PI / 2, 0, 0.35 + Math.PI / 2); edge.position.y = sg * 0.06; cuff.add(edge); } [CARN, TURQ, CARN].forEach((c, i) => { const b = bezel(c, 0.03); const a = Math.PI + (i - 1) * 0.5; b.position.set(Math.sin(a) * 0.205, 0, Math.cos(a) * 0.205); b.rotation.set(0, a, 0); b.rotateX(Math.PI / 2); cuff.add(b); }); K.shadowAll(cuff); studio.add(cuff); }
const tumar = new THREE.Group(); { const sh = new THREE.Shape(); sh.moveTo(-0.16, 0); sh.lineTo(0.16, 0); sh.lineTo(0, -0.2); sh.closePath(); const body = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3 }), silverEng()); body.position.z = -0.015; tumar.add(body); const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.36, 24), silverEng()); tube.rotation.z = Math.PI / 2; tube.position.y = 0.02; tumar.add(tube); const st = bezel(CARN, 0.035); st.rotation.x = Math.PI / 2; st.position.set(0, -0.07, 0.025); tumar.add(st); for (let i = 0; i < 5; i++) { const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.08, 6), silverM()); ch.position.set(-0.12 + i * 0.06, -0.04 - Math.abs(i - 2) * 0.03 - 0.17 + Math.abs(i - 2) * 0.05, 0); tumar.add(ch); const dr = new THREE.Mesh(new THREE.SphereGeometry(0.01, 12, 8), silverM()); dr.position.set(ch.position.x, ch.position.y - 0.045, 0); tumar.add(dr); } K.shadowAll(tumar); studio.add(tumar); }
const scroll = new THREE.Group(); { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 20), K.std(0xf0e2c0, { roughness: 0.9 })); p.rotation.z = Math.PI / 2; scroll.add(p); const tie = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.003, 6, 20), K.std(0xa02020)); tie.rotation.y = Math.PI / 2; scroll.add(tie); studio.add(scroll); }
const cord = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.006, 8, 96, Math.PI), K.std(0x2a1a10)); studio.add(cord);
const chol = new THREE.Group(); { const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.008, 48), silverEng()); disc.rotation.x = Math.PI / 2; chol.add(disc); const st = bezel(CORAL, 0.022); st.rotation.x = Math.PI / 2; st.position.z = 0.006; chol.add(st); for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.3; const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.12, 6), silverM()); ch.position.set(Math.sin(a) * 0.07, -0.07 - 0.06, 0); chol.add(ch); const bl = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.03, 12), silverM()); bl.position.set(ch.position.x, -0.205, 0); chol.add(bl); chol.userData['b' + i] = bl; } K.shadowAll(chol); }
const braid = new THREE.Group(); { const hairM = K.phys(0x1a120c, { roughness: 0.45, sheen: 0.6, sheenColor: new THREE.Color(0x6a4a30) }); for (let i = 0; i < 26; i++) { const seg = new THREE.Mesh(new THREE.SphereGeometry(0.045 * (1 - i * 0.015), 20, 14), hairM); seg.scale.set(1, 1.6, 0.8); seg.position.set((i % 2 ? 1 : -1) * 0.012, -i * 0.06, 0); seg.rotation.z = (i % 2 ? 1 : -1) * 0.4; braid.add(seg); } chol.position.set(0, -26 * 0.06 - 0.02, 0); braid.add(chol); K.shadowAll(braid); studio.add(braid); }
const waves = []; for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.RingGeometry(0.98, 1, 64), K.basic(0xfff0d0, { transparent: true, opacity: 0, side: THREE.DoubleSide })); studio.add(r); waves.push(r); }
const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.012, 64), silverEng()); plate.castShadow = true; studio.add(plate);
const stones = [[CARN, 'КАРНЕОЛ', '#ff8a5a'], [CORAL, 'КОРАЛЛ', '#ff9a8a'], [TURQ, 'БИРЮЗА', '#6ae0d0']].map(([c, n, col], i) => { const b = bezel(c, 0.045); studio.add(b); const l = K.labelSprite(n, { size: 0.04, color: col }); studio.add(l); return [b, l]; });
const silverBar = new THREE.Mesh(new K.RoundedBoxGeometry(0.3, 0.025, 0.1, 3, 0.008), silverM({ roughness: 0.3 })); silverBar.castShadow = true; studio.add(silverBar);
const anvil = new THREE.Group(); { const m = K.phys(0x3a3a40, { metalness: 0.9, roughness: 0.4 }); const top = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.18), m); top.position.y = 0.2; anvil.add(top); const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.25, 20), m); horn.rotation.z = Math.PI / 2; horn.position.set(-0.36, 0.2, 0); anvil.add(horn); const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.14), m); leg.position.y = 0.08; anvil.add(leg); K.shadowAll(anvil); studio.add(anvil); }
const hammer = new THREE.Group(); { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.35, 12), K.std(0x8a5a30)); h.position.x = 0.17; h.rotation.z = Math.PI / 2; hammer.add(h); const hd = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, 0.05), K.phys(0x5a5a60, { metalness: 1, roughness: 0.3 })); hammer.add(hd); K.shadowAll(hammer); studio.add(hammer); }
const sparks = []; for (let i = 0; i < 18; i++) { const s = glow(0xffd090, 0.03, 0); studio.add(s); sparks.push(s); }
const felt2 = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), K.std(0x9a9a9a, { map: K.canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#8a1a14'; g.fillRect(0, 0, w, h); oyu(g, 256, 230, 150, '#f0e6d4', 30); wing(g, 256, 440, 90, '#f0e6d4'); }), roughness: 1 })); felt2.rotation.x = -Math.PI / 2; studio.add(felt2);
const plate2 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.01, 64), silverM({ bumpMap: K.canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); oyu(g, 256, 230, 150, '#fff', 30); wing(g, 256, 440, 90, '#fff'); }), bumpScale: 4, roughness: 0.3 })); plate2.castShadow = true; studio.add(plate2);
const modern = K.makeBracelet({ kinds: ['carnelian', 'turquoise'], n: 18, R: 0.17, seed: 12 }); studio.add(modern);
const L = (txt, sz, col) => { const l = K.labelSprite(txt, { size: sz, color: col }); studio.add(l); return l; };
const lMean = L('АР БИРИНИН ӨЗ МААНИСИ', 0.045, '#ffd76a'), lSil = L('КҮМҮШ', 0.06), lZer = L('ЗЕРГЕР', 0.06, '#ffd76a'), lChol = L('ЧОЛПУ', 0.06, '#ffd76a'), lJing = L('ШЫҢГЫРАЙТ', 0.05), lBil = L('БИЛЕРИК', 0.06, '#ffd76a'), lThick = L('КАЛЫҢ КҮМҮШ', 0.05), lOyu = L('ОЮУ', 0.06, '#ffd76a');
const lTum = L('ТУМАР', 0.06, '#ffd76a'), lTri = L('ҮЧ БУРЧТУУ', 0.05), lPray = L('ИЧИНДЕ ДУБА', 0.05), lRam = L('КОЧКОР МҮЙҮЗ', 0.05, '#ffd76a'), lWing = L('КУШТУН КАНАТЫ', 0.05, '#ffd76a'), lFelt = L('КИЙИЗДЕ ДА, КҮМҮШТӨ ДА', 0.04), lTrad = L('САЛТ УЛАНУУДА', 0.05, '#ffd76a'), lCom = L('КОММЕНТАРИЙГЕ ЖАЗ', 0.045, '#ffd76a'); const qIcon = QUEST(0.11); studio.add(qIcon);
const stG = glints(studio, 6);
const ALL = [cuff, tumar, scroll, cord, braid, plate, silverBar, anvil, hammer, felt2, plate2, modern, qIcon, ...waves, ...sparks, ...stG, lMean, lSil, lZer, lChol, lJing, lBil, lThick, lOyu, lTum, lTri, lPray, lRam, lWing, lFelt, lTrad, lCom, ...stones.flat()];
const draw = (t, d, lift = 0) => K.draw(studio, { strength: 0.4, threshold: 0.85, radius: 0.6, dof: { focus: d, aperture: 0.005, maxblur: 0.011 }, film: { ...FILM, lift } });
const common = (t) => { ST.bokeh(t); ST.dust.userData.update(t, 1); };

function s1(t) {
  const tm = mark('meaning', 1, 2);
  common(t); only(ALL, [cuff, tumar, chol, braid, lMean, ...stG]); braid.visible = false;
  cuff.position.set(-0.13, BASE + 0.06, 0.05); cuff.rotation.set(0, t * 0.3, 0);
  tumar.position.set(0.14, BASE + 0.28, -0.08); tumar.rotation.set(0, -0.3 + 0.2 * Math.sin(t * 0.6), 0);
  animGlints(stG, t, new THREE.Vector3(0, BASE + 0.15, 0), 0.25, 0.08);
  lMean.position.set(0, BASE + 0.55, 0); K.popSprite(lMean, t, tm);
  const k = smooth(t / T.s2);
  K.orbit(lerp(0.4, -0.1, k), lerp(1.6, 1.35, k), BASE + 0.45, 0, BASE + 0.2, 0, 40);
  draw(t, 1.2);
}
function s2(t) {
  const ts = mark('silver', 2, 1.3), tz = mark('zerger', 2, 2.4), tc = mark('carn', 2, 4.4), tco = mark('coral', 2, 5.3), ttq = mark('turq', 2, 6.3);
  common(t); const phB = t > tc - 0.5;
  only(ALL, phB ? [plate, ...stones.flat()] : [silverBar, anvil, hammer, lSil, lZer, ...sparks]);
  anvil.position.set(0, BASE, 0); silverBar.position.set(0.02, BASE + 0.255, 0);
  const hp = (t * 1.6) % 1, hit = hp > 0.5 ? (1 - hp) * 2 : hp * 2; hammer.position.set(0.05, BASE + 0.3 + 0.18 * hit, 0.0); hammer.rotation.z = 0.6 * hit;
  sparks.forEach((s, i) => { const R = rng(4100 + i); const u = (hp - 0.5) * 2 + R() * 0.2; s.position.set(0.05 + (R() - 0.5) * u * 0.4, BASE + 0.28 + u * 0.12 * R(), (R() - 0.5) * u * 0.3); s.material.opacity = hp > 0.5 && u < 1 ? 0.9 * (1 - u) : 0; });
  lSil.position.set(0, BASE + 0.62, 0); K.popSprite(lSil, t, ts, tz - 0.1);
  lZer.position.set(0, BASE + 0.62, 0); K.popSprite(lZer, t, tz);
  plate.position.set(0, BASE + 0.006, 0); plate.rotation.y = t * 0.15;
  [tc, tco, ttq].forEach((t0, i) => { const [b, l] = stones[i]; const a = i * 2.09 + plate.rotation.y; const k = easeBack(clamp((t - t0) / 0.4)); b.position.set(Math.sin(a) * 0.12, BASE + 0.012 + 0.2 * (1 - clamp((t - t0) / 0.4)), Math.cos(a) * 0.12); b.scale.setScalar(Math.max(0.001, k)); l.position.set(0, BASE + 0.3, 0.05); K.popSprite(l, t, t0, [tco, ttq, 1e9][i] - 0.05); });
  const k = smooth((t - T.s2) / (T.s3 - T.s2));
  if (!phB) { K.orbit(lerp(-0.4, 0, k), 1.05, BASE + 0.55, 0, BASE + 0.22, 0, 40); draw(t, 1.05, flashLift(t, T.s2, 7)); }
  else { K.orbit(lerp(0.2, -0.2, k), 0.85, BASE + 0.5, 0, BASE + 0.05, 0, 40); draw(t, 0.9, flashLift(t, tc - 0.5, 7)); }
}
function s3(t) {
  const tb = mark('braid', 3, 0.6), tc = mark('cholpu', 3, 1.6), tj = mark('jingle', 3, 4);
  common(t); only(ALL, [braid, lChol, lJing, ...waves]); chol.visible = true;
  const sw = 0.12 * Math.sin(t * 2.2); braid.position.set(0, BASE + 1.65, 0); braid.rotation.z = sw;
  for (let i = 0; i < 7; i++) chol.userData['b' + i].rotation.z = 0.4 * Math.sin(t * 9 + i);
  chol.getWorldPosition(V);
  waves.forEach((w, i) => { const u = ((t - tj) * 0.9 + i / 3) % 1; w.position.copy(V); w.lookAt(K.camera.position); w.scale.setScalar(0.05 + u * 0.25); w.material.opacity = t > tj ? 0.5 * (1 - u) : 0; });
  lChol.position.set(V.x, V.y + 0.42, 0); K.popSprite(lChol, t, tc, tj - 0.1);
  lJing.position.set(V.x, V.y + 0.42, 0); K.popSprite(lJing, t, tj);
  const k = smooth((t - T.s3) / (T.s4 - T.s3));
  const ty = lerp(BASE + 1.2, V.y + 0.1, smooth((t - tb) / 1.5));
  K.look(lerp(-0.2, 0.2, k), ty + 0.05, 0.95, 0, ty, 0, 40);
  draw(t, 0.95, flashLift(t, T.s3, 7));
}
function s4(t) {
  const tb = mark('bil', 4, 0.1), tt = mark('thick', 4, 1.5), to = mark('oyu', 4, 3.7);
  common(t); only(ALL, [cuff, lBil, lThick, lOyu]);
  cuff.position.set(0, BASE + 0.07, 0); cuff.rotation.set(0, Math.PI + 0.6 * Math.sin(t * 0.4), 0);
  lBil.position.set(0, BASE + 0.4, 0); K.popSprite(lBil, t, tb, tt - 0.1);
  lThick.position.set(0, BASE + 0.4, 0); K.popSprite(lThick, t, tt, to - 0.1);
  lOyu.position.set(0, BASE + 0.4, 0); K.popSprite(lOyu, t, to);
  const z = smooth((t - to) / 1.5);
  K.orbit(lerp(-0.1, 0.1, z), lerp(1.15, 0.75, z), BASE + lerp(0.4, 0.2, z), 0, BASE + 0.08, 0, 40);
  draw(t, lerp(1.15, 0.75, z), flashLift(t, T.s4, 7));
}
function s5(t) {
  const tu = mark('tumar', 5, 0.1), tr = mark('tri', 5, 1), tp = mark('prayer', 5, 3.7), tn = mark('neck', 5, 4.7);
  common(t); only(ALL, [tumar, scroll, cord, lTum, lTri, lPray]);
  const hang = smooth((t - tn) / 1.2);
  tumar.position.set(0, BASE + lerp(0.3, 0.42, hang), 0); tumar.rotation.set(0, lerp(0.4 * Math.sin(t * 0.5), 0, hang) + 0.05 * Math.sin(t * 1.5) * hang, 0);
  const ks = clamp((t - tp + 0.2) / 1.2); scroll.visible = ks > 0 && ks < 1; scroll.position.set(lerp(0.45, 0.18, easeInOut(ks)), BASE + 0.32, 0);
  cord.visible = hang > 0.01; cord.position.set(0, BASE + 0.44 + 0.3 * hang, 0); cord.scale.setScalar(hang); cord.rotation.z = Math.PI;
  lTum.position.set(0, BASE + 0.7, 0); K.popSprite(lTum, t, tu, tr - 0.1);
  lTri.position.set(0, BASE + 0.7, 0); K.popSprite(lTri, t, tr, tp - 0.1);
  lPray.position.set(0, BASE + 0.7, 0); K.popSprite(lPray, t, tp);
  const k = smooth((t - T.s5) / (T.s6 - T.s5));
  K.orbit(lerp(-0.3, 0.3, k), lerp(1.1, 1.3, k), BASE + 0.45, 0, BASE + 0.33, 0, 40);
  draw(t, 1.2, flashLift(t, T.s5, 7));
}
function s6(t) {
  const tr = mark('ram', 6, 1.2), tw = mark('wing', 6, 3.2), tf = mark('felt', 6, 4.2);
  common(t); only(ALL, [felt2, plate2, lRam, lWing, lFelt]);
  felt2.position.set(0, BASE + 0.002, 0); plate2.position.set(0.07, BASE + 0.08 + 0.02 * Math.sin(t), 0.14); plate2.rotation.set(-0.5, 0.3, 0);
  plate2.visible = t > tf - 0.2; K.popObj(plate2, t, tf - 0.2, 1e9, 1);
  lRam.position.set(0, BASE + 0.4, 0); K.popSprite(lRam, t, tr, tw - 0.1);
  lWing.position.set(0, BASE + 0.4, 0); K.popSprite(lWing, t, tw, tf - 0.1);
  lFelt.position.set(0, BASE + 0.4, 0); K.popSprite(lFelt, t, tf);
  const k = smooth((t - T.s6) / (T.s7 - T.s6));
  K.look(lerp(-0.05, 0.05, k), BASE + lerp(1.2, 0.95, k), lerp(0.3, 0.6, k), 0, BASE, 0, 40);
  draw(t, 0.8, flashLift(t, T.s6, 7));
}
function s7(t) {
  const tt = mark('trad', 7, 0.8);
  common(t); only(ALL, [modern, cuff, lTrad]);
  modern.position.set(0.12, BASE + 0.03, 0.08); modern.rotation.y = t * 0.3;
  cuff.position.set(-0.15, BASE + 0.07, -0.08); cuff.rotation.set(0, Math.PI + 0.4, 0);
  lTrad.position.set(0, BASE + 0.42, 0); K.popSprite(lTrad, t, tt);
  const k = smooth((t - T.s7) / (T.s8 - T.s7));
  K.orbit(lerp(-0.3, 0.3, k), 1.05, BASE + 0.45, 0, BASE + 0.1, 0, 40);
  draw(t, 1.05, flashLift(t, T.s7, 7));
}
function s8(t) {
  const tc = mark('comment', 8, 3.3);
  common(t); only(ALL, [cuff, tumar, qIcon, lCom]);
  cuff.position.set(-0.15, BASE + 0.07, 0.05); cuff.rotation.set(0, Math.PI + t * 0.2, 0);
  tumar.position.set(0.16, BASE + 0.28, -0.05); tumar.rotation.set(0, -0.3, 0);
  qIcon.position.set(0, BASE + 0.55, 0); K.popSprite(qIcon, t, T.s8 + 0.3);
  lCom.position.set(0, BASE + 0.67, 0); K.popSprite(lCom, t, tc);
  const k = smooth((t - T.s8) / (T.card - T.s8));
  K.orbit(lerp(-0.25, 0.25, k), lerp(1.2, 1.35, k), BASE + 0.5, 0, BASE + 0.3, 0, 40);
  draw(t, 1.25, flashLift(t, T.s8, 6));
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
