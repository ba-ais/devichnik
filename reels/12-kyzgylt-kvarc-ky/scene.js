// "Кызгылт кварц" for Melek Tash — rose quartz, detailed look (depth of field, light shafts, bokeh, film grade).
// s1 velvet showcase: a ghost crystal shatters, rose quartz is massive; s2 pegmatite mine with mica + feldspar;
// s3 lab: "Ti?" crossed out, dive into the microscope: fibres scatter light pink; s4 star rose quartz sphere;
// s5 sunset room, light through blinds, the bracelet fades; s6 jeweller's desk: real vs glass under a loupe; s7+ footage.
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

// ------------------------------------------------------------ A: velvet showcase (s1, s4)
const vel = new THREE.Scene();
vel.environment = K.envTex; vel.environmentIntensity = 0.35;
vel.background = new THREE.Color(0x14070c);
const velvetTex = K.canvasTex(1024, 512, (g, w, h) => {
  const R = rng(4);
  for (let x = 0; x < w; x++) { const f = 0.5 + 0.5 * Math.sin(x / 38 + Math.sin(x / 97) * 2); const v = 40 + 30 * f; g.fillStyle = `rgb(${v + 30},${v * 0.35},${v * 0.55})`; g.fillRect(x, 0, 1, h); }
  for (let i = 0; i < 40000; i++) { g.fillStyle = `rgba(255,220,230,${R() * 0.05})`; g.fillRect(R() * w, R() * h, 1, 1); }
});
{
  // curved cyclorama of velvet with folds
  const geo = new THREE.PlaneGeometry(14, 8, 160, 40);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.12 * Math.sin(x * 2.2 + Math.sin(y * 0.8)) + 0.05 * Math.sin(x * 6.3 + y)); }
  geo.computeVertexNormals();
  const cyc = new THREE.Mesh(geo, K.phys(0xffffff, { map: velvetTex, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0xff9ab4), sheenRoughness: 0.35 }));
  cyc.position.set(0, 3.2, -3.2); cyc.receiveShadow = true; vel.add(cyc);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), K.phys(0x2a0e18, { roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.2 }));
  fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; vel.add(fl);
}
vel.add(new THREE.HemisphereLight(0xffe6ee, 0x200810, 0.35));
const vKey = new THREE.SpotLight(0xfff0e8, 20, 14, 0.42, 0.7, 1.4); vKey.position.set(1.6, 5.2, 2.4); vKey.target.position.set(0, 0.8, 0);
vKey.castShadow = true; vKey.shadow.mapSize.set(2048, 2048); vKey.shadow.bias = -0.0004; vel.add(vKey, vKey.target);
const vRim = new THREE.SpotLight(0xff8fb0, 30, 10, 0.5, 0.8, 1.5); vRim.position.set(-2.5, 2.6, -2.2); vRim.target.position.set(0, 0.9, 0); vel.add(vRim, vRim.target);
const vShaft = shaft(0xffe8ee, 0.05, 1.1, 5.2, 0.07); vShaft.position.set(1.6, 5.2, 2.4); vShaft.lookAt(0, 0.8, 0); vShaft.rotateX(-Math.PI / 2); vel.add(vShaft);
const velBokeh = bokehField(vel, { n: 46, center: [0, 2.2, -2.6], box: [8, 4.5, 0.6] });
const velDust = K.makeDust({ n: 110, color: 0xffe0ea, size: 0.008, box: [3, 3, 2.5], center: [0.3, 1.6, 0.6], seed: 12 }); vel.add(velDust);
const pod = K.makePodium(0.7, 0.5); vel.add(pod);
const chunkMat = roseMat({ roughness: 0.22, bumpMap: cloudTex(31), bumpScale: 1.5 });
const chunk = new THREE.Mesh(rough(0.42, 5, 5), chunkMat); chunk.scale.set(1.1, 0.85, 0.95); chunk.castShadow = true; vel.add(chunk);
const chunkCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 3), new THREE.MeshBasicMaterial({ map: cloudTex(3, '#f7c6d2'), transparent: true, opacity: 0.35, depthWrite: false }));
chunk.add(chunkCore);
const others = [[-1.25, 0.0, -0.6, 0.3, 11], [1.3, 0.0, -0.8, 0.26, 12], [-0.85, 0.0, 0.7, 0.18, 13], [0.95, 0.0, 0.55, 0.2, 14], [-1.9, 0, -1.6, 0.35, 15], [2.0, 0, -1.7, 0.3, 16]].map(([x, y, z, r, s]) => {
  const m = new THREE.Mesh(rough(r, s, 4), chunkMat); m.position.set(x, r * 0.65, z); m.rotation.set(s, s * 2, 0); m.castShadow = true; vel.add(m); return m;
});
// ghost hexagonal crystal that shatters
const ghost = new THREE.Group(); vel.add(ghost);
const ghostGeo = K.crystalGeo(0.36, 0.95, 0.5);
const ghostEdges = new THREE.LineSegments(new THREE.EdgesGeometry(ghostGeo, 10), new THREE.LineBasicMaterial({ color: 0xf2c97a, transparent: true, opacity: 0.9, toneMapped: false }));
const ghostFaces = new THREE.Mesh(ghostGeo, new THREE.MeshBasicMaterial({ color: 0xffd6e2, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
ghost.add(ghostFaces, ghostEdges);
const shards = [];
{
  const R = rng(77);
  for (let i = 0; i < 36; i++) {
    const g = new THREE.TetrahedronGeometry(0.05 + R() * 0.07, 0);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: i % 3 ? 0xffd6e2 : 0xf2c97a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    const a = R() * 6.283, y = R() * 1.3;
    m.userData = { p0: new THREE.Vector3(Math.cos(a) * 0.33, y, Math.sin(a) * 0.33), v: new THREE.Vector3(Math.cos(a) * (0.6 + R()), 0.5 + R() * 1.2, Math.sin(a) * (0.6 + R())), w: new THREE.Vector3(R() * 8, R() * 8, R() * 8) };
    vel.add(m); shards.push(m);
  }
}
const xIcon = K.iconSprite(K.ICON.cross, 0.36); vel.add(xIcon);
const lblCr = K.labelSprite('КРИСТАЛЛ', { size: 0.15 }), lblMass = K.labelSprite('КЕСЕК', { size: 0.17, color: '#F7B6C8' });
vel.add(lblCr, lblMass);
// s4: polished sphere on a gold stand, penlight behind
const sphereG = new THREE.Group(); vel.add(sphereG);
const sphMat = roseMat({ roughness: 0.05, transmission: 0.62, clearcoat: 1, clearcoatRoughness: 0.02, flatShading: false });
const sph = new THREE.Mesh(new THREE.SphereGeometry(0.42, 96, 64), sphMat); sph.castShadow = true; sphereG.add(sph);
const sphCloud = new THREE.Mesh(new THREE.SphereGeometry(0.36, 64, 48), new THREE.MeshBasicMaterial({ map: cloudTex(8), transparent: true, opacity: 0.28, depthWrite: false })); sphereG.add(sphCloud);
{
  const stand = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 16, 64), K.goldMat()); stand.rotation.x = Math.PI / 2; stand.position.y = -0.39; sphereG.add(stand);
  for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.16, 8), K.goldMat()); leg.position.set(Math.cos(a) * 0.2, -0.47, Math.sin(a) * 0.2); sphereG.add(leg); }
  K.shadowAll(sphereG, true, false);
}
const pen = new THREE.Group(); vel.add(pen);
const penTip = new THREE.Mesh(new THREE.CircleGeometry(0.022, 20), K.basic(0x444444));
{
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 20), K.phys(0x1c1c1c, { metalness: 0.7, roughness: 0.3 })); body.rotation.x = Math.PI / 2; body.position.z = -0.25; pen.add(body);
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.2), K.goldMat()); clip.position.set(0, 0.03, -0.3); pen.add(clip);
  penTip.position.z = 0.001; pen.add(penTip);
}
const penLight = new THREE.PointLight(0xfff4f8, 0, 3, 1.5); vel.add(penLight);
const sphGlow = glow(0xff9ab6, 1.6, 0); vel.add(sphGlow);
const starTex = K.canvasTex(512, 512, (g, w) => {
  g.translate(w / 2, w / 2); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); const gr = g.createLinearGradient(0, 0, w / 2, 0); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.5, 'rgba(255,220,235,0.35)'); gr.addColorStop(1, 'rgba(255,200,220,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, -5); g.lineTo(w / 2, 0); g.lineTo(0, 5); g.fill(); g.restore(); }
  const c = g.createRadialGradient(0, 0, 0, 0, 0, 40); c.addColorStop(0, 'rgba(255,255,255,1)'); c.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = c; g.fillRect(-40, -40, 80, 80);
});
const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false })); star.renderOrder = 12; vel.add(star);
const lblStar = K.labelSprite('6 НУРЛУУ ЖЫЛДЫЗ', { size: 0.13, color: '#F7B6C8' }); vel.add(lblStar);
const VEL_ALL = [pod, chunk, ...others, ghost, ...shards, xIcon, lblCr, lblMass, sphereG, pen, sphGlow, star, lblStar];

