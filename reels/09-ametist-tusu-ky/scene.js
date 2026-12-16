// "Аметист эмне үчүн фиолет?" for Melek Tash: where the purple of amethyst comes from.
// s1 amethyst vs sand (same quartz), s2 volcano cutaway: hot water fills a cavity, crystals grow,
// s3 iron particles + natural radiation, s4 light through the crystal: yellow absorbed -> violet,
// s5 oven 450 °C turns it honey-yellow (citrine), s6 a geode opens, then the bracelet; s7+ footage (post.py).
import * as K from '/engine/lib3d.js';
const { THREE, T, clamp, lerp, smooth, easeOut, easeInOut, easeBack, lineAt, rng } = K;
const MK = T.marks || {};
const mark = (name, line, off = 0) => MK[name] ?? lineAt(line, off);

const CLEAR = new THREE.Color(0xe6eef6), AMETHYST = new THREE.Color(0x8a4fd0), HONEY = new THREE.Color(0xe39a2a), LILAC = new THREE.Color(0xc9b4ee);
const crystalMat = (c) => K.phys(c, { roughness: 0.06, clearcoat: 1, flatShading: true, transparent: true, opacity: 0.9, envMapIntensity: 1.6, emissive: new THREE.Color(c).multiplyScalar(0.12) });
function cluster(n, seed, mat, { spread = 0.5, h = [0.35, 0.7], r = [0.06, 0.11] } = {}) {
  const g = new THREE.Group(), R = rng(seed);
  for (let i = 0; i < n; i++) {
    const rr = lerp(r[0], r[1], R()), hh = lerp(h[0], h[1], R()) * (i === 0 ? 1.25 : 1);
    const m = new THREE.Mesh(K.crystalGeo(rr, hh, rr * 1.6), mat);
    const a = R() * 6.283, d = i === 0 ? 0 : Math.sqrt(R()) * spread * 0.3;
    m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
    m.rotation.set((R() - 0.5) * 0.9 * (i ? 1 : 0.3), R() * 6, (R() - 0.5) * 0.9 * (i ? 1 : 0.3));
    m.castShadow = true; g.add(m);
  }
  const base = new THREE.Mesh(K.displace(new THREE.SphereGeometry(spread * 0.42, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), 0.25, seed), K.std(0x6b5a4a, { roughness: 0.95 }));
  base.scale.y = 0.35; base.receiveShadow = base.castShadow = true; g.add(base);
  return g;
}

