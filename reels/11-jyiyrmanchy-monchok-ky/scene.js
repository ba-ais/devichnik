// "Жыйырманчы мончок" for Melek Tash: a short drama with the flashlight trick.
// s1 the cord snaps in the kitchen, 20 beads scatter, s2 he finds 19, s3 lights off, flashlight on the floor,
// s4 low beam: long shadows, the 20th bead under the stove, s5 night: restringing by an old photo,
// s6 morning: mum counts the beads — 21, s7 the 21st bead is his amethyst.
import * as K from '/engine/lib3d.js';
const { THREE, T, clamp, lerp, smooth, easeOut, easeInOut, easeBack, lineAt, rng } = K;
const MK = T.marks || {};
const mark = (name, line, off = 0) => MK[name] ?? lineAt(line, off);
const V = new THREE.Vector3(), M4 = new THREE.Matrix4();
const MIX = ['carnelian', 'jade', 'moonstone', 'tiger', 'turquoise', 'rose', 'howlite', 'carnelian', 'jade', 'tiger', 'moonstone', 'turquoise', 'rose', 'howlite', 'carnelian', 'jade', 'moonstone', 'tiger', 'turquoise', 'rose'];
const BR = 0.032;

// ------------------------------------------------------------ kitchen (s1-s4, s6)
const kit = new THREE.Scene();
kit.environment = K.envTex; kit.environmentIntensity = 0.3;
const kSky = K.backdrop(kit, [[0, '#1a2a22'], [1, '#0e1712']]);
const kHemi = new THREE.HemisphereLight(0xfff4e6, 0x2a2a22, 0.45); kit.add(kHemi);
const kKey = new THREE.SpotLight(0xfff0dc, 16, 14, 0.8, 0.7, 1.3); kKey.position.set(-1.0, 3.6, 2.6); kKey.target.position.set(0.2, 0, -0.4);
kKey.castShadow = true; kKey.shadow.mapSize.set(2048, 2048); kKey.shadow.bias = -0.0004; kit.add(kKey, kKey.target);
const kSun = new THREE.DirectionalLight(0xffd9a0, 0); kSun.position.set(-3, 3, 1); kit.add(kSun);
{
  const tile = K.canvasTex(256, 256, (g, w) => { const s = w / 2; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#d9d2c0' : '#9fb3a2'; g.fillRect(i * s, j * s, s, s); } g.strokeStyle = 'rgba(60,60,50,0.35)'; g.lineWidth = 3; for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, w); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); } }, 1);
  tile.repeat.set(10, 10);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), K.phys(0xffffff, { map: tile, roughness: 0.35, clearcoat: 0.4 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; kit.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(10, 5), K.std(0x2f4a3a, { roughness: 0.9 })); wall.position.set(0, 2.5, -1.25); wall.receiveShadow = true; kit.add(wall);
  const cab = K.phys(0xefe9df, { roughness: 0.5, clearcoat: 0.3 }), top = K.std(0x3a3029, { roughness: 0.4 }), handle = K.goldMat();
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.78, 0.6), cab); c.position.set(-2.1 + i * 0.6, 0.47, -0.92); kit.add(c);
    const kick = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.08, 0.55), K.std(0x2a2420)); kick.position.set(-2.1 + i * 0.6, 0.04, -0.95); kit.add(kick);
    const hd = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.025, 0.03), handle); hd.position.set(-2.1 + i * 0.6, 0.78, -0.61); kit.add(hd);
  }
  const ct = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.05, 0.64), top); ct.position.set(-1.5, 0.885, -0.92); kit.add(ct);
  // stove on short legs with a dark gap underneath
  const stove = new THREE.Group(); kit.add(stove);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.78, 0.62), K.phys(0xf4f2ee, { roughness: 0.3, clearcoat: 0.6 })); body.position.y = 0.53; stove.add(body);
  const hob = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.02, 0.62), K.phys(0x111111, { roughness: 0.15, clearcoat: 1 })); hob.position.y = 0.93; stove.add(hob);
  for (const [x, z] of [[-0.18, -0.15], [0.18, -0.15], [-0.18, 0.15], [0.18, 0.15]]) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 8, 32), K.std(0x444444)); b.rotation.x = Math.PI / 2; b.position.set(x, 0.945, z); stove.add(b); }
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.4), K.phys(0x1a1a1a, { roughness: 0.1, clearcoat: 1 })); door.position.set(0, 0.5, 0.311); stove.add(door);
  const dh = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 12), handle); dh.rotation.z = Math.PI / 2; dh.position.set(0, 0.78, 0.34); stove.add(dh);
  for (const [x, z] of [[-0.32, -0.27], [0.32, -0.27], [-0.32, 0.27], [0.32, 0.27]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 8), K.std(0x222222)); l.position.set(x, 0.07, z); stove.add(l); }
  stove.position.set(0.75, 0, -0.93);
  // photo of grandma and mum on the counter
  const ph = K.canvasTex(300, 360, (g, w, h) => {
    g.fillStyle = '#c9a45c'; g.fillRect(0, 0, w, h); g.fillStyle = '#efe0c0'; g.fillRect(16, 16, w - 32, h - 32);
    const fig = (x, hc, body, sc) => { g.fillStyle = body; g.beginPath(); g.ellipse(x, 290, 55 * sc, 90 * sc, 0, Math.PI, 0); g.fill(); g.fillStyle = '#e8c4a0'; g.beginPath(); g.arc(x, 170 + (1 - sc) * 60, 34 * sc, 0, 7); g.fill(); g.fillStyle = hc; g.beginPath(); g.arc(x, 160 + (1 - sc) * 60, 36 * sc, Math.PI, 0); g.fill(); };
    fig(100, '#bbbbbb', '#6a4a7a', 1); fig(200, '#3a2618', '#2f6e4f', 0.85);
    g.fillStyle = 'rgba(120,80,40,0.25)'; g.fillRect(16, 16, w - 32, h - 32);
  });
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.3), K.std(0xffffff, { map: ph, roughness: 0.6 })); photo.position.set(-1.6, 1.06, -1.0); photo.rotation.x = -0.15; kit.add(photo);
  K.shadowAll(stove); kit.traverse((m) => { if (m.isMesh && m !== floor && m !== wall) { m.castShadow = true; m.receiveShadow = true; } });
}
const son = K.makePerson({ shirt: 0x2f5e8f, pants: 0x2b3245, h: 1.62 }); kit.add(son);
const mum = K.makePerson({ shirt: 0x8a3b5a, pants: 0x3a3045, hair: 0x2a1a12, bun: true, h: 1.58 }); kit.add(mum);
// mum's bracelet: 20 beads; bead 20 rolls under the stove
const beads = MIX.map((k, i) => { const b = K.makeBead(k, BR, 300 + i); kit.add(b); return b; });
const cord = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.003, 6, 64), K.std(0xe8e2d6)); kit.add(cord);
const brokenCord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...Array(8)].map((_, i) => new THREE.Vector3(i * 0.05, 0.003, 0.03 * Math.sin(i * 1.3)))), 40, 0.003, 5), K.std(0xe8e2d6)); kit.add(brokenCord);
const UNDER = new THREE.Vector3(0.95, BR, -0.78);         // the lost bead, just under the stove front
const BOWL = new THREE.Vector3(-0.5, 0, 0.4);
const bowl = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.12, 0], [0.16, 0.04], [0.17, 0.08], [0.16, 0.085], [0.14, 0.045], [0, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)), 48), K.phys(0xc9a45c, { metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide }));
bowl.position.copy(BOWL); bowl.castShadow = true; kit.add(bowl);
function pose(p, { y = 0, kneel = 0, lean = 0, reach = 0, armUp = 0, headDown = 0 } = {}) {
  const u = p.userData, s = 1;
  u.hips.position.y = lerp(0.82, 0.46, kneel) * (p === son ? 1.62 / 1.7 : 1.58 / 1.7);
  for (const l of u.legs) { l.hp.rotation.x = lerp(0, -0.15, kneel); l.kn.rotation.x = lerp(0, 1.55, kneel); }
  u.chest.rotation.x = lean; u.head.rotation.x = headDown;
  u.arms[0].sh.rotation.x = -reach; u.arms[1].sh.rotation.x = -reach - armUp; u.arms[1].el.rotation.x = -armUp * 0.8;
}
function poseS1() { son.position.set(-0.15, 0, 0.45); son.rotation.y = 0.35; pose(son, { reach: 0.9, armUp: 0.4, headDown: 0.35, lean: 0.1 }); }
poseS1(); son.updateMatrixWorld(true);
const HAND0 = son.userData.arms[1].hand.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.02, 0.06));
const sim = beads.map((b, i) => {
  const R = rng(500 + i), a = i / 20 * Math.PI * 2 + R() * 0.3;
  const p0 = new THREE.Vector3(HAND0.x + Math.cos(a) * 0.11, HAND0.y + Math.sin(a) * 0.11 * 0.3, HAND0.z + Math.sin(a) * 0.05);
  const sp = 0.6 + R() * 1.2;
  return { p0, v0: new THREE.Vector3(Math.cos(a) * sp, 0.4 + R() * 1.2, (R() - 0.3) * sp * 0.9), rot: new THREE.Euler(R() * 6, R() * 6, 0) };
});
function simAt(i, dt, out) {
  const s = sim[i], p = out.copy(s.p0), v = s.v0.clone(), h = 1 / 200;
  for (let x = 0; x < dt; x += h) {
    v.y -= 9.8 * h; p.addScaledVector(v, h);
    if (p.y < BR) { p.y = BR + (BR - p.y) * 0.4; v.y = Math.abs(v.y) > 0.3 ? -v.y * 0.4 : 0; v.x *= 0.8; v.z *= 0.8; }
    if (p.y <= BR + 0.001 && v.y === 0) { v.multiplyScalar(Math.exp(-1.6 * h)); }
    if (p.z < -0.5) { p.z = -0.5; v.z = Math.abs(v.z) * 0.4; }
    if (Math.abs(p.x) > 2.3) { v.x *= -0.4; p.x = Math.sign(p.x) * 2.3; }
  }
  return p;
}
const restPos = sim.map((_, i) => simAt(i, 6, new THREE.Vector3()).clone());
// the 20th bead: scripted roll under the stove
function lostBeadAt(dt, out) {
  const p0 = sim[19].p0, k = clamp(dt / 2.4);
  const e = 1 - Math.pow(1 - k, 2.2);
  out.set(lerp(p0.x, UNDER.x, e), BR + Math.abs(Math.sin(k * 9)) * (1 - k) * 0.25 * (k < 0.35 ? 1 : 0.3) + (k < 0.12 ? (p0.y - BR) * (1 - k / 0.12) : 0), lerp(p0.z, UNDER.z, e));
  return out;
}
// counter sprites
const numCache = {};
function numSprite(n, color = '#ffffff', size = 0.32) { const key = n + color; return numCache[key] ??= (() => { const s = K.textSprite(String(n), { size, color }); kit.add(s); return s; })(); }
const qMark = K.iconSprite(K.ICON.question, 0.28); kit.add(qMark);
// flashlight + low beam (shadow casting)
const torch = new THREE.Group(); kit.add(torch);
const torchLens = K.basic(0x333333);
{
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.26, 24), K.phys(0x1a1a1a, { roughness: 0.35, metalness: 0.6 })); body.rotation.z = Math.PI / 2; body.position.x = 0.13; torch.add(body);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.038, 0.07, 24), K.phys(0x222222, { metalness: 0.7, roughness: 0.3 })); head.rotation.z = Math.PI / 2; head.position.x = -0.03; torch.add(head);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.05, 24), torchLens); lens.rotation.y = -Math.PI / 2; lens.position.x = -0.066; torch.add(lens);
  K.shadowAll(torch, true, false);
}
const beamLight = new THREE.SpotLight(0xfff2d8, 0, 6, 0.42, 0.35, 1.0);
beamLight.castShadow = true; beamLight.shadow.mapSize.set(2048, 2048); beamLight.shadow.bias = -0.0002; beamLight.shadow.camera.near = 0.05;
kit.add(beamLight, beamLight.target);
const beamCone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.4, 40, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff2d8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
beamCone.geometry.translate(0, -1.2, 0); beamCone.scale.set(1, 1, 0.12); kit.add(beamCone);
const crumbs = [[0.15, 0.25, 0.012], [-0.3, -0.1, 0.018], [0.45, 0.05, 0.014], [-0.05, 0.45, 0.02]].map(([x, z, r], i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), K.std([0xc9a45c, 0x8a6a4a, 0xddd2bb, 0x6a7a5a][i], { roughness: 0.8 })); m.position.set(x, r, z); m.castShadow = true; kit.add(m); return m; });
const foundRing = K.iconSprite((g, w) => { g.strokeStyle = '#F2C14E'; g.lineWidth = 10; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 12, 0, 7); g.stroke(); }, 0.22); foundRing.material.depthTest = true; kit.add(foundRing);
// worn bracelet for the morning (21 beads, the last one amethyst)
const KINDS21 = [...MIX, 'amethyst'];
const brMum = K.makeBracelet({ kinds: KINDS21, n: 21, R: 0.075, r: 0.0115, seed: 3, spacer: false }); K.shadowAll(brMum); kit.add(brMum);
const amBead = brMum.userData.beads[20];
const sparkle = K.makeDust({ n: 60, color: 0xf2d28a, size: 0.008, box: [1.2, 0.9, 0.8], center: [0, 1.0, 0.2] }); kit.add(sparkle);