// ------------------------------------------------------------ B: pegmatite mine (s2)
const mine = new THREE.Scene();
mine.environment = K.envTex; mine.environmentIntensity = 0.08;
mine.background = new THREE.Color(0x050403);
mine.fog = new THREE.FogExp2(0x0b0806, 0.09);
const graniteTex = K.canvasTex(1024, 1024, (g, w, h) => {
  const R = rng(21); g.fillStyle = '#6a5d55'; g.fillRect(0, 0, w, h);
  const poly = (cx, cy, r, col) => { g.fillStyle = col; g.beginPath(); const n = 5 + Math.floor(R() * 4); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R() * 0.5, rr = r * (0.6 + R() * 0.6); g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.fill(); };
  for (let i = 0; i < 900; i++) { const c = R(); poly(R() * w, R() * h, 10 + R() * 45, c < 0.3 ? '#b8907e' : c < 0.6 ? '#c9c0b6' : c < 0.9 ? '#7d7a78' : '#3a3532'); }
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${R() * 0.25})`; g.fillRect(R() * w, R() * h, 2, 2); }
  for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(255,250,235,${0.4 + R() * 0.6})`; g.fillRect(R() * w, R() * h, 2, 1); }
}, [5, 3]);
const graniteBump = graniteTex;
{
  const geo = new THREE.CylinderGeometry(2.0, 2.0, 16, 96, 64, true);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const n = K.noise3(V.x * 1.3, V.y * 0.7, V.z * 1.3, 3) * 0.28 + K.noise3(V.x * 4, V.y * 3, V.z * 4, 9) * 0.08; const k = 1 + n; p.setXYZ(i, V.x * k, V.y, V.z * k); }
  geo.computeVertexNormals();
  const tunnel = new THREE.Mesh(geo, K.std(0xffffff, { map: graniteTex, bumpMap: graniteBump, bumpScale: 0.6, roughness: 0.85, side: THREE.BackSide }));
  tunnel.rotation.x = Math.PI / 2; tunnel.position.set(0, 1.4, -5); tunnel.receiveShadow = true; mine.add(tunnel);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 16), K.std(0x2a2420, { roughness: 1, map: graniteTex })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -5); floor.receiveShadow = true; mine.add(floor);
  // rails
  for (const x of [-0.35, 0.35]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 16), K.phys(0x6b625a, { metalness: 0.8, roughness: 0.45 })); r.position.set(x, 0.07, -5); mine.add(r); }
  for (let i = 0; i < 26; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.05, 0.14), K.std(0x4a3420, { roughness: 1 })); s.position.set(0, 0.025, 2 - i * 0.6); s.receiveShadow = true; mine.add(s); }
  // timber supports
  const wood = K.std(0x5a3c22, { roughness: 0.95 });
  for (let i = 0; i < 6; i++) {
    const z = 1.2 - i * 2.3;
    for (const x of [-1.45, 1.45]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.5, 0.18), wood); post.position.set(x, 1.25, z); post.castShadow = post.receiveShadow = true; mine.add(post); }
    const cap = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.2, 0.2), wood); cap.position.set(0, 2.55, z); cap.castShadow = true; mine.add(cap);
  }
  // rubble
  const R = rng(5), rub = new THREE.InstancedMesh(rough(0.06, 3, 1), K.std(0x5e544c, { roughness: 1, flatShading: true }), 140);
  for (let i = 0; i < 140; i++) { const side = R() < 0.5 ? -1 : 1; M4.compose(V.set(side * (0.7 + R() * 0.8), 0.03, 2 - R() * 13), Q.setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)), S.setScalar(0.5 + R() * 2.2)); rub.setMatrixAt(i, M4); }
  rub.castShadow = rub.receiveShadow = true; mine.add(rub);
}
// minerals in the walls
const roseVein = new THREE.Group(); mine.add(roseVein);
const veinMat = roseMat({ roughness: 0.35, emissive: new THREE.Color(0x5a1626), bumpMap: cloudTex(32), bumpScale: 2 });
{ const big = new THREE.Mesh(rough(0.7, 40, 4), veinMat); big.scale.set(1.3, 0.9, 0.6); roseVein.add(big); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(rough(0.3, 41 + i, 3), veinMat); m.position.set(-0.9 + i * 0.6, -0.5 + (i % 2) * 0.9, 0.1); m.scale.set(1.2, 0.8, 0.5); roseVein.add(m); } }
roseVein.position.set(1.15, 0.9, -6.2); roseVein.rotation.y = -0.9;
const veinGlow = glow(0xff7fa2, 2.4, 0.18); veinGlow.position.set(1.0, 1.3, -6.2); mine.add(veinGlow);
const micaBooks = new THREE.Group(); mine.add(micaBooks);
{
  const micaM = K.phys(0x9a8a6a, { metalness: 0.85, roughness: 0.22, clearcoat: 1, iridescence: 0.6 });
  const R = rng(9);
  for (let b = 0; b < 4; b++) {
    const book = new THREE.Group();
    for (let i = 0; i < 9; i++) { const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.16 - i * 0.004, 0.16 - i * 0.004, 0.012, 6), micaM); pl.position.y = i * 0.014; pl.rotation.y = R() * 0.08; book.add(pl); }
    book.position.set(b * 0.24, b * 0.1, b * 0.05); book.rotation.set(0.3 + R() * 0.5, R(), 1.3 + R() * 0.4); micaBooks.add(book);
  }
  micaBooks.position.set(-1.35, 1.2, -3.4); micaBooks.rotation.y = 0.6; K.shadowAll(micaBooks);
}
const feld = new THREE.Group(); mine.add(feld);
{
  const fm = K.phys(0xf2e2d6, { roughness: 0.5, clearcoat: 0.3 });
  const R = rng(13);
  for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new K.RoundedBoxGeometry(0.4 + R() * 0.3, 0.3 + R() * 0.3, 0.3, 1, 0.02), fm); b.position.set(i * 0.28, (i % 2) * 0.25, -R() * 0.2); b.rotation.set(R() * 0.4, R() * 0.6, R() * 0.4); b.castShadow = true; feld.add(b); }
  feld.position.set(0.95, 0.35, -4.4); feld.rotation.y = -0.8;
}
// lantern + light from a crack above
const lantern = new THREE.Group(); mine.add(lantern);
const lanternLight = new THREE.PointLight(0xffa04a, 16, 8, 1.5); lanternLight.castShadow = true; lanternLight.shadow.mapSize.set(1024, 1024); lanternLight.shadow.bias = -0.002;
const flame = glow(0xffb060, 0.5, 0.9);
{
  const frame = K.phys(0x2a2420, { metalness: 0.8, roughness: 0.4 });
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.1, 6), frame); top.position.y = 0.17; lantern.add(top);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 6), frame); base.position.y = -0.12; lantern.add(base);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.26, 6), frame); bar.position.set(Math.cos(a) * 0.095, 0.02, Math.sin(a) * 0.095); lantern.add(bar); }
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.24, 6, 1, true), K.phys(0xfff0d8, { transparent: true, opacity: 0.25, roughness: 0.1, emissive: new THREE.Color(0x6a3a10), side: THREE.DoubleSide, depthWrite: false })); glass.position.y = 0.02; lantern.add(glass);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 8, 20), frame); hook.position.y = 0.25; lantern.add(hook);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 4), frame); chain.position.y = 0.42; lantern.add(chain);
  flame.position.y = 0.02; lantern.add(flame); lanternLight.position.y = 0.0; lantern.add(lanternLight);
}
lantern.position.set(-0.6, 2.0, -1.1);
const crackShaft = shaft(0xcfe0ff, 0.04, 0.7, 3.2, 0.09); crackShaft.position.set(0.5, 3.3, -6.0); crackShaft.rotation.set(0.25, 0, -0.15); mine.add(crackShaft);
const crackLight = new THREE.SpotLight(0xbcd2ff, 14, 7, 0.3, 0.8, 1.3); crackLight.position.set(0.5, 3.3, -6.0); crackLight.target.position.set(0.95, 0.6, -6.4); mine.add(crackLight, crackLight.target);
const mineDust = K.makeDust({ n: 140, color: 0xffd8b0, size: 0.006, box: [2.6, 2.4, 8], center: [0, 1.3, -3.5], seed: 31 }); mine.add(mineDust);
mine.add(new THREE.HemisphereLight(0x9a8a7a, 0x100c08, 0.25));
const lblPeg = K.labelSprite('ПЕГМАТИТ', { size: 0.26 }), lblMica = K.labelSprite('СЛЮДА', { size: 0.22, color: '#F2C14E' }), lblFeld = K.labelSprite('ТАЛАА ШПАТЫ', { size: 0.2, color: '#f0b8a0' }), lblRose = K.labelSprite('КЫЗГЫЛТ КВАРЦ', { size: 0.2, color: '#F7B6C8' });
mine.add(lblPeg, lblMica, lblFeld, lblRose);

