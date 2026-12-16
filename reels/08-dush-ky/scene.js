// "Билерик менен душка кирбе" for Melek Tash: how to look after a natural-stone bracelet.
// s1 bracelet under the shower, s2 soap + hot water dry the cord -> it snaps, beads scatter on the tiles,
// s3 turquoise is porous: sweat, cream, perfume soak in -> it turns green, s4 amethyst on a sunny sill fades,
// s5 rule: perfume and cream first, bracelet second, s6 no shower / pool / sport, s7 store apart in a pouch;
// s8+ the brand's own footage (post.py).
import * as K from '/engine/lib3d.js';
const { THREE, T, clamp, lerp, smooth, easeOut, easeInOut, easeBack, lineAt, rng } = K;
const MK = T.marks || {};
const mark = (name, line, off = 0) => MK[name] ?? lineAt(line, off);
const L = { stone: 'ТАШ', ...(T.labels || {}) };

// ------------------------------------------------------------ S1/S2 bathroom
const bath = new THREE.Scene();
bath.environment = K.envTex; bath.environmentIntensity = 0.55;
K.backdrop(bath, [[0, '#0e1a14'], [1, '#0e1a14']]);
function tiles(base, grout, n, seed) {
  return K.canvasTex(512, 512, (g, w) => {
    const R = rng(seed), s = w / n;
    g.fillStyle = grout; g.fillRect(0, 0, w, w);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const c = new THREE.Color(base).multiplyScalar(0.92 + R() * 0.12);
      g.fillStyle = '#' + c.getHexString(); g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
      const gr = g.createLinearGradient(i * s, j * s, i * s + s, j * s + s);   // glaze highlight
      gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
    }
  }, 1);
}
{
  const ft = tiles('#1e3a2b', '#8c8676', 4, 3); ft.repeat.set(3, 3);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), K.phys(0xffffff, { map: ft, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; bath.add(floor);
  const wt = tiles('#2a4a39', '#8c8676', 4, 4); wt.repeat.set(4, 3.2);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 6.4), K.phys(0xffffff, { map: wt, roughness: 0.2, clearcoat: 0.8 }));
  wall.position.set(0, 3.2, -1.4); wall.receiveShadow = true; bath.add(wall);
  const side = wall.clone(); side.rotation.y = Math.PI / 2; side.position.set(-2.2, 3.2, 1.2); bath.add(side);
}
bath.add(new THREE.HemisphereLight(0xfff8ee, 0x203028, 0.7));
const bathKey = new THREE.SpotLight(0xfff2e0, 40, 12, 0.7, 0.7, 1.4);
bathKey.position.set(1.2, 4.2, 2.2); bathKey.target.position.set(0, 0, 0); bathKey.castShadow = true;
bathKey.shadow.mapSize.set(2048, 2048); bathKey.shadow.bias = -0.0004; bath.add(bathKey, bathKey.target);
const bathRim = new THREE.PointLight(0xc9a45c, 6, 6); bathRim.position.set(-1.5, 1.5, -0.8); bath.add(bathRim);
// shower head on a pipe from the wall
const SH = new THREE.Vector3(0, 2.55, 0.05);
{
  const chrome = K.phys(0xdfe3e6, { metalness: 1, roughness: 0.12, clearcoat: 1 });
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 20), chrome);
  pipe.rotation.x = Math.PI / 2; pipe.position.set(0, SH.y + 0.25, -0.65); bath.add(pipe);
  const elbow = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 20), chrome); elbow.position.set(0, SH.y + 0.14, SH.z); bath.add(elbow);
  const headS = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.07, 48), chrome); headS.position.copy(SH); bath.add(headS);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.235, 48), K.std(0x9aa3a8, { roughness: 0.6, metalness: 0.5 }));
  face.rotation.x = Math.PI / 2; face.position.set(SH.x, SH.y - 0.036, SH.z); bath.add(face);
}
// falling water: thin streaks
const NW = 170, water = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.004, 0.004, 0.32, 4),
  K.basic(0xe6f6ff, { transparent: true, opacity: 0.22, depthWrite: false }), NW);