// ------------------------------------------------------------ studio: s1, s5, s6
const studio = K.makeStudio();
const podL = K.makePodium(0.48, 0.42), podR = K.makePodium(0.48, 0.42);
podL.position.set(-0.42, 0, 0.25); podR.position.set(0.42, 0, -0.25); studio.add(podL, podR);
const amMat = crystalMat(AMETHYST);
const am1 = cluster(9, 3, amMat, { spread: 0.7 }); studio.add(am1);
const sand = new THREE.Group(); studio.add(sand);
{
  const pile = new THREE.Mesh(K.displace(new THREE.ConeGeometry(0.4, 0.3, 64, 8), 0.06, 4), K.std(0xd9bf8c, { roughness: 1 }));
  pile.position.y = 0.15; pile.receiveShadow = pile.castShadow = true; sand.add(pile);
  const R = rng(5), grains = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.012, 0), K.phys(0xf2e6cc, { roughness: 0.3, clearcoat: 1 }), 220), M = new THREE.Matrix4();
  for (let i = 0; i < 220; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * 0.4, y = 0.3 * (1 - d / 0.4) + 0.005; M.makeRotationY(R() * 6).setPosition(Math.cos(a) * d, y, Math.sin(a) * d); grains.setMatrixAt(i, M); }
  sand.add(grains);
}
const lblAm = K.labelSprite('АМЕТИСТ', { size: 0.15, color: '#C9A8F0' }), lblSand = K.labelSprite('КУМ', { size: 0.15 });
const lblQ = K.labelSprite('= КВАРЦ', { size: 0.2, color: '#F2C14E' }), formula = K.textSprite('SiO₂', { size: 0.2, color: '#ffffff', lw: 10 });
const qIcon = K.iconSprite(K.ICON.question, 0.34);
studio.add(lblAm, lblSand, lblQ, formula, qIcon);
// s5 oven
const oven = new THREE.Group(); studio.add(oven);
const ovenLight = new THREE.PointLight(0xff8a3a, 0, 3, 1.5);
const coilMat = K.basic(0x401008);
{
  const body = K.phys(0x23262a, { roughness: 0.35, metalness: 0.6, clearcoat: 0.6 });
  const inner = K.std(0x2b1d16, { roughness: 0.8 });
  const W = 1.5, H = 1.15, D = 1.0, t = 0.08;
  const box = (w, h, d, x, y, z, m = body) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; oven.add(b); return b; };
  box(W, t, D, 0, H - t / 2, 0); box(W, t, D, 0, t / 2, 0); box(t, H, D, -W / 2 + t / 2, H / 2, 0); box(t, H, D, W / 2 - t / 2, H / 2, 0); box(W, H, t, 0, H / 2, -D / 2 + t / 2);
  box(W - 2 * t, 0.02, D - t, 0, t + 0.01, 0.02, inner); box(0.02, H - 2 * t, D - t, -W / 2 + t + 0.01, H / 2, 0.02, inner); box(0.02, H - 2 * t, D - t, W / 2 - t - 0.01, H / 2, 0.02, inner); box(W - 2 * t, H - 2 * t, 0.02, 0, H / 2, -D / 2 + t + 0.01, inner);
  const panel = box(W, 0.32, D, 0, H + 0.16, 0);
  for (const x of [-0.5, -0.32]) { const kn = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 32), K.goldMat()); kn.rotation.x = Math.PI / 2; kn.position.set(x, H + 0.16, D / 2 + 0.02); oven.add(kn); }
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.2), K.basic(0x0b0b0b)); disp.position.set(0.28, H + 0.16, D / 2 + 0.006); oven.add(disp);
  for (const y of [H - 0.16, 0.18]) for (let i = 0; i < 4; i++) {
    const c = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.012, 8, 6, Math.PI), coilMat); c.rotation.x = Math.PI / 2; c.scale.set(1, 0.15 + i * 0.22, 1); c.position.set(0, y, -0.25 + i * 0.0); oven.add(c);
  }
  ovenLight.position.set(0, H / 2, 0.1); oven.add(ovenLight);
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 48), K.goldMat()); tray.position.set(0, 0.12, 0.05); oven.add(tray);
}
const ovMat = crystalMat(AMETHYST);
const ovCluster = cluster(7, 8, ovMat, { spread: 0.5, h: [0.22, 0.45], r: [0.045, 0.08] }); ovCluster.position.set(0, 0.135, 0.05); oven.add(ovCluster);
const tempCache = {};
function tempSprite(v) { return tempCache[v] ??= (() => { const s = K.textSprite(v + '°C', { size: 0.13, color: '#ff9a3c', stroke: null, font: '800 110px Montserrat' }); studio.add(s); return s; })(); }
const lblCit = K.labelSprite('ЦИТРИН', { size: 0.19, color: '#F2C14E' }), lblAm2 = K.labelSprite('АМЕТИСТ', { size: 0.15, color: '#C9A8F0' });
studio.add(lblCit, lblAm2);
// s6 geode + bracelet
const podG = K.makePodium(0.75, 0.38); studio.add(podG);
const geode = new THREE.Group(); studio.add(geode);
const halves = [];
{
  const rock = K.std(0x7a6a58, { roughness: 1 }), cut = K.phys(0xd9d2e6, { roughness: 0.5 });
  for (const s of [-1, 1]) {
    const hinge = new THREE.Group(); hinge.position.set(s * 0.02, 0, 0); geode.add(hinge);
    const half = new THREE.Group(); hinge.add(half);
    const shell = new THREE.Mesh(K.displace(new THREE.SphereGeometry(0.5, 64, 48, s > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI), 0.06, 12), rock);
    shell.rotation.y = 0; shell.castShadow = true; half.add(shell);
    const rim = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.5, 64), cut); rim.rotation.y = -s * Math.PI / 2; half.add(rim);
    const cav = new THREE.Mesh(new THREE.CircleGeometry(0.36, 64), K.std(0x2a1840, { roughness: 0.6 })); cav.rotation.y = rim.rotation.y; cav.position.x = s * 0.06; half.add(cav);
    // crystals lining the cut face
    const R = rng(30 + s), m = crystalMat(AMETHYST);
    for (let i = 0; i < 36; i++) {
      const a = R() * 6.283, d = 0.06 + Math.sqrt(R()) * 0.28;
      const c = new THREE.Mesh(K.crystalGeo(0.022 + R() * 0.018, 0.03 + R() * 0.05, 0.04), m);
      c.position.set(s * 0.06, Math.sin(a) * d, Math.cos(a) * d);
      c.rotation.z = s * Math.PI / 2 + (R() - 0.5) * 0.6; c.rotation.x = (R() - 0.5) * 0.6;
      half.add(c);
    }
    halves.push({ hinge, s });
  }
}
const brHero = K.makeBracelet({ kinds: ['amethyst'], n: 16, R: 0.32, seed: 22 }); K.shadowAll(brHero); studio.add(brHero);
const sparkle = K.makeDust({ n: 70, color: 0xd9c2ff, size: 0.012, box: [3.6, 2.4, 2.2], center: [0, 1.3, 0.3] }); studio.add(sparkle);
const ALL = [podL, podR, am1, sand, lblAm, lblSand, lblQ, formula, qIcon, oven, lblCit, lblAm2, podG, geode, brHero, sparkle];
function only(objs) { for (const o of ALL) o.visible = objs.includes(o); for (const k in tempCache) tempCache[k].visible = false; }

