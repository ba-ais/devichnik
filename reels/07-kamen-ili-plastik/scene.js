// "Камень или пластик?" for Melek Tash: three home checks of a natural-stone bracelet.
// s1 two look-alike bracelets, s2 thermal camera at the cheek, s3 balance scale, s4 glass is cold too,
// s5 flashlight through the beads (bubbles vs veins), s6 every bead is unique; s7+ real footage (post.py).
import * as K from '/engine/lib3d.js';
const { THREE, T, clamp, lerp, smooth, easeOut, easeInOut, easeBack, lineAt, lineEnd, rng } = K;
// labels and timing marks can come from reel.json (other languages); Russian defaults
const L = T.labels || {};
const MK = T.marks || {};
const mark = (name, line, off) => MK[name] ?? lineAt(line, off);

// ------------------------------------------------------------ S1/S3/S6 brand studio
const studio = K.makeStudio();
const podL = K.makePodium(0.46, 0.42), podR = K.makePodium(0.46, 0.42);
podL.position.set(-0.36, 0, 0.42); podR.position.set(0.36, 0, -0.42); studio.add(podL, podR);
const brStone = K.makeBracelet({ kinds: ['amethyst'], n: 15, R: 0.3, seed: 3 });
const brPlastic = K.makeBracelet({ kinds: ['plastic'], n: 15, R: 0.3, seed: 4 });
K.shadowAll(brStone); K.shadowAll(brPlastic);
studio.add(brStone, brPlastic);
const qL = K.iconSprite(K.ICON.question, 0.42), qR = K.iconSprite(K.ICON.question, 0.42);
studio.add(qL, qR);

// balance scale (s3)
const scale = new THREE.Group(); studio.add(scale);
const brass = () => K.phys(0xc9a45c, { metalness: 1, roughness: 0.3, clearcoat: 0.4 });
const beam = new THREE.Group();
const pans = [];
{
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.12, 64), K.phys(0x1b2a20, { roughness: 0.4, clearcoat: 0.6 }));
  base.position.y = 0.06; scale.add(base);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.018, 10, 80), brass()); ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; scale.add(ring);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.9, 24), brass()); pole.position.y = 1.07; scale.add(pole);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 24, 16), brass()); knob.position.y = 2.07; scale.add(knob);
  beam.position.y = 1.95; scale.add(beam);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 16), brass()); bar.rotation.z = Math.PI / 2; beam.add(bar);
  const needle = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.32, 12), brass()); needle.position.y = 0.2; beam.add(needle);
  for (const side of [-1, 1]) {
    const hang = new THREE.Group(); hang.position.x = side * 0.85; beam.add(hang);
    const pan = new THREE.Group(); hang.add(pan);
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * Math.PI * 2;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.86, 6), brass());
      rod.position.set(Math.cos(a) * 0.17, -0.43, Math.sin(a) * 0.17); rod.rotation.set(Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2); pan.add(rod);
    }
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.34, 48, 16, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38), brass());
    dish.material.side = THREE.DoubleSide; dish.position.y = -0.55; pan.add(dish);
    pans.push({ hang, pan });
  }
}
K.shadowAll(scale);
scale.position.set(0, 0, -0.2);
const ballStone = K.makeBead('amethyst', 0.17, 11), ballPlastic = K.makeBead('plastic', 0.17, 12);
studio.add(ballStone, ballPlastic);
const lblStone = K.labelSprite(L.stone ?? 'КАМЕНЬ', { size: 0.26 }), lblPlastic = K.labelSprite(L.plastic ?? 'ПЛАСТИК', { size: 0.26, color: '#C9A8F0' });
const dStone = K.textSprite('2,65 г/см³', { size: 0.2, color: '#F2C14E' }), dPlastic = K.textSprite('1,18 г/см³', { size: 0.2 });
const x2 = K.textSprite('×2', { size: 0.6, color: '#F2C14E' });
studio.add(lblStone, lblPlastic, dStone, dPlastic, x2);