// ------------------------------------------------------------ s5 night desk
const desk = new THREE.Scene();
desk.environment = K.envTex; desk.environmentIntensity = 0.15;
K.backdrop(desk, [[0, '#07090c'], [1, '#0c0f14']]);
desk.add(new THREE.HemisphereLight(0x8aa0c8, 0x0a0a0a, 0.25));
const lampLight = new THREE.PointLight(0xffc27a, 9, 4, 1.4); lampLight.position.set(-0.35, 0.75, -0.1); lampLight.castShadow = true; lampLight.shadow.mapSize.set(1024, 1024); desk.add(lampLight);
{
  const wood = K.canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#6b4423'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(40,20,8,${0.1 + Math.random() * 0.2})`; g.lineWidth = 1 + Math.random() * 3; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + 6 * Math.sin(x / 50 + i)); g.stroke(); } }, [2, 1]);
  const table = new THREE.Mesh(new THREE.BoxGeometry(3, 0.06, 1.6), K.std(0xffffff, { map: wood, roughness: 0.6 })); table.position.y = -0.03; table.receiveShadow = true; desk.add(table);
  const lamp = new THREE.Group(); desk.add(lamp);
  const lm = K.phys(0xc9a45c, { metalness: 0.9, roughness: 0.3 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.03, 32), lm); base.position.y = 0.015; lamp.add(base);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.75, 12), lm); arm.position.set(0.08, 0.37, 0); arm.rotation.z = -0.22; lamp.add(arm);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.18, 32, 1, true), K.phys(0x16211a, { side: THREE.DoubleSide, roughness: 0.6 })); shade.position.set(0.18, 0.78, 0); shade.rotation.z = 0.7; lamp.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), K.basic(0xfff0c8)); bulb.position.set(0.14, 0.74, 0); lamp.add(bulb);
  lamp.position.set(-0.5, 0, -0.25); K.shadowAll(lamp);
}
const oldPhoto = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.36), K.std(0xffffff, { map: K.canvasTex(300, 360, (g, w, h) => {
  g.fillStyle = '#f2ead8'; g.fillRect(0, 0, w, h); g.fillStyle = '#7a6a58'; g.fillRect(16, 16, w - 32, h - 90);
  g.fillStyle = '#e0c2a0'; g.beginPath(); g.ellipse(w / 2, 170, 120, 40, -0.2, 0, 7); g.fill();          // wrist
  const cols = ['#c8471c', '#2f8a55', '#dfe3ea', '#a8661c', '#2fb3a8', '#e9a9b8', '#ecebe6'];
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; g.fillStyle = cols[i % 7]; g.beginPath(); g.arc(w / 2 + Math.cos(a) * 70, 170 + Math.sin(a) * 26, 11, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(120,90,50,0.3)'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#5a4a3a'; g.font = 'italic 26px Lora'; g.textAlign = 'center'; g.fillText('1998', w / 2, h - 34);
}), roughness: 0.7 }));
oldPhoto.position.set(0.42, 0.17, -0.35); oldPhoto.rotation.set(-0.25, -0.3, 0); oldPhoto.castShadow = true; desk.add(oldPhoto);
// hands + string with beads sliding on
const skin = K.phys(0xf1c7a3, { roughness: 0.55, sheen: 0.3 });
const handL = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.1, 8, 16), skin), handR = handL.clone();
handL.rotation.z = Math.PI / 2 - 0.3; handR.rotation.z = Math.PI / 2 + 0.3; desk.add(handL, handR);
const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.5, 8, 16), K.phys(0x2f5e8f, { roughness: 0.8 })), armR = armL.clone(); desk.add(armL, armR);
const strCurve = new THREE.CatmullRomCurve3([[-0.3, 0.14, 0.15], [-0.1, 0.11, 0.2], [0.1, 0.11, 0.2], [0.3, 0.14, 0.15]].map((p) => new THREE.Vector3(...p)));
const strMesh = new THREE.Mesh(new THREE.TubeGeometry(strCurve, 60, 0.0025, 5), K.std(0xe8e2d6)); desk.add(strMesh);
const strBeads = MIX.map((k, i) => { const b = K.makeBead(k, 0.017, 700 + i); desk.add(b); return b; });
const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 40), K.std(0x16211a, { roughness: 0.9 })); tray.position.set(0.05, 0.01, -0.12); desk.add(tray);
const deskDust = K.makeDust({ n: 40, color: 0xffd9a0, size: 0.005, box: [1.2, 0.8, 0.8], center: [0, 0.4, 0] }); desk.add(deskDust);

