// "Алтындан кымбат таш" for Melek Tash: the story of lapis lazuli / ultramarine.
// s1 balance: blue pigment outweighs gold, s2 Badakhshan mountains + mine with torches,
// s3 caravan along the Silk Road on a map, s4 mortar, washing, ultramarine jar,
// s5 painting gets its blue robe, stylised gold mask with lapis brows, s6 pyrite flecks -> bracelet; s7+ footage.
import * as K from '/engine/lib3d.js';
const { THREE, T, clamp, lerp, smooth, easeOut, easeInOut, easeBack, lineAt, rng } = K;
const MK = T.marks || {};
const mark = (name, line, off = 0) => MK[name] ?? lineAt(line, off);
const ULTRA = 0x1d3fbf;
const V = new THREE.Vector3(), M4 = new THREE.Matrix4();

function lapisRock(r, seed) {
  const g = K.displace(new THREE.IcosahedronGeometry(r, 3), 0.22, seed);
  const m = K.beadMat('lapis', seed); m.flatShading = true; m.roughness = 0.35;
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; return mesh;
}
const glowTex = (rgb) => K.canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.35, `rgba(${rgb},0.45)`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
const glowSprite = (tex, s) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.setScalar(s); return sp; };

// ------------------------------------------------------------ studio: s1 scale, s4 mortar, s6 pyrite + bracelet
const studio = K.makeStudio();
const scale = new THREE.Group(); studio.add(scale);
const beam = new THREE.Group(); const pans = [];
{
  const brass = () => K.phys(0xc9a45c, { metalness: 1, roughness: 0.3, clearcoat: 0.4 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.12, 64), K.phys(0x1b2a20, { roughness: 0.4, clearcoat: 0.6 })); base.position.y = 0.06; scale.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.9, 24), brass()); pole.position.y = 1.07; scale.add(pole);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 24, 16), brass()); knob.position.y = 2.07; scale.add(knob);
  beam.position.y = 1.95; scale.add(beam);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 16), brass()); bar.rotation.z = Math.PI / 2; beam.add(bar);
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
  // gold bars on the left, ultramarine powder on the right
  const goldBar = new K.RoundedBoxGeometry(0.24, 0.07, 0.12, 2, 0.015);
  for (const [x, y, z, r] of [[-0.07, -0.69, 0.03, 0.1], [0.08, -0.69, -0.04, -0.2], [0.0, -0.62, 0.0, 0.5]]) {
    const b = new THREE.Mesh(goldBar, K.goldMat()); b.position.set(x, y + 0.0, z); b.rotation.y = r; b.castShadow = true; pans[0].pan.add(b);
  }
  const powder = new THREE.Mesh(K.displace(new THREE.ConeGeometry(0.26, 0.22, 48, 6), 0.05, 3), K.std(ULTRA, { roughness: 1, emissive: new THREE.Color(0x0a1a66) }));
  powder.position.y = -0.62; pans[1].pan.add(powder);
  K.shadowAll(scale);
}
scale.position.set(0, 0, -0.2);
const lblGold = K.labelSprite('АЛТЫН', { size: 0.16, color: '#F2C14E' }), lblBlue = K.labelSprite('КӨК БОЁК', { size: 0.16, color: '#9db4ff' });
const rock1 = lapisRock(0.28, 5); const lblLapis = K.labelSprite('ЛАЗУРИТ', { size: 0.22, color: '#9db4ff' });
studio.add(lblGold, lblBlue, rock1, lblLapis);
// s4: mortar + pestle, washing bowl, pigment jar
const mortar = new THREE.Group(); studio.add(mortar);
const pestle = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.55, 8, 24), K.phys(0xd8d0c0, { roughness: 0.5 }));
const powderM = new THREE.Mesh(K.displace(new THREE.SphereGeometry(0.2, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), 0.08, 4), K.std(ULTRA, { roughness: 1, emissive: new THREE.Color(0x081a70) }));
const chunks = [];
{
  const prof = [[0, 0], [0.3, 0], [0.38, 0.05], [0.4, 0.25], [0.36, 0.33], [0.3, 0.33], [0.29, 0.25], [0.24, 0.12], [0, 0.1]].map(([x, y]) => new THREE.Vector2(x, y));
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), K.phys(0xe9e3d6, { roughness: 0.45, side: THREE.DoubleSide, map: K.marbleTex }));
  bowl.castShadow = bowl.receiveShadow = true; mortar.add(bowl);
  powderM.scale.y = 0.4; powderM.position.y = 0.1; mortar.add(powderM);
  for (let i = 0; i < 6; i++) { const c = lapisRock(0.05, 40 + i); c.position.set(Math.cos(i) * 0.12, 0.15, Math.sin(i) * 0.12); mortar.add(c); chunks.push(c); }
  pestle.castShadow = true; mortar.add(pestle);
}
const wash = new THREE.Group(); studio.add(wash);
const waterM = K.phys(0x8fc8ff, { roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.75 });
const waterDisk = new THREE.Mesh(new THREE.CircleGeometry(0.31, 48), waterM);
{
  const prof = [[0, 0], [0.25, 0], [0.34, 0.04], [0.37, 0.18], [0.35, 0.2], [0.32, 0.17], [0.3, 0.05], [0, 0.03]].map(([x, y]) => new THREE.Vector2(x, y));
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), K.phys(0xc9a45c, { metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide })); bowl.castShadow = true; wash.add(bowl);
  waterDisk.rotation.x = -Math.PI / 2; waterDisk.position.y = 0.15; wash.add(waterDisk);
}
const jar = new THREE.Group(); studio.add(jar);
const jarPig = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 48), K.std(ULTRA, { roughness: 0.9, emissive: new THREE.Color(0x0c2aa0) }));
{
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.4, 48, 1, true), K.phys(0xffffff, { roughness: 0.02, transparent: true, opacity: 0.25, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.y = 0.2; jar.add(glass);
  jarPig.position.y = 0.14; jar.add(jarPig);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.06, 48), K.goldMat()); lid.position.y = 0.43; jar.add(lid);
  K.shadowAll(jar);
}
const podM = K.makePodium(0.5, 0.36), podW = K.makePodium(0.45, 0.36), podJ = K.makePodium(0.4, 0.36);
studio.add(podM, podW, podJ);
const lblUltra = K.labelSprite('УЛЬТРАМАРИН', { size: 0.17, color: '#9db4ff' });
const latin = K.textSprite('ultra marinus', { size: 0.14, color: '#F2C14E', font: 'italic 700 100px Lora', lw: 10 });
studio.add(lblUltra, latin);
const NDust = 50, dust = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 6, 4), K.basic(0x3a5cff), NDust); studio.add(dust);
// s6 pyrite bead, bracelet
const heroBead = K.makeBead('lapis', 0.5, 9); studio.add(heroBead);
heroBead.material.emissive = new THREE.Color(0x4a3608);
const lblPyr = K.labelSprite('ПИРИТ', { size: 0.17, color: '#F2C14E' }); studio.add(lblPyr);
const podB = K.makePodium(0.62, 0.4); studio.add(podB);
const brLapis = K.makeBracelet({ kinds: ['lapis'], n: 16, R: 0.32, seed: 7 }); K.shadowAll(brLapis); studio.add(brLapis);
const sparkle = K.makeDust({ n: 70, color: 0xf2d28a, size: 0.012, box: [3.6, 2.4, 2.2], center: [0, 1.3, 0.3] }); studio.add(sparkle);
const ALLS = [scale, lblGold, lblBlue, rock1, lblLapis, mortar, wash, jar, podM, podW, podJ, lblUltra, latin, dust, heroBead, lblPyr, podB, brLapis, sparkle];
const only = (objs) => { for (const o of ALLS) o.visible = objs.includes(o); };