// ------------------------------------------------------------ C: lab + inside the stone (s3)
const lab = new THREE.Scene();
lab.environment = K.envTex; lab.environmentIntensity = 0.3;
lab.background = new THREE.Color(0x0b1210);
lab.add(new THREE.HemisphereLight(0xe8f0ff, 0x101410, 0.35));
const labKey = new THREE.SpotLight(0xfff4e8, 11, 8, 0.5, 0.8, 1.4); labKey.position.set(1.2, 2.6, 1.6); labKey.target.position.set(0, 0.5, 0); labKey.castShadow = true; labKey.shadow.mapSize.set(2048, 2048); lab.add(labKey, labKey.target);
const labBokeh = bokehField(lab, { n: 34, colors: [0x9fd8ff, 0xf2c97a, 0xffffff], center: [0, 1.4, -3.2], box: [6, 3, 0.8], size: [0.15, 0.45], seed: 9 });
{
  const desk = new THREE.Mesh(new THREE.BoxGeometry(4, 0.08, 2), K.phys(0x16211a, { roughness: 0.4, clearcoat: 0.6 })); desk.position.y = -0.04; desk.receiveShadow = true; lab.add(desk);
  // shelves with flasks in the background
  const glassM = K.phys(0xdff4ff, { transparent: true, opacity: 0.3, roughness: 0.05, clearcoat: 1, depthWrite: false });
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.04, 0.4), K.std(0x3a2a1a)); shelf.position.set(0, 1.25, -1.5); lab.add(shelf);
  const R = rng(17);
  for (let i = 0; i < 9; i++) {
    const h = 0.15 + R() * 0.25, fl = new THREE.Mesh(new THREE.CylinderGeometry(0.05 + R() * 0.05, 0.08, h, 24), glassM); fl.position.set(-1.6 + i * 0.4, 1.27 + h / 2, -1.5); lab.add(fl);
    const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, h * 0.45, 24), K.std([0xff9ab6, 0x7fd0ff, 0xf2c97a][i % 3], { emissive: new THREE.Color([0x401020, 0x103040, 0x403010][i % 3]) })); liq.position.set(-1.6 + i * 0.4, 1.27 + h * 0.23, -1.5); lab.add(liq);
  }
  // notebook with a formula
  const note = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3), K.std(0xffffff, { map: K.canvasTex(420, 300, (g, w, h) => { g.fillStyle = '#f2ead8'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(80,110,160,0.35)'; for (let y = 30; y < h; y += 22) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.fillStyle = '#2a3a6a'; g.font = 'italic 36px Lora'; g.fillText('SiO₂ + Ti ?', 30, 90); g.font = 'italic 26px Lora'; g.fillText('rose — why?', 30, 150); }), roughness: 0.8 }));
  note.rotation.set(-Math.PI / 2, 0, 0.25); note.position.set(0.55, 0.002, 0.3); lab.add(note);
}
const microscope = new THREE.Group(); lab.add(microscope);
const eyepieceTip = new THREE.Vector3();
{
  const body = K.phys(0xcfc8bc, { roughness: 0.45, clearcoat: 0.5 }), dark = K.phys(0x1a1a1a, { metalness: 0.5, roughness: 0.3 }), chrome = K.phys(0xdfe3e6, { metalness: 1, roughness: 0.15 });
  const base = new THREE.Mesh(new K.RoundedBoxGeometry(0.34, 0.06, 0.42, 3, 0.02), body); base.position.set(0, 0.03, 0); microscope.add(base);
  const arm = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 16, 40, Math.PI * 0.75), body); arm.position.set(0, 0.3, -0.12); arm.rotation.set(0, Math.PI / 2, Math.PI * 0.15); microscope.add(arm);
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.08), body); pillar.position.set(0, 0.2, -0.14); microscope.add(pillar);
  const stage = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.2), dark); stage.position.set(0, 0.2, 0.02); microscope.add(stage);
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.004, 0.05), K.phys(0xffffff, { transparent: true, opacity: 0.5 })); slide.position.set(0, 0.213, 0.02); microscope.add(slide);
  const sample = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.003, 0.03), roseMat({ transmission: 0 })); sample.position.set(0, 0.217, 0.02); microscope.add(sample);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.3, 32), body); tube.position.set(0, 0.47, 0.0); tube.rotation.x = -0.35; microscope.add(tube);
  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 32), chrome); turret.position.set(0, 0.32, 0.05); microscope.add(turret);
  for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; const ob = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.07, 16), chrome); ob.position.set(Math.cos(a) * 0.035, 0.28, 0.05 + Math.sin(a) * 0.035); microscope.add(ob); }
  const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 24), dark); eye.position.set(0, 0.66, -0.07); eye.rotation.x = -0.35; microscope.add(eye);
  for (const x of [-0.05, 0.05]) { const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 24), dark); knob.rotation.z = Math.PI / 2; knob.position.set(x * 2.2, 0.17, -0.12); microscope.add(knob); }
  const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.025, 20), K.basic(0xfff4d0)); lamp.rotation.x = -Math.PI / 2; lamp.position.set(0, 0.062, 0.02); microscope.add(lamp);
  K.shadowAll(microscope);
  microscope.scale.setScalar(1.6);
  eyepieceTip.set(0, 0.72 * 1.6, -0.09 * 1.6);
}
const tiLbl = K.textSprite('Ti ?', { size: 0.17, color: '#ffffff', font: 'italic 800 110px Lora', lw: 10 }); lab.add(tiLbl);
const tiX = K.iconSprite(K.ICON.cross, 0.26); lab.add(tiX);
// inside the stone
const micro = new THREE.Scene();
micro.background = new THREE.Color(0x2a0d16);
micro.fog = new THREE.FogExp2(0x5a1c2c, 0.12);
micro.add(new THREE.HemisphereLight(0xffd0dc, 0x30101a, 0.9));
const NF = 900;
const fibres = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 5), K.basic(0xffc2d2, { transparent: true, opacity: 0.85 }), NF);
{
  const R = rng(51), dirs = [0, 1, 2].map((i) => new THREE.Vector3(Math.cos(i * Math.PI / 3), 0.12, Math.sin(i * Math.PI / 3)).normalize());
  for (let i = 0; i < NF; i++) {
    const d = dirs[i % 3].clone().add(new THREE.Vector3((R() - 0.5) * 0.15, (R() - 0.5) * 0.15, (R() - 0.5) * 0.15)).normalize();
    M4.compose(V.set((R() - 0.5) * 7, (R() - 0.5) * 9, -R() * 10), Q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d), S.set(1, 0.3 + R() * 1.2, 1));
    fibres.setMatrixAt(i, M4);
  }
  micro.add(fibres);
}
const NP = 160, photons = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 10, 8), K.basic(0xffffff), NP); micro.add(photons);
const phData = [...Array(NP)].map((_, i) => { const R = rng(600 + i); return { y: (R() - 0.5) * 2.6, z: -0.5 - R() * 3, p: R(), sx: R() - 0.5, sy: R() - 0.5, sz: R() - 0.5, hit: 0.35 + R() * 0.4 }; });
const hair = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 14, 64, 1, true), K.phys(0x9a6a3e, { roughness: 0.45, clearcoat: 0.5, map: K.canvasTex(64, 512, (g, w, h) => { for (let y = 0; y < h; y += 6) { g.fillStyle = `rgb(${90 + (y * 13) % 30},${55 + (y * 7) % 20},${30})`; g.fillRect(0, y, w, 6); } }) }));
hair.rotation.z = 0.12; micro.add(hair);
const lblHair = K.labelSprite('ЧАЧ', { size: 0.17 }), lblFib = K.labelSprite('ЖИПЧЕЛЕР', { size: 0.17, color: '#F7B6C8' });
micro.add(lblHair, lblFib);
const microBg = glow(0xff6f98, 14, 0.4); microBg.material.fog = false; microBg.position.set(0, 0, -9); micro.add(microBg);
const microBg2 = glow(0xffd0dc, 6, 0.25); microBg2.material.fog = false; microBg2.position.set(-1.5, 1.5, -7); micro.add(microBg2);
const microLight = new THREE.PointLight(0xffffff, 6, 8); microLight.position.set(-2, 0.5, 1); micro.add(microLight);