const wData = []; { const R = rng(17); for (let i = 0; i < NW; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 0.22; wData.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, p: R() }); } }
bath.add(water);
const NS = 60, splash = new THREE.InstancedMesh(new THREE.SphereGeometry(0.011, 8, 6), K.basic(0xf2fbff, { transparent: true, opacity: 0.7 }), NS);
const sData = []; { const R = rng(21); for (let i = 0; i < NS; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 0.42; sData.push({ x: Math.cos(a) * r, z: Math.sin(a) * r + 0.05, vx: (R() - 0.5) * 1.0, vz: (R() - 0.5) * 1.0, vy: 0.8 + R() * 0.9, p: R(), T: 0.28 + R() * 0.2 }); } }
bath.add(splash);
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = new THREE.Vector3(), P = new THREE.Vector3();
function updateWater(t, on = 1) {
  const fall = SH.y - 0.05, dur = 0.42;
  for (let i = 0; i < NW; i++) {
    const d = wData[i], f = ((t / dur + d.p) % 1);
    const s = on > 0.01 ? 1 : 0;
    P.set(d.x * (1 + 1.6 * f), SH.y - 0.05 - f * fall, SH.z + d.z * (1 + 1.6 * f));
    M4.compose(P, Q.identity(), S1.set(s, s, s)); water.setMatrixAt(i, M4);
  }
  water.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < NS; i++) {
    const d = sData[i], tt = ((t / d.T + d.p) % 1) * d.T;
    P.set(d.x + d.vx * tt, Math.max(0, d.vy * tt - 4.9 * tt * tt), d.z + d.vz * tt);
    const s = on * (1 - tt / d.T);
    M4.compose(P, Q.identity(), S1.set(s, s, s)); splash.setMatrixAt(i, M4);
  }
  splash.instanceMatrix.needsUpdate = true;
}
// the bracelet on the wet floor
const BR_N = 16, BR_R = 0.32;
const brBath = K.makeBracelet({ kinds: ['amethyst', 'rose', 'quartz', 'rose'], n: BR_N, R: BR_R, seed: 5 });
K.shadowAll(brBath); bath.add(brBath);
const BR_r = Math.PI * BR_R / BR_N * 0.96;
brBath.position.set(0, BR_r, 0.1); brBath.rotation.y = 0.3;
const cordMat = brBath.userData.cord.material, cordC0 = cordMat.color.clone(), cordC1 = new THREE.Color(0x9c8a62);
const xIcon = K.iconSprite(K.ICON.cross, 0.42); bath.add(xIcon);
// soap foam on the cord
const NF = 90, foam = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 12),
  K.phys(0xffffff, { roughness: 0.05, transparent: true, opacity: 0.5, iridescence: 1, iridescenceIOR: 1.4, clearcoat: 1, depthWrite: false }), NF);
const fData = []; { const R = rng(33); for (let i = 0; i < NF; i++) { const a = R() * 6.283; fData.push({ a, r: BR_R + (R() - 0.5) * 0.12, y: R() * 0.08, s: 0.006 + R() * 0.016, d: R() * 1.2 }); } }
brBath.add(foam);
// steam puffs
const steamTex = K.canvasTex(128, 128, (g, w) => {
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w);
});
const steam = []; { const R = rng(44); for (let i = 0; i < 8; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false, opacity: 0 })); s.userData = { x: (R() - 0.5) * 1.6, z: (R() - 0.5) * 0.8, p: R() }; bath.add(s); steam.push(s); } }
function updateSteam(t, k) {
  for (const s of steam) {
    const d = s.userData, f = (t * 0.18 + d.p) % 1;
    s.position.set(d.x + 0.2 * Math.sin(t * 0.4 + d.p * 6), 0.2 + f * 1.8, d.z);
    s.scale.setScalar(0.6 + f * 1.4); s.material.opacity = k * 0.35 * Math.sin(f * Math.PI);
  }
}
// broken cord lying on the tiles after the snap
const brokenCord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
  [...Array(9)].map((_, i) => new THREE.Vector3(Math.cos(i * 0.42 + 1.0) * 0.36 + (i % 2) * 0.03, 0.006, Math.sin(i * 0.42 + 1.0) * 0.3 + (i % 3) * 0.02))), 64, 0.0055, 6), K.std(0x9c8a62, { roughness: 0.8 }));
brokenCord.receiveShadow = true; bath.add(brokenCord);
// beads flying apart: deterministic little physics, simulated from the snap every frame
const beadSim = brBath.userData.beads.map((b, i) => {
  const R = rng(100 + i), a = i / BR_N * Math.PI * 2;
  const near = Math.exp(-Math.min(i, BR_N - i) / 3);          // beads near the break fly faster
  const sp = 0.35 + R() * 0.6 + near * 0.7;
  return { b, p0: b.position.clone(), v0: new THREE.Vector3(Math.cos(a + (R() - 0.5) * 0.6) * sp, 0.6 + R() * 1.5, Math.sin(a + (R() - 0.5) * 0.6) * sp).setY(0.35 + R() * 0.8), r0: b.rotation.clone() };
});
function simBeads(dt) {
  const h = 1 / 240;
  for (const s of beadSim) {
    const p = s.p0.clone(), v = s.v0.clone(); let rx = 0, rz = 0;
    if (dt > 0) for (let x = 0; x < dt; x += h) {
      v.y -= 9.8 * h; p.addScaledVector(v, h);
      if (p.y < 0) { p.y = -p.y * 0.4; v.y = Math.abs(v.y) > 0.25 ? -v.y * 0.42 : 0; v.x *= 0.78; v.z *= 0.78; }
      if (p.y < 0.002 && v.y === 0) { v.x *= Math.exp(-2.2 * h); v.z *= Math.exp(-2.2 * h); }
      rx += v.z * h / BR_r; rz -= v.x * h / BR_r;
    }
    s.b.position.copy(p); s.b.rotation.set(s.r0.x + rx, s.r0.y, s.r0.z + rz);
  }
}