// ------------------------------------------------------------ s2 mountains + mine
const mount = new THREE.Scene();
mount.environment = K.envTex; mount.environmentIntensity = 0.3;
K.backdrop(mount, [[0, '#0d1430'], [0.45, '#3a2a4a'], [0.62, '#b0644a'], [0.75, '#2a1a22'], [1, '#0c0a10']]);
mount.add(new THREE.HemisphereLight(0xffd8c0, 0x202030, 0.8));
const mSun = new THREE.DirectionalLight(0xffc89a, 1.6); mSun.position.set(-4, 3, -2); mount.add(mSun);
function peak(r, h, seed) {
  const geo = K.displace(new THREE.ConeGeometry(r, h, 64, 20), 0.12, seed);
  const p = geo.attributes.position, cols = [], c = new THREE.Color(), R = rng(seed);
  for (let i = 0; i < p.count; i++) {
    const y = (p.getY(i) + h / 2) / h;
    if (y > 0.68 + 0.08 * Math.sin(p.getX(i) * 9 + seed)) c.set(0xf2f4f8); else c.set(0x6a5a50).multiplyScalar(0.7 + 0.5 * y + R() * 0.1);
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const m = new THREE.Mesh(geo, K.std(0xffffff, { vertexColors: true, roughness: 0.95, flatShading: true }));
  m.position.y = h / 2; return m;
}
for (const [x, z, r, h, s] of [[0, -6, 3, 4.6, 1], [-3.8, -8, 2.8, 3.8, 2], [3.6, -7.5, 2.6, 4.1, 3], [-6.5, -11, 3.5, 4.4, 4], [6.8, -11, 3.4, 4.8, 5], [-1.8, -3.2, 1.6, 2.0, 6], [2.2, -3.5, 1.7, 2.3, 7]]) {
  const p = peak(r, h, s); p.position.x = x; p.position.z = z; mount.add(p);
}
{
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), K.std(0x3a3029, { roughness: 1 })); ground.rotation.x = -Math.PI / 2; mount.add(ground);
}
// mine: cliff with a dark entrance, timber frame, torches
const mine = new THREE.Group(); mount.add(mine);
const torches = [];
{
  const cliff = new THREE.Mesh(K.displace(new THREE.BoxGeometry(3.2, 2.2, 1.2, 24, 16, 8), 0.05, 11), K.std(0x5a4a40, { roughness: 1, flatShading: true }));
  cliff.position.set(0, 1.1, -0.6); mine.add(cliff);
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.05), K.basic(0x050302)); hole.position.set(0, 0.52, 0.03); mine.add(hole);
  const holeTop = new THREE.Mesh(new THREE.CircleGeometry(0.4, 32, 0, Math.PI), K.basic(0x050302)); holeTop.position.set(0, 1.04, 0.03); mine.add(holeTop);
  const wood = K.std(0x6b4423, { roughness: 0.9 });
  for (const x of [-0.45, 0.45]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 0.1), wood); post.position.set(x, 0.6, 0.06); mine.add(post); }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.12), wood); lintel.position.set(0, 1.22, 0.06); mine.add(lintel);
  const fl = glowTex('255,170,70');
  for (const x of [-0.62, 0.62]) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.35, 8), wood); stick.position.set(x, 1.0, 0.12); stick.rotation.z = -Math.sign(x) * 0.2; mine.add(stick);
    const f = glowSprite(fl, 0.35); f.position.set(x + Math.sign(x) * 0.03, 1.22, 0.14); mine.add(f);
    const l = new THREE.PointLight(0xff9a4a, 3, 3.5, 1.6); l.position.set(x, 1.25, 0.4); mine.add(l);
    torches.push({ f, l, x });
  }
  for (let i = 0; i < 7; i++) { const r = lapisRock(0.07 + (i % 3) * 0.03, 60 + i); r.position.set(-0.9 + i * 0.3 + (i % 2) * 0.05, 0.06, 0.45 + (i % 3) * 0.12); mine.add(r); }
  const cart = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.32), wood); cart.position.set(0.95, 0.25, 0.5); mine.add(cart);
  for (let i = 0; i < 4; i++) { const r = lapisRock(0.07, 70 + i); r.position.set(0.85 + (i % 2) * 0.18, 0.42, 0.45 + (i > 1 ? 0.1 : 0)); mine.add(r); }
  K.shadowAll(mine);
}
mine.position.set(0, 0, 0);
const lblBad = K.labelSprite('БАДАХШАН', { size: 0.5 }), lblPamir = K.labelSprite('ПАМИР', { size: 0.38 }), lblYears = K.labelSprite('6000+ ЖЫЛ', { size: 0.24, color: '#F2C14E' });
mount.add(lblBad, lblPamir, lblYears);

