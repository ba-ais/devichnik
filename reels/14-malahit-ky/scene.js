// "Малахит" for Melek Tash — Egyptian tomb (eye paint), copper + water cave, growth rings vs tree rings + saw,
// Ural 1835 boulder with a miner, palace hall with malachite columns (tiles fly off and come back), bathroom care, balance real vs plastic, finale.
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
const FILM = { vig: 0.55, warm: 0.05, ca: 0.0016 };
const GREEN = '#F2C14E';

// ------------------------------------------------------------ malachite: banded texture (rings around several "eyes"), growth shader
const MCENT = [[0.22, 0.3, 1.0], [0.7, 0.22, 0.8], [0.5, 0.62, 1.2], [0.15, 0.82, 0.9], [0.86, 0.75, 1.0]];
function malaTex(seed = 1, fake = false, size = 768) {
  return K.canvasTex(size, size, (g, w, h) => {
    const R = rng(seed), img = g.createImageData(w, h);
    const C = fake ? [[0.5, 0.5, 1]] : MCENT.map(([x, y, s]) => [(x + (R() - 0.5) * 0.1) % 1, (y + (R() - 0.5) * 0.1) % 1, s]);
    const ph = R() * 6, D = [6, 48, 31], M = [19, 122, 74], L = [83, 201, 138], BK = [3, 30, 20];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h;
      let wu = u, wv = v;
      if (!fake) { wu += 0.025 * Math.sin(v * 23 + ph) + 0.012 * Math.sin(v * 61 + ph * 2); wv += 0.025 * Math.sin(u * 19 + ph * 3) + 0.012 * Math.sin(u * 53); }
      let d = 9;
      for (const [cx, cy, s] of C) { let dx = Math.abs(wu - cx), dy = Math.abs(wv - cy); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); d = Math.min(d, Math.hypot(dx, dy) * s); }
      const f = fake ? d * 22 : d * 34 + 1.6 * Math.sin(d * 9 + ph) + 0.3 * Math.sin((u + v) * 40);
      const fr = f - Math.floor(f);
      let t = 0.5 + 0.5 * Math.sin(f * 6.2832); t = fake ? (t > 0.5 ? 0.85 : 0.25) : Math.pow(t, 1.4);
      let c = t < 0.5 ? D.map((a, i) => a + (M[i] - a) * t * 2) : M.map((a, i) => a + (L[i] - a) * (t - 0.5) * 2);
      if (!fake && fr < 0.07) c = BK.map((a, i) => a * 0.6 + c[i] * 0.4);
      const n = fake ? 0 : (R() - 0.5) * 10;
      const o = (y * w + x) * 4; img.data[o] = c[0] + n; img.data[o + 1] = c[1] + n; img.data[o + 2] = c[2] + n; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
}
const MT = [malaTex(1), malaTex(2), malaTex(3)];
MT.forEach((t) => (t.wrapS = t.wrapT = THREE.RepeatWrapping));
const FAKE = malaTex(9, true, 256); FAKE.wrapS = FAKE.wrapT = THREE.RepeatWrapping; FAKE.repeat.set(4, 3);
const malaMat = (i = 0, o = {}) => K.phys(0xffffff, { map: MT[i % 3], roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.9, ...o });
const sphGeo = new THREE.SphereGeometry(1, 64, 48);
function malaBracelet(n = 19, Rr = 0.36, seed = 1) {
  const g = new THREE.Group(), r = Math.PI * Rr / n * 0.96, R = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.2832;
    const b = new THREE.Mesh(sphGeo, i === 0 ? K.goldMat() : malaMat(i));
    b.scale.setScalar(i === 0 ? r * 0.72 : r); b.rotation.set(R() * 6, R() * 6, R() * 6);
    b.position.set(Math.cos(a) * Rr, 0, Math.sin(a) * Rr); b.castShadow = true; g.add(b);
  }
  const cord = new THREE.Mesh(new THREE.TorusGeometry(Rr, r * 0.12, 8, 96), K.std(0x1a1a1a, { roughness: 0.8 })); cord.rotation.x = Math.PI / 2; g.add(cord);
  g.userData.r = r; return g;
}
const rockTex = K.canvasTex(512, 256, (g, w, h) => { const R = rng(6); g.fillStyle = '#3a312a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { const c = 40 + R() * 60; g.fillStyle = `rgba(${c + 20},${c + 10},${c},0.5)`; g.fillRect(R() * w, R() * h, 2 + R() * 5, 1 + R() * 3); } for (let y = 0; y < h; y += 6 + R() * 12) { g.fillStyle = `rgba(150,90,50,${R() * 0.2})`; g.fillRect(0, y, w, 2); } }, [2, 1]);

// ------------------------------------------------------------ A: Egyptian tomb (s1)
const tomb = new THREE.Scene();
tomb.environment = K.envTex; tomb.environmentIntensity = 0.15;
tomb.background = new THREE.Color(0x0b0704);
tomb.fog = new THREE.FogExp2(0x120b06, 0.08);
const sandTex = K.canvasTex(1024, 512, (g, w, h) => {
  const R = rng(11); g.fillStyle = '#8a6a44'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 30000; i++) { const c = R() < 0.5 ? 'rgba(90,60,30,' : 'rgba(230,200,150,'; g.fillStyle = c + (R() * 0.12) + ')'; g.fillRect(R() * w, R() * h, 2, 2); }
  // painted frieze: bands + abstract glyph rows (not real script)
  g.fillStyle = '#1f5f7a'; g.fillRect(0, 60, w, 14); g.fillStyle = '#c9a45c'; g.fillRect(0, 78, w, 8); g.fillStyle = '#7a2a1a'; g.fillRect(0, 90, w, 10);
  g.strokeStyle = 'rgba(40,25,10,0.75)'; g.fillStyle = 'rgba(40,25,10,0.75)'; g.lineWidth = 4;
  for (let row = 0; row < 3; row++) for (let x = 30; x < w - 20; x += 46) {
    const y = 150 + row * 90, k = Math.floor(R() * 5);
    g.beginPath();
    if (k === 0) { g.arc(x, y, 12, 0, 6.28); g.stroke(); }
    else if (k === 1) { g.moveTo(x - 12, y + 14); g.lineTo(x, y - 14); g.lineTo(x + 12, y + 14); g.stroke(); }
    else if (k === 2) { for (let i = 0; i < 4; i++) { g.moveTo(x - 14 + i * 9, y - 12); g.lineTo(x - 10 + i * 9, y + 12); } g.stroke(); }
    else if (k === 3) { g.moveTo(x - 14, y); for (let i = 0; i < 5; i++) g.lineTo(x - 14 + i * 7, y + (i % 2 ? -8 : 8)); g.stroke(); }
    else { g.fillRect(x - 10, y - 10, 20, 20); }
  }
  for (let row = 0; row < 3; row++) { g.fillStyle = 'rgba(40,25,10,0.5)'; g.fillRect(0, 115 + row * 90, w, 3); }
  g.fillStyle = '#1f5f7a'; g.fillRect(0, h - 70, w, 12); g.fillStyle = '#c9a45c'; g.fillRect(0, h - 54, w, 8);
}, [2, 1]);
{
  const back = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5), K.std(0xffffff, { map: sandTex, bumpMap: sandTex, bumpScale: 1.2, roughness: 0.95 })); back.position.set(0, 2.25, -2.2); back.receiveShadow = true; tomb.add(back);
  for (const s of [-1, 1]) { const side = new THREE.Mesh(new THREE.PlaneGeometry(7, 4.5), K.std(0xffffff, { map: sandTex, roughness: 0.95 })); side.rotation.y = -s * Math.PI / 2; side.position.set(s * 3.2, 2.25, 1.2); side.receiveShadow = true; tomb.add(side); }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), K.std(0x8a6a40, { map: sandTex, roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; tomb.add(floor);
  // stone table
  const table = new THREE.Mesh(new K.RoundedBoxGeometry(2.0, 0.8, 1.0, 3, 0.04), K.std(0xc8a77a, { map: sandTex, roughness: 0.9 })); table.position.set(0, 0.4, 0); table.castShadow = table.receiveShadow = true; tomb.add(table);
  // pillars with lotus capitals
  for (const x of [-2.3, 2.3]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 3.6, 32), K.std(0xd2b27c, { map: sandTex, roughness: 0.9 })); col.position.set(x, 1.8, -1.6); col.castShadow = true; tomb.add(col);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.28, 0.4, 32), K.std(0x1f5f7a, { roughness: 0.7 })); cap.position.set(x, 3.75, -1.6); tomb.add(cap);
  }
  // jars
  const jarG = new THREE.LatheGeometry([[0, 0], [0.12, 0.02], [0.17, 0.18], [0.14, 0.38], [0.07, 0.45], [0.09, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 32);
  [[-1.6, -1.4, 1.2], [-1.25, -1.6, 0.9], [1.5, -1.5, 1.1]].forEach(([x, z, s]) => { const j = new THREE.Mesh(jarG, K.std(0x9a5a2e, { roughness: 0.8 })); j.position.set(x, 0, z); j.scale.setScalar(s * 1.4); j.castShadow = true; tomb.add(j); });
}
const torches = [];
for (const x of [-1.8, 1.8]) {
  const g = new THREE.Group(); g.position.set(x, 2.3, -2.1); tomb.add(g);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.5, 12), K.std(0x3a2414)); stick.rotation.x = 0.5; g.add(stick);
  const f = glow(0xffa040, 0.7, 0.9); f.position.set(0, 0.3, 0.12); g.add(f);
  const f2 = glow(0xffe0a0, 0.3, 1); f2.position.set(0, 0.28, 0.12); g.add(f2);
  const L = new THREE.PointLight(0xff9a40, 7, 6, 1.6); L.position.set(0, 0.3, 0.3); L.castShadow = true; L.shadow.mapSize.set(1024, 1024); L.shadow.bias = -0.002; g.add(L);
  torches.push({ f, f2, L, p: x });
}
const doorShaft = shaft(0xffe2b0, 0.15, 1.6, 6, 0.06); doorShaft.position.set(2.6, 4.4, 2.2); doorShaft.lookAt(0, 0.8, 0); doorShaft.rotateX(-Math.PI / 2); tomb.add(doorShaft);
const doorLight = new THREE.SpotLight(0xffe2b0, 10, 10, 0.4, 0.6, 1.2); doorLight.position.set(2.6, 4.4, 2.2); doorLight.target.position.set(0, 0.8, 0); doorLight.castShadow = true; doorLight.shadow.mapSize.set(2048, 2048); tomb.add(doorLight, doorLight.target);
tomb.add(new THREE.HemisphereLight(0xffe0b0, 0x201008, 0.12));
const tombDust = K.makeDust({ n: 140, color: 0xffe2b0, size: 0.007, box: [3, 2.5, 2.5], center: [0.4, 1.4, 0.4], seed: 3 }); tomb.add(tombDust);
// on the table: slate palette, malachite chunk, pestle, powder, pot, brush, papyrus, mirror
const TOP = 0.8;
const palette = new THREE.Mesh(new K.RoundedBoxGeometry(0.5, 0.04, 0.34, 4, 0.02), K.phys(0x3d4a48, { roughness: 0.4, clearcoat: 0.4 })); palette.position.set(-0.45, TOP + 0.02, 0.1); palette.castShadow = palette.receiveShadow = true; tomb.add(palette);
const chunk = new THREE.Mesh(rough(0.12, 4, 4), malaMat(0)); chunk.position.set(-0.85, TOP + 0.1, -0.15); chunk.castShadow = true; tomb.add(chunk);
const powder = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.05, 32), K.std(0x2f9a5e, { roughness: 1 })); powder.position.set(-0.45, TOP + 0.04, 0.1); tomb.add(powder);
const pestle = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.16, 8, 16), K.phys(0x6a6a62, { roughness: 0.5 })); tomb.add(pestle);
const grains = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.006, 0), K.basic(0x5fe09a), 60); tomb.add(grains);
const pot = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.05, 0], [0.06, 0.04], [0.045, 0.07], [0.05, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)), 32), K.phys(0xe8dcc0, { roughness: 0.4, clearcoat: 0.5, side: THREE.DoubleSide })); pot.position.set(-0.1, TOP, -0.2); tomb.add(pot);
const paste = new THREE.Mesh(new THREE.CircleGeometry(0.045, 32), K.std(0x1f7a4c, { roughness: 0.3 })); paste.rotation.x = -Math.PI / 2; paste.position.set(-0.1, TOP + 0.075, -0.2); tomb.add(paste);
const mirror = new THREE.Group(); tomb.add(mirror);
{ const d = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.01, 48), K.phys(0xd8a860, { metalness: 1, roughness: 0.15 })); d.rotation.x = Math.PI / 2; mirror.add(d); const hdl = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.2, 12), K.std(0x2a1a0a)); hdl.position.y = -0.25; mirror.add(hdl); mirror.position.set(0.75, TOP + 0.3, -0.3); mirror.rotation.set(-0.3, -0.4, 0.1); K.shadowAll(mirror); }
// papyrus with an eye being painted
const eyeCv = document.createElement('canvas'); eyeCv.width = 512; eyeCv.height = 320;
const eyeTex = new THREE.CanvasTexture(eyeCv); eyeTex.colorSpace = THREE.SRGBColorSpace;
const papyrusBase = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 320; const g = c.getContext('2d'); const R = rng(5); g.fillStyle = '#e2cf9e'; g.fillRect(0, 0, 512, 320); for (let y = 0; y < 320; y += 4) { g.fillStyle = `rgba(150,110,60,${R() * 0.12})`; g.fillRect(0, y, 512, 2); } for (let x = 0; x < 512; x += 5) { g.fillStyle = `rgba(150,110,60,${R() * 0.08})`; g.fillRect(x, 0, 2, 320); } return c; })();
const EYE = (() => {
  const P = [], seg = (pts) => pts.forEach((p) => P.push(p));
  const bez = (a, b, c, n = 30) => [...Array(n + 1)].map((_, i) => { const t = i / n; return [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * b[0] + t * t * c[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * b[1] + t * t * c[1]]; });
  seg(bez([110, 170], [250, 60], [380, 160])); seg(bez([380, 160], [430, 175], [470, 140], 12));            // upper lid + wing
  seg(bez([110, 170], [250, 250], [380, 160]));                                                             // lower lid
  return P;
})();
let eyeDrawn = -1;
function drawEye(p) {
  const n = Math.round(p * EYE.length); const irisK = clamp((p - 0.85) / 0.15);
  const key = n + irisK * 0.001; if (key === eyeDrawn) return; eyeDrawn = key;
  const g = eyeCv.getContext('2d'); g.drawImage(papyrusBase, 0, 0);
  g.strokeStyle = '#1d7a4a'; g.lineWidth = 11; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); for (let i = 0; i < n; i++) { const [x, y] = EYE[i]; (i === 0 || i === 31 || i === 44) ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke();
  if (irisK > 0) { g.fillStyle = `rgba(30,25,20,${irisK})`; g.beginPath(); g.arc(245, 160, 42, 0, 6.28); g.fill(); g.fillStyle = `rgba(255,255,255,${irisK * 0.8})`; g.beginPath(); g.arc(258, 148, 9, 0, 6.28); g.fill(); }
  eyeTex.needsUpdate = true;
}
drawEye(0);
const papyrus = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.39, 20, 1), K.std(0xffffff, { map: eyeTex, roughness: 0.9 }));
{ const p = papyrus.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.015 * Math.sin(p.getX(i) * 9)); papyrus.geometry.computeVertexNormals(); }
papyrus.rotation.x = -Math.PI / 2; papyrus.position.set(0.25, TOP + 0.012, 0.15); papyrus.receiveShadow = true; tomb.add(papyrus);
const brush = new THREE.Group(); tomb.add(brush);
{ const st = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.3, 12), K.std(0x8a5a2a)); st.position.y = 0.15; brush.add(st); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.04, 12), K.std(0x1f7a4c)); tip.rotation.x = Math.PI; tip.position.y = -0.01; brush.add(tip); brush.rotation.set(0.3, 0, -0.35); K.shadowAll(brush); }
const lblEg = K.labelSprite('БАЙЫРКЫ ЕГИПЕТ', { size: 0.13 }); tomb.add(lblEg);