// ------------------------------------------------------------ S4 sunny window sill
const win = new THREE.Scene();
win.environment = K.envTex; win.environmentIntensity = 0.45;
K.backdrop(win, [[0, '#0e1a14'], [1, '#0e1a14']]);
const sky = new THREE.Mesh(new THREE.PlaneGeometry(26, 16), new THREE.MeshBasicMaterial({ map: K.vGradient([[0, '#5f9fe0'], [0.6, '#bcd9f0'], [1, '#f3dcb0']]), toneMapped: false }));
sky.position.set(0, 3, -7); win.add(sky);
const sun = K.iconSprite((g, w) => {
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(0.18, 'rgba(255,244,200,1)'); gr.addColorStop(0.35, 'rgba(255,215,140,0.45)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, w);
}, 2.6);
sun.material.depthTest = true; sun.renderOrder = 0; win.add(sun);
const WX = 0.85, WY0 = 1.05, WY1 = 2.95, WZ = -0.5;
{
  const wallM = K.std(0x203a2c, { roughness: 0.9 });
  const box = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.22), wallM); m.position.set(x, y, WZ - 0.11); m.receiveShadow = m.castShadow = true; win.add(m); };
  box(4, 7, -WX - 2, 3); box(4, 7, WX + 2, 3); box(2 * WX, WY0, 0, WY0 / 2); box(2 * WX, 3, 0, WY1 + 1.5);
  const frameM = K.phys(0xefe9df, { roughness: 0.4, clearcoat: 0.3 });
  const fr = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), frameM); m.position.set(x, y, WZ - 0.1); m.castShadow = true; win.add(m); };
  fr(0.07, WY1 - WY0, -WX + 0.035, (WY0 + WY1) / 2); fr(0.07, WY1 - WY0, WX - 0.035, (WY0 + WY1) / 2); fr(0.05, WY1 - WY0, 0, (WY0 + WY1) / 2);
  fr(2 * WX, 0.07, 0, WY1 - 0.035); fr(2 * WX, 0.07, 0, WY0 + 0.035); fr(2 * WX, 0.04, 0, 2.2);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(2 * WX, WY1 - WY0), K.phys(0xcfe6ff, { transparent: true, opacity: 0.08, roughness: 0, depthWrite: false }));
  glass.position.set(0, (WY0 + WY1) / 2, WZ - 0.12); win.add(glass);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.07, 0.5), K.phys(0xefe9df, { roughness: 0.35, clearcoat: 0.5 }));
  sill.position.set(0, WY0 - 0.035, WZ + 0.18); sill.receiveShadow = sill.castShadow = true; win.add(sill);
  // a little plant pot for scale
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.2, 32), K.phys(0xc9a45c, { roughness: 0.5 })); pot.position.set(-0.6, WY0 + 0.1, WZ + 0.12); win.add(pot);
  for (let i = 0; i < 7; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 10), K.std(0x3f8a4f, { roughness: 0.6 }));
    leaf.scale.set(0.5, 1.4, 0.3); leaf.position.set(-0.6 + Math.cos(i) * 0.06, WY0 + 0.28 + (i % 3) * 0.05, WZ + 0.12 + Math.sin(i) * 0.05); leaf.rotation.z = (i - 3) * 0.3; win.add(leaf);
  }
  K.shadowAll(pot);
}
const winHemi = new THREE.HemisphereLight(0xfff6e8, 0x1a2a1e, 0.55); win.add(winHemi);
const sunLight = new THREE.DirectionalLight(0xfff0d0, 3.5); sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048); sunLight.shadow.camera.left = -2; sunLight.shadow.camera.right = 2; sunLight.shadow.camera.top = 2; sunLight.shadow.camera.bottom = -2;
sunLight.shadow.bias = -0.0005; sunLight.target.position.set(0, 1, 0); win.add(sunLight, sunLight.target);
const brSun = K.makeBracelet({ kinds: ['amethyst'], n: 16, R: 0.27, seed: 9 }); K.shadowAll(brSun); win.add(brSun);
brSun.position.set(0.12, WY0 + Math.PI * 0.27 / 16 * 0.96, WZ + 0.2); brSun.rotation.y = 0.4;
const fadeBeads = brSun.userData.beads.filter((b) => b.material.map).map((b) => ({ m: b.material, e0: b.material.emissive.clone() }));
const PALE = new THREE.Color(0.97, 0.95, 0.99), PALE_E = new THREE.Color(0x6a6474);
const dayCache = {};
function daySprite(n) { return dayCache[n] ??= (() => { const s = K.labelSprite(n + ' КҮН', { size: 0.24 }); win.add(s); return s; })(); }
const monthLbl = K.labelSprite('1 АЙ', { size: 0.3, color: '#F2C14E' }); win.add(monthLbl);