// ------------------------------------------------------------ s2/s3: volcano cutaway with a cavity
const earth = new THREE.Scene();
earth.environment = K.envTex; earth.environmentIntensity = 0.35;
K.backdrop(earth, [[0, '#1b0f1f'], [0.45, '#3a1f2a'], [0.7, '#14141f'], [1, '#07070c']]);
earth.add(new THREE.HemisphereLight(0xffe2c8, 0x10101a, 0.7));
const eKey = new THREE.DirectionalLight(0xfff0e0, 1.6); eKey.position.set(2, 5, 6); earth.add(eKey);
const CAV = new THREE.Vector3(0, 1.0, -0.15), CR = 0.72;
const strataTex = K.canvasTex(640, 600, (g, w, h) => {
  const R = rng(3);
  const cols = ['#5b4636', '#6e5642', '#4a3b30', '#7a6450', '#5f4a3a', '#3f342c', '#6a5848'];
  let y = 0, i = 0;
  while (y < h) { const hh = 30 + R() * 60; g.fillStyle = cols[i++ % cols.length]; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 20) g.lineTo(x, y + 8 * Math.sin(x / 70 + i)); g.lineTo(w, y + hh); g.lineTo(0, y + hh); g.fill(); y += hh; }
  for (let k = 0; k < 4000; k++) { g.fillStyle = `rgba(0,0,0,${R() * 0.12})`; g.fillRect(R() * w, R() * h, 3, 3); }
  // lava channel from the crater to the cavity + water cracks
  g.strokeStyle = '#ff5a1a'; g.lineWidth = 10; g.shadowColor = '#ffb040'; g.shadowBlur = 20;
  g.beginPath(); g.moveTo(w / 2, 0); for (let y2 = 0; y2 < h * 0.3; y2 += 10) g.lineTo(w / 2 + 14 * Math.sin(y2 / 20), y2); g.stroke();
  g.shadowBlur = 0; g.strokeStyle = 'rgba(20,14,10,0.9)'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(120, 0); g.lineTo(150, 60); g.lineTo(175, 120); g.lineTo(200, 170); g.lineTo(225, 215); g.stroke();
  // the hole, with a pale chalcedony rim like a cut geode
  { const cx = w / 2, cy = h * (1 - (CAV.y + 0.4) / 3.0), r = CR / 3.2 * w; for (const [rr, c] of [[r + 22, '#cfc8d8'], [r + 14, '#8f86a0'], [r + 8, '#e6e1ec']]) { g.fillStyle = c; g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.fill(); } }
  g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(w / 2, h * (1 - (CAV.y + 0.4) / 3.0), CR / 3.2 * w, 0, 7); g.fill();
});
const BLK = { w: 3.2, h: 3.0, d: 1.6, y0: -0.4 };
{
  const side = K.std(0x4a3b30, { roughness: 1 });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(BLK.w, BLK.h), K.std(0xffffff, { map: strataTex, roughness: 0.95, transparent: true, alphaTest: 0.5 }));
  front.position.set(0, BLK.y0 + BLK.h / 2, 0); earth.add(front);
  const blk = new THREE.Mesh(new THREE.BoxGeometry(BLK.w, BLK.h, BLK.d), [side, side, K.std(0x3d4a2e, { roughness: 1 }), side, K.basic(0x000000, { visible: false }), side]);
  blk.position.set(0, BLK.y0 + BLK.h / 2, -BLK.d / 2 - 0.002); earth.add(blk);
  const volc = new THREE.Mesh(K.displace(new THREE.CylinderGeometry(0.28, 1.45, 1.5, 64, 12, true), 0.04, 9), K.std(0x5a4636, { roughness: 1, side: THREE.DoubleSide }));
  volc.position.set(0, BLK.y0 + BLK.h + 0.75, -0.8); earth.add(volc);
  const lava = new THREE.Mesh(new THREE.CircleGeometry(0.27, 32), K.basic(0xff7a2a)); lava.rotation.x = -Math.PI / 2; lava.position.set(0, BLK.y0 + BLK.h + 1.48, -0.8); earth.add(lava);
  const glow = K.iconSprite((g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,150,60,0.9)'); gr.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }, 1.6);
  glow.material.depthTest = true; glow.position.set(0, BLK.y0 + BLK.h + 1.6, -0.8); earth.add(glow);
}
// cavity: inside of a sphere (front half is culled), agate bands
const bandTex = K.canvasTex(512, 256, (g, w, h) => {
  const R = rng(6); g.fillStyle = '#2b2533'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2500; i++) { const r = 1 + R() * 5; g.fillStyle = `rgba(${150 + R() * 80},${140 + R() * 80},${170 + R() * 70},${0.08 + R() * 0.2})`; g.beginPath(); g.arc(R() * w, R() * h, r, 0, 7); g.fill(); }
});
const cavity = new THREE.Mesh(new THREE.SphereGeometry(CR, 64, 48), K.std(0xffffff, { map: bandTex, side: THREE.BackSide, roughness: 1, envMapIntensity: 0.2 }));
cavity.position.copy(CAV); earth.add(cavity);
const cavLight = new THREE.PointLight(0xfff0e0, 5, 3, 1.5); cavLight.position.set(CAV.x, CAV.y + 0.2, CAV.z + 0.6); earth.add(cavLight);
// crystals growing inward from the back wall
const growMat = crystalMat(new THREE.Color(0xd6e2f0)); growMat.opacity = 0.92;
const growers = [];
{
  const R = rng(14);
  for (let i = 0; i < 80; i++) {
    const d = new THREE.Vector3(R() - 0.5, R() - 0.5, -R() * 0.9 - 0.1).normalize();
    if (d.z > -0.15) continue;
    const h = 0.12 + R() * 0.22, r = 0.03 + R() * 0.035;
    const m = new THREE.Mesh(K.crystalGeo(r, h, r * 1.7), growMat);
    m.position.copy(CAV).addScaledVector(d, CR * 0.97);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().negate());
    m.userData.d = R() * 3.2; earth.add(m); growers.push(m);
  }
}
// hot water seeping in
const NWt = 90, water = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 10, 8), K.basic(0x9fe6ff), NWt);
const wCurve = new THREE.CatmullRomCurve3([[-1.0, 2.6, 0.06], [-0.85, 2.3, 0.06], [-0.7, 2.0, 0.06], [-0.5, 1.6, 0.03], [-0.25, 1.2, -0.3], [0.1, 0.9, -0.4], [0.3, 0.75, -0.3]].map((p) => new THREE.Vector3(...p)));
const wData = [...Array(NWt)].map((_, i) => ({ p: i / NWt, j: [Math.sin(i * 12.9) * 0.03, Math.cos(i * 7.1) * 0.03] }));
earth.add(water);
const waterFill = new THREE.Mesh(new THREE.SphereGeometry(CR * 0.96, 48, 32), K.basic(0x3aa8e8, { transparent: true, opacity: 0, depthWrite: false, side: THREE.BackSide }));
waterFill.position.copy(CAV); earth.add(waterFill);
// iron particles + radiation rings
const NI = 36, iron = new THREE.InstancedMesh(new THREE.SphereGeometry(0.034, 12, 8), K.basic(0xffa04a), NI);
const iData = [...Array(NI)].map((_, i) => { const R = rng(70 + i), a = R() * 6.283, d = Math.sqrt(R()) * 0.5; return new THREE.Vector3(Math.cos(a) * d, Math.sin(a) * d, 0.05 + R() * 0.18); });
earth.add(iron);
const ringTex = K.canvasTex(256, 256, (g, w) => { g.strokeStyle = 'rgba(190,255,120,0.9)'; g.lineWidth = 7; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 8, 0, 7); g.stroke(); });
const rad = [...Array(9)].map((_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); earth.add(s); return s; });
const radSrc = [[-0.62, 0.35], [0.62, 0.4], [-0.6, 1.75], [0.62, 1.7], [0, 0.12], [-0.72, 1.05], [0.72, 1.1], [0.3, 1.9], [-0.3, 0.15]];
const lblWater = K.labelSprite('ЫСЫК СУУ', { size: 0.16 }), lblIron = K.labelSprite('ТЕМИР', { size: 0.17, color: '#ffb27a' }), lblRad = K.labelSprite('РАДИАЦИЯ', { size: 0.17, color: '#c8ff8a' });
earth.add(lblWater, lblIron, lblRad);

