// "Бермет" (pearl) for Melek Tash — beach, oyster & nacre, layered cutaway, 1 in 10 000, pearl farm, Cleopatra legend, tooth test, finale.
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
const FILM = { vig: 0.55, warm: 0.02, ca: 0.0015 };

// ---- oyster: two shell halves hinged at the back
const shellOutTex = K.canvasTex(512, 512, (g, w, h) => { const R = rng(301); g.fillStyle = '#5a5248'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { const r = w * (0.1 + i * 0.012); g.strokeStyle = `rgba(${120 + R() * 60},${110 + R() * 50},${90 + R() * 40},0.5)`; g.lineWidth = 3 + R() * 5; g.beginPath(); g.arc(w / 2, h, r, Math.PI, 2 * Math.PI); g.stroke(); } for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(40,36,30,${R() * 0.3})`; g.fillRect(R() * w, R() * h, 3, 3); } });
function shellHalf(flip) {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(1, 96, 32, 0, Math.PI * 2, 0, Math.PI / 2); { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const a = Math.atan2(z, x); const rim = 1 - y; const f = 1 + 0.06 * rim * Math.sin(a * 14) + 0.04 * Math.sin(a * 3 + 1); p.setXYZ(i, x * f, y + 0.08 * rim * Math.sin(a * 14), z * f); } } geo.scale(1, 0.34, 0.85); geo.computeVertexNormals();
  const out = new THREE.Mesh(geo, K.std(0xffffff, { map: shellOutTex, roughness: 0.9, bumpMap: shellOutTex, bumpScale: 3, side: THREE.FrontSide }));
  const inn = new THREE.Mesh(geo, pearlMat({ color: new THREE.Color(0xb8b0c0), side: THREE.BackSide, roughness: 0.3, envMapIntensity: 0.8 }));
  g.add(out, inn); if (flip) g.scale.y = -1;
  const piv = new THREE.Group(); g.position.z = 0.82; piv.add(g); piv.position.z = -0.82; return piv;
}
function makeOyster() { const o = new THREE.Group(); const bot = shellHalf(true), top = shellHalf(false); o.add(bot, top); o.userData = { top, bot }; K.shadowAll(o); return o; }

// ============================================================ A: beach (s1)
const beach = new THREE.Scene();
beach.environment = K.envTex; beach.environmentIntensity = 0.5;
K.backdrop(beach, [[0, '#2a4a7a'], [0.42, '#8ab4d8'], [0.5, '#ffd8a8'], [0.52, '#4a8aa8'], [1, '#1a3a4a']], 200);
const sandTex = K.canvasTex(1024, 1024, (g, w, h) => { const R = rng(303); g.fillStyle = '#d8c09a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 30000; i++) { const c = R() * 60; g.fillStyle = `rgba(${170 + c},${150 + c},${110 + c},0.5)`; g.fillRect(R() * w, R() * h, 2, 2); } }, [6, 6]);
const sandG = new THREE.PlaneGeometry(40, 40, 120, 120); sandG.rotateX(-Math.PI / 2); { const p = sandG.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.04 * Math.sin(p.getX(i) * 3 + p.getZ(i)) + 0.05 * K.noise3(p.getX(i) * 0.6, 0, p.getZ(i) * 0.6, 3)); sandG.computeVertexNormals(); }
const sand = new THREE.Mesh(sandG, K.std(0xffffff, { map: sandTex, bumpMap: sandTex, bumpScale: 1.5, roughness: 0.95 })); sand.receiveShadow = true; beach.add(sand);
const sea = new THREE.Mesh(new THREE.PlaneGeometry(200, 120), K.phys(0x2a7a9a, { roughness: 0.08, metalness: 0.3, clearcoat: 1, transparent: true, opacity: 0.92 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.02, -62); beach.add(sea);
const foam = []; for (let i = 0; i < 30; i++) { const s = glow(0xffffff, 1.2, 0.3); s.scale.set(3 + (i % 5), 0.25, 1); beach.add(s); foam.push(s); }
const beachOy = makeOyster(); beachOy.scale.setScalar(0.12); beachOy.position.set(0, 0.035, 0); beachOy.rotation.y = 0.4; beach.add(beachOy);
const grains = []; for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.004 + (i % 4) * 0.001, 0), K.std(0xd8b880, { roughness: 0.8, flatShading: true })); beach.add(m); grains.push(m); }
const heroGrain = new THREE.Mesh(new THREE.IcosahedronGeometry(0.008, 0), K.std(0xe8c890, { flatShading: true, emissive: new THREE.Color(0x3a2a10) })); beach.add(heroGrain);
const beachSun = new THREE.DirectionalLight(0xffe0b8, 3); beachSun.position.set(-4, 6, -6); beachSun.castShadow = true; beachSun.shadow.mapSize.set(2048, 2048); Object.assign(beachSun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 }); beach.add(beachSun);
beach.add(new THREE.HemisphereLight(0xbfe0ff, 0xd8b890, 0.7));
const lblSand = K.labelSprite('КУМДАНБЫ?', { size: 0.05 }), lblRare = K.labelSprite('СЕЙРЕК', { size: 0.05, color: '#ffb0a0' }), xSand = CROSS(0.06); beach.add(lblSand, lblRare, xSand);

// ============================================================ B: underwater — oyster, intruder, nacre wraps it (s2) + cutaway (s3)
const sub = new THREE.Scene();
sub.environment = K.envTex; sub.environmentIntensity = 0.35;
K.backdrop(sub, [[0, '#7ad0e8'], [0.25, '#1a7aa0'], [0.6, '#0a3a5a'], [1, '#02121e']], 60);
sub.fog = new THREE.FogExp2(0x0a3a5a, 0.08);
const seabedT = K.canvasTex(1024, 1024, (g, w, h) => { const R = rng(305); g.fillStyle = '#4a5a50'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const c = R() * 50; g.fillStyle = `rgba(${70 + c},${85 + c},${70 + c},0.5)`; g.fillRect(R() * w, R() * h, 3, 3); } }, [8, 8]);
const seabed = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), K.std(0xffffff, { map: seabedT, roughness: 1 })); seabed.rotation.x = -Math.PI / 2; seabed.receiveShadow = true; sub.add(seabed);
const causT = K.canvasTex(512, 512, (g, w, h) => { const R = rng(307); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 3; for (let i = 0; i < 90; i++) { g.beginPath(); const x = R() * w, y = R() * h; g.moveTo(x, y); g.bezierCurveTo(x + R() * 80 - 40, y + R() * 80 - 40, x + R() * 80 - 40, y + R() * 80 - 40, x + R() * 120 - 60, y + R() * 120 - 60); g.stroke(); } }, [6, 6]);
const caus = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ map: causT, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false })); caus.rotation.x = -Math.PI / 2; caus.position.y = 0.01; sub.add(caus);
const rays = []; for (let i = 0; i < 7; i++) { const s = shaft(0x9ad8ff, 0.2, 1.4, 14, 0.05); s.position.set(-4 + i * 1.4, 12, -3 - (i % 3)); s.rotation.z = 0.15; sub.add(s); rays.push(s); }
const bubbles = []; for (let i = 0; i < 40; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.02 + (i % 4) * 0.01, 12, 8), K.phys(0xffffff, { transmission: 1, roughness: 0, ior: 1.33, thickness: 0.02 })); sub.add(b); bubbles.push(b); }
const weeds = []; { const R = rng(309); for (let i = 0; i < 26; i++) { const h = 0.8 + R() * 1.6; const g = new THREE.CylinderGeometry(0.02, 0.05, h, 6, 10); g.translate(0, h / 2, 0); const m = new THREE.Mesh(g, K.std(0x2a6a3a, { roughness: 0.8 })); const a = R() * 6.28, d = 1.6 + R() * 4; m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d - 1); m.userData = { p: R() * 6, base: Float32Array.from(g.attributes.position.array) }; sub.add(m); weeds.push(m); } }
const rocksU = []; { const R = rng(311); for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(rough(0.2 + R() * 0.4, 320 + i, 2), K.std(0x3a4440, { roughness: 1, map: rockTex })); const a = R() * 6.28, d = 1.4 + R() * 5; m.position.set(Math.cos(a) * d, 0.05, Math.sin(a) * d - 1); m.scale.y = 0.5; sub.add(m); } }
const oy = makeOyster(); oy.scale.setScalar(0.5); oy.position.set(0, 0.15, 0); sub.add(oy);
const mantle = new THREE.Mesh(new THREE.SphereGeometry(0.62, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), K.phys(0x6a4a4c, { roughness: 0.4, sheen: 1, sheenColor: new THREE.Color(0xffc0c0), transmission: 0.2 })); mantle.scale.set(0.8, 0.06, 0.65); mantle.position.set(0, 0.155, 0.02); sub.add(mantle);
const intruder = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.05, 6, 12), K.phys(0xc8a088, { roughness: 0.5, emissive: new THREE.Color(0x3a1a10) })); b.rotation.z = Math.PI / 2; intruder.add(b); sub.add(intruder); }
const NL = 7, nacre = []; for (let i = 0; i < NL; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), pearlMat({ transparent: true, opacity: 0.0 })); m.material.color.setHSL(0.08 + i * 0.01, 0.2, 0.9); sub.add(m); nacre.push(m); }
const subKey = new THREE.DirectionalLight(0xbfe8ff, 2.2); subKey.position.set(1, 6, 2); subKey.castShadow = true; sub.add(subKey);
sub.add(new THREE.HemisphereLight(0x9ad8ff, 0x1a2a20, 0.8));
const pearlLight = new THREE.PointLight(0xffe8f0, 0, 1.5); sub.add(pearlLight);
const lblFor = K.labelSprite('БӨТӨН НЕРСЕ', { size: 0.06 }), lblPar = K.labelSprite('МИТЕ', { size: 0.06, color: '#ffc0a0' }), lblNac = K.labelSprite('СЕДЕП', { size: 0.07, color: '#ffe8f0' }); sub.add(lblFor, lblPar, lblNac);
const subDust = mkDust(sub, { n: 160, color: 0xd8f0ff, size: 0.006, box: [4, 2, 3], center: [0, 0.8, 0.5], seed: 313 });

// cutaway pearl (s3): concentric clipped shells
const cutS = new THREE.Scene();
cutS.environment = K.envTex; cutS.environmentIntensity = 0.3;
K.backdrop(cutS, [[0, '#0a0610'], [0.5, '#2a1a30'], [1, '#0a0610']], 30);
const cutBok = bokehField(cutS, { n: 40, colors: [0xffd6e0, 0xbfd8ff, 0xffffff], center: [0, 0, -5], box: [8, 8, 2], size: [0.2, 0.6], seed: 315 });
const clipX = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
const CL = 14, cutShells = [];
for (let i = 0; i < CL; i++) { const r = 0.25 + i * 0.055; const m = new THREE.Mesh(new THREE.SphereGeometry(r, 96, 64), pearlMat({ clippingPlanes: [clipX], side: THREE.DoubleSide, iridescenceThicknessRange: [200 + i * 30, 500 + i * 30] })); m.material.color.setHSL(0.07 + (i % 3) * 0.02, 0.25, 0.8 + (i % 2) * 0.08); cutS.add(m); cutShells.push(m); }
const cutCore = new THREE.Mesh(new THREE.SphereGeometry(0.24, 48, 32), K.phys(0xb08a70, { roughness: 0.6, clippingPlanes: [clipX] })); cutS.add(cutCore);
const ringsCut = []; for (let i = 0; i < CL; i++) { const r = 0.25 + i * 0.055; const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.05, r, 96), K.phys(0xffffff, { iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [200 + i * 40, 700], roughness: 0.2, side: THREE.DoubleSide })); ring.material.color.setHSL(0.92 + (i % 4) * 0.04, 0.35, 0.55 + (i % 2) * 0.12); ring.rotation.y = Math.PI / 2; ring.position.x = 0.001; cutS.add(ring); ringsCut.push(ring); }
const lightIn = [], lightOut = []; for (let i = 0; i < 4; i++) { const a = shaft(0xffffff, 0.01, 0.012, 1, 0.8), b = shaft(0xffffff, 0.01, 0.012, 1, 0.8); cutS.add(a, b); lightIn.push(a); lightOut.push(b); }
const hueCols = [0xff8ab0, 0x8ac8ff, 0xa8ffb0, 0xffe08a];
const cutKey = new THREE.DirectionalLight(0xffe8f0, 1.0); cutKey.position.set(-2, 3, 3); cutS.add(cutKey); cutS.add(new THREE.HemisphereLight(0xffe8f0, 0x101018, 0.5));
const lblLay = K.labelSprite('МИҢДЕГЕН КАТМАР', { size: 0.12 }), lblLus = K.labelSprite('ЖЫЛТЫР', { size: 0.12, color: '#ffe8f0' }); cutS.add(lblLay, lblLus);

// ============================================================ C: seabed with thousands of oysters (s4) — reuse `sub`
const OYN = 900, oyField = []; const oyGeo = (() => { const g = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.32, 0.8); return g; })();
const oyInst = new THREE.InstancedMesh(oyGeo, K.std(0xffffff, { map: shellOutTex, roughness: 0.9 }), OYN); oyInst.receiveShadow = true; sub.add(oyInst);
{ const R = rng(317); for (let i = 0; i < OYN; i++) { const x = (R() - 0.5) * 22, z = -R() * 26 + 3; const s = 0.12 + R() * 0.08; if (Math.hypot(x, z) < 1.2) { oyField.push(null); M4.compose(V.set(0, -5, 0), Q.identity(), S.setScalar(0.001)); oyInst.setMatrixAt(i, M4); continue; } M4.compose(V.set(x, 0.01, z), Q.setFromEuler(new THREE.Euler(0, R() * 6.28, 0)), S.setScalar(s)); oyInst.setMatrixAt(i, M4); oyField.push([x, z]); } }
const winOy = makeOyster(); winOy.scale.setScalar(0.16); winOy.position.set(0.9, 0.04, -3.2); sub.add(winOy);
const winPearl = new THREE.Mesh(new THREE.SphereGeometry(0.025, 32, 24), pearlMat()); sub.add(winPearl);
const winGlow = glow(0xffe8f0, 0.5, 0); sub.add(winGlow);
const lblCount = K.labelSprite('1 / 10 000', { size: 0.35, color: '#ffe8f0' }), lblWild = K.labelSprite('ЖАПАЙЫ БЕРМЕТ', { size: 0.25 }); sub.add(lblCount, lblWild);

// ============================================================ D: pearl farm bay at sunset (s5)
const farm = new THREE.Scene();
farm.environment = K.envTex; farm.environmentIntensity = 0.5;
K.backdrop(farm, [[0, '#1a1a40'], [0.38, '#8a5a8a'], [0.47, '#ffb070'], [0.5, '#ffe0a0'], [0.52, '#3a5a7a'], [1, '#0a1a2a']], 300);
farm.fog = new THREE.Fog(0x8a6a80, 40, 200);
const bayW = new THREE.PlaneGeometry(200, 200, 160, 160); bayW.rotateX(-Math.PI / 2); const bayBase = Float32Array.from(bayW.attributes.position.array);
const bay = new THREE.Mesh(bayW, K.phys(0x1a4a6a, { roughness: 0.06, metalness: 0.4, clearcoat: 1, envMapIntensity: 1 })); farm.add(bay);
const farmHills = mountains(farm, { w: 240, d: 60, z: -90, amp: 14, seed: 21, snow: 99, col: [0.12, 0.18, 0.16] });
const sunF = glow(0xffd090, 22, 0.45); sunF.material.fog = false; sunF.position.set(10, 8, -150); farm.add(sunF);
const rafts = [], buoys = [];
for (let r = 0; r < 6; r++) for (let c = 0; c < 5; c++) {
  const g = new THREE.Group(); const x = (c - 2) * 5, z = -r * 5 - 2;
  for (let k = 0; k < 3; k++) { const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 10), K.std(0x5a3a22, { roughness: 0.8 })); log.rotation.z = Math.PI / 2; log.position.z = (k - 1) * 1.2; g.add(log); }
  for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), K.phys(k % 2 ? 0xe8e4dc : 0xff6a3a, { roughness: 0.4, clearcoat: 1 })); b.position.set((k - 1.5) * 1.1, 0, 1.6); g.add(b); buoys.push(b); }
  g.position.set(x, 0.05, z); farm.add(g); rafts.push(g);
}
const boat = new THREE.Group(); { const hull = new THREE.Mesh(new K.RoundedBoxGeometry(2.6, 0.6, 1.0, 4, 0.25), K.phys(0xf0ece4, { roughness: 0.4 })); hull.position.y = 0.2; boat.add(hull); const cab = new THREE.Mesh(new K.RoundedBoxGeometry(0.9, 0.6, 0.8, 3, 0.1), K.phys(0x2a5a8a)); cab.position.set(-0.3, 0.75, 0); boat.add(cab); const p = K.makePerson({ shirt: 0x3a6e9e, h: 1.7 }); p.scale.setScalar(0.55); p.position.set(0.6, 0.45, 0); boat.add(p); K.shadowAll(boat); farm.add(boat); }
farm.add(new THREE.HemisphereLight(0xffd8c0, 0x1a2a3a, 0.8));
const farmSun = new THREE.DirectionalLight(0xffc890, 2.4); farmSun.position.set(10, 12, -40); farm.add(farmSun);
const pearlsF = []; for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 32, 24), pearlMat()); farm.add(m); pearlsF.push(m); }
const lblCult = K.labelSprite('ӨСТҮРҮЛГӨН БЕРМЕТ', { size: 0.13 }), lblMiki = K.labelSprite('МИКИМОТО КОКИЧИ', { size: 0.13, color: '#ffd76a' }); farm.add(lblCult, lblMiki);

// ============================================================ E: Cleopatra's banquet (s6)
const pal = new THREE.Scene();
pal.environment = K.envTex; pal.environmentIntensity = 0.35;
pal.background = new THREE.Color(0x0c0806); pal.fog = new THREE.Fog(0x0c0806, 5, 14);
const palWallT = K.canvasTex(1024, 512, (g, w, h) => { const R = rng(321); g.fillStyle = '#7a5a34'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { const c = R() * 40; g.fillStyle = `rgba(${90 + c},${66 + c},${30 + c},0.3)`; g.fillRect(R() * w, R() * h, 2, 2); } g.fillStyle = '#1d3f8a'; g.fillRect(0, h * 0.1, w, 14); g.fillRect(0, h * 0.85, w, 14); g.fillStyle = '#c9a43a'; for (let x = 0; x < w; x += 40) { g.beginPath(); g.moveTo(x, h * 0.1 + 14); g.lineTo(x + 20, h * 0.1 + 40); g.lineTo(x + 40, h * 0.1 + 14); g.fill(); } g.strokeStyle = 'rgba(40,24,10,0.6)'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { const x = 80 + i * 160; g.beginPath(); g.ellipse(x, h * 0.5, 30, 60, 0, 0, 7); g.moveTo(x, h * 0.5 + 60); g.lineTo(x, h * 0.8); g.moveTo(x - 30, h * 0.65); g.lineTo(x + 30, h * 0.65); g.stroke(); } });
const palWall = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), K.std(0xffffff, { map: palWallT, roughness: 0.9 })); palWall.position.set(0, 2.6, -2.5); pal.add(palWall);
const cols = []; for (const x of [-1.6, 1.6]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 4, 24), K.std(0xd8c49a, { roughness: 0.7 })); c.position.set(x, 2, -1.6); pal.add(c); const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.24, 0.35, 24), K.std(0x2a7a6a, { roughness: 0.5 })); cap.position.set(x, 4.1, -1.6); pal.add(cap); cols.push(c); }
const palFloor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), K.phys(0x3a2a1a, { roughness: 0.3, clearcoat: 0.6 })); palFloor.rotation.x = -Math.PI / 2; palFloor.receiveShadow = true; pal.add(palFloor);
const table = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.06, 48), goldM({ roughness: 0.35 })); table.position.set(0, 0.85, 0); table.receiveShadow = true; pal.add(table);
const tleg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.2, 0.85, 24), goldM()); tleg.position.set(0, 0.42, 0); pal.add(tleg);
const gob = new THREE.Group(); { const pts = [[0.0, 0], [0.09, 0], [0.09, 0.012], [0.02, 0.03], [0.015, 0.14], [0.05, 0.17], [0.085, 0.24], [0.09, 0.3], [0.085, 0.3], [0.08, 0.245], [0.045, 0.18], [0.0, 0.175]].map(([x, y]) => new THREE.Vector2(x, y)); const cup = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), goldM({ side: THREE.DoubleSide })); gob.add(cup); const liq = new THREE.Mesh(new THREE.CircleGeometry(0.078, 48), K.phys(0xc8a060, { roughness: 0.05, transmission: 0.4, clearcoat: 1 })); liq.rotation.x = -Math.PI / 2; liq.position.y = 0.27; gob.add(liq); for (let i = 0; i < 8; i++) { const gm = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), K.phys(i % 2 ? 0x1d3f8a : 0xc0182a, { clearcoat: 1, roughness: 0.1 })); const a = (i / 8) * 6.28; gm.position.set(Math.cos(a) * 0.09, 0.27, Math.sin(a) * 0.09); gob.add(gm); } gob.position.set(0, 0.88, 0); K.shadowAll(gob); pal.add(gob); }
const cleoPearl = new THREE.Mesh(new THREE.SphereGeometry(0.03, 32, 24), pearlMat()); cleoPearl.castShadow = true; pal.add(cleoPearl);
const fizz = []; for (let i = 0; i < 30; i++) { const b = glow(0xfff0d0, 0.01, 0); pal.add(b); fizz.push(b); }
const torchesP = []; for (const s of [-1, 1]) { const fl = glow(0xff9a40, 0.8, 0.9); fl.position.set(s * 1.6, 3.0, -1.3); pal.add(fl); const L = new THREE.PointLight(0xff9a40, 10, 8, 1.6); L.position.set(s * 1.6, 3.0, -1.0); L.castShadow = s < 0; pal.add(L); torchesP.push({ fl, L }); }
const palKey = new THREE.SpotLight(0xfff0d8, 25, 8, 0.4, 0.6, 1.5); palKey.position.set(1.2, 3.4, 2); palKey.target = gob; palKey.castShadow = true; pal.add(palKey);
pal.add(new THREE.HemisphereLight(0xffe0b0, 0x201008, 0.3));
const palDust = mkDust(pal, { n: 120, color: 0xffd8a0, size: 0.005, box: [3, 2, 3], center: [0, 1.5, 0], seed: 323 });
const lblLeg = K.labelSprite('УЛАМЫШ', { size: 0.12 }), lblCleo = K.labelSprite('КЛЕОПАТРА', { size: 0.05, color: '#ffd76a' }), lblAcid = K.labelSprite('КИСЛОТАДА ЭРИЙТ', { size: 0.04, color: '#ffb0a0' }); pal.add(lblLeg, lblCleo, lblAcid);

// ============================================================ F: studio — tooth test, lab, finale (s7, s8)
const ST = podiumStudio({ sky: [[0, '#0a0608'], [0.45, '#2a1a22'], [1, '#0a0608']], bok: [0xffd6e0, 0xffffff, 0xf2c97a], seed: 33 });
const studio = ST.scene, BASE = ST.base;
const realP = new THREE.Mesh(new THREE.SphereGeometry(0.1, 64, 48), pearlMat()), fakeP = new THREE.Mesh(new THREE.SphereGeometry(0.1, 64, 48), K.phys(0xf8f4f0, { roughness: 0.05, clearcoat: 1, envMapIntensity: 1.6 }));
for (const p of [realP, fakeP]) { p.castShadow = true; studio.add(p); }
const ridgeT = K.canvasTex(512, 512, (g, w, h) => { const R = rng(325); g.fillStyle = '#e8ded4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 140; i++) { g.strokeStyle = `rgba(${150 + R() * 40},${130 + R() * 40},${120 + R() * 40},0.7)`; g.lineWidth = 2 + R() * 2; g.beginPath(); let x = 0, y = R() * h; g.moveTo(x, y); while (x < w) { x += 10 + R() * 20; y += (R() - 0.5) * 24; g.lineTo(x, y); } g.stroke(); } });
const smoothT = K.canvasTex(512, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#f8f4f0'); gr.addColorStop(1, '#e6e2de'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
function zoomDisc(tex, ring) { const g = new THREE.Group(); const d = new THREE.Mesh(new THREE.CircleGeometry(0.11, 64), K.phys(0xffffff, { map: tex, bumpMap: tex, bumpScale: 4, roughness: 0.4, iridescence: 0.6 })); g.add(d); const r = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.006, 10, 64), goldM()); g.add(r); return g; }
const zReal = zoomDisc(ridgeT), zFake = zoomDisc(smoothT); studio.add(zReal, zFake);
const lblReal = K.labelSprite('ЧЫНЫГЫ', { size: 0.045, color: '#ffe8f0' }), lblFake = K.labelSprite('ЖАСАЛМА', { size: 0.045 }), lblGrit = K.labelSprite('БҮДҮР', { size: 0.04 }), lblSm = K.labelSprite('ЖЫЛМАКАЙ', { size: 0.04 });
const okR = CHECK(0.06), xF = CROSS(0.06), lblLab = K.labelSprite('ЛАБОРАТОРИЯ', { size: 0.06, color: '#ffd76a' });
const loupe = new THREE.Group(); { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 12, 48), goldM()); loupe.add(ring); const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 48), K.phys(0xffffff, { transmission: 1, roughness: 0, thickness: 0.05, ior: 1.5 })); loupe.add(lens); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.18, 12), K.std(0x2a1a10)); h.position.set(0.12, -0.12, 0); h.rotation.z = 0.8; loupe.add(h); studio.add(loupe); }
const strand = new THREE.Group(); { const N = 34; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; const m = new THREE.Mesh(new THREE.SphereGeometry(0.028, 32, 24), pearlMat()); m.material.color.setHSL(0.08, 0.15 + 0.05 * Math.sin(i), 0.92); m.position.set(Math.cos(a) * 0.3, 0.028, Math.sin(a) * 0.3 * 0.85); m.castShadow = true; strand.add(m); } const clasp = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 8, 24), goldM()); clasp.position.set(0.3, 0.028, 0); strand.add(clasp); studio.add(strand); }
const lblCom = K.labelSprite('КОММЕНТАРИЙГЕ ЖАЗ', { size: 0.045, color: '#ffd76a' }), qIcon = QUEST(0.11);
const stGl = glints(studio, 6, 0xffe8f0);
const LB = [lblReal, lblFake, lblGrit, lblSm, okR, xF, lblLab, lblCom, qIcon]; studio.add(...LB);
const ST_ALL = [realP, fakeP, zReal, zFake, loupe, strand, ...LB, ...stGl];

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
  const ts = mark('sand', 1, 0.6), tr = mark('rare', 1, 4.8);
  foam.forEach((s, i) => { const ph = (t * 0.15 + i / 30) % 1; s.position.set(-12 + (i * 3.7) % 24, 0.05, -2.5 - ph * 2 - (i % 3)); s.material.opacity = 0.35 * Math.sin(ph * Math.PI); });
  beachOy.userData.top.rotation.x = -0.18 - 0.05 * Math.sin(t * 1.5);
  // wind blows grains; one heads for the open shell
  grains.forEach((m, i) => { const R = rng(400 + i); const ph = ((t * 0.25 + R()) % 1); m.position.set(-0.6 + ph * 1.2, 0.02 + 0.05 * Math.sin(ph * 6 + i) + R() * 0.04, (R() - 0.5) * 0.4); m.rotation.set(t * 3 + i, t * 2, 0); });
  const kg = easeInOut((t - ts) / 2.6);
  const mouth = new THREE.Vector3(0, 0.07, 0.07).applyAxisAngle(UP, 0.4);
  heroGrain.position.set(lerp(-0.35, mouth.x, kg), lerp(0.08, mouth.y, kg) + 0.03 * Math.sin(kg * Math.PI), lerp(0.1, mouth.z, kg)); heroGrain.rotation.set(t * 4, t * 3, 0);
  lblSand.position.set(0, 0.2, 0); K.popSprite(lblSand, t, ts + 0.3, tr - 0.1);
  lblRare.position.set(0, 0.2, 0); K.popSprite(lblRare, t, tr);
  xSand.position.set(mouth.x, 0.13, mouth.z + 0.02); K.popSprite(xSand, t, tr + 0.2);
  const k = easeInOut(t / T.s2);
  const cam = new THREE.Vector3(lerp(0.9, 0.25, k), lerp(0.55, 0.2, k), lerp(1.6, 0.55, k));
  K.look(cam.x, cam.y, cam.z, 0, 0.06, 0, 40);
  K.draw(beach, { strength: 0.4, threshold: 0.88, radius: 0.6, dof: { focus: cam.length(), aperture: 0.015, maxblur: 0.012 }, film: { ...FILM, warm: 0.06 } });
}

function underwaterCommon(t) {
  caus.material.map.offset.set(t * 0.02, t * 0.013); rays.forEach((r, i) => (r.material.opacity = 0.04 + 0.02 * Math.sin(t * 0.8 + i)));
  bubbles.forEach((b, i) => { const R = rng(500 + i); const ph = (t * 0.12 + R()) % 1; b.position.set((R() - 0.5) * 3 + 0.1 * Math.sin(t + i), ph * 4, (R() - 0.5) * 2 - 0.5); });
  weeds.forEach((w) => { const p = w.geometry.attributes.position, b = w.userData.base; for (let i = 0; i < p.count; i++) { const y = b[i * 3 + 1]; p.setX(i, b[i * 3] + 0.12 * y * Math.sin(t * 1.2 + w.userData.p + y)); } p.needsUpdate = true; });
  subDust.userData.update(t, 1);
}
function s2(t) {
  const tf = mark('foreign', 2, 1.9), tp = mark('parasite', 2, 3.9), tw = mark('wrap', 2, 7.4);
  underwaterCommon(t);
  oy.visible = mantle.visible = intruder.visible = true; oyInst.visible = winOy.visible = winPearl.visible = false; lblCount.visible = lblWild.visible = false; winGlow.material.opacity = 0;
  const open = 0.45 + 0.05 * Math.sin(t * 0.9) - 0.35 * smooth((t - tw - 1.6) / 1.2);
  oy.userData.top.rotation.x = -open;
  const C = new THREE.Vector3(0, 0.215, 0.05);
  const ki = easeInOut((t - tf + 0.6) / 1.6);
  intruder.position.set(lerp(0.8, C.x, ki) + 0.02 * Math.sin(t * 8) * (1 - ki), lerp(0.6, C.y, ki), lerp(0.7, C.z, ki)); intruder.rotation.set(0, t * 2, 0.3 * Math.sin(t * 6));
  intruder.visible = t < tw + 1.2;
  nacre.forEach((m, i) => { const k = smooth((t - tw - i * 0.22) / 0.6); m.position.copy(C); m.scale.setScalar(0.022 + i * 0.005 + 0.002 * k); m.material.opacity = i === NL - 1 ? k : 0.6 * k; m.visible = k > 0.01; });
  pearlLight.position.copy(C).add(new THREE.Vector3(0, 0.15, 0.2)); pearlLight.intensity = 0.25 * smooth((t - tw) / 1);
  lblFor.position.set(0.25, 0.55, 0.3); K.popSprite(lblFor, t, tf, tp - 0.1);
  lblPar.position.set(0.25, 0.55, 0.3); K.popSprite(lblPar, t, tp, tw - 0.2);
  lblNac.position.set(0, 0.5, 0.2); K.popSprite(lblNac, t, tw + 0.3);
  const k = easeInOut((t - T.s2) / (T.s3 - T.s2));
  const cam = new THREE.Vector3(lerp(1.4, 0.4, k), lerp(0.9, 0.62, k), lerp(2.2, 1.1, k));
  K.look(cam.x + 0.04 * Math.sin(t * 0.7), cam.y, cam.z, 0, 0.2, 0.05, 40);
  K.draw(sub, { strength: 0.45, threshold: 0.82, radius: 0.6, dof: { focus: cam.distanceTo(C), aperture: 0.01, maxblur: 0.012 }, film: { ...FILM, warm: -0.06 } });
}

function s3(t) {
  const tl = mark('layers', 3, 1.5), tli = mark('light', 3, 2.6), tlu = mark('luster', 3, 6);
  cutBok(t);
  const grow = easeOut((t - T.s3) / 1.5);
  cutShells.forEach((m, i) => { m.visible = grow * CL > i; m.rotation.y = 0; });
  ringsCut.forEach((r, i) => { r.visible = grow * CL > i; });
  // light rays in and out of the layers
  const kl = smooth((t - tli) / 0.6);
  lightIn.forEach((a, i) => { const y = 0.3 - i * 0.18; a.visible = lightOut[i].visible = kl > 0.01; a.position.set(0.2, y + 1.2, 1.4); a.lookAt(0.0, y, 0.95); a.rotateX(Math.PI / 2); a.scale.set(1, 1.0 * kl, 1); a.material.opacity = 0.6 * kl;
    const b = lightOut[i]; b.position.set(0.0, y, 0.95); b.lookAt(-0.6, y + 1.0, 2.0); b.rotateX(-Math.PI / 2); b.scale.set(1, 1.1 * smooth((t - tli - 0.4) / 0.5), 1); b.material.color.setHex(hueCols[i]); b.material.opacity = 0.7 * kl; });
  lblLay.position.set(0, 1.15, 0.3); K.popSprite(lblLay, t, tl, tlu - 0.1);
  lblLus.position.set(0, 1.15, 0.3); K.popSprite(lblLus, t, tlu);
  const k = smooth((t - T.s3) / (T.s4 - T.s3));
  K.orbit(lerp(0.75, 1.15, k), lerp(3.8, 3.5, k), lerp(0.5, 0.3, k), 0, 0.05, 0, 40);
  K.draw(cutS, { strength: 0.5, threshold: 0.8, radius: 0.6, film: { ...FILM, lift: flashLift(t, T.s3, 8) } });
}

function s4(t) {
  const tw = mark('wild', 4, 0.2), tt = mark('ten', 4, 3.4), to = mark('one', 4, 4.6);
  underwaterCommon(t);
  oy.visible = mantle.visible = intruder.visible = false; nacre.forEach((m) => (m.visible = false)); for (const l of [lblFor, lblPar, lblNac]) l.visible = false;
  oyInst.visible = winOy.visible = true;
  const ko = smooth((t - to) / 0.8);
  winOy.userData.top.rotation.x = -0.6 * ko;
  winPearl.visible = ko > 0.05; winPearl.position.copy(winOy.position).add(new THREE.Vector3(0, 0.035, 0)); winPearl.scale.setScalar(0.4 + 0.6 * ko);
  winGlow.position.copy(winPearl.position); winGlow.material.opacity = 0.35 * ko * (0.8 + 0.2 * Math.sin(t * 4));
  pearlLight.position.copy(winPearl.position).add(new THREE.Vector3(0, 0.2, 0.2)); pearlLight.intensity = 0.3 * ko;
  lblWild.position.set(0.9, 1.3, -3.2); K.popSprite(lblWild, t, tw + 0.2, tt - 0.1);
  lblCount.position.set(0.9, 1.3, -3.2); K.popSprite(lblCount, t, tt);
  // camera: high over the field, then dive to the one oyster
  const k = easeInOut((t - T.s4) / (to - T.s4 + 0.6));
  const cam = new THREE.Vector3(lerp(-1.5, 1.25, k), lerp(4.5, 0.5, k), lerp(4.5, -2.2, k));
  const tgt = new THREE.Vector3(lerp(0, 0.9, k), lerp(0, 0.05, k), lerp(-6, -3.2, k));
  K.look(cam.x, cam.y, cam.z, tgt.x, tgt.y, tgt.z, 42);
  K.draw(sub, { strength: 0.5, threshold: 0.8, radius: 0.6, dof: { focus: cam.distanceTo(tgt), aperture: 0.004, maxblur: 0.01 }, film: { ...FILM, warm: -0.06, lift: flashLift(t, T.s4, 7) } });
}

function s5(t) {
  const tc = mark('cult', 5, 2.9), tm = mark('mikimoto', 5, 6.9);
  const p = bayW.attributes.position; for (let i = 0; i < p.count; i++) { const x = bayBase[i * 3], z = bayBase[i * 3 + 2]; p.setY(i, 0.08 * Math.sin(x * 0.6 + t * 1.2) + 0.06 * Math.sin(z * 0.8 - t * 0.9)); } p.needsUpdate = true; bayW.computeVertexNormals();
  rafts.forEach((r, i) => { r.position.y = 0.05 + 0.05 * Math.sin(t * 1.2 + i); r.rotation.z = 0.02 * Math.sin(t + i); });
  boat.position.set(-6 + t * 0.15 - T.s5 * 0.15, 0.05 + 0.04 * Math.sin(t * 1.4), 2.5); boat.rotation.z = 0.03 * Math.sin(t * 1.1);
  // pearls lifted out of a basket in front of the camera
  const kp = smooth((t - tc) / 1.2);
  pearlsF.forEach((m, i) => { m.visible = kp > 0.01; m.position.set(-0.5 + i * 0.25, 1.1 + 0.15 * kp + 0.03 * Math.sin(t * 2 + i), 5.2); m.scale.setScalar(kp); });
  lblCult.position.set(0.7, 1.8, 5.6); K.popSprite(lblCult, t, tc + 0.3, tm - 0.1);
  lblMiki.position.set(0.7, 1.8, 5.6); K.popSprite(lblMiki, t, tm);
  const k = smooth((t - T.s5) / (T.s6 - T.s5));
  const cam = new THREE.Vector3(lerp(-2, 1.5, k), lerp(4.5, 1.9, k), lerp(14, 8.2, k));
  K.look(cam.x, cam.y, cam.z, 0, lerp(0.5, 1.3, k), lerp(-8, 0, k), 42);
  K.draw(farm, { strength: 0.55, threshold: 0.8, radius: 0.6, film: { ...FILM, warm: 0.08, lift: flashLift(t, T.s5, 7) } });
}

function s6(t) {
  const tc = mark('cleo', 6, 0.4), tv = mark('vinegar', 6, 2), ta = mark('acid', 6, 5.5);
  torchesP.forEach((o, i) => { const f = 0.85 + 0.15 * Math.sin(t * 13 + i * 2) * Math.sin(t * 7 + i); o.fl.material.opacity = 0.8 * f; o.L.intensity = 10 * f; });
  palDust.userData.update(t, 1);
  // the pearl drops into the goblet, fizzes and shrinks
  const kd = clamp((t - tv) / 0.7);
  const dis = smooth((t - tv - 0.8) / 4.5);
  const top = new THREE.Vector3(0, 0.88 + 0.27, 0);
  cleoPearl.position.set(0, lerp(1.5, top.y - 0.005, easeIn(kd)), 0); cleoPearl.scale.setScalar(Math.max(0.05, 1 - 0.9 * dis)); cleoPearl.visible = dis < 0.98;
  fizz.forEach((b, i) => { const R = rng(600 + i); const ph = ((t * 1.5 + R()) % 1); const on = t > tv + 0.6 && dis < 0.98 ? 1 : 0; b.position.set((R() - 0.5) * 0.05, top.y + ph * 0.08, (R() - 0.5) * 0.05); b.material.opacity = on * 0.8 * (1 - ph); b.scale.setScalar(0.006 + R() * 0.006); });
  lblLeg.position.set(0, 1.7, 0.2); K.popSprite(lblLeg, t, T.s6 + 0.2, tc + 1.2);
  lblCleo.position.set(0, 1.33, 0.1); K.popSprite(lblCleo, t, tc + 0.3, ta - 0.1);
  lblAcid.position.set(0, 1.33, 0.1); K.popSprite(lblAcid, t, ta);
  const k = easeInOut((t - T.s6) / (tv - T.s6 + 0.8));
  const cam = new THREE.Vector3(lerp(1.2, 0.3, k), lerp(1.9, 1.38, k), lerp(3.6, 0.75, k));
  const tgt = new THREE.Vector3(0, lerp(1.6, 1.15, k), lerp(-1.5, 0, k));
  K.look(cam.x + 0.03 * Math.sin(t * 0.5), cam.y, cam.z, tgt.x, tgt.y, tgt.z, 40);
  K.draw(pal, { strength: 0.5, threshold: 0.8, radius: 0.6, dof: { focus: cam.distanceTo(tgt), aperture: 0.008, maxblur: 0.011 }, film: { ...FILM, warm: 0.08, lift: flashLift(t, T.s6, 7) } });
}

function s7(t) {
  const tt = mark('teeth', 7, 2.2), tg = mark('gritty', 7, 5), tsm = mark('smooth', 7, 6.4), tl = mark('lab', 7, 8.6);
  ST.bokeh(t); ST.dust.userData.update(t, 1);
  only(ST_ALL, [realP, fakeP, zReal, zFake, loupe, lblReal, lblFake, lblGrit, lblSm, okR, xF, lblLab]);
  realP.position.set(-0.13, BASE + 0.1, 0); fakeP.position.set(0.13, BASE + 0.1, 0); realP.rotation.y = t * 0.3;
  zReal.position.set(-0.13, BASE + 0.36, 0.05); zFake.position.set(0.13, BASE + 0.36, 0.05);
  zReal.lookAt(K.camera.position); zFake.lookAt(K.camera.position);
  K.popObj(zReal, t, tg - 0.3, tl - 0.2, 1); K.popObj(zFake, t, tsm - 0.3, tl - 0.2, 1);
  lblReal.position.set(-0.13, BASE + 0.235, 0); K.popSprite(lblReal, t, T.s7 + 0.2);
  lblFake.position.set(0.13, BASE + 0.235, 0); K.popSprite(lblFake, t, T.s7 + 0.4);
  lblGrit.position.set(-0.13, BASE + 0.5, 0.05); K.popSprite(lblGrit, t, tg, tl - 0.2);
  lblSm.position.set(0.13, BASE + 0.5, 0.05); K.popSprite(lblSm, t, tsm, tl - 0.2);
  okR.position.set(-0.2, BASE + 0.18, 0.12); K.popSprite(okR, t, tg + 0.4);
  xF.position.set(0.2, BASE + 0.18, 0.12); K.popSprite(xF, t, tsm + 0.4);
  lblLab.position.set(0, BASE + 0.45, 0); K.popSprite(lblLab, t, tl);
  const kl = easeOut((t - tl) / 0.8); loupe.visible = kl > 0.01; loupe.position.set(lerp(0.6, -0.04, kl), BASE + 0.14 + 0.02 * Math.sin(t * 1.5), 0.25); loupe.rotation.set(0, -0.2, 0.2);
  const k = smooth((t - T.s7) / (T.s8 - T.s7));
  K.orbit(lerp(-0.12, 0.12, k), 1.3, BASE + 0.28, 0, BASE + 0.24, 0, 40);
  K.draw(studio, { strength: 0.4, threshold: 0.85, radius: 0.6, dof: { focus: 1.3, aperture: 0.005, maxblur: 0.011 }, film: { ...FILM, lift: flashLift(t, T.s7, 7) } });
}

function s8(t) {
  const tc = mark('comment', 8, 2.3);
  ST.bokeh(t); ST.dust.userData.update(t, 1);
  only(ST_ALL, [strand, qIcon, lblCom, ...stGl]);
  strand.position.set(0, BASE, 0); strand.rotation.y = t * 0.3;
  animGlints(stGl, t, new THREE.Vector3(0, BASE + 0.05, 0), 0.3, 0.03);
  qIcon.position.set(0, BASE + 0.32, 0); K.popSprite(qIcon, t, T.s8 + 0.3);
  lblCom.position.set(0, BASE + 0.45, 0); K.popSprite(lblCom, t, tc);
  const k = smooth((t - T.s8) / (T.card - T.s8));
  K.orbit(lerp(-0.3, 0.3, k), lerp(1.2, 1.4, k), BASE + 0.55, 0, BASE + 0.12, 0, 40);
  K.draw(studio, { strength: 0.4, threshold: 0.85, radius: 0.6, dof: { focus: 1.4, aperture: 0.005, maxblur: 0.011 }, film: FILM });
}

window.renderAt = renderAt;
window.READY = true;