// ------------------------------------------------------------ timeline
function renderAt(t) {
  if (t < T.s5) return kitchen(t);
  if (t < T.s6) return s5(t);
  return morning(t);
}


function kitchen(t) {
  const tsnap = mark('snap', 1, 1.2), toff = mark('off', 4, 1.2), ttorch = mark('torch', 4, 1.9), tbeam = mark('beam', 4, 3.4);
  const tsh = mark('shadows', 5, 1.6), tst = mark('stove', 5, 3.4), tfound = mark('found', 5, 4.6), t19 = mark('n19', 3, 0.4), tmiss = mark('missing', 3, 2.2);
  mum.visible = false; brMum.visible = false; sparkle.visible = false;
  for (const k in numCache) numCache[k].visible = false;
  // night: lights off
  const dark = smooth((t - toff) / 0.35);
  kHemi.intensity = lerp(0.45, 0.04, dark); kKey.intensity = lerp(16, 0, dark); kit.environmentIntensity = lerp(0.3, 0.03, dark);
  kSun.intensity = 0;
  // son
  son.visible = true;
  const kneel = smooth((t - T.s2 + 0.6) / 0.8);
  if (t < T.s2) { poseS1(); K.blink(son, t); }
  else if (t < T.s3) { son.position.set(-1.0, 0, 0.05); son.rotation.y = 0.9; pose(son, { kneel, lean: 0.6, reach: 1.0, headDown: 0.3 }); K.blink(son, t); }
  else { son.position.set(1.95, 0, -0.1); son.rotation.y = -1.6; pose(son, { kneel: 1, lean: 0.9, reach: 1.25, headDown: 0.5 }); }
  // beads
  cord.visible = t < tsnap; brokenCord.visible = t >= tsnap && t < T.s3;
  cord.position.copy(HAND0); cord.rotation.set(1.3, 0, 0);
  brokenCord.position.set(-0.2, 0, 0.2);
  beads.forEach((b, i) => {
    if (t < tsnap) { b.position.set(HAND0.x + Math.cos(i / 20 * 6.283) * 0.11, HAND0.y + Math.sin(i / 20 * 6.283) * 0.11 * Math.cos(1.3), HAND0.z + Math.sin(i / 20 * 6.283) * 0.11 * Math.sin(1.3)); b.visible = true; return; }
    const dt = t - tsnap;
    if (i === 19) { lostBeadAt(dt, b.position); b.rotation.z = -dt * 6 * (1 - clamp(dt / 2.4)); b.visible = true; return; }
    // collected one by one into the bowl during s2
    const tc = T.s2 + 0.3 + i * ((t19 + 0.8 - T.s2) / 19);
    if (t < tc) { simAt(i, Math.min(dt, 6), b.position); b.rotation.set(sim[i].rot.x + b.position.z / BR, 0, sim[i].rot.z - b.position.x / BR); b.visible = t < T.s3; }
    else {
      const k = easeInOut((t - tc) / 0.35), R = rng(900 + i);
      const inBowl = V.set(BOWL.x + (R() - 0.5) * 0.14, 0.055 + R() * 0.03, BOWL.z + (R() - 0.5) * 0.14);
      b.position.lerpVectors(restPos[i], inBowl, k); b.position.y += Math.sin(k * Math.PI) * 0.25;
      b.visible = true;
    }
  });
  bowl.visible = t > T.s2 - 0.2;
  // counter 1..19, then "20?"
  if (t > T.s2 && t < T.s3) {
    const n = beads.slice(0, 19).filter((_, i) => t >= T.s2 + 0.3 + i * ((t19 + 0.8 - T.s2) / 19) + 0.3).length;
    if (n > 0) { const s = numSprite(n + '/20', n === 19 ? '#F2C14E' : '#ffffff', 0.14); s.visible = true; s.position.set(BOWL.x, 0.42, BOWL.z); }
  }
  qMark.position.set(BOWL.x + 0.3, 0.5, BOWL.z); qMark.userData.base = [0.14, 0.14]; K.popSprite(qMark, t, tmiss, T.s3 - 0.1);
  // flashlight on the floor + low beam sweep
  torch.visible = t > ttorch - 0.2;
  torch.position.set(1.85, 0.055, -0.55);
  const sweep = smooth((t - tsh) / (tst - tsh + 0.4));
  const aim = new THREE.Vector3(lerp(-1.0, UNDER.x - 2.0, sweep), 0.03, lerp(0.6, UNDER.z - 0.15, sweep));
  torch.lookAt(aim); torch.rotateY(Math.PI / 2);
  const on = t > tbeam ? smooth((t - tbeam) / 0.12) : 0;
  torchLens.color.setScalar(lerp(0.2, 1, on));
  beamLight.position.set(1.78, 0.06, -0.55); beamLight.target.position.copy(aim); beamLight.intensity = 18 * on;
  beamCone.position.copy(beamLight.position); beamCone.lookAt(aim); beamCone.rotateX(-Math.PI / 2); beamCone.material.opacity = 0.05 * on;
  crumbs.forEach((c) => (c.visible = t > T.s3));
  foundRing.position.set(UNDER.x, 0.06, UNDER.z + 0.05); K.popSprite(foundRing, t, tfound);
  // cameras
  if (t < T.s2) {
    const kb = easeInOut((t - tsnap + 0.2) / 1.4), km = smooth((t - mark('mom', 2, 0.4) + 0.5) / 1.5);
    const px = lerp(lerp(0.4, 0.55, kb), -1.15, km), py = lerp(lerp(1.4, 0.9, kb), 1.15, km), pz = lerp(lerp(2.4, 2.1, kb), 0.15, km);
    K.look(px, py, pz, lerp(lerp(-0.05, 0.1, kb), -1.6, km), lerp(lerp(0.95, 0.15, kb), 1.0, km), lerp(lerp(0.2, -0.1, kb), -1.0, km), 42);
  } else if (t < T.s3) {
    const k = smooth((t - T.s2) / (T.s3 - T.s2));
    K.look(lerp(0.55, 0.4, k), lerp(0.95, 0.85, k), lerp(1.75, 1.55, k), -0.6, 0.3, 0.2, 42);
  } else if (t < T.s4) {
    const k = smooth((t - T.s3) / (T.s4 - T.s3));
    K.look(lerp(0.6, 1.0, k), lerp(1.3, 0.55, k), lerp(1.8, 1.0, k), 1.6, lerp(0.4, 0.1, k), -0.5, 42);
  } else {
    // floor level: long shadows, then the stove gap
    const k = smooth((t - T.s4) / (tst - T.s4)), k2 = easeInOut((t - tst + 0.3) / 1.4);
    K.look(lerp(lerp(-0.6, -0.2, k), 0.35, k2), lerp(0.22, 0.16, k2), lerp(lerp(1.3, 1.1, k), 0.15, k2), lerp(0.2, UNDER.x, k2), 0.03, lerp(0.1, UNDER.z, k2), 42);
  }
  K.draw(kit, { strength: 0.22, threshold: 0.93 });
}