// ------------------------------------------------------------ s4: light through a crystal
const lab = new THREE.Scene();
lab.environment = K.envTex; lab.environmentIntensity = 0.5;
K.backdrop(lab, [[0, '#06080a'], [0.5, '#0f1a14'], [1, '#06080a']]);
lab.add(new THREE.HemisphereLight(0xffffff, 0x101010, 0.6));
const lKey = new THREE.DirectionalLight(0xffffff, 1.2); lKey.position.set(2, 3, 5); lab.add(lKey);
const bigMat = crystalMat(CLEAR);
const bigGeo = K.crystalGeo(0.3, 0.95, 0.45); bigGeo.translate(0, -0.7, 0);
const bigHolder = new THREE.Group(); bigHolder.rotation.z = Math.PI / 2; bigHolder.position.set(0, 1.95, 0); lab.add(bigHolder);
const big = new THREE.Mesh(bigGeo, bigMat); bigHolder.add(big);
{ const cap = new THREE.Mesh(new THREE.CircleGeometry(0.3, 6), bigMat); cap.rotation.x = Math.PI / 2; cap.rotation.z = Math.PI / 6; cap.position.y = -0.7; big.add(cap); }
const glowFe = [...Array(7)].map((_, i) => { const s = K.iconSprite((g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }, 0.14); s.material.color.set(0xff8a3a); lab.add(s); return s; });
const beamMat = (c, o = 0.8) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
const beamIn = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 1.8), beamMat(0xffffff, 0.9)); beamIn.position.set(0, 2.95 + 0.9 - 0.9, 0.05); lab.add(beamIn);
const SPEC = [[0xff3030, 'red'], [0xff8a1a, 'orange'], [0xffe21a, 'yellow'], [0x41e05a, 'green'], [0x2a8aff, 'blue'], [0x9a4aff, 'violet']];
const fan = SPEC.map(([c], i) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 1.3), beamMat(c, 0.85)); m.geometry.translate(0, -0.65, 0);
  m.position.set(0, 1.7, 0.05); m.rotation.z = (i - 2.5) * 0.11; lab.add(m); return m;
});
const lblWhite = K.labelSprite('АК ЖАРЫК', { size: 0.15 }), lblYellow = K.labelSprite('САРЫ', { size: 0.15, color: '#ffe21a' }), lblViolet = K.labelSprite('ФИОЛЕТ', { size: 0.19, color: '#C9A8F0' });
const xYellow = K.iconSprite(K.ICON.cross, 0.3);
lab.add(lblWhite, lblYellow, lblViolet, xYellow);