// ------------------------------------------------------------ D: sunset room (s5)
const room = new THREE.Scene();
room.environment = K.envTex; room.environmentIntensity = 0.25;
room.background = new THREE.Color(0x1a0f0c);
const blindsTex = K.canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let y = 0; y < h; y += 26) g.fillRect(20, y + 6, w - 40, 15); g.fillStyle = '#000'; g.fillRect(w / 2 - 6, 0, 12, h); });
const sunSpot = new THREE.SpotLight(0xffb070, 38, 14, 0.5, 0.25, 1.0); sunSpot.map = blindsTex; sunSpot.castShadow = true; sunSpot.shadow.mapSize.set(2048, 2048); sunSpot.shadow.bias = -0.0005;
room.add(sunSpot, sunSpot.target);
room.add(new THREE.HemisphereLight(0xffd6c0, 0x201410, 0.3));
{
  const wallTex = K.canvasTex(512, 512, (g, w, h) => { const R = rng(2); g.fillStyle = '#e6d6c4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8000; i++) { g.fillStyle = `rgba(120,90,60,${R() * 0.05})`; g.fillRect(R() * w, R() * h, 2, 2); } }, [4, 3]);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), K.std(0xffffff, { map: wallTex, roughness: 0.95 })); wall.position.set(0, 2.5, -1.2); wall.receiveShadow = true; room.add(wall);
  const side = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), K.std(0xffffff, { map: wallTex, roughness: 0.95 })); side.rotation.y = -Math.PI / 2; side.position.set(2.4, 2.5, 1.5); side.receiveShadow = true; room.add(side);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), K.phys(0x6b4428, { roughness: 0.4, clearcoat: 0.5, map: K.canvasTex(512, 512, (g, w, h) => { for (let x = 0; x < w; x += 64) { g.fillStyle = `rgb(${100 + (x % 3) * 8},${64 + (x % 5) * 3},${38})`; g.fillRect(x, 0, 62, h); } }, [4, 4]) }));
  fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; room.add(fl);
  // console table with sill-like top, vase, books, plant
  const top = new THREE.Mesh(new K.RoundedBoxGeometry(2.2, 0.06, 0.55, 3, 0.02), K.phys(0xefe9df, { roughness: 0.3, clearcoat: 0.6, map: K.marbleTex })); top.position.set(0, 0.95, -0.85); top.castShadow = top.receiveShadow = true; room.add(top);
  for (const x of [-1.0, 1.0]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.92, 12), K.goldMat()); leg.position.set(x, 0.46, -0.85); room.add(leg); }
  const vase = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.09, 0], [0.12, 0.08], [0.1, 0.25], [0.05, 0.33], [0.06, 0.38]].map(([x, y]) => new THREE.Vector2(x, y)), 48), K.phys(0x16211a, { roughness: 0.25, clearcoat: 1 })); vase.position.set(-0.75, 0.98, -0.95); vase.castShadow = true; room.add(vase);
  for (let i = 0; i < 5; i++) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.5, 6), K.std(0x5a6a3a)); st.position.set(-0.75 + (i - 2) * 0.02, 1.55, -0.95); st.rotation.z = (i - 2) * 0.18; room.add(st); const fl2 = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), K.std(0xf3b4c4, { roughness: 0.8 })); fl2.position.set(-0.75 + (i - 2) * 0.065, 1.8 - Math.abs(i - 2) * 0.03, -0.95); room.add(fl2); }
  const books = [[0x16211a, 0.07], [0xc9a45c, 0.05], [0x8a3b5a, 0.06]];
  books.forEach(([c, h], i) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, h, 0.28), K.std(c, { roughness: 0.7 })); b.position.set(0.72, 0.98 + books.slice(0, i).reduce((s, x) => s + x[1], 0) + h / 2, -0.9); b.rotation.y = 0.1 * i; b.castShadow = true; room.add(b); });
  // window frame + curtains on the side wall (where the sun comes from)
  const wf = K.phys(0xefe9df, { roughness: 0.4 });
  const curtainGeo = new THREE.PlaneGeometry(0.9, 3.2, 60, 20); const cp = curtainGeo.attributes.position; for (let i = 0; i < cp.count; i++) cp.setZ(i, 0.06 * Math.sin(cp.getX(i) * 18)); curtainGeo.computeVertexNormals();
  const curtain = new THREE.Mesh(curtainGeo, K.phys(0xf3d6dc, { roughness: 0.8, sheen: 1, sheenColor: new THREE.Color(0xffc0d0), transparent: true, opacity: 0.85, side: THREE.DoubleSide })); curtain.position.set(-1.9, 1.9, -1.1); room.add(curtain);
}
const roomBokeh = bokehField(room, { n: 0 });
const brSun = K.makeBracelet({ kinds: ['rose', 'rose', 'quartz', 'rose'], n: 18, R: 0.2, seed: 41 }); K.shadowAll(brSun); room.add(brSun);
brSun.position.set(0.0, 0.98 + Math.PI * 0.2 / 18 * 0.96, -0.75);
const fadeBeads = brSun.userData.beads.filter((b) => b.material.map).map((b) => ({ m: b.material, e0: b.material.emissive.clone() }));
const roomDust = K.makeDust({ n: 120, color: 0xffd6a0, size: 0.006, box: [3, 2, 1.5], center: [-0.4, 1.4, -0.3], seed: 61 }); room.add(roomDust);
const sunShaft = shaft(0xffc080, 0.1, 1.3, 5.5, 0.06); room.add(sunShaft);
const dayCache = {};
function daySprite(n) { return dayCache[n] ??= (() => { const s = K.labelSprite(n + ' КҮН', { size: 0.13 }); room.add(s); return s; })(); }