function s5(t) {
  const tp = mark('photo', 6, 1.4), tt = mark('thread', 6, 4.6);
  const n = Math.floor(clamp((t - T.s5 - 0.3) / (T.s6 - T.s5 - 0.6)) * 20.999);
  strBeads.forEach((b, i) => {
    const slot = clamp(0.06 + i * 0.044, 0, 1);
    if (i < n) { strCurve.getPointAt(slot, b.position); b.visible = true; }
    else if (i === n) { const k = ((t - T.s5 - 0.3) / (T.s6 - T.s5 - 0.6)) * 20.999 - n; const p = strCurve.getPointAt(slot); b.position.set(lerp(0.05, p.x, k), lerp(0.04, p.y, k) + Math.sin(k * Math.PI) * 0.05, lerp(-0.12, p.z, k)); b.visible = true; }
    else { const R = rng(i + 3); b.position.set(0.05 + (R() - 0.5) * 0.26, 0.037, -0.12 + (R() - 0.5) * 0.26); b.visible = true; }
  });
  const end = strCurve.getPointAt(clamp(0.06 + n * 0.044, 0, 1));
  handR.position.set(end.x + 0.06, 0.15, end.z + 0.03); handL.position.set(-0.32, 0.16, 0.17);
  armR.position.set(end.x + 0.25, 0.2, 0.45); armR.rotation.set(1.2, 0, 0.5); armL.position.set(-0.45, 0.2, 0.5); armL.rotation.set(1.2, 0, -0.4);
  lampLight.intensity = 9 * (0.97 + 0.03 * Math.sin(t * 13));
  deskDust.userData.update(t, 0.7);
  const k = smooth((t - T.s5) / (T.s6 - T.s5)), kp = easeInOut((t - tp + 0.3) / 0.9) * (1 - easeInOut((t - tt + 0.6) / 0.9));
  K.look(lerp(lerp(-0.25, 0.15, k), 0.55, kp), lerp(0.75, 0.55, k), lerp(lerp(1.3, 1.05, k), 0.75, kp), lerp(0.0, 0.42, kp), lerp(0.12, 0.17, kp), lerp(0.1, -0.35, kp), 42);
  K.draw(desk, { strength: 0.4, threshold: 0.75 });
}