// ------------------------------------------------------------ timeline
const M4 = new THREE.Matrix4(), V = new THREE.Vector3();
function renderAt(t) {
  if (t < T.s2) return s1(t);
  if (t < T.s4) return sEarth(t);
  if (t < T.s5) return s4(t);
  if (t < T.s6) return s5(t);
  return s6(t);
}

function s1(t) {
  only([podL, podR, am1, sand, lblAm, lblSand, lblQ, formula, qIcon]);
  am1.position.set(podL.position.x, 0.42, podL.position.z); am1.rotation.y = t * 0.25;
  sand.position.set(podR.position.x, 0.42, podR.position.z);
  lblAm.position.set(podL.position.x, 1.45, podL.position.z); K.popSprite(lblAm, t, 0.4);
  lblSand.position.set(podR.position.x, 1.05, podR.position.z); K.popSprite(lblSand, t, mark('sand', 1, 2.6));
  lblQ.position.set(0, 1.85, 0); K.popSprite(lblQ, t, mark('sand', 1, 2.6) + 0.7);
  formula.position.set(0, 1.62, 0); K.popSprite(formula, t, mark('sand', 1, 2.6) + 0.9);
  qIcon.position.set(0, 2.25, 0); K.popSprite(qIcon, t, mark('q', 1, 5.2) + 0.6);
  const k = easeInOut(t / T.s2);
  K.orbit(lerp(-0.2, 0.15, k), lerp(4.1, 3.7, k), lerp(1.9, 1.85, k), 0, 1.05, 0, 40);
  K.draw(studio, { strength: 0.3, threshold: 0.85 });
}