// ------------------------------------------------------------ E: jeweller's desk (s6)
const jew = new THREE.Scene();
jew.environment = K.envTex; jew.environmentIntensity = 0.45;
jew.background = new THREE.Color(0x0a0f0c);
jew.add(new THREE.HemisphereLight(0xfff4e8, 0x0c140f, 0.3));
const jKey = new THREE.SpotLight(0xfff2e0, 16, 8, 0.45, 0.7, 1.3); jKey.position.set(0.8, 2.6, 1.2); jKey.target.position.set(0, 0, 0); jKey.castShadow = true; jKey.shadow.mapSize.set(2048, 2048); jew.add(jKey, jKey.target);
const jBokeh = bokehField(jew, { n: 36, colors: [0xf2c97a, 0xffc6d4, 0xffffff], center: [0, 1.2, -3], box: [6, 2.5, 0.6], size: [0.18, 0.5], seed: 19 });
{
  const leather = K.canvasTex(512, 512, (g, w, h) => { const R = rng(7); g.fillStyle = '#1d3a2a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 20000; i++) { g.fillStyle = `rgba(0,0,0,${R() * 0.12})`; g.fillRect(R() * w, R() * h, 2, 2); } g.strokeStyle = 'rgba(201,164,92,0.7)'; g.setLineDash([10, 8]); g.lineWidth = 3; g.strokeRect(24, 24, w - 48, h - 48); }, 1);
  const mat = new THREE.Mesh(new K.RoundedBoxGeometry(2.2, 0.02, 1.4, 3, 0.01), K.phys(0xffffff, { map: leather, roughness: 0.6, sheen: 0.4 })); mat.position.y = 0.01; mat.receiveShadow = true; jew.add(mat);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(5, 0.1, 3), K.std(0x3a2414, { roughness: 0.5 })); desk.position.y = -0.05; desk.receiveShadow = true; jew.add(desk);
  // tweezers + a tray of beads for detail
  const tw = new THREE.Group(); for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.006, 0.02), K.phys(0xdfe3e6, { metalness: 1, roughness: 0.2 })); arm.position.z = s * 0.012; arm.rotation.y = s * 0.03; tw.add(arm); } tw.position.set(0.55, 0.03, 0.4); tw.rotation.y = 0.5; jew.add(tw);
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 48), K.phys(0x16211a, { roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0x3a6a4a) })); tray.position.set(-0.7, 0.035, -0.35); jew.add(tray);
  const R = rng(3);
  for (let i = 0; i < 14; i++) { const b = K.makeBead(['rose', 'quartz', 'rose', 'moonstone'][i % 4], 0.028, 90 + i); const a = R() * 6.28, d = Math.sqrt(R()) * 0.17; b.position.set(-0.7 + Math.cos(a) * d, 0.078, -0.35 + Math.sin(a) * d); jew.add(b); }
}
const realS = new THREE.Mesh(new THREE.SphereGeometry(0.22, 96, 64), K.phys(0xf4a6bd, { map: cloudTex(14, '#f1b9c7'), roughness: 0.12, clearcoat: 1, transmission: 0.25, thickness: 0.6, sheen: 0.4, sheenColor: new THREE.Color(0xffd0dc) }));
realS.position.set(-0.32, 0.24, 0.1); realS.castShadow = true; jew.add(realS);
const glassS = new THREE.Group(); jew.add(glassS);
{
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.22, 96, 64), K.phys(0xffc8d6, { roughness: 0.0, transmission: 1, thickness: 0.35, ior: 1.5, clearcoat: 1, attenuationColor: new THREE.Color(0xff9ab8), attenuationDistance: 2.0 }));
  shell.castShadow = true; glassS.add(shell);
  const R = rng(23);
  for (let i = 0; i < 22; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.01 + R() * 0.02, 16, 12), K.phys(0xffffff, { roughness: 0, transparent: true, opacity: 0.45, clearcoat: 1, depthWrite: false })); V.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(Math.cbrt(R()) * 0.17); b.position.copy(V); glassS.add(b); }
  glassS.position.set(0.34, 0.24, 0.1);
}
const loupe = new THREE.Group(); jew.add(loupe);
{
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 16, 80), K.goldMat()); loupe.add(ring);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.012, 64), K.phys(0xeaf4ff, { roughness: 0, transparent: true, opacity: 0.12, clearcoat: 1, depthWrite: false })); lens.rotation.x = Math.PI / 2; loupe.add(lens);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.36, 24), K.phys(0x16211a, { roughness: 0.3, clearcoat: 1 })); handle.position.set(0.25, -0.25, 0); handle.rotation.z = Math.PI / 4; loupe.add(handle);
  const coll = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 24), K.goldMat()); coll.position.set(0.135, -0.135, 0); coll.rotation.z = Math.PI / 4; loupe.add(coll);
  K.shadowAll(loupe, true, false);
}
const lblReal = K.labelSprite('ЧЫНЫГЫ', { size: 0.12, color: '#F7B6C8' }), lblGlass = K.labelSprite('АЙНЕК', { size: 0.12 });
const okReal = K.iconSprite(K.ICON.check, 0.12), xGlass = K.iconSprite(K.ICON.cross, 0.12);
jew.add(lblReal, lblGlass, okReal, xGlass);