// s6: macro bead + fingerprint + row of unique bracelets
const hero = K.makeBead('amethyst', 0.55, 21); studio.add(hero);
const print = K.iconSprite((g, w) => {
  g.strokeStyle = 'rgba(242,193,78,0.95)'; g.lineWidth = 4; g.lineCap = 'round';
  const R = rng(5), cx = w / 2, cy = w / 2 + 6;
  for (let i = 0; i < 14; i++) {
    const r = 10 + i * 8;
    let drawing = true; g.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.04) {
      const core = i < 4 ? 0.55 : 1;   // inner loops are a tight core
      const rr = r * (1 + 0.05 * Math.sin(a * 4 + i)) ;
      const x = cx + Math.sin(a) * rr * 0.72, y = cy - Math.cos(a) * rr * (a > Math.PI * 0.75 && a < Math.PI * 1.25 ? core * 0.9 + 0.1 : 1);
      if (R() < 0.025) { drawing = !drawing; g.stroke(); g.beginPath(); }
      if (drawing) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.stroke();
  }
}, 1.05);
studio.add(print);
const ROW = ['amethyst', 'turquoise', 'lapis', 'tiger', 'rose'];
const row = ROW.map((k, i) => {
  const b = K.makeBracelet({ kinds: k === 'tiger' ? ['tiger', 'obsidian'] : [k], n: 15, R: 0.3, seed: 40 + i });
  K.shadowAll(b); studio.add(b); return b;
});
const podBig = K.makePodium(2.3, 0.35); studio.add(podBig);
const sparkle = K.makeDust({ n: 70, color: 0xf2d28a, size: 0.012, box: [4, 2.4, 2.5], center: [0, 1.3, 0.3] }); studio.add(sparkle);

// ------------------------------------------------------------ S2/S4 thermal camera
const thermal = new THREE.Scene();
K.backdrop(thermal, [[0, '#02031a'], [0.5, '#070b38'], [1, '#02031a']]);
thermal.add(new THREE.HemisphereLight(0xffffff, 0x444466, 1.2));
const tDir = new THREE.DirectionalLight(0xffffff, 1.4); tDir.position.set(1, 2, 4); thermal.add(tDir);
const PAL = [[0, '#0b0b55'], [0.22, '#1e3cff'], [0.4, '#00c8e0'], [0.55, '#2fe06a'], [0.7, '#ffe31a'], [0.84, '#ff7a12'], [0.94, '#ff2a1a'], [1, '#fff2e0']]
  .map(([k, c]) => [k, new THREE.Color(c)]);