function sEarth(t) {
  const tw = mark('water', 2, 3.5), tg = mark('grow', 3, 0.3), ti = mark('iron', 4, 1.0), tr = mark('rad', 4, 6.5);
  // water flows along the crack, then fills the cavity
  const wOn = smooth((t - tw + 0.6) / 0.5) * (1 - smooth((t - T.s3 - 1.5) / 1.0));
  for (let i = 0; i < NWt; i++) {
    const d = wData[i], u = (t * 0.35 + d.p) % 1;
    wCurve.getPoint(u, V); V.x += d.j[0]; V.y += d.j[1];
    M4.makeScale(wOn, wOn, wOn).setPosition(V); water.setMatrixAt(i, M4);
  }
  water.instanceMatrix.needsUpdate = true;
  waterFill.material.opacity = 0.22 * smooth((t - tw) / 2.5) * (1 - smooth((t - T.s4 + 1) / 1.0));
  // crystals grow layer by layer
  for (const g of growers) { const k = easeOut((t - tg - g.userData.d) / 1.2); g.scale.set(lerp(0.3, 1, k), k, lerp(0.3, 1, k)); g.visible = k > 0.001; }
  growMat.color.set(0xd6e2f0).lerp(LILAC, smooth((t - tr) / 2.5) * 0.7);
  growMat.emissive.copy(growMat.color).multiplyScalar(0.12);
  // iron specks
  const ik = easeBack((t - ti) / 0.5);
  for (let i = 0; i < NI; i++) {
    const p = iData[i];
    V.copy(CAV).add(p); V.x += 0.03 * Math.sin(t * 1.3 + i); V.y += 0.03 * Math.cos(t * 1.1 + i * 2);
    const s = Math.max(0.0001, ik * (0.8 + 0.3 * Math.sin(t * 4 + i)));
    M4.makeScale(s, s, s).setPosition(V); iron.setMatrixAt(i, M4);
  }
  iron.instanceMatrix.needsUpdate = true; iron.visible = t > ti;
  // radiation pulses from the rock
  rad.forEach((s, i) => {
    const [x, y] = radSrc[i], f = ((t - tr) * 0.7 + i * 0.37) % 1;
    s.visible = t > tr; s.position.set(x, y, 0.05); s.scale.setScalar(0.15 + f * 0.9); s.material.opacity = 0.75 * (1 - f) * smooth((t - tr) / 0.4);
  });
  lblWater.position.set(-0.45, 2.25, 0.1); K.popSprite(lblWater, t, tw, T.s3 - 0.2);
  lblIron.position.set(0.0, CAV.y + 0.88, 0.1); K.popSprite(lblIron, t, ti + 0.15);
  lblRad.position.set(0.0, 0.12, 0.1); K.popSprite(lblRad, t, tr + 0.1);
  // camera: volcano -> push into the cavity -> close inside
  const k1 = easeInOut((t - T.s2) / (tw - T.s2 + 0.8)), k2 = easeInOut((t - T.s3) / 1.6);
  const pz = lerp(lerp(7.4, 4.6, k1), 3.6, k2), ty = lerp(lerp(2.5, 1.3, k1), CAV.y + 0.25, k2);
  const drift = 0.15 * Math.sin(t * 0.25);
  K.look(drift + lerp(0.6, 0.1, k1), ty + 0.15, pz, 0, ty, 0, 42);
  K.draw(earth, { strength: 0.3, threshold: 0.88, radius: 0.45 });
}