// ------------------------------------------------------------ B: underground: copper + water -> malachite (s2)
const cave = new THREE.Scene();
cave.environment = K.envTex; cave.environmentIntensity = 0.1;
cave.background = new THREE.Color(0x050605);
cave.fog = new THREE.FogExp2(0x060807, 0.12);
{
  const geo = new THREE.PlaneGeometry(6, 6, 160, 160); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, K.noise3(x * 0.9, y * 0.9, 0, 3) * 0.45 + K.noise3(x * 3, y * 3, 1, 7) * 0.12); }
  geo.computeVertexNormals();
  const wall = new THREE.Mesh(geo, K.std(0xffffff, { map: rockTex, bumpMap: rockTex, bumpScale: 2, roughness: 0.9 })); wall.position.set(0, 1.5, -1.2); wall.receiveShadow = true; cave.add(wall);
  const ledge = new THREE.Mesh(new THREE.BoxGeometry(4, 0.4, 1.6), K.std(0xffffff, { map: rockTex, roughness: 0.95 })); ledge.position.set(0, 0.2, -0.4); ledge.receiveShadow = true; cave.add(ledge);
}
const copper = [];
{
  const cm = K.phys(0xc4743a, { metalness: 1, roughness: 0.35 }), R = rng(14);
  for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(rough(0.05 + R() * 0.07, 60 + i, 2), cm); m.position.set((R() - 0.5) * 2.6, 1.6 + (R() - 0.3) * 1.4, -0.95 + R() * 0.15); m.castShadow = true; cave.add(m); copper.push(m); }
}
const NB = 70, bubbles = [];
{
  const R = rng(19);
  for (let i = 0; i < NB; i++) { const m = new THREE.Mesh(sphGeo, malaMat(i, { roughness: 0.3 })); const s = 0.04 + R() * 0.1; m.userData = { s, p: new THREE.Vector3((R() - 0.5) * 2.2, 0.4 + R() * 0.12, -0.75 + R() * 0.6), t: R() }; m.castShadow = true; cave.add(m); bubbles.push(m); }
}
const ND = 26, drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 16, 12), K.phys(0x9fd8ff, { transmission: 0.9, roughness: 0, thickness: 0.05, emissive: new THREE.Color(0x14304a) }), ND); cave.add(drops);
const dropD = [...Array(ND)].map((_, i) => { const R = rng(300 + i); return { x: (R() - 0.5) * 2.0, z: -0.6 + R() * 0.4, p: R() }; });
const tint = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 8, 6), K.basic(0x3fe08a, { transparent: true, opacity: 0.8 }), ND); cave.add(tint);
const caveSpot = new THREE.SpotLight(0xa8d0ff, 26, 8, 0.45, 0.7, 1.3); caveSpot.position.set(-0.4, 4.2, 1.2); caveSpot.target.position.set(0, 0.8, -0.6); caveSpot.castShadow = true; caveSpot.shadow.mapSize.set(2048, 2048); cave.add(caveSpot, caveSpot.target);
const caveShaft = shaft(0xa8d0ff, 0.05, 1.0, 4.4, 0.07); caveShaft.position.copy(caveSpot.position); caveShaft.lookAt(0, 0.8, -0.6); caveShaft.rotateX(-Math.PI / 2); cave.add(caveShaft);
const caveWarm = new THREE.PointLight(0xffa060, 4, 5, 1.6); caveWarm.position.set(1.6, 1.2, 0.8); cave.add(caveWarm);
cave.add(new THREE.HemisphereLight(0x8ab0a0, 0x080604, 0.2));
const caveDust = K.makeDust({ n: 100, color: 0xcfe6ff, size: 0.006, box: [2.5, 3, 1.5], center: [0, 1.5, 0.2], seed: 9 }); cave.add(caveDust);
const lblCu = K.labelSprite('ЖЕЗ', { size: 0.26, color: '#f0a070' }), lblWater = K.labelSprite('СУУ', { size: 0.26, color: '#9fd0ff' }), lblMal = K.labelSprite('МАЛАХИТ', { size: 0.2, color: '#7fe0a8' });
cave.add(lblCu, lblWater, lblMal);