function heat(k, out = new THREE.Color()) {
  k = clamp(k);
  for (let i = 1; i < PAL.length; i++) if (k <= PAL[i][0]) {
    const [a, ca] = PAL[i - 1], [b, cb] = PAL[i];
    return out.copy(ca).lerp(cb, (k - a) / (b - a));
  }
  return out.copy(PAL[PAL.length - 1][1]);
}
// grid floor
{
  const grid = new THREE.GridHelper(30, 60, 0x2a49ff, 0x16248a); grid.position.y = -1.6; thermal.add(grid);
}
// head + shoulders with a baked heat gradient (vertex colours: hottest where it faces the camera)
function heatMesh(geo, base, spread = 0.18) {
  const n = geo.attributes.normal, cols = [], c = new THREE.Color();
  for (let i = 0; i < n.count; i++) { heat(base + spread * n.getZ(i) - 0.06 * Math.max(0, n.getY(i)), c); cols.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
}
const head = new THREE.Group(); thermal.add(head);
{
  const skull = heatMesh(new THREE.SphereGeometry(0.62, 64, 48), 0.76); skull.scale.set(0.86, 1.08, 0.92); head.add(skull);
  for (const x of [-1, 1]) { const ear = heatMesh(new THREE.SphereGeometry(0.13, 24, 16), 0.62); ear.position.set(x * 0.53, 0, 0); ear.scale.set(0.5, 1, 0.8); head.add(ear); }
  const hair = heatMesh(new THREE.SphereGeometry(0.64, 64, 32, 0, Math.PI * 2, 0, Math.PI * 0.36), 0.62, 0.08); hair.scale.set(0.88, 1.1, 0.95); hair.rotation.x = -0.3; head.add(hair);
  const neck = heatMesh(new THREE.CylinderGeometry(0.25, 0.3, 0.6, 40), 0.7); neck.position.y = -0.8; head.add(neck);
  const shoulders = heatMesh(new THREE.CapsuleGeometry(0.42, 1.2, 12, 40), 0.66); shoulders.rotation.z = Math.PI / 2; shoulders.position.y = -1.25; shoulders.scale.set(1, 1, 0.6); head.add(shoulders);
}
// thermal bracelets: lambert beads coloured each frame by their temperature
function thermalBracelet(n = 14, R = 0.3) {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: 0x000000, emissive: 0x000000 });
  const geo = new THREE.SphereGeometry(1, 28, 20), r = Math.PI * R / n * 0.95;
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const b = new THREE.Mesh(geo, mat); b.scale.setScalar(r); b.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); g.add(b); }
  g.userData.mat = mat;
  g.userData.set = (k) => { heat(k, mat.emissive).multiplyScalar(0.8); heat(k, mat.color).multiplyScalar(0.45); };
  return g;
}
const tStone = thermalBracelet(), tPlastic = thermalBracelet(), tGlass = thermalBracelet();
thermal.add(tStone, tPlastic, tGlass);
const tlStone = K.labelSprite(L.stone ?? 'КАМЕНЬ', { size: 0.26 }), tlPlastic = K.labelSprite(L.plastic ?? 'ПЛАСТИК', { size: 0.26 }), tlGlass = K.labelSprite(L.glass ?? 'СТЕКЛО', { size: 0.26 });
const tq = K.iconSprite(K.ICON.question, 0.36);
const t3 = [L.stone ?? 'КАМЕНЬ', L.plastic ?? 'ПЛАСТИК', L.glass ?? 'СТЕКЛО'].map((x) => K.labelSprite(x, { size: 0.19 }));
thermal.add(...t3);
thermal.add(tlStone, tlPlastic, tlGlass, tq);
// HUD fixed to the camera: viewfinder corners, REC, colour scale
const hud = new THREE.Group(); K.camera.add(hud); thermal.add(K.camera);
{
  const corners = K.iconSprite((g, w) => {
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 5;
    const m = 8, L = 40;
    for (const [x, y, dx, dy] of [[m, m, 1, 1], [w - m, m, -1, 1], [m, w - m, 1, -1], [w - m, w - m, -1, -1]]) {
      g.beginPath(); g.moveTo(x, y + dy * L); g.lineTo(x, y); g.lineTo(x + dx * L, y); g.stroke();
    }
  }, 1);
  corners.scale.set(0.62 * K.W / K.H * 1.55, 1.55 * 0.62, 1); corners.position.set(0, 0.02, -1); hud.add(corners);
  const bar = K.iconSprite((g, w) => {
    const gr = g.createLinearGradient(0, w - 20, 0, 20);
    PAL.forEach(([k, c]) => gr.addColorStop(k, '#' + c.getHexString()));
    g.fillStyle = gr; g.fillRect(w / 2 - 18, 20, 36, w - 40);
    g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 3; g.strokeRect(w / 2 - 18, 20, 36, w - 40);
  }, 0.3);
  bar.position.set(0.3, 0.12, -1); hud.add(bar);
  const hot = K.textSprite(L.warm ?? 'ТЕПЛО', { size: 0.028, lw: 8 }), cold = K.textSprite(L.cold ?? 'ХОЛОДНО', { size: 0.028, lw: 8 });
  hot.position.set(0.3, 0.29, -1); cold.position.set(0.3, -0.05, -1); hud.add(hot, cold);
  const rec = K.textSprite(L.thermal ?? '● ТЕПЛОВИЗОР', { size: 0.03, color: '#ff4a3a', lw: 8 }); rec.position.set(-0.2, 0.42, -1); hud.add(rec);
  hud.userData.rec = rec;
}