// ------------------------------------------------------------ timeline
function renderAt(t) {
  if (t < T.s2) return s1(t);
  if (t < T.s3) return s2(t);
  if (t < T.s4) return s3(t);
  if (t < T.s5) return s4(t);
  if (t < T.s6) return s5(t);
  return s6(t);
}
function velOnly(objs) { for (const o of VEL_ALL) o.visible = objs.includes(o); }

function s1(t) {
  velOnly([pod, chunk, ...others, ghost, ...shards, xIcon, lblCr, lblMass]);
  const tc = mark('crystal', 1, 2.0), tl = mark('lumps', 1, 5.0), tb = tc + 0.9;   // ghost appears at "кристалл", breaks just after
  pod.position.set(0, 0, 0);
  chunk.position.set(0, 0.5 + 0.36, 0); chunk.rotation.set(0.2, t * 0.22, 0.1);
  chunkCore.rotation.y = -t * 0.3;
  others.forEach((o, i) => K.popObj(o, t, tl - 0.4 + i * 0.1, 1e9, 1));
  // ghost crystal grows up around the chunk, then shatters
  const gk = easeOut((t - tc + 0.5) / 0.6);
  ghost.visible = t > tc - 0.5 && t < tb; ghost.position.set(0, 0.5, 0); ghost.scale.set(1, Math.max(0.001, gk), 1); ghost.rotation.y = t * 0.6;
  ghostEdges.material.opacity = 0.9 * (0.7 + 0.3 * Math.sin(t * 20));
  shards.forEach((s) => {
    const dt = t - tb; s.visible = dt > 0 && dt < 1.6;
    if (s.visible) { s.position.copy(s.userData.p0).addScaledVector(s.userData.v, dt).add(V.set(0, 0.5 - 4.9 * dt * dt * 0.4, 0)); s.rotation.set(s.userData.w.x * dt, s.userData.w.y * dt, s.userData.w.z * dt); s.material.opacity = 0.8 * (1 - dt / 1.6); }
  });
  xIcon.position.set(0.0, 1.45, 0.45); K.popSprite(xIcon, t, tb, tl - 0.3);
  lblCr.position.set(0, 1.72, 0.3); K.popSprite(lblCr, t, tc - 0.2, tl - 0.3);
  lblMass.position.set(0, 1.45, 0.2); K.popSprite(lblMass, t, tl);
  velBokeh(t); velDust.userData.update(t, 1);
  vShaft.material.opacity = 0.07 * (0.85 + 0.15 * Math.sin(t * 0.7));
  const k = easeInOut(t / T.s2), kl = easeInOut((t - tl + 0.5) / 1.4);
  const r = lerp(lerp(3.0, 2.6, k), 4.4, kl);
  K.orbit(lerp(0.5, 0.1, k), r, lerp(1.35, 1.9, kl), 0, lerp(0.95, 0.7, kl), 0, 40);
  K.draw(vel, { strength: 0.35, threshold: 0.82, radius: 0.6, dof: { focus: r, aperture: 0.004, maxblur: 0.01 }, film: FILM });
}