// ------------------------------------------------------------ studio: S3 turquoise, S5 rule, S6 no-list, S7 pouch
const studio = K.makeStudio();
const podC = K.makePodium(0.62, 0.42); studio.add(podC);
const tq = K.makeBead('turquoise', 0.55, 7), tqG = K.makeBead('turquoise_green', 0.552, 7);
tqG.material.transparent = true; tqG.material.depthWrite = false; tqG.rotation.copy(tq.rotation);
studio.add(tq, tqG);
const lens = K.iconSprite((g, w) => {
  const R = rng(8), c = w / 2;
  g.save(); g.beginPath(); g.arc(c, c, c - 14, 0, 7); g.clip();
  g.fillStyle = '#2fb3a8'; g.fillRect(0, 0, w, w);
  for (let i = 0; i < 160; i++) {
    const x = R() * w, y = R() * w, r = 2 + Math.pow(R(), 2) * 13;
    g.fillStyle = 'rgba(12,40,36,0.85)'; g.beginPath(); g.ellipse(x, y, r, r * (0.6 + R() * 0.5), R() * 3, 0, 7); g.fill();
    g.strokeStyle = 'rgba(160,240,225,0.5)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x - 1, y - 1, r, r * 0.7, 0, 3.4, 5.6); g.stroke();
  }
  g.restore();
  g.strokeStyle = '#C9A45C'; g.lineWidth = 12; g.beginPath(); g.arc(c, c, c - 14, 0, 7); g.stroke();
}, 0.62);
const lensLbl = K.labelSprite('ТЕШИКЧЕЛЕР', { size: 0.15 });
studio.add(lens, lensLbl);
const DROPS = [['sweat', 'ТЕР', 0xd9f2ff, -0.3], ['cream', 'КРЕМ', 0xfaf6ee, -0.08], ['perfume', 'АТЫР', 0xf4c98a, 0.12]].map(([m, txt, col, x], i) => {
  const d = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 16), K.phys(col, { roughness: 0.05, clearcoat: 1, transparent: true, opacity: m === 'cream' ? 1 : 0.8 }));
  d.scale.set(1, 1.35, 1); studio.add(d);
  const l = K.labelSprite(txt, { size: 0.15 }); studio.add(l);
  return { m, d, l, x, line: 4, i };
});
// s5: perfume + cream jar first, bracelet second
const podL = K.makePodium(0.42, 0.4), podR = K.makePodium(0.42, 0.4);
podL.position.set(-0.45, 0, 0); podR.position.set(0.45, 0, 0); studio.add(podL, podR);
const bottle = new THREE.Group(); studio.add(bottle);
{
  const body = new THREE.Mesh(new K.RoundedBoxGeometry(0.36, 0.44, 0.2, 4, 0.06), K.phys(0xf6dccb, { roughness: 0.03, clearcoat: 1, transparent: true, opacity: 0.55, depthWrite: false }));
  body.position.y = 0.22; bottle.add(body);
  const juice = new THREE.Mesh(new K.RoundedBoxGeometry(0.3, 0.3, 0.14, 4, 0.04), K.phys(0xe9a95b, { roughness: 0.1, transmission: 0, emissive: new THREE.Color(0x553010) }));
  juice.position.y = 0.17; bottle.add(juice);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 24), K.goldMat()); neck.position.y = 0.47; bottle.add(neck);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.14, 32), K.goldMat()); cap.position.y = 0.57; bottle.add(cap);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 10), K.goldMat()); nozzle.rotation.z = Math.PI / 2; nozzle.position.set(0.09, 0.57, 0); bottle.add(nozzle);
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.13, 40), K.phys(0xefe9df, { roughness: 0.3, clearcoat: 0.6 })); jar.position.set(-0.24, 0.065, 0.16); bottle.add(jar);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.05, 40), K.goldMat()); lid.position.set(-0.24, 0.155, 0.16); bottle.add(lid);
  K.shadowAll(bottle);
}
bottle.position.set(-0.5, 0.4, 0);
const NM = 60, mist = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 6, 4), K.basic(0xfff1d8, { transparent: true, opacity: 0.6 }), NM);
const mData = []; { const R = rng(61); for (let i = 0; i < NM; i++) mData.push({ d: R() * 0.6, a: (R() - 0.5) * 0.5, b: (R() - 0.5) * 0.5, sp: 0.8 + R() * 0.8 }); }
studio.add(mist);
const brRule = K.makeBracelet({ kinds: ['amethyst', 'quartz'], n: 15, R: 0.27, seed: 12 }); K.shadowAll(brRule); studio.add(brRule);
function badge(n) {
  return K.iconSprite((g, w) => {
    g.fillStyle = '#C9A45C'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 10, 0, 7); g.fill();
    g.strokeStyle = '#16211A'; g.lineWidth = 8; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 24, 0, 7); g.stroke();
    g.fillStyle = '#16211A'; g.font = '800 150px Montserrat'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, w / 2, w / 2 + 8);
  }, 0.3);
}
const b1 = badge('1'), b2 = badge('2');
const arrow = K.iconSprite((g, w) => {
  g.strokeStyle = '#F2C14E'; g.fillStyle = '#F2C14E'; g.lineWidth = 18; g.lineCap = 'round';
  g.beginPath(); g.moveTo(30, w / 2); g.lineTo(w - 70, w / 2); g.stroke();
  g.beginPath(); g.moveTo(w - 20, w / 2); g.lineTo(w - 90, w / 2 - 50); g.lineTo(w - 90, w / 2 + 50); g.closePath(); g.fill();
}, 0.36);
const lblFirst = K.labelSprite('АТЫР · КРЕМ', { size: 0.13 }), lblThen = K.labelSprite('БИЛЕРИК', { size: 0.13 });
studio.add(b1, b2, arrow, lblFirst, lblThen);
// s6: three "no" cards
function card(draw) {
  return K.iconSprite((g, w) => {
    g.fillStyle = '#EFE9DF'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 8, 0, 7); g.fill();
    g.strokeStyle = '#C9A45C'; g.lineWidth = 9; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 14, 0, 7); g.stroke();
    g.strokeStyle = '#16211A'; g.fillStyle = '#16211A'; g.lineWidth = 12; g.lineCap = 'round'; g.lineJoin = 'round';
    draw(g, w);
  }, 0.52);
}
const cards = [
  card((g) => {   // shower
    g.beginPath(); g.moveTo(70, 200); g.lineTo(70, 80); g.quadraticCurveTo(70, 55, 100, 55); g.lineTo(140, 55); g.lineTo(140, 75); g.stroke();
    g.beginPath(); g.moveTo(105, 92); g.lineTo(175, 92); g.lineTo(165, 75); g.lineTo(115, 75); g.closePath(); g.fill();
    g.lineWidth = 7; for (const [x, y] of [[115, 112], [140, 112], [165, 112], [125, 140], [150, 140], [175, 140], [135, 168], [160, 168]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4, y + 14); g.stroke(); }
  }),
  card((g) => {   // pool: ladder + waves
    for (const x of [100, 150]) { g.beginPath(); g.moveTo(x, 160); g.lineTo(x, 80); g.quadraticCurveTo(x, 58, x + 22, 58); g.stroke(); }
    g.beginPath(); g.moveTo(100, 100); g.lineTo(150, 100); g.moveTo(100, 132); g.lineTo(150, 132); g.stroke();
    for (const y of [170, 198]) { g.beginPath(); for (let x = 55; x <= 200; x += 5) g.lineTo(x, y + 8 * Math.sin(x / 12)); g.stroke(); }
  }),
  card((g) => {   // dumbbell
    g.lineWidth = 14; g.beginPath(); g.moveTo(80, 128); g.lineTo(176, 128); g.stroke();
    for (const [x, h] of [[62, 70], [88, 96], [194, 70], [168, 96]]) { g.beginPath(); g.roundRect(x - 11, 128 - h / 2, 22, h, 6); g.fill(); }
  }),
];
const crosses = cards.map(() => K.iconSprite(K.ICON.cross, 0.4));
studio.add(...cards, ...crosses);
const brNo = K.makeBracelet({ kinds: ['tiger', 'obsidian'], n: 15, R: 0.27, seed: 14 }); K.shadowAll(brNo); studio.add(brNo);
const okNo = K.iconSprite(K.ICON.check, 0.3); studio.add(okNo);
// s7: rings apart, bracelet into a velvet pouch
const podBig = K.makePodium(1.05, 0.35); studio.add(podBig);
const pouch = new THREE.Group(); studio.add(pouch);
const pouchNeck = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 12, 48), K.goldMat());
{
  const prof = [[0, 0], [0.22, 0.01], [0.36, 0.08], [0.42, 0.22], [0.4, 0.38], [0.31, 0.5], [0.22, 0.56], [0.2, 0.6], [0.26, 0.68], [0.3, 0.74]].map(([x, y]) => new THREE.Vector2(x, y));
  const velvet = K.phys(0x1f4a35, { roughness: 0.95, sheen: 1, sheenColor: new THREE.Color(0x6fc29a), sheenRoughness: 0.5, side: THREE.DoubleSide });
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), velvet); pouch.add(body);
  const inner = new THREE.Mesh(new THREE.CircleGeometry(0.22, 40), K.std(0x0a1510, { roughness: 1 })); inner.rotation.x = -Math.PI / 2; inner.position.y = 0.5; pouch.add(inner);
  pouchNeck.rotation.x = Math.PI / 2; pouchNeck.position.y = 0.58; pouch.add(pouchNeck);
  for (const s of [-1, 1]) {
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.28, 8), K.goldMat()); str.position.set(s * 0.17, 0.48, 0.2); str.rotation.z = s * 0.35; pouch.add(str);
    const tas = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), K.goldMat()); tas.position.set(s * 0.22, 0.35, 0.22); pouch.add(tas);
  }
  K.shadowAll(pouch);
}
pouch.position.set(0.42, 0.35, -0.05); pouch.scale.setScalar(0.72);
function makeRing(gem, seed) {
  const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 16, 64), K.goldMat()); band.position.y = 0.11; g.add(band);
  const st = K.makeBead(gem, 0.045, seed); st.position.y = 0.245; g.add(st);
  K.shadowAll(g); return g;
}
const rings = [makeRing('quartz', 3), makeRing('lapis', 4)]; studio.add(...rings);
const brStore = K.makeBracelet({ kinds: ['rose', 'moonstone'], n: 13, R: 0.15, seed: 16 }); K.shadowAll(brStore); studio.add(brStore);
const scratch = K.iconSprite((g, w) => {
  g.strokeStyle = '#ff6b5a'; g.lineWidth = 10; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(40, 170); g.lineTo(90, 110); g.lineTo(120, 150); g.lineTo(170, 80); g.lineTo(215, 120); g.stroke();
}, 0.34);
const lblApart = K.labelSprite('ӨЗҮНЧӨ', { size: 0.13 }), lblPouch = K.labelSprite('БАШТЫКЧА', { size: 0.13 });
const okStore = K.iconSprite(K.ICON.check, 0.3);
studio.add(scratch, lblApart, lblPouch, okStore);
const sparkle = K.makeDust({ n: 60, color: 0xf2d28a, size: 0.011, box: [3.5, 2.4, 2.0], center: [0, 1.3, 0.2] }); studio.add(sparkle);