// ------------------------------------------------------------ S5 flashlight in the dark
const dark = new THREE.Scene();
dark.environment = K.envTex; dark.environmentIntensity = 0.15;
K.backdrop(dark, [[0, '#010202'], [0.5, '#07100b'], [1, '#010202']]);
dark.add(new THREE.HemisphereLight(0x8aa0c0, 0x0a0a0a, 0.25));
const darkKey = new THREE.DirectionalLight(0xc8d4ff, 0.5); darkKey.position.set(-2, 4, 5); dark.add(darkKey);
const BIG = 0.62;
const glassBead = new THREE.Group(); dark.add(glassBead);
const glassMat = K.phys(0x8a4bd0, { roughness: 0.03, clearcoat: 1, transparent: true, opacity: 0.5, depthWrite: false, emissive: new THREE.Color(0x8a4bd0), emissiveIntensity: 0.05, side: THREE.DoubleSide });
{
  const s = new THREE.Mesh(new THREE.SphereGeometry(BIG, 64, 48), glassMat); s.renderOrder = 3; glassBead.add(s);
  const R = rng(9), bm = K.basic(0xffffff, { transparent: true, opacity: 0.0 });
  glassBead.userData.bub = bm;
  for (let i = 0; i < 26; i++) {
    const v = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(Math.cbrt(R()) * BIG * 0.8);
    const b = new THREE.Mesh(new THREE.TorusGeometry(0.025 + R() * 0.04, 0.008, 8, 24), bm);
    b.lookAt(0, 0, 10);
    b.position.copy(v); b.renderOrder = 4; glassBead.add(b);
  }
}
const stoneBead = new THREE.Mesh(new THREE.SphereGeometry(BIG, 64, 48), K.phys(0xffffff, {
  map: K.stoneTex('amethyst', 31), emissiveMap: K.stoneTex('amethyst', 31, true), emissive: new THREE.Color(0x000000),
  roughness: 0.1, clearcoat: 1, envMapIntensity: 1.2,
}));
dark.add(stoneBead);
const halo = K.iconSprite((g, w) => {
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,250,235,0.95)'); gr.addColorStop(0.25, 'rgba(255,235,200,0.5)'); gr.addColorStop(1, 'rgba(255,220,180,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, w);
}, 1.05);
halo.material.depthTest = true; halo.material.blending = THREE.AdditiveBlending; dark.add(halo);
const torch = new THREE.Group(); dark.add(torch);
{
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.8, 32), K.phys(0x1a1a1a, { roughness: 0.35, metalness: 0.6 }));
  body.rotation.x = Math.PI / 2; body.position.z = -0.4; torch.add(body);
  const headT = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.1, 0.22, 32), K.phys(0x222222, { roughness: 0.3, metalness: 0.7 }));
  headT.rotation.x = Math.PI / 2; headT.position.z = 0.08; torch.add(headT);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.018, 10, 40), K.goldMat()); rim.position.z = 0.19; torch.add(rim);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.14, 32), K.basic(0xffffff)); lens.position.z = 0.195; torch.add(lens);
  torch.userData.lens = lens;
  const beamM = new THREE.MeshBasicMaterial({ color: 0xfff4dc, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const beamC = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.75, 2.6, 48, 1, true), beamM);
  beamC.rotation.x = -Math.PI / 2; beamC.position.z = 0.2 + 1.3; torch.add(beamC);
  torch.userData.beam = beamM;
}
const torchLight = new THREE.PointLight(0xfff0d0, 0, 4, 1.5); dark.add(torchLight);
const lblBub = K.labelSprite(L.bubbles ?? 'ПУЗЫРЬКИ', { size: 0.2 }), lblVein = K.labelSprite(L.veins ?? 'ПРОЖИЛКИ', { size: 0.2, color: '#C9A8F0' });
const lblG2 = K.labelSprite(L.glass ?? 'СТЕКЛО', { size: 0.18 }), lblS2 = K.labelSprite(L.stone ?? 'КАМЕНЬ', { size: 0.18 });
dark.add(lblBub, lblVein, lblG2, lblS2);