function s4(t) {
  const ty = mark('yellow', 5, 2.3), tv = mark('violet', 5, 4.2);
  const on = smooth((t - T.s4 - 0.2) / 0.5);
  big.rotation.y = t * 0.4;
  beamIn.position.set(0, 2.95, 0.05); beamIn.material.opacity = 0.9 * on;
  fan.forEach((m, i) => {
    const grow = easeOut((t - T.s4 - 0.5 - i * 0.05) / 0.6);
    m.scale.set(1, Math.max(0.001, grow), 1);
    const dead = SPEC[i][1] === 'yellow' ? smooth((t - ty) / 0.5) : SPEC[i][1] === 'green' ? 0.5 * smooth((t - ty) / 0.5) : 0;
    m.material.opacity = 0.85 * on * (1 - dead);
  });
  bigMat.color.copy(CLEAR).lerp(AMETHYST, smooth((t - ty) / 1.2));
  bigMat.emissive.copy(bigMat.color).multiplyScalar(0.15);
  // iron "atoms" inside the crystal change colour with the radiation
  const ch = smooth((t - T.s4 - 0.8) / 1.2);
  glowFe.forEach((s, i) => {
    s.position.set((i - 3) * 0.13, 1.95 + 0.07 * Math.sin(i * 2.1), 0.33);
    s.material.color.set(0xff8a3a).lerp(new THREE.Color(0xc46bff), ch); s.material.opacity = 0.9 * (0.75 + 0.25 * Math.sin(t * 5 + i));
  });
  lblWhite.position.set(-0.4, 2.62, 0.2); K.popSprite(lblWhite, t, T.s4 + 0.4);
  const yEnd = V.set(0, -1.3, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), fan[2].rotation.z).add(fan[2].position);
  lblYellow.position.set(yEnd.x - 0.25, yEnd.y + 0.1, 0.2); K.popSprite(lblYellow, t, ty - 0.3);
  xYellow.position.set(yEnd.x, yEnd.y + 0.35, 0.25); K.popSprite(xYellow, t, ty + 0.1);
  lblViolet.position.set(0.42, 2.42, 0.2); K.popSprite(lblViolet, t, tv);
  const k = smooth((t - T.s4) / (T.s5 - T.s4));
  K.look(lerp(-0.25, 0.2, k), 1.85, lerp(4.6, 4.2, k), 0, 1.75, 0, 42);
  K.draw(lab, { strength: 0.55, threshold: 0.6, radius: 0.45 });
}