function s2(t) {
  const tp = mark('peg', 2, 0.5), tm = mark('mica', 2, 4.5), tf = mark('feld', 2, 5.3);
  const flick = 0.85 + 0.1 * Math.sin(t * 17) + 0.05 * Math.sin(t * 43);
  lanternLight.intensity = 16 * flick; flame.scale.setScalar(0.5 * flick);
  lantern.rotation.z = 0.05 * Math.sin(t * 1.3);
  mineDust.userData.update(t, 1);
  crackShaft.material.opacity = 0.09 * (0.8 + 0.2 * Math.sin(t * 0.9));
  veinGlow.material.opacity = 0.18 * (0.8 + 0.2 * Math.sin(t * 1.4));
  lblPeg.position.set(0.1, 1.95, -2.2); K.popSprite(lblPeg, t, tp, tm - 0.2);
  lblMica.position.set(-0.85, 1.7, -3.1); K.popSprite(lblMica, t, tm, tf + 0.9);
  lblFeld.position.set(0.6, 1.15, -4.0); K.popSprite(lblFeld, t, tf, tf + 0.9);
  lblRose.position.set(0.55, 1.95, -5.6); K.popSprite(lblRose, t, tf + 1.0);
  // dolly through the tunnel; look left at mica, right at feldspar, end at the rose vein
  const k = smooth((t - T.s2) / (T.s3 - T.s2));
  const z = lerp(1.6, -2.4, k);
  const lookX = lerp(0.6, -0.9, smooth((t - tm + 0.6) / 0.8)) + 1.6 * smooth((t - tf + 0.2) / 0.8);
  K.look(0.05 * Math.sin(t * 0.7), 1.35 + 0.03 * Math.sin(t * 1.9), z, lookX, 1.15, z - 3.2, 54);
  K.draw(mine, { strength: 0.55, threshold: 0.7, radius: 0.6, dof: { focus: 3.0, aperture: 0.003, maxblur: 0.008 }, film: { vig: 0.75, warm: 0.08, ca: 0.002 } });
}

function s3(t) {
  const tti = mark('ti', 3, 2.0), tmic = mark('micro', 3, 4.8), tin = lineAt(4, -0.4), th = mark('hair', 4, 1.0), tfib = mark('fibers', 4, 3.0), tsc = mark('scatter', 4, 5.0), tcl = mark('cloudy', 4, 7.4);
  if (t < tin) {
    // lab: microscope, "Ti ?" then crossed, then dive into the eyepiece
    tiLbl.position.set(0.12, 1.28, 0.45); K.popSprite(tiLbl, t, tti);
    tiX.position.set(0.12, 1.28, 0.5); K.popSprite(tiX, t, tmic - 0.3);
    labBokeh(t);
    const k = smooth((t - T.s3) / (tmic - T.s3)), kd = easeIn((t - tmic) / (tin - tmic));
    const cam = new THREE.Vector3(lerp(0.9, 0.5, k), lerp(1.3, 1.45, k), lerp(1.9, 1.4, k)).lerp(V.copy(eyepieceTip).add(new THREE.Vector3(0, 0.12, 0.02)), kd);
    const tgt = new THREE.Vector3(0, lerp(0.6, 0.8, k), 0).lerp(eyepieceTip, kd);
    K.look(cam.x, cam.y, cam.z, tgt.x, tgt.y, tgt.z, 40);
    K.draw(lab, { strength: 0.35, threshold: 0.8, dof: { focus: cam.distanceTo(tgt), aperture: 0.005, maxblur: 0.01 }, film: { ...FILM, lift: kd * 3 } });
    return;
  }
  // inside the stone: fibres, a hair for scale, photons scattering pink
  const kin = smooth((t - tin) / 0.6);
  const hk = easeInOut((t - th) / 1.0) * (1 - easeInOut((t - tfib - 0.6) / 0.8));
  hair.position.set(lerp(5, 1.0, hk), 0, -1.4); hair.visible = hk > 0.001;
  lblHair.position.set(hair.position.x - 0.55, 0.85, -0.6); K.popSprite(lblHair, t, th + 0.6, tfib + 0.4);
  lblFib.position.set(-0.15, -0.75, -0.6); K.popSprite(lblFib, t, tfib);
  const sc = smooth((t - tsc) / 0.8);
  for (let i = 0; i < NP; i++) {
    const d = phData[i], u = ((t * 0.35 + d.p) % 1);
    let x = lerp(-3.5, 3.5, u), y = d.y, z = d.z, s = 1;
    if (u > d.hit && sc > 0) { const q = (u - d.hit) * 7 * sc; x = lerp(-3.5, 3.5, d.hit) + d.sx * q; y += d.sy * q; z += d.sz * q; s = 1.2; }
    M4.compose(V.set(x, y, z), Q.identity(), S.setScalar(s * kin)); photons.setMatrixAt(i, M4);
  }
  photons.instanceMatrix.needsUpdate = true;
  photons.material.color.set(0xffffff).lerp(new THREE.Color(0xff8fb0), sc);
  micro.fog.density = lerp(0.12, 0.3, smooth((t - tcl) / 1.2));
  micro.fog.color.set(0x5a1c2c).lerp(new THREE.Color(0xd890a8), smooth((t - tcl) / 1.2));
  fibres.rotation.y = t * 0.03;
  const k = smooth((t - tin) / (T.s4 - tin));
  K.look(0.3 * Math.sin(t * 0.3), 0.2 * Math.sin(t * 0.4), lerp(3.4, 1.6, k), 0, 0, -3, 46);
  K.draw(micro, { strength: 0.6, threshold: 0.6, radius: 0.7, dof: { focus: 3.0, aperture: 0.006, maxblur: 0.012 }, film: { vig: 1.0, warm: 0.02, ca: 0.004, lift: 3 * (1 - kin) } });
}