const ALL = [podC, tq, tqG, lens, lensLbl, ...DROPS.flatMap((d) => [d.d, d.l]), podL, podR, bottle, mist, brRule, b1, b2, arrow, lblFirst, lblThen,
  ...cards, ...crosses, brNo, okNo, podBig, pouch, ...rings, brStore, scratch, lblApart, lblPouch, okStore, sparkle];
function only(objs) { for (const o of ALL) o.visible = objs.includes(o); }

// ------------------------------------------------------------ timeline
function renderAt(t) {
  if (t < T.s3) return bathScene(t);
  if (t < T.s4) return s3(t);
  if (t < T.s5) return s4(t);
  if (t < T.s6) return s5(t);
  if (t < T.s7) return s6(t);
  return s7(t);
}

function bathScene(t) {
  updateWater(t);
  const snapT = mark('snap', 2, 2.8);
  const dry = smooth((t - lineAt(2, 1.0)) / 2.0);
  cordMat.color.copy(cordC0).lerp(cordC1, dry);
  updateSteam(t, smooth((t - T.s2 + 0.3) / 1.0));
  // foam grows during "Самын менен…", bursts at the snap
  for (let i = 0; i < NF; i++) {
    const d = fData[i], g = easeBack((t - lineAt(2, 0.1) - d.d) / 0.5) * (1 - smooth((t - snapT) / 0.15));
    M4.compose(P.set(Math.cos(d.a) * d.r, d.y + 0.02, Math.sin(d.a) * d.r), Q.identity(), S1.setScalar(Math.max(0.0001, d.s * g)));
    foam.setMatrixAt(i, M4);
  }
  foam.instanceMatrix.needsUpdate = true;
  // tension shiver, then snap
  const pre = clamp((t - snapT + 0.7) / 0.7);
  if (t < snapT) {
    simBeads(0);
    brBath.rotation.y = 0.3 + 0.012 * pre * Math.sin(t * 70);
    brBath.userData.cord.visible = true; brokenCord.visible = false;
  } else {
    brBath.rotation.y = 0.3;
    simBeads(t - snapT);
    brBath.userData.cord.visible = false; brokenCord.visible = true;
    brokenCord.position.copy(brBath.position).setY(0); brokenCord.rotation.y = 0.3;
  }
  xIcon.position.set(0, 0.22, 0.1); K.popSprite(xIcon, t, mark('x1', 1, 3.6), T.s2 - 0.05);
  if (t < T.s2) {
    const k = easeInOut(t / T.s2);
    K.look(lerp(1.0, 0.55, k), lerp(0.95, 0.8, k), lerp(2.3, 1.75, k), 0, lerp(0.05, -0.08, k), 0.1, 42);
  } else {
    const k = smooth((t - T.s2) / (snapT - T.s2)), k2 = easeInOut((t - snapT - 0.05) / 1.6);
    const px = lerp(0.55, 0.15, k) * (1 - k2) + 0.1 * k2, py = lerp(0.7, 0.6, k) + 1.5 * k2, pz = lerp(1.5, 1.15, k) + 0.6 * k2;
    K.look(px, py, pz, 0, lerp(-0.1, -0.35, k2), lerp(0.1, 0.25, k2), 42);
  }
  K.draw(bath, { strength: 0.25, threshold: 0.88 });
}