function s5(t) {
  only([oven, lblCit, lblAm2, sparkle]);
  oven.position.set(0, 0, -0.1);
  const th = mark('heat', 6, 0.3), thy = mark('honey', 6, 5.0), tc = mark('citrine', 7, 1.0);
  const heat = smooth((t - th) / 2.6);
  ovenLight.intensity = 5 * heat; coilMat.color.setRGB(lerp(0.25, 1, heat), lerp(0.06, 0.35, heat), lerp(0.03, 0.08, heat));
  const temp = Math.round(lerp(20, 450, easeOut((t - th) / 2.6)) / 10) * 10;
  const s = tempSprite(temp); s.visible = true; s.position.set(0.28, 1.31, 0.45);
  ovMat.color.copy(AMETHYST).lerp(HONEY, smooth((t - thy + 1.4) / 1.6));
  ovMat.emissive.copy(ovMat.color).multiplyScalar(0.12 + 0.06 * heat);
  ovCluster.rotation.y = t * 0.3;
  lblAm2.position.set(-0.35, 0.95, 0.5); K.popSprite(lblAm2, t, T.s5 + 0.4, thy - 1.2);
  lblCit.position.set(0, 0.92, 0.5); K.popSprite(lblCit, t, tc - 0.1);
  sparkle.userData.update(t, 0.4); sparkle.visible = t > tc;
  const k = smooth((t - T.s5) / (T.s6 - T.s5)), kz = easeInOut((t - tc + 0.6) / 1.2);
  K.look(lerp(-0.3, 0.15, k), lerp(1.4, 1.0, kz), lerp(lerp(3.7, 3.3, k), 2.4, kz), 0, lerp(0.75, 0.55, kz), 0, 42);
  K.draw(studio, { strength: 0.35, threshold: 0.8 });
}

function s6(t) {
  const to = mark('open', 8, 1.5), th = mark('hand', 8, 3.6);
  if (t < th) {
    only([podG, geode, sparkle]);
    geode.position.set(0, 0.38 + 0.5, 0); geode.rotation.y = -0.25 + 0.1 * Math.sin(t * 0.4);
    const o = easeBack((t - to) / 1.0);
    for (const h of halves) { h.hinge.rotation.z = 0; h.hinge.position.x = h.s * (0.02 + 0.28 * o); h.hinge.rotation.y = h.s * 0.9 * o; }
    sparkle.userData.update(t, smooth((t - to) / 1));
    const k = smooth((t - T.s6) / (th - T.s6));
    K.look(lerp(0.2, 0.0, k), lerp(1.6, 1.45, k), lerp(3.6, 3.0, k), 0, 0.95, 0, 42);
  } else {
    only([podG, brHero, sparkle]);
    brHero.position.set(0, 0.38 + 0.065 + 0.03 * Math.sin(t * 1.5), 0); brHero.rotation.set(0.18, t * 0.4, 0);
    K.popObj(brHero, t, th, 1e9, 1);
    sparkle.userData.update(t, 1);
    const k = smooth((t - th) / (T.s7 - th));
    K.orbit(lerp(-0.3, 0.2, k), lerp(2.6, 2.3, k), lerp(1.45, 1.35, k), 0, 0.55, 0, 40);
  }
  K.draw(studio, { strength: 0.35, threshold: 0.82 });
}

window.renderAt = renderAt;
window.READY = true;