function s4(t) {
  velOnly([pod, sphereG, pen, sphGlow, star, lblStar]);
  const tl = mark('light', 5, 2.4), ts = mark('star', 5, 5.4);
  pod.position.set(0, 0, 0);
  sphereG.position.set(0, 0.5 + 0.55, 0); sph.rotation.y = t * 0.1;
  const on = smooth((t - tl) / 0.25);
  vKey.intensity = lerp(20, 7, on); vel.environmentIntensity = lerp(0.35, 0.12, on);
  pen.position.set(0.05, 1.05, -0.75); pen.lookAt(0, 1.05, 0);
  penTip.material.color.setScalar(lerp(0.25, 1, on));
  penLight.position.set(0, 1.05, -0.5); penLight.intensity = 3 * on;
  sphMat.emissive.setHex(0x40101c).lerp(new THREE.Color(0xc04070), on * 0.6);
  sphGlow.position.set(0, 1.05, -0.1); sphGlow.material.opacity = 0.2 * on;
  const sk = easeOut((t - ts) / 0.6);
  star.position.set(0, 1.07, 0.45); star.material.opacity = sk * (0.85 + 0.15 * Math.sin(t * 7));
  star.material.rotation = 0.15 * Math.sin(t * 0.5); star.scale.setScalar(lerp(0.2, 1.1, sk));
  lblStar.position.set(0, 1.78, 0.3); K.popSprite(lblStar, t, ts + 0.3);
  velBokeh(t, lerp(1, 0.5, on)); velDust.userData.update(t, 1);
  vShaft.material.opacity = 0.07 * (1 - on);
  const k = smooth((t - T.s4) / (T.s5 - T.s4)), kz = easeInOut((t - ts + 0.6) / 1.4);
  const r = lerp(lerp(3.2, 2.9, k), 2.5, kz);
  K.orbit(lerp(-0.45, 0.25, k), r, lerp(1.35, 1.12, kz), 0, 1.05, 0, 40);
  K.draw(vel, { strength: lerp(0.35, 0.6, on), threshold: lerp(0.82, 0.65, on), radius: 0.6, dof: { focus: r, aperture: 0.005, maxblur: 0.012 }, film: FILM });
}

function s5(t) {
  const tsun = mark('sun', 6, 0.8), tf = mark('fade', 6, 5.4);
  const lapse = clamp((t - tsun) / (tf + 0.8 - tsun));
  // the sun sweeps; blinds stripes slide across the wall
  const ang = lerp(-0.25, 0.35, lapse) + 0.03 * Math.sin(t);
  sunSpot.position.set(-4.5, 3.2 + Math.sin(ang) * 1.5, 1.2 + Math.cos(ang) * 1.5); sunSpot.target.position.set(0.2, 1.0, -0.9);
  sunSpot.color.set(0xffb070).lerp(new THREE.Color(0xff8a50), lapse);
  sunShaft.position.copy(sunSpot.position); sunShaft.lookAt(sunSpot.target.position); sunShaft.rotateX(-Math.PI / 2);
  const pale = smooth(lapse);
  for (const f of fadeBeads) { f.m.color.setRGB(1, 1, 1).lerp(new THREE.Color(0.78, 0.8, 0.84), pale); f.m.emissive.copy(f.e0).lerp(new THREE.Color(0x8a8288), pale * 0.8); }
  brSun.rotation.y = 0.3;
  for (const k in dayCache) dayCache[k].visible = false;
  if (t > tsun && lapse < 1) { const s = daySprite(Math.max(1, Math.ceil(lapse * 60))); s.visible = true; s.position.set(0, 1.3, -0.85); s.scale.set(...s.userData.base, 1); }
  roomDust.userData.update(t, 1);
  const k = smooth((t - T.s5) / (T.s6 - T.s5));
  const cam = [lerp(0.75, 0.3, k), lerp(1.45, 1.32, k), lerp(0.9, 0.2, k)];
  K.look(...cam, 0, 1.02, -0.78, 40);
  K.draw(room, { strength: 0.45, threshold: 0.8, radius: 0.6, dof: { focus: Math.hypot(cam[0], cam[1] - 1.02, cam[2] + 0.78), aperture: 0.006, maxblur: 0.012 }, film: { vig: 0.6, warm: 0.1, ca: 0.0016 } });
}

function s6(t) {
  const tr = mark('real', 7, 0.0), tu = mark('uneven', 7, 1.8), tc = mark('clear', 7, 5.2), tg = mark('glass', 7, 8.3);
  realS.rotation.y = t * 0.2; glassS.rotation.y = -t * 0.25;
  // loupe hovers over the real stone, then slides to the glass one
  const mv = easeInOut((t - tc + 0.4) / 0.9);
  loupe.position.set(lerp(-0.32, 0.34, mv) + 0.04, 0.3 + 0.015 * Math.sin(t * 1.3), 0.5); loupe.rotation.set(-0.25, 0.15, 0.08 * Math.sin(t * 0.7)); loupe.scale.setScalar(0.85);
  lblReal.position.set(-0.32, 0.62, 0.1); K.popSprite(lblReal, t, tr + 0.3);
  okReal.position.set(-0.32, 0.78, 0.1); K.popSprite(okReal, t, tu + 0.4);
  lblGlass.position.set(0.34, 0.62, 0.1); K.popSprite(lblGlass, t, tc + 0.3);
  xGlass.position.set(0.34, 0.78, 0.1); K.popSprite(xGlass, t, tg);
  jBokeh(t);
  const k = smooth((t - T.s6) / (T.s7 - T.s6));
  const fx = lerp(-0.32, 0.34, mv);
  const cam = [fx + lerp(0.2, 0.08, k), lerp(0.85, 0.75, k), lerp(1.75, 1.6, k)];
  K.look(...cam, fx, 0.42, 0.1, 40);
  K.draw(jew, { strength: 0.3, threshold: 0.85, radius: 0.6, dof: { focus: Math.hypot(cam[0] - fx, cam[1] - 0.3, cam[2] - 0.1), aperture: 0.007, maxblur: 0.012 }, film: FILM });
}

window.renderAt = renderAt;
window.READY = true;