// ------------------------------------------------------------ timeline
const V = new THREE.Vector3();
function renderAt(t) {
  for (const s of [qL, qR]) s.visible = false;
  if (t < T.s2) return s1(t);
  if (t < T.s3) return s2(t);
  if (t < T.s4) return s3(t);
  if (t < T.s5) return s4(t);
  if (t < T.s6) return s5(t);
  return s6(t);
}
function studioOnly(objs) {
  const all = [podL, podR, brStone, brPlastic, scale, ballStone, ballPlastic, lblStone, lblPlastic, dStone, dPlastic, x2, hero, print, podBig, sparkle, qL, qR, ...row];
  for (const o of all) o.visible = objs.includes(o);
}

function s1(t) {
  studioOnly([podL, podR, brStone, brPlastic, qL, qR]);
  for (const [b, p, sd] of [[brStone, podL, 0], [brPlastic, podR, 1]]) {
    b.position.set(p.position.x, 0.42 + 0.045 + 0.03 * Math.sin(t * 1.6 + sd), p.position.z);
    b.rotation.set(0.12 + 0.04 * Math.sin(t + sd), t * 0.35 + sd, 0);
  }
  const tq = mark('question', 1, 2.25);
  qL.position.set(-0.36, 1.05, 0.42); qR.position.set(0.36, 1.05, -0.42);
  K.popSprite(qL, t, tq); K.popSprite(qR, t, tq + 0.12);
  const k = easeInOut(t / T.s2);
  K.orbit(lerp(-0.15, 0.2, k), lerp(3.9, 4.4, k), lerp(2.0, 2.3, k), 0, 0.6, 0, 40);
  K.draw(studio, { strength: 0.25, threshold: 0.9 });
}

function thermalScene(t, mode) {
  hud.visible = true;
  hud.userData.rec.visible = Math.floor(t * 2) % 2 === 0;
  head.visible = mode === 'face';
  tGlass.visible = tlGlass.visible = mode === 'three';
  tq.visible = false;
  tq.visible = mode === 'three' && K.popSprite(tq, t, lineAt(5, 0.9));
  for (const l of t3) l.visible = false;
  if (mode === 'face') {
    // bracelets fly in and touch the cheeks, then the plastic one heats up
    const inK = easeOut((t - T.s2 - 0.15) / 0.8);
    tStone.position.set(lerp(-1.6, -0.62, inK), -0.08, 0.15); tStone.rotation.set(0.2, 0, Math.PI / 2 - 0.15);
    tPlastic.position.set(lerp(1.6, 0.62, inK), -0.08, 0.15); tPlastic.rotation.set(0.2, 0, Math.PI / 2 + 0.15);
    const warm = smooth((t - mark('warm', 3, 2.55)) / 1.0);
    tStone.userData.set(0.27 + 0.04 * smooth((t - lineAt(3)) / 3));
    tPlastic.userData.set(lerp(0.27, 0.86, warm));
    tlStone.position.set(-0.55, 0.62, 0.3); tlPlastic.position.set(0.55, 0.62, 0.3);
    K.popSprite(tlStone, t, lineAt(3, 0.05)); K.popSprite(tlPlastic, t, mark('warm', 3, 2.55) + 0.05);
    head.rotation.y = 0.1 * Math.sin(t * 0.7);
    const k = smooth((t - T.s2) / (T.s3 - T.s2));
    // push in on the stone side while it "stays cold", then swing to the plastic side
    const side = smooth((t - mark('warm', 3, 2.55) + 0.25) / 1.2);
    K.look(lerp(-0.45, 0.45, side), lerp(0.2, 0.05, k), lerp(6.0, 5.2, k), lerp(-0.2, 0.2, side), -0.25, 0, 42);
  } else {
    // three beads/bracelets in a row: stone cold, plastic warm, glass cold
    const xs = [-0.72, 0, 0.72];
    for (const [b, x, k0] of [[tStone, xs[0], 0.28], [tPlastic, xs[1], 0.84], [tGlass, xs[2], 0.27]]) {
      b.position.set(x, -0.1 + (x === 0 ? -0.15 : 0.1), 0); b.rotation.set(1.1, 0, t * 0.3 + x); b.userData.set(k0);
    }
    K.popObj(tGlass, t, T.s4 + 0.1, 1e9, 1);
    tlStone.visible = tlPlastic.visible = tlGlass.visible = false;
    t3.forEach((l, i) => { l.position.set(xs[i], i === 1 ? 0.22 : 0.48, 0.2); l.visible = true; l.scale.set(...l.userData.base, 1); });
    K.popSprite(t3[2], t, T.s4 + 0.25);
    tq.position.set(xs[2], 0.85, 0.2);
    const k = smooth((t - T.s4) / (T.s5 - T.s4));
    K.look(lerp(-0.25, 0.25, k), 0.6, lerp(5.6, 5.1, k), 0, 0.05, 0, 42);
  }
  K.draw(thermal, { strength: 0.35, threshold: 0.75, radius: 0.4 });
  hud.visible = false;
}
function s2(t) { thermalScene(t, 'face'); }
function s4(t) { thermalScene(t, 'three'); }