function s3(t) {
  only([podC, tq, tqG, lens, lensLbl, ...DROPS.flatMap((d) => [d.d, d.l]), sparkle]);
  podC.position.set(0, 0, 0);
  const Y = 0.42 + 0.55;
  tq.position.set(0, Y, 0); tqG.position.set(0, Y, 0);
  tq.rotation.y = 0.5 + t * 0.15; tqG.rotation.y = tq.rotation.y;
  const green = smooth((t - mark('green', 4, 4.0)) / 1.3);
  tqG.material.opacity = green; tqG.visible = green > 0.001;
  // magnifier with pores
  lens.position.set(0.4, 2.3, 0.3); K.popSprite(lens, t, mark('pores', 3, 0.9));
  lensLbl.position.set(0.4, 1.93, 0.3); K.popSprite(lensLbl, t, mark('pores', 3, 0.9) + 0.15);
  // drops fall and soak in
  for (const D of DROPS) {
    const hit = mark(D.m, 4, 0.5 + D.i * 0.7);
    const top = Y + Math.sqrt(0.55 * 0.55 - D.x * D.x) + 0.03;
    const f = clamp((t - hit + 0.4) / 0.4), soak = clamp((t - hit) / 0.45);
    D.d.visible = t > hit - 0.4 && soak < 1;
    D.d.position.set(D.x, lerp(2.6, top, f * f), 0.15);
    D.d.scale.set(1 + soak * 0.6, 1.35 * (1 - soak) + 0.05, 1 + soak * 0.6).multiplyScalar(1 - soak * 0.5);
    D.l.position.set(-0.5, 2.45 - D.i * 0.22, 0.3); K.popSprite(D.l, t, hit - 0.15);
  }
  sparkle.visible = true; sparkle.userData.update(t, 0.6);
  const k = smooth((t - T.s3) / (T.s4 - T.s3));
  K.orbit(lerp(-0.2, 0.15, k), lerp(4.5, 4.2, k), lerp(1.75, 1.7, k), 0, 1.45, 0, 40);
  K.draw(studio, { strength: 0.28, threshold: 0.88 });
}