// ------------------------------------------------------------ s3 map with a caravan
const mapS = new THREE.Scene();
mapS.environment = K.envTex; mapS.environmentIntensity = 0.5;
K.backdrop(mapS, [[0, '#0c1410'], [1, '#0c1410']]);
mapS.add(new THREE.HemisphereLight(0xfff2dd, 0x2a2018, 0.6));
const mapKey = new THREE.DirectionalLight(0xfff0d8, 1.2); mapKey.position.set(2, 5, 3); mapKey.castShadow = true; mapKey.shadow.mapSize.set(2048, 2048);
Object.assign(mapKey.shadow.camera, { left: -4, right: 4, top: 3, bottom: -3 }); mapS.add(mapKey);
const MW = 6.4, MH = 3.6;
const mapTex = K.canvasTex(1600, 900, (g, w, h) => {
  const R = rng(12);
  g.fillStyle = '#d9c08a'; g.fillRect(0, 0, w, h);
  const vg = g.createRadialGradient(w / 2, h / 2, 200, w / 2, h / 2, 900); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(90,55,20,0.45)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
  // hatched mountain ranges and desert dots
  g.strokeStyle = 'rgba(110,70,35,0.55)'; g.lineWidth = 3;
  for (const [x0, y0, n] of [[1250, 260, 9], [1100, 540, 7], [850, 230, 6], [560, 280, 6], [1350, 600, 5]]) for (let i = 0; i < n; i++) { const x = x0 + i * 26 + (R() - 0.5) * 10, y = y0 + (R() - 0.5) * 40; g.beginPath(); g.moveTo(x - 16, y + 14); g.lineTo(x, y - 14); g.lineTo(x + 16, y + 14); g.stroke(); }
  g.fillStyle = 'rgba(140,95,40,0.35)'; for (let i = 0; i < 400; i++) g.fillRect(820 + R() * 380, 600 + R() * 200, 3, 3);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(120,80,30,${R() * 0.05})`; g.fillRect(R() * w, R() * h, 3, 3); }
  const blob = (cx, cy, rx, ry, seed) => { const r = rng(seed); g.beginPath(); for (let a = 0; a <= 6.3; a += 0.15) { const k = 1 + 0.18 * Math.sin(a * 3 + seed) + 0.1 * (r() - 0.5); g.lineTo(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k); } g.closePath(); g.fill(); };
  g.fillStyle = '#7fa6b0';
  blob(330, 560, 300, 90, 1); blob(560, 520, 120, 60, 2); blob(700, 330, 130, 60, 3); blob(980, 300, 55, 140, 4); blob(1200, 420, 60, 40, 5); blob(80, 300, 120, 260, 6);
  g.strokeStyle = 'rgba(40,70,80,0.35)'; g.lineWidth = 2; for (let i = 0; i < 40; i++) { const x = 120 + R() * 500, y = 500 + R() * 120; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - 6, x + 16, y); g.stroke(); }
  g.strokeStyle = 'rgba(90,60,30,0.6)'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28);
  g.strokeStyle = 'rgba(90,60,30,0.3)'; g.lineWidth = 2; g.strokeRect(30, 30, w - 60, h - 60);
  // compass
  g.save(); g.translate(1460, 780); g.fillStyle = 'rgba(120,70,30,0.7)'; g.beginPath(); g.moveTo(0, -60); g.lineTo(14, 0); g.lineTo(0, 60); g.lineTo(-14, 0); g.fill(); g.font = '700 34px Lora'; g.textAlign = 'center'; g.fillText('N', 0, -70); g.restore();
});
const mapPlane = new THREE.Mesh(new THREE.PlaneGeometry(MW, MH), K.std(0xffffff, { map: mapTex, roughness: 0.9 }));
mapPlane.rotation.x = -Math.PI / 2; mapPlane.receiveShadow = true; mapS.add(mapPlane);
{ const table = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), K.std(0x3b2614, { roughness: 0.7 })); table.rotation.x = -Math.PI / 2; table.position.y = -0.005; table.receiveShadow = true; mapS.add(table); }
const mapPt = (px, py) => new THREE.Vector3((px / 1600 - 0.5) * MW, 0.012, (py / 900 - 0.5) * MH);
const route = new THREE.CatmullRomCurve3([[1440, 380], [1300, 330], [1150, 470], [1000, 470], [880, 420], [760, 430], [620, 410], [480, 440], [330, 410], [200, 360]].map(([x, y]) => mapPt(x, y)));
const routeGeo = new THREE.TubeGeometry(route, 300, 0.03, 8);
const routeMesh = new THREE.Mesh(routeGeo, K.phys(0xc0392b, { roughness: 0.4, emissive: new THREE.Color(0x401010) })); mapS.add(routeMesh);
const mapPeaks = [];
for (const [x, y, s] of [[1390, 300, 1.1], [1460, 450, 0.9], [1330, 520, 0.8], [1100, 360, 0.9], [1180, 560, 0.7], [960, 560, 0.7]]) {
  const p = new THREE.Group(); p.position.copy(mapPt(x, y));
  const rockC = new THREE.Mesh(new THREE.ConeGeometry(0.16 * s, 0.3 * s, 7), K.std(0x7a5f48, { roughness: 1, flatShading: true })); rockC.position.y = 0.15 * s; p.add(rockC);
  const snow = new THREE.Mesh(new THREE.ConeGeometry(0.065 * s, 0.12 * s, 7), K.std(0xf4f4f6, { roughness: 0.8, flatShading: true })); snow.position.y = 0.245 * s; p.add(snow);
  K.shadowAll(p); mapS.add(p); mapPeaks.push(p);
}
function makeCamel(seed) {
  const g = new THREE.Group(), fur = K.std(0xc89a5e, { roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.16, 8, 16), fur); body.rotation.z = Math.PI / 2; body.position.y = 0.26; g.add(body);
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), fur); hump.scale.y = 0.9; hump.position.set(0, 0.34, 0); g.add(hump);
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.22), K.std(ULTRA, { roughness: 0.8 })); bag.position.set(-0.08, 0.3, 0); g.add(bag);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.22, 10), fur); neck.position.set(0.17, 0.34, 0); neck.rotation.z = -0.6; g.add(neck);
  const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.06, 6, 10), fur); head.rotation.z = Math.PI / 2; head.position.set(0.25, 0.44, 0); g.add(head);
  const legs = [];
  for (const [x, z] of [[0.09, 0.05], [0.09, -0.05], [-0.09, 0.05], [-0.09, -0.05]]) {
    const piv = new THREE.Group(); piv.position.set(x, 0.22, z); g.add(piv);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.012, 0.22, 8), fur); leg.position.y = -0.11; piv.add(leg); legs.push(piv);
  }
  g.userData.legs = legs; K.shadowAll(g); return g;
}
const camels = [0, 1, 2].map((i) => { const c = makeCamel(i); c.scale.setScalar(0.85); mapS.add(c); return c; });
const lblBadM = K.labelSprite('БАДАХШАН', { size: 0.17 }), lblSilk = K.labelSprite('ЖИБЕК ЖОЛУ', { size: 0.2, color: '#F2C14E' }), lblEu = K.labelSprite('ЕВРОПА', { size: 0.17 }), lblKm = K.labelSprite('~5000 КМ', { size: 0.17, color: '#F2C14E' });
mapS.add(lblBadM, lblSilk, lblEu, lblKm);

// ------------------------------------------------------------ s5 gallery: painting + stylised gold mask
const gal = new THREE.Scene();
gal.environment = K.envTex; gal.environmentIntensity = 0.45;
K.backdrop(gal, [[0, '#0e1712'], [0.5, '#1d3125'], [1, '#0b120e']]);
gal.add(new THREE.HemisphereLight(0xfff2e0, 0x101a14, 0.5));
const galSpot = new THREE.SpotLight(0xfff0dc, 30, 10, 0.5, 0.6, 1.2); galSpot.position.set(0.5, 3.5, 3); galSpot.target.position.set(0, 1.4, 0); gal.add(galSpot, galSpot.target);
const PW = 1.2, PH = 1.6;
const paintBase = K.canvasTex(600, 800, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6b4a2a'); gr.addColorStop(1, '#3a2614'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(240,200,110,0.85)'; g.beginPath(); g.arc(300, 230, 120, 0, 7); g.fill();          // halo
  g.fillStyle = '#e8c4a0'; g.beginPath(); g.ellipse(300, 250, 62, 80, 0, 0, 7); g.fill();                  // face
  g.fillStyle = '#7a7a80'; g.beginPath(); g.moveTo(300, 160); g.bezierCurveTo(200, 180, 190, 330, 150, 760); g.lineTo(450, 760); g.bezierCurveTo(410, 330, 400, 180, 300, 160);
  g.moveTo(240, 330); g.closePath(); g.fill();                                                             // robe (grey underpainting)
  g.fillStyle = '#e8c4a0'; g.beginPath(); g.ellipse(300, 250, 55, 72, 0, 0, 7); g.fill();
  g.fillStyle = '#a3322a'; g.beginPath(); g.moveTo(255, 330); g.lineTo(345, 330); g.lineTo(330, 760); g.lineTo(270, 760); g.fill();      // red dress
  g.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 2000; i++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
});
const paintRobe = K.canvasTex(600, 800, (g) => {
  const gr = g.createLinearGradient(150, 0, 450, 0); gr.addColorStop(0, '#0f2a9a'); gr.addColorStop(0.5, '#2a56e8'); gr.addColorStop(1, '#0f2a9a');
  g.fillStyle = gr; g.beginPath(); g.moveTo(300, 160); g.bezierCurveTo(200, 180, 190, 330, 150, 760); g.lineTo(450, 760); g.bezierCurveTo(410, 330, 400, 180, 300, 160); g.fill();
  g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(300, 250, 55, 72, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(255, 330); g.lineTo(345, 330); g.lineTo(330, 760); g.lineTo(270, 760); g.fill();
  g.globalCompositeOperation = 'source-over'; g.strokeStyle = 'rgba(240,200,110,0.9)'; g.lineWidth = 6; g.beginPath(); g.moveTo(300, 160); g.bezierCurveTo(200, 180, 190, 330, 150, 760); g.stroke(); g.beginPath(); g.moveTo(300, 160); g.bezierCurveTo(400, 180, 410, 330, 450, 760); g.stroke();
});
const painting = new THREE.Group(); gal.add(painting);
const robeMat = K.std(0xffffff, { map: paintRobe, transparent: true, opacity: 0, roughness: 0.8, emissive: new THREE.Color(0x000000), emissiveMap: paintRobe });
{
  const base = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), K.std(0xffffff, { map: paintBase, roughness: 0.85 })); painting.add(base);
  const robe = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), robeMat); robe.position.z = 0.002; painting.add(robe);
  const fm = K.goldMat();
  for (const [w, h, x, y] of [[PW + 0.2, 0.1, 0, PH / 2 + 0.05], [PW + 0.2, 0.1, 0, -PH / 2 - 0.05], [0.1, PH, -PW / 2 - 0.05, 0], [0.1, PH, PW / 2 + 0.05, 0]]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), fm); f.position.set(x, y, 0.02); painting.add(f);
  }
}
painting.position.set(0, 1.55, 0);
const maskBase = K.canvasTex(600, 760, (g, w, h) => {
  // stylised gold funerary mask: striped headdress, gold face, braided beard (not a photo copy)
  const gold = (a) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#fbe08a'); gr.addColorStop(0.5, '#d9a63a'); gr.addColorStop(1, '#a6741c'); return gr; };
  g.save(); g.beginPath(); g.moveTo(300, 40); g.bezierCurveTo(130, 50, 110, 160, 90, 300); g.lineTo(40, 620); g.lineTo(200, 640); g.lineTo(230, 420); g.lineTo(370, 420); g.lineTo(400, 640); g.lineTo(560, 620); g.lineTo(510, 300); g.bezierCurveTo(490, 160, 470, 50, 300, 40); g.closePath(); g.clip();
  for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? '#1d3fbf' : gold(); g.fillRect(0, 40 + i * 24, w, 24); }
  g.restore();
  g.fillStyle = gold(); g.beginPath(); g.ellipse(300, 330, 140, 175, 0, 0, 7); g.fill();
  g.fillStyle = '#c99a3a'; g.beginPath(); g.ellipse(300, 345, 16, 40, 0, 0, 7); g.fill();               // nose
  for (const s of [-1, 1]) {
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(300 + s * 60, 300, 38, 16, 0, 0, 7); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(300 + s * 60, 300, 12, 0, 7); g.fill();
    g.strokeStyle = '#6a4a1a'; g.lineWidth = 14; g.lineCap = 'round'; g.beginPath(); g.moveTo(300 + s * 22, 258); g.quadraticCurveTo(300 + s * 60, 240, 300 + s * 108, 262); g.stroke();
    g.lineWidth = 8; g.beginPath(); g.moveTo(300 + s * 98, 300); g.lineTo(300 + s * 140, 312); g.stroke();
  }
  g.strokeStyle = '#a3322a'; g.lineWidth = 8; g.beginPath(); g.moveTo(265, 430); g.quadraticCurveTo(300, 445, 335, 430); g.stroke();
  for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#1d3fbf' : '#d9a63a'; g.fillRect(278, 500 + i * 26, 44, 26); }       // beard
});
const maskBrows = K.canvasTex(600, 760, (g) => {
  g.strokeStyle = '#2a5cff'; g.lineCap = 'round'; g.shadowColor = '#7aa0ff'; g.shadowBlur = 18;
  for (const s of [-1, 1]) {
    g.lineWidth = 15; g.beginPath(); g.moveTo(300 + s * 22, 258); g.quadraticCurveTo(300 + s * 60, 240, 300 + s * 108, 262); g.stroke();
    g.lineWidth = 9; g.beginPath(); g.moveTo(300 + s * 98, 300); g.lineTo(300 + s * 140, 312); g.stroke();
    g.lineWidth = 6; g.beginPath(); g.ellipse(300 + s * 60, 300, 41, 19, 0, 0, 7); g.stroke();
  }
});
const maskG = new THREE.Group(); gal.add(maskG);
const browMat = new THREE.MeshBasicMaterial({ map: maskBrows, transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
{
  const base = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.52), K.phys(0xffffff, { map: maskBase, roughness: 0.3, metalness: 0.4, clearcoat: 0.6, transparent: true, alphaTest: 0.05 }));
  maskG.add(base);
  const brows = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.52), browMat); brows.position.z = 0.003; maskG.add(brows);
}
maskG.position.set(0, 1.5, 0);
const lblHero = K.labelSprite('УЛЬТРАМАРИН', { size: 0.15, color: '#9db4ff' }), lblMask = K.labelSprite('ТУТАНХАМОН', { size: 0.17, color: '#F2C14E' }), lblBrow = K.labelSprite('ЛАЗУРИТ', { size: 0.16, color: '#9db4ff' });
gal.add(lblHero, lblMask, lblBrow);
const galDust = K.makeDust({ n: 60, color: 0xf2d28a, size: 0.01, box: [3, 2.6, 1.5], center: [0, 1.5, 0.6] }); gal.add(galDust);

// ------------------------------------------------------------ timeline
function renderAt(t) {
  if (t < T.s2) return s1(t);
  if (t < T.s3) return s2(t);
  if (t < T.s4) return s3(t);
  if (t < T.s5) return s4(t);
  if (t < T.s6) return s5(t);
  return s6(t);
}

function s1(t) {
  only([scale, lblGold, lblBlue, rock1, lblLapis]);
  const tg = mark('gold', 1, 3.7), tl = mark('lapis', 2, 1.5);
  const tip = -easeBack((t - tg) / 0.9) * 0.2;     // blue side (right) goes down
  beam.rotation.z = tip + 0.012 * Math.sin(t * 6) * Math.exp(-t);
  for (const p of pans) p.hang.rotation.z = -beam.rotation.z;
  const pp = (i) => { pans[i].pan.updateWorldMatrix(true, false); return V.set(0, -0.42, 0).applyMatrix4(pans[i].pan.matrixWorld).clone(); };
  const pl = pp(0), pr = pp(1);
  lblGold.position.set(pl.x + 0.2, pl.y + 0.55, pl.z + 0.4); K.popSprite(lblGold, t, 0.5);
  lblBlue.position.set(pr.x - 0.2, pr.y + 0.55, pr.z + 0.4); K.popSprite(lblBlue, t, 0.8);
  // the raw stone rises in front at "лазуриттен"
  const r = easeBack((t - tl) / 0.7);
  rock1.visible = t > tl; rock1.scale.setScalar(Math.max(0.001, r)); rock1.position.set(0, 0.55 + 0.05 * Math.sin(t * 1.5), 1.0); rock1.rotation.set(0.3, t * 0.6, 0.1);
  lblLapis.position.set(0, 1.0, 1.0); K.popSprite(lblLapis, t, tl + 0.2);
  const k = easeInOut(t / T.s2), kr = easeInOut((t - tl + 0.3) / 1.2);
  K.look(lerp(lerp(-0.3, 0.3, k), 0.1, kr), lerp(lerp(2.1, 2.0, k), 1.1, kr), lerp(lerp(5.5, 5.1, k), 3.4, kr), 0, lerp(1.4, 0.85, kr), lerp(-0.2, 0.6, kr), 42);
  K.draw(studio, { strength: 0.28, threshold: 0.88 });
}

function s2(t) {
  const tm = mark('mines', 3, 5.0), ty = mark('years', 3, 6.9);
  for (const tc of torches) { const f = 0.85 + 0.15 * Math.sin(t * 23 + tc.x * 7) + 0.08 * Math.sin(t * 41 + tc.x); tc.f.scale.setScalar(0.35 * f); tc.l.intensity = 3 * f; }
  lblBad.position.set(0, 3.5, -4); K.popSprite(lblBad, t, T.s2 + 0.4, tm);
  lblPamir.position.set(3.4, 3.9, -6.8); K.popSprite(lblPamir, t, lineAt(3, 3.0), tm);
  lblYears.position.set(0, 1.5, 0.3); K.popSprite(lblYears, t, ty);
  // wide mountains -> push to the mine entrance
  const k = smooth((t - T.s2) / (tm - T.s2)), k2 = easeInOut((t - tm + 0.4) / 1.6);
  const pz = lerp(lerp(9.5, 8.2, k), 3.1, k2), py = lerp(lerp(2.6, 2.4, k), 1.1, k2);
  K.look(lerp(lerp(-0.6, 0.6, k), 0.25, k2), py, pz, 0, lerp(2.2, 0.85, k2), lerp(-3, 0, k2), 42);
  K.draw(mount, { strength: 0.4, threshold: 0.75, radius: 0.5 });
}

function s3(t) {
  const t0 = T.s3, t1 = T.s4 - 0.3;
  const prog = clamp((t - t0 - 0.2) / (t1 - t0 - 0.2));
  routeGeo.setDrawRange(0, Math.floor(prog * 300) * 8 * 6);
  const ts = mark('silk', 4, 1.4), tp = mark('passes', 4, 3.4);
  camels.forEach((c, i) => {
    const u = clamp(prog - 0.035 * i, 0, 1);
    route.getPointAt(u, V); c.position.set(V.x, 0.012, V.z);
    const tan = route.getTangentAt(u); c.rotation.y = Math.atan2(-tan.z, tan.x);
    c.userData.legs.forEach((l, j) => { l.rotation.z = 0.45 * Math.sin(t * 9 + j * Math.PI * (j % 2 ? 1 : 0.5) + i); });
    c.visible = prog > 0.035 * i;
  });
  mapPeaks.forEach((p, i) => K.popObj(p, t, (i < 3 ? t0 : tp - 0.3) + i * 0.08, 1e9, 1));
  const head = route.getPointAt(prog);
  lblBadM.position.copy(mapPt(1440, 380)).setY(0.45); K.popSprite(lblBadM, t, t0 + 0.2);
  lblSilk.position.set(head.x + 0.2, 0.6, head.z - 0.3); K.popSprite(lblSilk, t, ts);
  lblKm.position.copy(mapPt(760, 430)).setY(0.5); K.popSprite(lblKm, t, tp + 0.4);
  lblEu.position.copy(mapPt(330, 330)).setY(0.45); K.popSprite(lblEu, t, t1 - 0.6);
  // camera tracks the caravan from right (east) to left (west)
  const cx = lerp(head.x, 0, 0.25);
  K.look(cx + 0.3, 3.5, head.z + 1.9, cx, 0, head.z - 0.1, 42);
  K.draw(mapS, { strength: 0.2, threshold: 0.9 });
}

function s4(t) {
  only([mortar, wash, jar, podM, podW, podJ, lblUltra, latin, dust, sparkle]);
  const tgr = mark('grind', 5, 0.9), tw = mark('wash', 5, 4.1), tu = mark('ultra', 5, 5.7), tsea = mark('sea', 5, 7.4);
  // three stations left -> right: mortar, washing bowl, pigment jar
  podM.position.set(-1.1, 0, 0); mortar.position.set(-1.1, 0.36, 0);
  podW.position.set(0, 0, -0.1); wash.position.set(0, 0.36, -0.1);
  podJ.position.set(1.05, 0, 0); jar.position.set(1.05, 0.36, 0);
  // pestle pounds, chunks turn to powder
  const pound = t > tgr && t < tw ? Math.abs(Math.sin((t - tgr) * Math.PI * 1.4)) : 0;
  pestle.position.set(0.04, 0.42 + 0.28 * pound, 0); pestle.rotation.z = -0.25;
  const ground = smooth((t - tgr) / 2.6);
  chunks.forEach((c, i) => { c.scale.setScalar(Math.max(0.001, 1 - ground * (1 + i * 0.1))); });
  powderM.scale.set(1, 0.2 + 0.5 * ground, 1);
  for (let i = 0; i < NDust; i++) {
    const R = rng(i + 1), ph = ((t - tgr) * 1.4 + R()) % 1, on = t > tgr && t < tw ? 1 : 0;
    V.set(-1.1 + (R() - 0.5) * 0.4 * (0.4 + ph), 0.7 + ph * 0.5, (R() - 0.5) * 0.3);
    const s = on * (1 - ph); M4.makeScale(s, s, s).setPosition(V); dust.setMatrixAt(i, M4);
  }
  dust.instanceMatrix.needsUpdate = true;
  // washing: water turns deep blue
  const wk = smooth((t - tw) / 1.6);
  waterM.color.set(0x8fc8ff).lerp(new THREE.Color(ULTRA), wk); waterDisk.rotation.z = t * 0.8;
  // jar glows
  const jk = easeBack((t - tu) / 0.6);
  jar.scale.setScalar(Math.max(0.001, jk)); jar.visible = t > tu;
  jarPig.material.emissive.setHex(0x0c2aa0).multiplyScalar(1 + 0.5 * Math.sin(t * 3));
  lblUltra.position.set(1.05, 1.18, 0.2); K.popSprite(lblUltra, t, tu + 0.1);
  latin.position.set(1.0, 1.42, 0.2); K.popSprite(latin, t, tsea);
  sparkle.visible = t > tu; sparkle.userData.update(t, 0.6);
  // camera: mortar -> bowl -> jar
  const k1 = easeInOut((t - tw + 0.4) / 0.9), k2 = easeInOut((t - tu + 0.4) / 0.9);
  const cx = lerp(lerp(-1.1, 0, k1), 1.0, k2);
  K.look(cx + 0.15 * Math.sin(t * 0.4), 1.5, 2.6, cx, 0.65, 0, 42);
  K.draw(studio, { strength: 0.3, threshold: 0.85 });
}

function s5(t) {
  const th = mark('heroes', 6, 2.6), tm = mark('mask', 7, 1.4), tb = mark('brows', 7, 3.0);
  const toMask = t > lineAt(7, -0.15);
  painting.visible = !toMask; maskG.visible = toMask;
  const rk = smooth((t - th + 0.4) / 1.4);
  robeMat.opacity = rk; robeMat.emissive.setScalar(0.25 * rk);
  lblHero.position.set(0.25, 0.95, 0.3); K.popSprite(lblHero, t, th + 0.5, lineAt(7, -0.15));
  const bk = smooth((t - tb) / 0.6);
  browMat.opacity = bk * (0.85 + 0.15 * Math.sin(t * 4));
  lblMask.position.set(0, 2.42, 0.3); K.popSprite(lblMask, t, tm);
  lblBrow.position.set(0, 2.1, 0.3); K.popSprite(lblBrow, t, tb + 0.2);
  galDust.userData.update(t, 0.6);
  if (!toMask) {
    const k = smooth((t - T.s5) / (lineAt(7) - T.s5));
    K.look(lerp(-0.35, 0.2, k), 1.6, lerp(3.4, 2.9, k), 0, 1.5, 0, 42);
  } else {
    const k = smooth((t - lineAt(7)) / (T.s6 - lineAt(7))), kb = easeInOut((t - tb + 0.3) / 1.0);
    K.look(lerp(0.3, -0.1, k), lerp(1.6, 1.85, kb), lerp(lerp(3.2, 2.9, k), 1.9, kb), 0, lerp(1.5, 1.72, kb), 0, 42);
  }
  K.draw(gal, { strength: 0.35, threshold: 0.8 });
}

function s6(t) {
  const tp = mark('pyrite', 8, 2.0), tw = mark('wrist', 8, 3.0);
  if (t < tw) {
    only([heroBead, lblPyr, sparkle, podB]);
    podB.position.set(0, 0, 0);
    heroBead.position.set(0, 0.4 + 0.5, 0); heroBead.rotation.set(0.3, t * 0.35, 0); heroBead.scale.setScalar(0.5);
    heroBead.material.emissive.setHex(0x4a3608).multiplyScalar(1 + 1.2 * smooth((t - tp) / 0.5) * (0.7 + 0.3 * Math.sin(t * 6)));
    lblPyr.position.set(0.0, 1.32, 0.6); K.popSprite(lblPyr, t, tp + 0.1);
    sparkle.userData.update(t, 1);
    const k = smooth((t - T.s6) / (tw - T.s6));
    K.orbit(lerp(-0.3, 0.1, k), lerp(2.6, 2.1, k), lerp(1.3, 1.2, k), 0, 1.0, 0, 40);
  } else {
    only([podB, brLapis, sparkle]);
    brLapis.position.set(0, 0.4 + 0.065 + 0.03 * Math.sin(t * 1.5), 0); brLapis.rotation.set(0.18, t * 0.4, 0);
    K.popObj(brLapis, t, tw, 1e9, 1);
    sparkle.userData.update(t, 1);
    const k = smooth((t - tw) / (T.s7 - tw));
    K.orbit(lerp(-0.3, 0.2, k), lerp(2.6, 2.3, k), lerp(1.45, 1.35, k), 0, 0.55, 0, 40);
  }
  K.draw(studio, { strength: 0.35, threshold: 0.82 });
}

window.renderAt = renderAt;
window.READY = true;