function s3(t) {
  studioOnly([scale, ballStone, ballPlastic, lblStone, lblPlastic, dStone, dPlastic, x2]);
  const t0 = T.s3;
  // the beam tips toward the heavier stone at "Камень в два раза тяжелее"
  const tip = easeBack((t - mark('heavy', 4, 1.9)) / 0.9) * 0.2;
  const settle = 0.015 * Math.sin((t - t0) * 7) * Math.exp(-(t - t0) * 1.5);
  beam.rotation.z = tip + settle;
  for (const p of pans) p.hang.rotation.z = -beam.rotation.z;
  // beads drop into the pans
  const panPos = (i) => { pans[i].pan.updateWorldMatrix(true, false); return V.set(0, -0.42, 0).applyMatrix4(pans[i].pan.matrixWorld).clone(); };
  for (const [ball, i, td] of [[ballStone, 0, 0.25], [ballPlastic, 1, 0.6]]) {
    const p = panPos(i);
    const k = clamp((t - t0 - td) / 0.45);
    ball.position.set(p.x, p.y + 0.08 + (1 - k * k) * 2.2, p.z);
    ball.rotation.y = t * 0.6;
    ball.visible = t > t0 + td - 0.05;
  }
  const pl = panPos(0), pr = panPos(1);
  lblStone.position.set(pl.x + 0.3, pl.y + 0.78, pl.z + 0.4); lblPlastic.position.set(pr.x - 0.3, pr.y + 0.78, pr.z + 0.4);
  K.popSprite(lblStone, t, t0 + 0.6); K.popSprite(lblPlastic, t, t0 + 0.9);
  dStone.position.set(pl.x + 0.3, pl.y + 0.56, pl.z + 0.4); dPlastic.position.set(pr.x - 0.3, pr.y + 0.56, pr.z + 0.4);
  K.popSprite(dStone, t, mark('heavy', 4, 1.9) + 0.1); K.popSprite(dPlastic, t, mark('heavy', 4, 1.9) + 0.3);
  x2.position.set(0, 2.75, 0.2); K.popSprite(x2, t, mark('heavy', 4, 1.9) + 0.4);
  const k = smooth((t - t0) / (T.s4 - t0));
  K.orbit(lerp(0.25, -0.2, k), lerp(6.0, 5.4, k), lerp(1.9, 1.8, k), 0, 1.35, -0.2, 42);
  K.draw(studio, { strength: 0.25, threshold: 0.9 });
}