function s4(t) {
  // time-lapse: from "Терезеде бир ай" the sun races across the window for a month
  const t0 = mark('month', 5, 1.6), t1 = mark('fade', 5, 4.6) + 0.6;
  const lapse = clamp((t - t0) / (t1 - t0));
  const days = 30 * lapse;
  const ph = (t < t0 ? 0.32 + (t - T.s4) * 0.02 : 0.38 + days) % 1;      // 0..1 within a day (0.5 = noon)
  const dayK = clamp(Math.sin(ph * Math.PI) * 1.4);
  const ang = lerp(-1.25, 1.25, ph);
  sun.position.set(Math.sin(ang) * 3.2, 1.4 + Math.cos(ang) * 2.6 - (1 - dayK) * 1.5, -5.6);
  sun.material.opacity = dayK;
  sky.material.color.setRGB(lerp(0.12, 1, dayK), lerp(0.14, 1, dayK), lerp(0.25, 1, dayK));
  sunLight.position.set(-sun.position.x * 0.6, sun.position.y * 0.8 + 1, -5);
  sunLight.intensity = 3.8 * dayK; winHemi.intensity = lerp(0.18, 0.6, dayK);
  // the amethyst pales
  const pale = smooth(lapse);
  for (const f of fadeBeads) { f.m.color.setRGB(1, 1, 1).lerp(PALE, pale); f.m.emissive.copy(f.e0).lerp(PALE_E, pale); }
  brSun.rotation.y = 0.4;
  // day counter
  for (const k in dayCache) dayCache[k].visible = false;
  if (t > t0 - 0.1 && lapse < 1) { const s = daySprite(Math.max(1, Math.ceil(days))); s.visible = true; s.position.set(0.12, 1.75, -0.1); s.scale.set(...s.userData.base, 1); }
  monthLbl.position.set(0.12, 1.75, -0.1); K.popSprite(monthLbl, t, t1);
  const k = smooth((t - T.s4) / (T.s5 - T.s4));
  K.look(lerp(0.5, 0.1, k), lerp(1.75, 1.6, k), lerp(3.1, 2.3, k), 0.08, lerp(1.25, 1.12, k), WZ + 0.15, 42);
  K.draw(win, { strength: 0.25, threshold: 0.92, radius: 0.5 });
}