// ------------------------------------------------------------ C: growth rings (s3) on a studio backdrop
const lab = new THREE.Scene();
lab.environment = K.envTex; lab.environmentIntensity = 0.35;
lab.background = new THREE.Color(0x07100b);
lab.add(new THREE.HemisphereLight(0xfff2dc, 0x07120b, 0.4));
const labKey = new THREE.SpotLight(0xfff0dc, 22, 10, 0.5, 0.7, 1.3); labKey.position.set(1.5, 3.5, 2.5); labKey.target.position.set(0, 1, 0); labKey.castShadow = true; labKey.shadow.mapSize.set(2048, 2048); lab.add(labKey, labKey.target);
const labBokeh = bokehField(lab, { n: 40, colors: [0x7fe0a8, 0xf2c97a, 0xffffff], center: [0, 1.6, -3.5], box: [8, 4, 1], size: [0.2, 0.6], seed: 12 });
const labDust = K.makeDust({ n: 90, color: 0xe0ffe8, size: 0.007, box: [3, 2.5, 2], center: [0, 1.2, 0.5], seed: 4 }); lab.add(labDust);
{ const fl = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), K.phys(0x0c1a12, { roughness: 0.3, clearcoat: 0.8 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; lab.add(fl); }
const growU = { uMap: { value: MT[0] }, uRock: { value: rockTex }, uGrow: { value: 0 }, uC: { value: MCENT.map(([x, y, s]) => new THREE.Vector3(x, y, s)) }, uShine: { value: 0 } };
const growMat = new THREE.ShaderMaterial({
  uniforms: growU,
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D uMap, uRock; uniform float uGrow, uShine; uniform vec3 uC[5]; varying vec2 vUv;
    void main(){ float d = 9.0; for (int i = 0; i < 5; i++) d = min(d, distance(vUv, uC[i].xy) * uC[i].z);
      vec3 m = texture2D(uMap, vUv).rgb; vec3 r = texture2D(uRock, vUv * 2.0).rgb * 0.8;
      float k = smoothstep(uGrow, uGrow - 0.015, d);
      float edge = smoothstep(0.03, 0.0, abs(d - uGrow)) * step(0.001, uGrow) * (1.0 - step(0.6, uGrow));
      vec3 c = mix(r, m, k) + edge * vec3(0.4, 1.0, 0.6);
      c += uShine * 0.25 * smoothstep(0.08, 0.0, abs(vUv.x + vUv.y - 1.0 - (uShine * 2.0 - 1.0)));
      gl_FragColor = vec4(c, 1.0); }`,
});
growMat.toneMapped = false;
const slab = new THREE.Group(); lab.add(slab);
{
  const side = new THREE.Mesh(new K.RoundedBoxGeometry(1.2, 1.2, 0.12, 3, 0.03), K.std(0x2b2520, { map: rockTex, roughness: 0.9 })); side.castShadow = true; slab.add(side);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 1.14), growMat); face.position.z = 0.061; slab.add(face);
  const gloss = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 1.14), K.phys(0xffffff, { transparent: true, opacity: 0.08, roughness: 0.05, clearcoat: 1, depthWrite: false })); gloss.position.z = 0.063; slab.add(gloss);
}
const treeTex = K.canvasTex(512, 512, (g, w) => { const R = rng(8); g.fillStyle = '#d9b07a'; g.fillRect(0, 0, w, w); for (let r = 240; r > 4; r -= 5 + R() * 9) { g.strokeStyle = `rgba(120,70,30,${0.35 + R() * 0.35})`; g.lineWidth = 2 + R() * 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.05) { const rr = r * (1 + 0.03 * Math.sin(a * 3 + r)); g.lineTo(w / 2 + Math.cos(a) * rr, w / 2 + Math.sin(a) * rr); } g.stroke(); } });
const tree = new THREE.Group(); lab.add(tree);
{
  const bark = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.14, 64), K.std(0x4a2e18, { roughness: 1 })); bark.rotation.x = Math.PI / 2; tree.add(bark);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.47, 64), K.std(0xffffff, { map: treeTex, roughness: 0.8 })); face.position.z = 0.071; tree.add(face);
  K.shadowAll(tree, true, false);
}
const saw = new THREE.Group(); lab.add(saw);
{
  const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.01, 72), K.phys(0xd8dde2, { metalness: 1, roughness: 0.2 })); blade.rotation.x = Math.PI / 2; saw.add(blade);
  for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283; const tth = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.05, 4), K.phys(0xb8c0c8, { metalness: 1, roughness: 0.3 })); tth.position.set(Math.cos(a) * 0.51, Math.sin(a) * 0.51, 0); tth.rotation.z = a - Math.PI / 2; saw.add(tth); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 24), K.goldMat()); hub.rotation.x = Math.PI / 2; saw.add(hub);
}
const sawSparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.008, 6, 4), K.basic(0x9fffc8), 80); lab.add(sawSparks);
const ringHi = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.09, 0.105, 64), K.basic(0xf2c14e, { transparent: true, opacity: 0, depthWrite: false })); slab.add(m); return m; });
const lblLay = K.labelSprite('КАТМАР-КАТМАР', { size: 0.1, color: '#7fe0a8' }), lblTree = K.labelSprite('ДАРАК', { size: 0.1 }), lblMal2 = K.labelSprite('МАЛАХИТ', { size: 0.1, color: '#7fe0a8' }), lblEyes = K.labelSprite('«КӨЗДӨР»', { size: 0.1, color: GREEN });
lab.add(lblLay, lblTree, lblMal2, lblEyes);

// ------------------------------------------------------------ D: Ural mine, 1835 (s4)
const ural = new THREE.Scene();
ural.environment = K.envTex; ural.environmentIntensity = 0.12;
ural.background = new THREE.Color(0x06080a);
ural.fog = new THREE.FogExp2(0x0a0d10, 0.05);
{
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), K.std(0x3a342e, { map: rockTex, roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; ural.add(floor);
  const geo = new THREE.CylinderGeometry(9, 9, 12, 96, 30, true); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const k = 1 + K.noise3(V.x * 0.3, V.y * 0.4, V.z * 0.3, 2) * 0.12; p.setXYZ(i, V.x * k, V.y, V.z * k); }
  geo.computeVertexNormals();
  const pit = new THREE.Mesh(geo, K.std(0xffffff, { map: rockTex, bumpMap: rockTex, bumpScale: 3, roughness: 0.95, side: THREE.BackSide })); pit.position.y = 5; pit.receiveShadow = true; ural.add(pit);
  const wood = K.std(0x5a3c22, { roughness: 0.95 });
  for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; const x = Math.sin(a) * 6.5, z = Math.cos(a) * -6.5; for (const dx of [-0.8, 0.8]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3, 0.2), wood); post.position.set(x + dx * Math.cos(a), 1.5, z + dx * Math.sin(a)); post.castShadow = true; ural.add(post); } const cap = new THREE.Mesh(new THREE.BoxGeometry(2, 0.22, 0.22), wood); cap.position.set(x, 3.05, z); cap.rotation.y = -a; ural.add(cap); }
  // rails + cart
  for (const x of [-0.35, 0.35]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 10), K.phys(0x6b625a, { metalness: 0.8, roughness: 0.45 })); r.position.set(2.8 + x, 0.03, 0); ural.add(r); }
  const cart = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 1.3), K.phys(0x4a4038, { metalness: 0.6, roughness: 0.6 })); body.position.y = 0.45; cart.add(body);
  for (const [x, z] of [[-0.35, -0.45], [0.35, -0.45], [-0.35, 0.45], [0.35, 0.45]]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 20), K.phys(0x2a2420, { metalness: 0.8 })); wh.rotation.z = Math.PI / 2; wh.position.set(x * 1.3, 0.14, z); cart.add(wh); }
  const R = rng(4); for (let i = 0; i < 8; i++) { const c = new THREE.Mesh(rough(0.13, 90 + i, 2), malaMat(i)); c.position.set((R() - 0.5) * 0.6, 0.72, (R() - 0.5) * 0.9); cart.add(c); }
  cart.position.set(2.8, 0, 1.2); K.shadowAll(cart); ural.add(cart);
  for (let i = 0; i < 60; i++) { const m = new THREE.Mesh(rough(0.1 + R() * 0.2, 120 + i, 1), K.std(0x4a4038, { roughness: 1, flatShading: true })); const a = R() * 6.28, d = 3 + R() * 4; m.position.set(Math.cos(a) * d, 0.05, Math.sin(a) * d); m.castShadow = true; ural.add(m); }
}
const boulder = new THREE.Mesh(rough(1, 33, 5), malaMat(1, { roughness: 0.4, clearcoat: 0.4 })); boulder.scale.set(2.6, 1.7, 2.2); boulder.position.set(-0.6, 1.45, -1.5); boulder.castShadow = boulder.receiveShadow = true; ural.add(boulder);
const miner = K.makePerson({ skin: 0xe8b890, hair: 0x2a1a10, shirt: 0x6a2a1a, pants: 0x2a2a30 }); miner.position.set(1.6, 0, 0.6); miner.rotation.y = -0.7; ural.add(miner);
{
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.12, 24), K.std(0x2a2420)); hat.position.y = 0.15; miner.userData.head.add(hat);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.02, 24), K.std(0x2a2420)); brim.position.y = 0.1; miner.userData.head.add(brim);
  const beard = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), K.std(0x2a1a10)); beard.position.set(0, -0.1, 0.07); beard.scale.set(1, 0.9, 0.7); miner.userData.head.add(beard);
}
const mLantern = new THREE.Group(); miner.userData.arms[1].hand.add(mLantern);
const mLight = new THREE.PointLight(0xffa050, 10, 8, 1.4); mLight.castShadow = true; mLight.shadow.mapSize.set(1024, 1024); mLight.shadow.bias = -0.002;
{ const frame = K.phys(0x2a2420, { metalness: 0.8, roughness: 0.4 }); const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 6), K.basic(0xffc070)); gl.position.y = -0.12; mLantern.add(gl); const top = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.06, 6), frame); top.position.y = -0.03; mLantern.add(top); const fl = glow(0xffa040, 0.5, 0.9); fl.position.y = -0.12; mLantern.add(fl); mLight.position.y = -0.12; mLantern.add(mLight); }
const skyShaft = shaft(0xcfe0ff, 0.3, 3.0, 12, 0.05); skyShaft.position.set(-1, 12, -1); ural.add(skyShaft);
const skyLight = new THREE.SpotLight(0xcfe0ff, 60, 20, 0.35, 0.6, 1.1); skyLight.position.set(-1, 12, 0); skyLight.target.position.set(-0.6, 1, -1.5); skyLight.castShadow = true; skyLight.shadow.mapSize.set(2048, 2048); ural.add(skyLight, skyLight.target);
ural.add(new THREE.HemisphereLight(0x8aa0b0, 0x100c08, 0.2));
const uralDust = K.makeDust({ n: 160, color: 0xdfe8ff, size: 0.012, box: [6, 5, 5], center: [0, 2.5, 0], seed: 17 }); ural.add(uralDust);
const lblYear = K.textSprite('1835', { size: 0.75, color: '#F2C14E', font: '800 110px Lora', lw: 10 }), lblTons = K.labelSprite('≈ 250 ТОННА', { size: 0.75, color: '#7fe0a8' }), lblUral = K.labelSprite('УРАЛ', { size: 0.45 });
ural.add(lblYear, lblTons, lblUral);

// ------------------------------------------------------------ E: palace hall with malachite columns (s5)
const hall = new THREE.Scene();
hall.environment = K.envTex; hall.environmentIntensity = 0.5;
hall.background = new THREE.Color(0x1a140c);
const parquet = K.canvasTex(1024, 1024, (g, w) => { const R = rng(2); const s = 64; for (let y = 0; y < w; y += s) for (let x = 0; x < w; x += s) { const v = 120 + R() * 40; g.fillStyle = `rgb(${v},${v * 0.62},${v * 0.32})`; g.fillRect(x, y, s, s); g.strokeStyle = 'rgba(40,20,5,0.5)'; g.lineWidth = 2; const hz = ((x + y) / s) % 2; for (let i = 0; i < 4; i++) { g.beginPath(); if (hz) { g.moveTo(x, y + i * 16); g.lineTo(x + s, y + i * 16); } else { g.moveTo(x + i * 16, y); g.lineTo(x + i * 16, y + s); } g.stroke(); } } g.strokeStyle = 'rgba(30,15,0,0.6)'; g.lineWidth = 3; for (let i = 0; i <= w; i += s * 4) { g.strokeRect(i, i, w - 2 * i, w - 2 * i); } }, [3, 3]);
const wallTex = K.canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#efe6d2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9a45c'; g.lineWidth = 6; for (let x = 40; x < w; x += 250) { g.strokeRect(x, 90, 200, 330); g.lineWidth = 2; g.strokeRect(x + 14, 104, 172, 302); g.lineWidth = 6; } g.fillStyle = '#c9a45c'; g.fillRect(0, 30, w, 10); g.fillRect(0, h - 40, w, 10); }, [2, 1]);
{
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), K.phys(0xffffff, { map: parquet, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.1 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; hall.add(fl);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(16, 7), K.std(0xffffff, { map: wallTex, roughness: 0.7 })); back.position.set(0, 3.5, -5); hall.add(back);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(16, 7), K.std(0xffffff, { map: wallTex, roughness: 0.7 })); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 5, 3.5, 1); hall.add(w); }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), K.std(0xf2e8d2, { roughness: 0.8 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = 6.5; hall.add(ceil);
  // windows (bright panes) on the right wall
  for (let i = 0; i < 3; i++) { const wn = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.2), K.basic(0xfff4dc)); wn.rotation.y = -Math.PI / 2; wn.position.set(4.98, 3.0, -3 + i * 2.6); hall.add(wn); }
}
const colGeo = new THREE.CylinderGeometry(0.32, 0.32, 4, 48);
const cols = [];
[[-3.2, -3.6], [-1.1, -3.6], [1.1, -3.6], [3.2, -3.6], [-3.2, -0.6], [3.2, -0.6]].forEach(([x, z], i) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); hall.add(g);
  const sh = new THREE.Mesh(colGeo, malaMat(i, { roughness: 0.12 })); sh.position.y = 2.6; g.add(sh);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.6, 48), K.goldMat()); base.position.y = 0.3; g.add(base);
  const capi = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.34, 0.5, 48), K.goldMat()); capi.position.y = 4.85; g.add(capi);
  const ab = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 1.1), K.goldMat()); ab.position.y = 5.18; g.add(ab);
  K.shadowAll(g, true, true); cols.push(g);
});
// the column that comes apart: a core + many thin tiles
const tcol = new THREE.Group(); tcol.position.set(-1.0, 0, -0.2); hall.add(tcol);
const tiles = [];
{
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 4, 32), K.std(0x8a8478, { roughness: 0.9, map: rockTex })); core.position.y = 2.6; tcol.add(core);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.6, 48), K.goldMat()); base.position.y = 0.3; tcol.add(base);
  const capi = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.34, 0.5, 48), K.goldMat()); capi.position.y = 4.85; tcol.add(capi);
  const AR = 10, ROWS = 14, H = 4, tm = malaMat(2, { roughness: 0.12 }), R = rng(66);
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < AR; i++) {
    const ts = i / AR * 6.2832, tl = 6.2832 / AR * 0.985;
    const geo = new THREE.CylinderGeometry(0.32, 0.32, H / ROWS * 0.985, 6, 1, true, ts, tl);
    const uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, (i + uv.getX(k)) / AR, (j + uv.getY(k)) / ROWS);
    const m = new THREE.Mesh(geo, tm); const y = 0.6 + (j + 0.5) * H / ROWS; m.position.y = y;
    const mid = ts + tl / 2; m.userData = { y, dir: new THREE.Vector3(Math.sin(mid), 0, Math.cos(mid)), d: 0.4 + R() * 0.9, dy: (R() - 0.5) * 0.6, rx: (R() - 0.5) * 1.5, ry: (R() - 0.5) * 1.5, delay: R() * 0.35 };
    m.castShadow = true; tcol.add(m); tiles.push(m);
  }
}
// centre vase + chandelier
const vase = new THREE.Group(); hall.add(vase); vase.position.set(0.8, 0, -1.6);
{
  const prof = [[0, 0], [0.3, 0], [0.32, 0.1], [0.18, 0.3], [0.16, 0.6], [0.4, 0.95], [0.5, 1.15], [0.46, 1.25]].map(([x, y]) => new THREE.Vector2(x, y));
  const v = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), malaMat(0, { side: THREE.DoubleSide, roughness: 0.1 })); vase.add(v);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.025, 12, 64), K.goldMat()); rim.rotation.x = Math.PI / 2; rim.position.y = 1.25; vase.add(rim);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.5, 48), K.goldMat()); ped.position.y = -0.25; vase.add(ped); vase.position.y = 0.5; K.shadowAll(vase);
}
const chand = new THREE.Group(); hall.add(chand); chand.position.set(0, 5.2, -1.8);
const bulbs = [];
{
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.03, 12, 64), K.goldMat()); ring.rotation.x = Math.PI / 2; chand.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.025, 12, 48), K.goldMat()); ring2.rotation.x = Math.PI / 2; ring2.position.y = -0.3; chand.add(ring2);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 8), K.goldMat()); rod.position.y = 0.7; chand.add(rod);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; const b = glow(0xfff0c8, 0.35, 0.9); b.position.set(Math.cos(a) * 0.8, 0.08, Math.sin(a) * 0.8); chand.add(b); bulbs.push(b); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; const b = glow(0xfff0c8, 0.3, 0.9); b.position.set(Math.cos(a) * 0.45, -0.22, Math.sin(a) * 0.45); chand.add(b); }
  const cl = new THREE.PointLight(0xffe8c0, 14, 10, 1.5); cl.position.y = -0.3; chand.add(cl);
}
const winSpot = new THREE.SpotLight(0xfff0d0, 70, 18, 0.5, 0.6, 1.2); winSpot.position.set(7, 5.5, 0); winSpot.target.position.set(-1, 0, -1.5); winSpot.castShadow = true; winSpot.shadow.mapSize.set(2048, 2048); hall.add(winSpot, winSpot.target);
const winShafts = [0, 1, 2].map((i) => { const s = shaft(0xfff0d0, 0.5, 1.6, 7, 0.05); s.position.set(4.9, 4.2, -3 + i * 2.6); s.lookAt(-1, 0, -3 + i * 2.6 - 0.8); s.rotateX(-Math.PI / 2); hall.add(s); return s; });
hall.add(new THREE.HemisphereLight(0xfff2dc, 0x2a1a0a, 0.5));
const hallDust = K.makeDust({ n: 160, color: 0xfff0d0, size: 0.01, box: [7, 4, 6], center: [0, 2.5, -1], seed: 21 }); hall.add(hallDust);
const lblHerm = K.labelSprite('ЭРМИТАЖ', { size: 0.32 }), lblHall = K.labelSprite('МАЛАХИТ ЗАЛЫ', { size: 0.22, color: '#7fe0a8' }), lblPlates = K.labelSprite('ИЧКЕ ПЛАСТИНАЛАР', { size: 0.16, color: GREEN }), lblMosaic = K.labelSprite('МОЗАИКА', { size: 0.18, color: '#7fe0a8' });
hall.add(lblHerm, lblHall, lblPlates, lblMosaic);

// ------------------------------------------------------------ F: bathroom (s6)
const bath = new THREE.Scene();
bath.environment = K.envTex; bath.environmentIntensity = 0.18;
bath.background = new THREE.Color(0x0e1410);
const tileTex = K.canvasTex(512, 512, (g, w) => { g.fillStyle = '#7f988a'; g.fillRect(0, 0, w, w); g.strokeStyle = '#5a6e62'; g.lineWidth = 4; for (let i = 0; i <= w; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, w); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } }, [4, 3]);
{
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), K.phys(0xffffff, { map: tileTex, roughness: 0.2, clearcoat: 0.6 })); wall.position.set(0, 1.8, -0.9); wall.receiveShadow = true; bath.add(wall);
  const counter = new THREE.Mesh(new K.RoundedBoxGeometry(3, 0.08, 1.1, 3, 0.02), K.phys(0xffffff, { map: K.marbleTex, roughness: 0.15, clearcoat: 1 })); counter.position.set(0, 0.9, -0.35); counter.receiveShadow = true; bath.add(counter);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(3, 0.86, 1.05), K.std(0x16211a, { roughness: 0.6 })); cab.position.set(0, 0.43, -0.37); bath.add(cab);
  const mir = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.1), K.phys(0xdfe8e4, { metalness: 1, roughness: 0.05 })); mir.position.set(0, 2.0, -0.88); bath.add(mir);
  const mf = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.025, 8, 4), K.goldMat()); mf.rotation.z = Math.PI / 4; mf.scale.set(1.32, 1.04, 1); mf.position.set(0, 2.0, -0.87); bath.add(mf);
}
const basin = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.0], [0.2, 0.0], [0.3, 0.05], [0.34, 0.15], [0.35, 0.18], [0.33, 0.18], [0.3, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)), 64), K.phys(0xffffff, { roughness: 0.1, clearcoat: 1, side: THREE.DoubleSide }));
basin.position.set(-0.25, 0.94, -0.35); basin.castShadow = basin.receiveShadow = true; bath.add(basin);
const faucet = new THREE.Group(); bath.add(faucet); faucet.position.set(-0.25, 0.94, -0.75);
{ const ch = K.phys(0xe8ecef, { metalness: 1, roughness: 0.08 }); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.35, 24), ch); p.position.y = 0.17; faucet.add(p); const sp = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 16, 32, Math.PI), ch); sp.position.set(0, 0.35, 0.12); sp.rotation.y = Math.PI / 2; faucet.add(sp); const k = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 16), ch); k.position.set(0.12, 0.2, 0); k.rotation.z = Math.PI / 2; faucet.add(k); }
const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.33, 16), K.phys(0xdff4ff, { transmission: 1, roughness: 0, thickness: 0.05, transparent: true, opacity: 0.8 })); stream.position.set(-0.25, 1.11, -0.51); bath.add(stream);
const soap = new THREE.Mesh(new K.RoundedBoxGeometry(0.2, 0.07, 0.12, 4, 0.03), K.phys(0xf6d8e4, { roughness: 0.4, sheen: 1 })); soap.position.set(0.45, 0.97, -0.55); soap.castShadow = true; bath.add(soap);
const NBB = 40, foam = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16), K.phys(0xffffff, { transparent: true, opacity: 0.35, roughness: 0, iridescence: 1, iridescenceIOR: 1.3, clearcoat: 1, depthWrite: false }), NBB); bath.add(foam);
const foamD = [...Array(NBB)].map((_, i) => { const R = rng(700 + i); return { x: 0.45 + (R() - 0.5) * 0.35, z: -0.55 + (R() - 0.5) * 0.25, s: 0.01 + R() * 0.03, sp: 0.1 + R() * 0.3, p: R() }; });
const perf = new THREE.Group(); bath.add(perf); perf.position.set(0.95, 0.94, -0.6);
{ const b = new THREE.Mesh(new K.RoundedBoxGeometry(0.16, 0.22, 0.08, 4, 0.02), K.phys(0xffd8a0, { transmission: 0.8, roughness: 0, thickness: 0.3, attenuationColor: new THREE.Color(0xf0a040), attenuationDistance: 0.3 })); b.position.y = 0.11; perf.add(b); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 24), K.goldMat()); c.position.y = 0.25; perf.add(c); K.shadowAll(perf); }
const mist = []; for (let i = 0; i < 26; i++) { const s = glow(0xfff4e8, 0.08, 0); s.userData = { a: (i / 26 - 0.5) * 0.6, v: 0.6 + (i % 5) * 0.12 }; bath.add(s); mist.push(s); }
const steam = []; for (let i = 0; i < 20; i++) { const s = glow(0xffffff, 0.25, 0); s.userData = { x: (rng(800 + i)() - 0.5) * 0.3, p: i / 20 }; bath.add(s); steam.push(s); }
const bBr = malaBracelet(17, 0.16, 3); bBr.position.set(0.15, 0.94 + bBr.userData.r, -0.15); bath.add(bBr);
const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.03, 48), K.phys(0x16211a, { roughness: 0.4, clearcoat: 0.8 })); dish.position.set(1.05, 0.955, -0.15); bath.add(dish);
const bKey = new THREE.SpotLight(0xfff4e8, 7, 8, 0.5, 0.7, 1.3); bKey.position.set(0.6, 3, 1.5); bKey.target.position.set(0.2, 0.9, -0.4); bKey.castShadow = true; bKey.shadow.mapSize.set(2048, 2048); bath.add(bKey, bKey.target);
bath.add(new THREE.HemisphereLight(0xf0fff4, 0x101810, 0.12));
const lblSoft = K.labelSprite('ЖУМШАК ТАШ', { size: 0.1, color: '#7fe0a8' }), lblSoap = K.labelSprite('САМЫН', { size: 0.085 }), lblPerf = K.labelSprite('АТЫР', { size: 0.085 }), lblHot = K.labelSprite('ЫСЫК СУУ', { size: 0.085 }), lblOff = K.labelSprite('ЧЕЧИП КОЙ', { size: 0.09, color: GREEN });
const xs = [0, 1, 2].map(() => K.iconSprite(K.ICON.cross, 0.08)), okOff = K.iconSprite(K.ICON.check, 0.08);
bath.add(lblSoft, lblSoap, lblPerf, lblHot, lblOff, ...xs, okOff);

// ------------------------------------------------------------ G: balance — real vs plastic (s7) + velvet finale (s8)
const vel = new THREE.Scene();
vel.environment = K.envTex; vel.environmentIntensity = 0.35;
vel.background = new THREE.Color(0x050b07);
const velvetTex = K.canvasTex(1024, 512, (g, w, h) => { const R = rng(4); for (let x = 0; x < w; x++) { const f = 0.5 + 0.5 * Math.sin(x / 38 + Math.sin(x / 97) * 2); const v = 30 + 26 * f; g.fillStyle = `rgb(${v * 0.35},${v * 0.75 + 6},${v * 0.5})`; g.fillRect(x, 0, 1, h); } for (let i = 0; i < 40000; i++) { g.fillStyle = `rgba(220,255,230,${R() * 0.05})`; g.fillRect(R() * w, R() * h, 1, 1); } });
{
  const geo = new THREE.PlaneGeometry(14, 8, 160, 40); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.12 * Math.sin(x * 2.2 + Math.sin(y * 0.8)) + 0.05 * Math.sin(x * 6.3 + y)); }
  geo.computeVertexNormals();
  const cyc = new THREE.Mesh(geo, K.phys(0xffffff, { map: velvetTex, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0x7fd6a0), sheenRoughness: 0.35 })); cyc.position.set(0, 3.2, -3.2); cyc.receiveShadow = true; vel.add(cyc);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), K.phys(0x0d1a12, { roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; vel.add(fl);
}
vel.add(new THREE.HemisphereLight(0xfff2dc, 0x07120b, 0.35));
const vKey = new THREE.SpotLight(0xfff0dc, 12, 14, 0.42, 0.7, 1.4); vKey.position.set(1.6, 5.2, 2.4); vKey.target.position.set(0, 0.8, 0); vKey.castShadow = true; vKey.shadow.mapSize.set(2048, 2048); vKey.shadow.bias = -0.0004; vel.add(vKey, vKey.target);
const vRim = new THREE.SpotLight(0xf2c14e, 28, 10, 0.5, 0.8, 1.5); vRim.position.set(-2.5, 2.6, -2.2); vRim.target.position.set(0, 0.9, 0); vel.add(vRim, vRim.target);
const vShaft = shaft(0xfff0d0, 0.05, 1.1, 5.2, 0.06); vShaft.position.set(1.6, 5.2, 2.4); vShaft.lookAt(0, 0.8, 0); vShaft.rotateX(-Math.PI / 2); vel.add(vShaft);
const velBokeh = bokehField(vel, { n: 46, colors: [0xf2c97a, 0x7fe0a8, 0x9fe0b4, 0xffffff], center: [0, 2.2, -2.6], box: [8, 4.5, 0.6] });
const velDust = K.makeDust({ n: 110, color: 0xeaffef, size: 0.008, box: [3, 3, 2.5], center: [0.3, 1.6, 0.6], seed: 12 }); vel.add(velDust);
const pod = K.makePodium(0.7, 0.5); vel.add(pod); pod.children[0].material.color.setHex(0x8f8a80);
const scale = new THREE.Group(); vel.add(scale);
const beam = new THREE.Group(); const pans = [];
{
  const gm = K.goldMat();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.9, 24), gm); post.position.y = 0.45; scale.add(post);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.05, 48), gm); foot.position.y = 0.025; scale.add(foot);
  const fin = new THREE.Mesh(new THREE.SphereGeometry(0.04, 24, 16), gm); fin.position.y = 0.98; scale.add(fin);
  beam.position.y = 0.92; scale.add(beam);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 16), gm); bar.rotation.z = Math.PI / 2; beam.add(bar);
  for (const s of [-1, 1]) {
    const hang = new THREE.Group(); hang.position.x = s * 0.5; beam.add(hang);
    for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.42, 4), gm); ch.position.set(Math.cos(a) * 0.07, -0.2, Math.sin(a) * 0.07); ch.rotation.set(Math.sin(a) * 0.17, 0, -Math.cos(a) * 0.17); hang.add(ch); }
    const pan = new THREE.Mesh(new THREE.SphereGeometry(0.16, 48, 16, 0, 6.283, Math.PI * 0.62, Math.PI * 0.38), K.phys(0xd8b060, { metalness: 1, roughness: 0.2, side: THREE.DoubleSide })); pan.position.y = -0.27; hang.add(pan);
    pans.push(hang);
  }
  K.shadowAll(scale, true, false);
}
const realB = new THREE.Mesh(sphGeo, malaMat(0, { roughness: 0.15 })); realB.scale.setScalar(0.09); vel.add(realB);
const fakeB = new THREE.Mesh(sphGeo, K.phys(0xffffff, { map: FAKE, roughness: 0.12, clearcoat: 0.2 })); fakeB.scale.setScalar(0.09); vel.add(fakeB);
const frost = []; for (let i = 0; i < 24; i++) { const s = glow(0xdff4ff, 0.04, 0); s.userData = { a: i / 24 * 6.283, r: 0.13 + (i % 3) * 0.03, p: i * 0.7 }; vel.add(s); frost.push(s); }
const lblCold = K.labelSprite('МУЗДАК', { size: 0.08, color: '#bfe4ff' }), lblHeavy = K.labelSprite('ООР', { size: 0.08, color: GREEN }), lblLight = K.labelSprite('ЖЕҢИЛ', { size: 0.08 }), lblRep = K.labelSprite('КАЙТАЛАНАТ', { size: 0.07 }), lblPl = K.labelSprite('ПЛАСТИК', { size: 0.09, color: '#ff8a7a' });
const xPl = K.iconSprite(K.ICON.cross, 0.09), okReal = K.iconSprite(K.ICON.check, 0.09);
vel.add(lblCold, lblHeavy, lblLight, lblRep, lblPl, xPl, okReal);
const brac = malaBracelet(19, 0.36, 7); K.shadowAll(brac, true, false); vel.add(brac);
const loose = []; { const R = rng(8); for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(sphGeo, malaMat(i)); const r = 0.07 + R() * 0.03; s.scale.setScalar(r); const a = R() * 6.283, d = 0.95 + R() * 0.9; s.position.set(Math.cos(a) * d, r, Math.sin(a) * d - 0.2); s.rotation.set(R() * 3, R() * 3, R() * 3); s.castShadow = true; vel.add(s); loose.push(s); } }
const VEL_ALL = [pod, scale, realB, fakeB, ...frost, lblCold, lblHeavy, lblLight, lblRep, lblPl, xPl, okReal, brac, ...loose];
function velOnly(objs) { for (const o of VEL_ALL) o.visible = objs.includes(o); }

// ------------------------------------------------------------ timeline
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
  const te = mark('egypt', 1, 0.6), tg = mark('grind', 1, 2.5), tl = mark('eyeline', 1, 5.0);
  torches.forEach((o, i) => { const f = 0.85 + 0.1 * Math.sin(t * 17 + i * 3) + 0.05 * Math.sin(t * 41 + i); o.L.intensity = 7 * f; o.f.scale.setScalar(0.7 * f); o.f2.scale.setScalar(0.3 * f); });
  doorShaft.material.opacity = 0.06 * (0.85 + 0.15 * Math.sin(t * 0.6)); tombDust.userData.update(t, 1);
  // grinding: pestle circles on the palette, powder grows, grains jump
  const gk = smooth((t - tg + 0.6) / 0.4) * (1 - smooth((t - tl + 0.6) / 0.4));
  const ga = t * 7;
  pestle.position.set(-0.45 + 0.05 * Math.cos(ga) * gk, TOP + 0.13 - 0.03 * gk, 0.1 + 0.05 * Math.sin(ga) * gk); pestle.rotation.set(0.25 * Math.sin(ga) * gk, 0, 0.25 * Math.cos(ga) * gk + 0.3 * (1 - gk));
  if (gk < 0.01) pestle.position.set(-0.2, TOP + 0.03, 0.32), pestle.rotation.set(0, 0.4, Math.PI / 2);
  const pk = smooth((t - tg) / 2.2); powder.scale.set(0.3 + 0.7 * pk, 0.2 + 0.8 * pk, 0.3 + 0.7 * pk);
  chunk.scale.setScalar(1 - 0.35 * pk);
  for (let i = 0; i < 60; i++) { const R = rng(i + 1); const ph = (t * 1.6 + R()) % 1; const a = R() * 6.28; M4.compose(V.set(-0.45 + Math.cos(a) * (0.04 + ph * 0.12), TOP + 0.04 + Math.sin(ph * Math.PI) * 0.08, 0.1 + Math.sin(a) * (0.04 + ph * 0.12)), Q.identity(), S.setScalar(gk)); grains.setMatrixAt(i, M4); }
  grains.instanceMatrix.needsUpdate = true;
  // brush dips into the pot, then paints the eye on papyrus
  const dk = (t - tl + 0.9);
  const draw = clamp((t - tl) / 1.3);
  drawEye(draw);
  const ep = EYE[Math.min(EYE.length - 1, Math.round(draw * (EYE.length - 1)))];
  const px = 0.25 + (ep[0] / 512 - 0.5) * 0.62, pz = 0.15 + (ep[1] / 320 - 0.5) * 0.39;
  if (dk < 0) brush.position.set(0.05, TOP + 0.02, 0.45), brush.rotation.set(Math.PI / 2, 0, 0.3);
  else if (dk < 0.9) { const k = dk / 0.9; brush.rotation.set(0.3, 0, -0.35); brush.position.set(lerp(-0.1, px, smooth((k - 0.5) * 2)), TOP + 0.08 + 0.12 * Math.sin(k * Math.PI), lerp(-0.2, pz, smooth((k - 0.5) * 2))); }
  else { brush.rotation.set(0.3, 0, -0.35); brush.position.set(px, TOP + 0.03 + (draw >= 1 ? smooth((t - tl - 1.3) / 0.5) * 0.15 : 0), pz); }
  lblEg.position.set(0, 1.55, -0.2); K.popSprite(lblEg, t, te, tg);
  // camera: wide tomb -> palette -> papyrus
  const k1 = easeInOut((t - tg + 0.8) / 1.2), k2 = easeInOut((t - tl + 0.9) / 1.0);
  const cam = new THREE.Vector3(lerp(0.4, -0.3, k1), lerp(1.8, 1.35, k1), lerp(3.6, 1.2, k1)); cam.lerp(new THREE.Vector3(0.3, 1.45, 0.75), k2);
  const tgt = new THREE.Vector3(lerp(0, -0.45, k1), lerp(1.2, TOP, k1), lerp(-0.6, 0.05, k1)); tgt.lerp(new THREE.Vector3(0.25, TOP, 0.12), k2);
  cam.x += 0.04 * Math.sin(t * 0.7);
  K.look(cam.x, cam.y, cam.z, tgt.x, tgt.y, tgt.z, 42);
  K.draw(tomb, { strength: 0.5, threshold: 0.75, radius: 0.6, dof: { focus: cam.distanceTo(tgt), aperture: 0.005, maxblur: 0.011 }, film: { vig: 0.7, warm: 0.1, ca: 0.0018 } });
}

function s2(t) {
  const tc = mark('copper', 2, 1.5), tw = mark('water', 2, 3.5), tm = mark('mineral', 2, 5.7);
  // drops fall from the crack, pick up copper and turn green on the way down
  for (let i = 0; i < ND; i++) {
    const d = dropD[i], live = t > tw - 0.6 + d.p * 0.6;
    const ph = ((t * 0.45 + d.p) % 1), y = lerp(3.4, 0.45, ph);
    const s = live ? 1 : 0;
    M4.compose(V.set(d.x + 0.03 * Math.sin(ph * 9), y, d.z), Q.identity(), S.set(s * 0.8, s * (1 + 0.6 * ph), s * 0.8)); drops.setMatrixAt(i, M4);
    const g = live && ph > 0.45 ? smooth((ph - 0.45) / 0.3) : 0;
    M4.compose(V.set(d.x + 0.03 * Math.sin(ph * 9), y, d.z + 0.001), Q.identity(), S.setScalar(g)); tint.setMatrixAt(i, M4);
  }
  drops.instanceMatrix.needsUpdate = true; tint.instanceMatrix.needsUpdate = true;
  // botryoidal malachite grows on the ledge
  bubbles.forEach((b) => { const k = easeOut((t - tm + 1.2 - b.userData.t * 1.5) / 1.2); b.position.copy(b.userData.p); b.scale.setScalar(Math.max(0.001, b.userData.s * k)); b.visible = k > 0.001; });
  copper.forEach((c, i) => { c.material.emissive?.setHex(0x000000); });
  const glowCu = 0.5 + 0.5 * Math.sin(t * 3);
  caveDust.userData.update(t, 1); caveShaft.material.opacity = 0.07 * (0.8 + 0.2 * Math.sin(t * 0.9));
  lblCu.position.set(0.2, 2.45, -0.6); K.popSprite(lblCu, t, tc, tw - 0.1);
  lblWater.position.set(0.2, 2.45, -0.6); K.popSprite(lblWater, t, tw, tm - 0.1);
  lblMal.position.set(0.0, 1.05, -0.2); K.popSprite(lblMal, t, tm);
  const k = smooth((t - T.s2) / (T.s3 - T.s2)), kd = easeInOut((t - tm + 1) / 1.6);
  const cam = [lerp(-0.6, 0.4, k), lerp(2.2, 1.0, kd) , lerp(3.2, 1.9, kd)], tgt = [0, lerp(1.8, 0.55, kd), -0.6];
  K.look(...cam, ...tgt, 44);
  K.draw(cave, { strength: 0.6, threshold: 0.6, radius: 0.6, dof: { focus: Math.hypot(cam[0] - tgt[0], cam[1] - tgt[1], cam[2] - tgt[2]), aperture: 0.005, maxblur: 0.011 }, film: { vig: 0.75, warm: 0.02, ca: 0.002 } });
}

function s3(t) {
  const tlay = mark('layers', 3, 0.7), ttr = mark('tree', 3, 2.2), tcut = mark('cut', 3, 4.8), tey = mark('eyes', 3, 7.0);
  growU.uGrow.value = lerp(0, 0.75, smooth((t - tlay + 0.5) / (ttr + 1.2 - tlay)));
  const kt = easeOut((t - ttr + 0.2) / 0.8) * (1 - easeIn((t - tcut + 0.6) / 0.6));
  slab.position.set(lerp(0, -0.62, kt), 1.0, 0); slab.rotation.set(0, lerp(0, 0.18, kt), 0);
  tree.position.set(lerp(2.6, 0.66, kt), 1.0, 0); tree.rotation.set(0, -0.18 * kt, 0); tree.visible = kt > 0.001;
  // the saw passes over the slab, sparks, then the slice turns to show its eyes
  const sk = clamp((t - tcut + 0.3) / 1.4); saw.visible = sk > 0 && sk < 1;
  saw.position.set(lerp(1.4, -1.4, sk), 1.0 + 0.62, 0.15); saw.rotation.z = -t * 12;
  for (let i = 0; i < 80; i++) { const R = rng(i + 50); const ph = (t * 2 + R()) % 1; M4.compose(V.set(saw.position.x + (R() - 0.5) * 0.1 + ph * (R() - 0.3) * 0.8, 1.62 + ph * R() * 0.4 - ph * ph * 0.6, 0.15 + (R() - 0.5) * 0.3), Q.identity(), S.setScalar(saw.visible ? 1 - ph : 0)); sawSparks.setMatrixAt(i, M4); }
  sawSparks.instanceMatrix.needsUpdate = true;
  const pol = smooth((t - tcut - 1.1) / 0.6);
  growU.uShine.value = clamp((t - tcut - 1.1) / 1.5);
  if (t > tcut + 0.9) slab.rotation.set(-0.15 * pol, 0.35 * Math.sin((t - tcut) * 0.6) * pol, 0);
  ringHi.forEach((r, i) => { const c = MCENT[[0, 2, 4][i]]; r.position.set((c[0] - 0.5) * 1.14, (0.5 - c[1]) * 1.14, 0.065); const ph = ((t - tey) * 0.8 + i * 0.3) % 1; r.scale.setScalar(1 + ph * 1.5); r.material.opacity = t > tey ? 0.9 * (1 - ph) : 0; });
  lblLay.position.set(0, 1.55, 0.1); K.popSprite(lblLay, t, tlay, ttr - 0.1);
  lblMal2.position.set(-0.62, 1.66, 0.1); K.popSprite(lblMal2, t, ttr, tcut - 0.6);
  lblTree.position.set(0.66, 1.66, 0.1); K.popSprite(lblTree, t, ttr + 0.2, tcut - 0.6);
  lblEyes.position.set(0, 1.55, 0.1); K.popSprite(lblEyes, t, tey);
  labBokeh(t); labDust.userData.update(t, 1);
  const k = smooth((t - T.s3) / (T.s4 - T.s3)), kw = kt;
  const r = lerp(lerp(2.5, 2.3, k), 2.9, kw);
  K.orbit(0.2 * Math.sin(t * 0.3), r, 1.15, 0, 1.0, 0, 40);
  K.draw(lab, { strength: 0.45, threshold: 0.75, radius: 0.6, dof: { focus: r, aperture: 0.004, maxblur: 0.01 }, film: FILM });
}

function s4(t) {
  const tu = mark('ural', 4, 2.0), tt = mark('tons', 4, 4.0);
  const a = miner.userData.arms; a[1].sh.rotation.set(-0.6, 0, 0.2); a[1].el.rotation.set(-0.5, 0, 0); a[0].sh.rotation.set(0.1, 0, -0.15 - 0.1 * Math.sin(t * 2));
  miner.userData.head.rotation.set(-0.25 * smooth((t - tt + 1) / 1), 0.3, 0);
  mLight.intensity = 10 * (0.9 + 0.1 * Math.sin(t * 13));
  uralDust.userData.update(t, 1);
  lblYear.position.set(0.6, 4.4, -1.0); K.popSprite(lblYear, t, T.s4 + 0.2, tt - 0.2);
  lblUral.position.set(0.6, 3.75, -1.0); K.popSprite(lblUral, t, tu, tt - 0.2);
  lblTons.position.set(0.2, 4.1, 0.5); K.popSprite(lblTons, t, tt);
  // start tight on the miner, pull back and up to reveal the boulder
  const k = easeInOut((t - T.s4 - 0.3) / (tt - T.s4 + 0.6));
  const cam = new THREE.Vector3(lerp(3.0, 3.2, k), lerp(1.7, 3.4, k), lerp(3.0, 8.6, k)), tgt = new THREE.Vector3(lerp(1.6, -0.2, k), lerp(1.5, 1.9, k), lerp(0.6, -0.8, k));
  K.look(cam.x, cam.y, cam.z, tgt.x, tgt.y, tgt.z, 44);
  K.draw(ural, { strength: 0.5, threshold: 0.7, radius: 0.6, dof: { focus: cam.distanceTo(tgt), aperture: 0.003, maxblur: 0.008 }, film: { vig: 0.7, warm: 0.04, ca: 0.0016 } });
}

function s5(t) {
  const th = mark('hermitage', 5, 0.5), thl = mark('hall', 5, 2.3), tp = mark('pillars', 6, 0.5), tpl = mark('plates', 6, 4.1), tmo = mark('mosaic', 6, 5.6);
  // tiles fly off at "plates", come back together at "mosaic"
  const out = easeOut((t - tpl + 0.2) / 0.9), back = easeInOut((t - tmo) / 1.4), e = out * (1 - back);
  tiles.forEach((m) => { const d = m.userData, ek = clamp(e * (1 + d.delay) - d.delay * 0.5); m.position.set(d.dir.x * d.d * ek, d.y + d.dy * ek, d.dir.z * d.d * ek); m.rotation.set(d.rx * ek, d.ry * ek, 0); });
  bulbs.forEach((b, i) => (b.material.opacity = 0.8 + 0.2 * Math.sin(t * 3 + i)));
  hallDust.userData.update(t, 1); winShafts.forEach((s, i) => (s.material.opacity = 0.05 * (0.8 + 0.2 * Math.sin(t * 0.5 + i))));
  lblHerm.position.set(0.7, 3.0, 1.0); K.popSprite(lblHerm, t, th, tp - 0.3);
  lblHall.position.set(0.7, 2.6, 1.0); K.popSprite(lblHall, t, thl, tp - 0.3);
  lblPlates.position.set(-1.0, 3.35, 0.6); K.popSprite(lblPlates, t, tpl, tmo);
  lblMosaic.position.set(-1.0, 3.35, 0.6); K.popSprite(lblMosaic, t, tmo + 0.2);
  // glide through the hall, then move to the special column
  const k = smooth((t - T.s5) / (tp - T.s5)), kc = easeInOut((t - tp + 0.6) / 1.6);
  const cam = new THREE.Vector3(lerp(2.2, 1.2, k), lerp(1.7, 2.0, k), lerp(5.5, 3.4, k)).lerp(new THREE.Vector3(0.4 + 0.3 * Math.sin(t * 0.4), 2.4, 3.1), kc);
  const tgt = new THREE.Vector3(lerp(-0.4, 0, k), lerp(2.4, 2.6, k), lerp(-2.5, -2.4, k)).lerp(new THREE.Vector3(-1.0, 2.6, -0.2), kc);
  K.look(cam.x, cam.y, cam.z, tgt.x, tgt.y, tgt.z, 46);
  K.draw(hall, { strength: 0.45, threshold: 0.8, radius: 0.6, dof: { focus: cam.distanceTo(tgt), aperture: 0.003, maxblur: 0.009 }, film: { vig: 0.5, warm: 0.07, ca: 0.0014 } });
}

function s6(t) {
  const tso = mark('soft', 7, 0.6), ts = mark('soap', 7, 2.2), tpf = mark('perfume', 7, 3.0), thot = mark('hot', 7, 3.9), toff = mark('off', 7, 8.2);
  // water runs, soap foams, perfume sprays, steam rises
  stream.scale.set(1, 1 + 0.03 * Math.sin(t * 30), 1);
  for (let i = 0; i < NBB; i++) { const d = foamD[i]; const ph = (t * d.sp + d.p) % 1; const on = smooth((t - ts + 0.3) / 0.5); M4.compose(V.set(d.x, 1.01 + ph * 0.12, d.z), Q.identity(), S.setScalar(d.s * on * Math.sin(ph * Math.PI))); foam.setMatrixAt(i, M4); }
  foam.instanceMatrix.needsUpdate = true;
  mist.forEach((s) => { const u = s.userData, ph = ((t - tpf) * u.v) % 1; const on = t > tpf && t < tpf + 2.5 ? 1 : 0; s.position.set(0.95 - ph * 0.5, 1.2 + Math.sin(u.a) * ph * 0.15, -0.6 + u.a * ph * 0.4); s.material.opacity = on * 0.35 * (1 - ph); s.scale.setScalar(0.05 + ph * 0.15); });
  steam.forEach((s) => { const u = s.userData, ph = (t * 0.35 + u.p) % 1; const on = smooth((t - thot + 0.3) / 0.6); s.position.set(-0.25 + u.x + 0.1 * Math.sin(ph * 6 + u.p * 9), 1.05 + ph * 0.9, -0.35); s.material.opacity = on * 0.18 * Math.sin(ph * Math.PI); s.scale.setScalar(0.15 + ph * 0.4); });
  // bracelet moves from the sink edge to the dry dish
  const mv = easeInOut((t - toff) / 1.0);
  bBr.position.set(lerp(0.15, 1.05, mv), 0.94 + bBr.userData.r + 0.03 + Math.sin(mv * Math.PI) * 0.25, lerp(-0.15, -0.15, mv)); bBr.rotation.set(0.3 * Math.sin(mv * Math.PI), t * 0.1, 0);
  lblSoft.position.set(0.15, 1.3, -0.15); K.popSprite(lblSoft, t, tso, ts - 0.2);
  lblSoap.position.set(0.45, 1.22, -0.55); K.popSprite(lblSoap, t, ts); xs[0].position.set(0.45, 1.13, -0.5); K.popSprite(xs[0], t, ts + 0.2);
  lblPerf.position.set(0.95, 1.35, -0.6); K.popSprite(lblPerf, t, tpf); xs[1].position.set(0.95, 1.26, -0.55); K.popSprite(xs[1], t, tpf + 0.2);
  lblHot.position.set(0.02, 1.45, -0.4); K.popSprite(lblHot, t, thot); xs[2].position.set(0.02, 1.36, -0.35); K.popSprite(xs[2], t, thot + 0.2);
  lblOff.position.set(1.05, 1.22, -0.15); K.popSprite(lblOff, t, toff + 0.6); okOff.position.set(1.05, 1.13, -0.1); K.popSprite(okOff, t, toff + 0.8);
  const k = smooth((t - T.s6) / (T.s7 - T.s6)), kz = easeInOut((t - ts + 0.5) / 1.2), ko = easeInOut((t - toff) / 1.2);
  const tx = lerp(lerp(0.15, 0.35, kz), 0.9, ko);
  const cam = [tx + 0.15 * Math.sin(t * 0.4), lerp(1.55, 1.6, kz), lerp(1.2, 1.9, kz)];
  K.look(...cam, tx, 1.05, -0.35, 40);
  K.draw(bath, { strength: 0.3, threshold: 0.9, radius: 0.6, dof: { focus: Math.hypot(cam[0] - tx, cam[1] - 1.05, cam[2] + 0.35), aperture: 0.005, maxblur: 0.011 }, film: { vig: 0.5, warm: 0.04, ca: 0.0014 } });
}

function s7(t) {
  velOnly([pod, scale, realB, fakeB, ...frost, lblCold, lblHeavy, lblLight, lblRep, lblPl, xPl, okReal]);
  const tco = mark('cold', 8, 1.6), thv = mark('heavy', 8, 2.6), tr = mark('rings', 8, 3.4), tli = mark('light', 8, 5.4), trep = mark('repeat', 8, 7.3), tpl = mark('plastic', 8, 8.8);
  scale.position.set(0, 0.5, 0);
  const tilt = 0.22 * easeBack((t - thv) / 0.9);
  beam.rotation.z = tilt + 0.01 * Math.sin(t * 2);
  pans.forEach((p) => (p.rotation.z = -beam.rotation.z));
  // real on the left pan, plastic on the right
  const pw = (h) => { h.updateWorldMatrix(true, false); return V.set(0, -0.27 + 0.03, 0).applyMatrix4(h.matrixWorld).clone(); };
  realB.position.copy(pw(pans[0])).add(new THREE.Vector3(0, 0.07, 0)); fakeB.position.copy(pw(pans[1])).add(new THREE.Vector3(0, 0.07, 0));
  realB.rotation.y = t * 0.4; fakeB.rotation.y = -t * 0.4;
  frost.forEach((s) => { const u = s.userData; const on = smooth((t - tco) / 0.5); s.position.set(realB.position.x + Math.cos(u.a + t * 0.6) * u.r, realB.position.y + Math.sin(u.p + t) * 0.06, realB.position.z + Math.sin(u.a + t * 0.6) * u.r); s.material.opacity = on * (0.5 + 0.5 * Math.sin(t * 6 + u.p)); });
  lblCold.position.copy(realB.position).add(new THREE.Vector3(0, 0.25, 0)); K.popSprite(lblCold, t, tco, thv - 0.1);
  lblHeavy.position.copy(realB.position).add(new THREE.Vector3(0, 0.25, 0)); K.popSprite(lblHeavy, t, thv, tli + 1.2);
  okReal.position.copy(realB.position).add(new THREE.Vector3(0, 0.36, 0)); K.popSprite(okReal, t, tr);
  lblLight.position.copy(fakeB.position).add(new THREE.Vector3(0, 0.25, 0)); K.popSprite(lblLight, t, tli, trep - 0.1);
  lblRep.position.copy(fakeB.position).add(new THREE.Vector3(0, 0.25, 0)); K.popSprite(lblRep, t, trep, tpl - 0.1);
  lblPl.position.copy(fakeB.position).add(new THREE.Vector3(0, 0.25, 0)); K.popSprite(lblPl, t, tpl);
  xPl.position.copy(fakeB.position).add(new THREE.Vector3(0, 0.37, 0)); K.popSprite(xPl, t, tpl + 0.15);
  const kz = Math.max(easeInOut((t - tr + 0.3) / 0.9) * (1 - easeInOut((t - tli + 0.4) / 0.9)), easeInOut((t - trep + 0.5) / 0.9));
  for (const l of [lblCold, lblHeavy, okReal, lblLight, lblRep, lblPl, xPl]) l.position.x *= lerp(0.45, 1, kz);
  velBokeh(t); velDust.userData.update(t, 1);
  // camera: whole scale, close on the real bead for rings, then on the fake for the repeat
  const kr = easeInOut((t - tr + 0.3) / 0.9) * (1 - easeInOut((t - tli + 0.4) / 0.9)), kf = easeInOut((t - trep + 0.5) / 0.9);
  const focus = new THREE.Vector3(0, 1.15, 0).lerp(realB.position, kr).lerp(fakeB.position, kf);
  const dist = lerp(2.4, 0.9, Math.max(kr, kf));
  K.look(focus.x + 0.15 * Math.sin(t * 0.4), focus.y + 0.18, focus.z + dist, focus.x, focus.y, focus.z, 40);
  K.draw(vel, { strength: 0.4, threshold: 0.8, radius: 0.6, dof: { focus: dist, aperture: 0.005, maxblur: 0.011 }, film: FILM });
}

function s8(t) {
  velOnly([pod, brac, ...loose]);
  brac.position.set(0, 0.5 + brac.children[1].scale.x, 0); brac.rotation.set(0, t * 0.35, 0);
  velBokeh(t); velDust.userData.update(t, 1);
  const k = smooth((t - T.s8) / 3.0), r = lerp(1.6, 1.9, k);
  K.orbit(lerp(-0.3, 0.3, k), r, lerp(1.15, 1.3, k), 0, 0.56, 0, 40);
  K.draw(vel, { strength: 0.45, threshold: 0.78, radius: 0.6, dof: { focus: r, aperture: 0.005, maxblur: 0.012 }, film: FILM });
}

window.renderAt = renderAt;
window.READY = true;