function s5(t) {
  // beam on glass first (line 6-7), then slides to the stone (line 8)
  const xs = [-0.78, 0.78];
  glassBead.position.set(xs[0], 1.0, 0); stoneBead.position.set(xs[1], 1.0, 0);
  glassBead.rotation.y = t * 0.25; stoneBead.rotation.y = 0.6 + t * 0.2;
  const on = smooth((t - mark('torch', 6, 1.6)) / 0.15);                    // click
  const move = easeInOut((t - lineAt(8, -0.35)) / 0.7);              // glass -> stone
  const tx = lerp(xs[0], xs[1], move);
  torch.position.set(tx, 1.0, -1.25);
  torch.rotation.set(0, 0, 0);
  torch.userData.beam.opacity = 0.07 * on;
  torch.userData.lens.material.color.setScalar(lerp(0.25, 1, on));
  torchLight.position.set(tx, 1.0, -0.4); torchLight.intensity = 4 * on;
  const onGlass = on * (1 - move), onStone = on * move;
  glassMat.emissiveIntensity = 0.05 + 0.3 * onGlass;
  glassBead.userData.bub.opacity = 0.9 * onGlass;
  stoneBead.material.emissive.setScalar(0.9 * onStone);
  halo.position.set(tx, 1.0, -0.75); halo.material.opacity = 0.3 * on;
  lblG2.position.set(xs[0], 0.15, 0.3); lblS2.position.set(xs[1], 0.15, 0.3);
  K.popSprite(lblG2, t, T.s5 + 0.3); K.popSprite(lblS2, t, T.s5 + 0.45);
  lblBub.position.set(xs[0], 1.85, 0.3); K.popSprite(lblBub, t, lineAt(7, 0.5), lineAt(8, -0.2));
  lblVein.position.set(xs[1], 1.85, 0.3); K.popSprite(lblVein, t, lineAt(8, 1.2));
  // camera: wide -> close on glass -> close on stone
  const k1 = easeInOut((t - lineAt(7, -0.4)) / 0.8), k2 = easeInOut((t - lineAt(8, -0.2)) / 0.9);
  const cx = lerp(lerp(0, xs[0] * 0.9, k1), xs[1] * 0.9, k2);
  const cz = lerp(5.6, 3.6, Math.max(k1, k2) * (k1 > 0 ? 1 : 0));
  const drift = 0.12 * Math.sin(t * 0.6);
  K.look(cx + drift, 1.15 + 0.05 * Math.sin(t * 0.5), lerp(cz, cz - 0.25, smooth((t - T.s5) / (T.s6 - T.s5))), cx * 0.98, 1.0, 0, 42);
  K.draw(dark, { strength: 0.35, threshold: 0.72, radius: 0.45 });
}

function s6(t) {
  const split = mark('split', 9, 2.55);   // "Поэтому двух одинаковых…"
  if (t < split) {
    studioOnly([hero, print, sparkle]);
    hero.position.set(0, 1.05, 0); hero.rotation.set(0.3, t * 0.4, 0); hero.scale.setScalar(0.48);
    print.position.set(0.0, 2.05, 0.2);
    const pk = smooth((t - mark('print', 9, 0.9)) / 0.5);
    print.material.opacity = pk; print.visible = pk > 0;
    print.scale.set(...print.userData.base.map((v) => v * 0.62 * lerp(0.7, 1, easeBack(pk))), 1);
    sparkle.userData.update(t, 1);
    const k = smooth((t - T.s6) / (split - T.s6));
    K.orbit(lerp(-0.35, 0.15, k), lerp(4.0, 3.5, k), lerp(1.7, 1.55, k), 0, 1.45, 0, 40);
    K.draw(studio, { strength: 0.35, threshold: 0.8 });
    return;
  }
  studioOnly([sparkle, ...row]);
  row.forEach((b, i) => {
    b.position.set((i % 2 ? 0.22 : -0.22), 0.55 + i * 0.58, -0.3 + 0.05 * Math.sin(t + i));
    b.rotation.set(Math.PI / 2 - 0.35, 0, t * 0.25 + i * 1.3);
    b.rotation.order = 'XZY';
    b.rotation.set(1.15, t * 0.35 + i * 1.1, 0);
    K.popObj(b, t, split + 0.07 * i, 1e9, 1);
  });
  sparkle.userData.update(t, 1);
  const k = smooth((t - split) / (T.s7 - split));
  K.look(lerp(-0.3, 0.3, k), lerp(2.0, 1.8, k), lerp(4.6, 4.1, k), 0, 1.7, -0.3, 42);
  K.draw(studio, { strength: 0.3, threshold: 0.85 });
}

window.renderAt = renderAt;
window.READY = true;