function s5(t) {
  only([podL, podR, bottle, mist, brRule, b1, b2, arrow, lblFirst, lblThen, sparkle]);
  const tf = mark('first', 6, 2.4), tt = mark('then', 6, 4.0);
  bottle.position.set(-0.42, 0.4, 0); bottle.rotation.y = 0.35 + 0.1 * Math.sin(t * 0.8);
  brRule.position.set(0.45, 0.4 + 0.06 + 0.25 * easeBack((t - tt) / 0.5) * (1 - smooth((t - tt - 0.6) / 0.5)), 0);
  brRule.rotation.set(0.15 + 0.5 * smooth((t - tt) / 0.6), t * 0.4, 0);
  // perfume mist
  for (let i = 0; i < NM; i++) {
    const d = mData[i], age = t - tf - d.d;
    const on = age > 0 && age < 0.9;
    const L_ = age * d.sp;
    P.set(-0.42 + 0.11 + L_ * 0.9, 0.4 + 0.57 + L_ * (0.25 + d.a), L_ * d.b);
    const s = on ? 1 + age * 2 : 0;
    M4.compose(P, Q.identity(), S1.setScalar(s * (1 - age / 0.9))); mist.setMatrixAt(i, M4);
  }
  mist.instanceMatrix.needsUpdate = true;
  b1.position.set(-0.45, 1.38, 0.1); K.popSprite(b1, t, tf);
  lblFirst.position.set(-0.45, 1.15, 0.1); K.popSprite(lblFirst, t, tf + 0.15);
  arrow.position.set(0, 0.95, 0.2); K.popSprite(arrow, t, tt - 0.2);
  b2.position.set(0.45, 1.38, 0.1); K.popSprite(b2, t, tt);
  lblThen.position.set(0.45, 1.15, 0.1); K.popSprite(lblThen, t, tt + 0.15);
  sparkle.userData.update(t, 0.6);
  const k = smooth((t - T.s5) / (T.s6 - T.s5));
  K.look(lerp(-0.25, 0.25, k), lerp(1.6, 1.5, k), lerp(4.4, 4.0, k), 0, 0.95, 0, 42);
  K.draw(studio, { strength: 0.28, threshold: 0.88 });
}

function s6(t) {
  only([...cards, ...crosses, podC, brNo, okNo, sparkle]);
  const words = [mark('shower', 7, 0), mark('pool', 7, 0.8), mark('sport', 7, 1.9)];
  cards.forEach((c, i) => {
    const x = (i - 1) * 0.62;
    c.position.set(x, 1.95, 0); K.popSprite(c, t, T.s6 + 0.05 + i * 0.1);
    crosses[i].position.set(x, 1.95, 0.05); K.popSprite(crosses[i], t, words[i] + 0.05);
  });
  podC.position.set(0, 0, 0);
  const off = mark('off', 7, 3.5);
  const lift = easeInOut((t - off) / 0.8);
  brNo.position.set(0, 0.42 + 0.06 + lift * 0.45, 0); brNo.rotation.set(lift * 1.2, t * 0.5, 0);
  okNo.position.set(0.42, 1.2, 0.2); K.popSprite(okNo, t, off + 0.5);
  sparkle.userData.update(t, 0.6);
  const k = smooth((t - T.s6) / (T.s7 - T.s6));
  K.look(lerp(0.2, -0.15, k), lerp(1.5, 1.4, k), lerp(4.0, 3.7, k), 0, 1.2, 0, 42);
  K.draw(studio, { strength: 0.28, threshold: 0.88 });
}

function s7(t) {
  only([podBig, pouch, ...rings, brStore, scratch, lblApart, lblPouch, okStore, sparkle]);
  podBig.position.set(0, 0, 0);
  const Y = 0.35;
  const tr = mark('rings', 8, 0), tp = mark('pouch', 8, 1.6), ts = mark('scratch', 8, 4.1);
  // at first the ring leans on the bracelet and scratches it
  const apart = easeInOut((t - tr - 0.1) / 0.8);
  rings[0].position.set(lerp(-0.17, -0.38, apart), Y, lerp(0.3, 0.12, apart)); rings[0].rotation.y = 0.5;
  rings[1].position.set(lerp(-0.36, -0.52, apart), Y, lerp(0.0, -0.2, apart)); rings[1].rotation.y = -0.4;
  scratch.position.set(-0.12, Y + 0.38, 0.35); scratch.visible = false;
  lblApart.position.set(-0.42, Y + 0.55, 0.1); K.popSprite(lblApart, t, tr + 0.5);
  // bracelet hops into the pouch
  const k = easeInOut((t - tp) / 0.9);
  const p0 = new THREE.Vector3(0.0, Y + 0.035, 0.25), p1 = new THREE.Vector3(pouch.position.x, Y + 0.32, pouch.position.z);
  brStore.position.lerpVectors(p0, p1, k); brStore.position.y += Math.sin(k * Math.PI) * 0.7;
  brStore.rotation.set(k * 0.3, t * 0.4, 0);
  brStore.visible = k < 0.98;
  const tight = smooth((t - tp - 0.9) / 0.5);
  pouchNeck.scale.setScalar(lerp(1, 0.75, tight));
  lblPouch.position.set(pouch.position.x, Y + 0.8, 0.1); K.popSprite(lblPouch, t, tp + 0.2);
  okStore.position.set(pouch.position.x + 0.05, Y + 1.05, 0.2); K.popSprite(okStore, t, ts);
  sparkle.userData.update(t, 0.8);
  const kc = smooth((t - T.s7) / (T.s8 - T.s7));
  K.look(lerp(-0.2, 0.2, kc), lerp(1.7, 1.6, kc), lerp(3.8, 3.5, kc), 0, 0.85, 0, 42);
  K.draw(studio, { strength: 0.28, threshold: 0.88 });
}

window.renderAt = renderAt;
window.READY = true;