function morning(t) {
  const tw = mark('wear', 7, 1.8), tc = mark('count', 7, 3.2), t21 = mark('n21', 8, 0), town = mark('own', 9, 2.8), tam = mark('amethyst', 9, 4.0);
  for (const k in numCache) numCache[k].visible = false;
  beads.forEach((b) => (b.visible = false)); cord.visible = brokenCord.visible = bowl.visible = torch.visible = false;
  crumbs.forEach((c) => (c.visible = false)); qMark.visible = false; foundRing.visible = false;
  beamLight.intensity = 0; beamCone.material.opacity = 0;
  kHemi.intensity = 0.5; kKey.intensity = 14; kit.environmentIntensity = 0.35; kSun.intensity = 1.3;
  son.visible = t > T.s7; son.position.set(0.55, 0, 0.35); son.rotation.y = -0.7; pose(son, {}); K.blink(son, t, 2);
  mum.visible = true; mum.position.set(-0.35, 0, 0.3); mum.rotation.y = 0.45;
  pose(mum, { armUp: 1.0, headDown: 0.45 + 0.05 * Math.sin(t), lean: 0.08 });
  K.blink(mum, t, 1);
  mum.userData.mouth.scale.set(1, t > t21 ? 1.6 : 1, 1);
  // bracelet on her right wrist
  mum.updateMatrixWorld(true);
  const hand = mum.userData.arms[1].hand; hand.getWorldPosition(V);
  brMum.visible = true; brMum.position.copy(V).add(new THREE.Vector3(0, 0.07, 0)); brMum.rotation.set(0.2 + mum.userData.arms[1].sh.rotation.x, mum.rotation.y, 0);
  // counting: numbers float over the beads
  if (t > tc && t < t21) { const n = Math.min(20, 1 + Math.floor((t - tc) / ((t21 - tc) / 20))); const s = numSprite(n, '#ffffff', 0.07); s.visible = true; s.position.copy(brMum.position).add(V.set(0.0, 0.13, 0.05)); }
  if (t >= t21 && t < T.s7) { const s = numSprite(21, '#F2C14E', 0.11); s.visible = true; s.position.copy(brMum.position).add(V.set(0, 0.15, 0.05)); const k = easeBack((t - t21) / 0.4); s.scale.set(s.userData.base[0] * k, s.userData.base[1] * k, 1); }
  amBead.material.emissive = amBead.material.emissive || new THREE.Color();
  amBead.material.emissive.setHex(0x3a1a66).multiplyScalar(smooth((t - tam) / 0.6) * (0.7 + 0.3 * Math.sin(t * 4)));
  sparkle.visible = t > T.s7; sparkle.position.copy(brMum.position).sub(V.set(0, 1.0, 0.2)); sparkle.userData.update(t, 0.8);
  if (t < T.s7) {
    const k = smooth((t - T.s6) / (tc - T.s6)), kc = easeInOut((t - tc + 0.4) / 1.0);
    const tgt = brMum.position;
    K.look(lerp(lerp(0.4, 0.3, k), tgt.x + 0.18, kc), lerp(1.35, tgt.y + 0.15, kc), lerp(lerp(1.9, 1.6, k), tgt.z + 0.55, kc), lerp(-0.3, tgt.x, kc), lerp(1.2, tgt.y, kc), lerp(0.2, tgt.z, kc), 42);
  } else {
    // macro on the 21st bead
    amBead.getWorldPosition(V);
    const k = easeInOut((t - T.s7) / 2.0), ko = smooth((t - town) / (T.card - town));
    const tgt = V.clone();
    K.look(lerp(tgt.x + 0.5, tgt.x + 0.12, k) + 0.05 * Math.sin(t * 0.5), lerp(tgt.y + 0.3, tgt.y + 0.06, k), lerp(tgt.z + 0.8, tgt.z + 0.22 + 0.15 * ko, k), tgt.x, tgt.y, tgt.z, 42);
  }
  K.draw(kit, { strength: 0.25, threshold: 0.92 });
}

window.renderAt = renderAt;
window.READY = true;
