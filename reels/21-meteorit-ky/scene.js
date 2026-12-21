// Reel 21 — meteorites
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
const FILM = { vig: 0.6, warm: 0, ca: 0.0015 };
const ironM = (o = {}) => K.phys(0x5a5550, { metalness: 0.7, roughness: 0.6, map: rockTex, ...o });
const crustM = K.phys(0x3a322c, { roughness: 0.7, metalness: 0.3, map: rockTex });
const meteor = (r, seed) => { const m = new THREE.Mesh(rough(r, seed, 3), crustM); m.castShadow = true; return m; };
const starsPts = (sc, n, R, seed) => { const Rr = rng(seed); const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const u = Rr() * 2 - 1, a = Rr() * 6.28, s = Math.sqrt(1 - u * u); p.set([Math.cos(a) * s * R, u * R, Math.sin(a) * s * R], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.6, sizeAttenuation: true, toneMapped: false, fog: false })); sc.add(pts); return pts; };

// ============================================================ space (s1)
const sp = new THREE.Scene(); K.backdrop(sp, [[0, '#000003'], [1, '#03040c']], 400); starsPts(sp, 2500, 300, 3101);
const earthT = K.canvasTex(1024, 512, (g, w, h) => { const R = rng(3102); g.fillStyle = '#1a4a8a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { g.fillStyle = R() < 0.6 ? '#3a6a3a' : '#9a8a5a'; g.beginPath(); g.ellipse(R() * w, h * 0.15 + R() * h * 0.7, 20 + R() * 90, 15 + R() * 50, R() * 3, 0, 7); g.fill(); } for (let i = 0; i < 160; i++) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(R() * w, R() * h, 10 + R() * 60, 3 + R() * 10, 0, 0, 7); g.fill(); } g.fillStyle = '#f0f4f8'; g.fillRect(0, 0, w, 22); g.fillRect(0, h - 22, w, 22); });
const earth = new THREE.Mesh(new THREE.SphereGeometry(5, 96, 64), K.phys(0xffffff, { map: earthT, roughness: 0.7, clearcoat: 0.3 })); sp.add(earth);
const atm = glow(0x6aa8ff, 13, 0.55); sp.add(atm);
const spSun = new THREE.DirectionalLight(0xffffff, 3.5); spSun.position.set(-10, 4, 6); sp.add(spSun, new THREE.AmbientLight(0x203050, 0.3));
const motes = []; for (let i = 0; i < 70; i++) { const s = glow(i % 3 ? 0xffc080 : 0xffffff, 0.15, 0); sp.add(s); motes.push(s); }
const lblTons = K.labelSprite('ОНДОГОН ТОННА', { size: 0.9, color: '#ffd76a' }), lblDust = K.labelSprite('КҮН САЙЫН', { size: 0.6 }); sp.add(lblTons, lblDust);
function s1(t) {
  const tt = mark('tons', 1, 1), td = mark('dust', 1, 2.5);
  earth.rotation.y = t * 0.05;
  motes.forEach((m, i) => { const R = rng(3200 + i); const u = (t * (0.25 + R() * 0.2) + R()) % 1; const a = R() * 6.28, b = (R() - 0.5) * 2; const d = lerp(16, 5.1, u); m.position.set(Math.cos(a) * d * 0.8, b * d * 0.5, Math.sin(a) * d * 0.5 + 3); m.material.opacity = 0.9 * Math.sin(u * Math.PI); m.scale.setScalar(0.12 + 0.2 * u); });
  lblTons.position.set(0, 7.3, 0); K.popSprite(lblTons, t, tt);
  lblDust.position.set(0, 6.4, 0); K.popSprite(lblDust, t, td);
  const k = smooth(t / T.s2);
  K.look(lerp(2, -1, k), lerp(2, 1, k), lerp(26, 20, k), 0, 1.5, 0, 42);
  K.draw(sp, { strength: 0.7, threshold: 0.7, radius: 0.6, film: { ...FILM, lift: 0 } });
}

// ============================================================ night sky + fireball (s2)
const ns = new THREE.Scene(); ns.environment = K.envTex; ns.environmentIntensity = 0.15;
K.backdrop(ns, [[0, '#02030a'], [0.45, '#0c1430'], [0.5, '#2a2a40'], [0.52, '#0a0a10'], [1, '#050506']], 300); starsPts(ns, 1500, 280, 3103);
const nG = new THREE.Mesh(K.displace(new THREE.PlaneGeometry(400, 400, 80, 80), 0.6, 3104), K.std(0x2a2620, { roughness: 1, map: rockTex })); nG.rotation.x = -Math.PI / 2; nG.receiveShadow = true; ns.add(nG);
mountains(ns, { w: 320, d: 70, z: -110, amp: 22, seed: 55, snow: 0.8, col: [0.12, 0.13, 0.18], snowCol: [0.5, 0.55, 0.65] });
ns.add(new THREE.HemisphereLight(0x4a5a8a, 0x0a0806, 0.35));
const ball = meteor(0.6, 3105); ns.add(ball);
const ballG = glow(0xffa040, 4, 0); ns.add(ballG);
const trail = []; for (let i = 0; i < 40; i++) { const s = glow(i % 2 ? 0xff7a20 : 0xffd080, 1, 0); ns.add(s); trail.push(s); }
const ballL = new THREE.PointLight(0xff9040, 0, 80, 1.5); ns.add(ballL);
const rockN = meteor(0.35, 3106); rockN.position.set(1.5, 0.15, 6); ns.add(rockN);
const smoke = []; for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0x8a8a90, transparent: true, opacity: 0, depthWrite: false })); ns.add(s); smoke.push(s); }
const crater = new THREE.Mesh(new THREE.RingGeometry(0.4, 1.1, 48), K.std(0x14110e, { roughness: 1 })); crater.rotation.x = -Math.PI / 2; crater.position.set(1.5, 0.03, 6); ns.add(crater);
const rockGl = glow(0xff6a20, 1.2, 0); rockGl.position.set(1.5, 0.3, 6); ns.add(rockGl); const rockL = new THREE.PointLight(0xff8a40, 4, 5); rockL.position.set(2.2, 1, 7); ns.add(rockL);
const lblBurn = K.labelSprite('КӨБҮ КҮЙҮП КЕТЕТ', { size: 1.6, color: '#ffb070' }), lblMet = K.labelSprite('МЕТЕОРИТ', { size: 0.22, color: '#ffd76a' }); ns.add(lblBurn, lblMet);
function s2(t) {
  const tb = mark('burn', 2, 1.2), tr = mark('reach', 2, 3), tm = mark('met', 2, 4);
  const landed = t >= tr - 0.4;
  if (!landed) {
    const u = clamp((t - T.s2) / (tr - 0.4 - T.s2));
    const P0 = new THREE.Vector3(-28, 48, -80), P1 = new THREE.Vector3(14, 10, -50); const p = P0.clone().lerp(P1, u);
    ball.visible = true; ball.position.copy(p); ball.scale.setScalar(lerp(1.2, 0.4, u)); ball.rotation.set(t, t * 1.3, 0);
    ballG.position.copy(p); ballG.material.opacity = 0.9; ballG.scale.setScalar(lerp(8, 4, u) * (1 + 0.1 * Math.sin(t * 30)));
    ballL.position.copy(p); ballL.intensity = 30;
    trail.forEach((s, i) => { const v = Math.max(0, u - i * 0.012); s.position.copy(P0.clone().lerp(P1, v)); s.material.opacity = 0.7 * (1 - i / 40); s.scale.setScalar(lerp(5, 1, i / 40)); });
    crater.visible = rockN.visible = false; smoke.forEach((s) => (s.material.opacity = 0)); rockGl.material.opacity = 0; lblMet.visible = false;
    lblBurn.position.set(0, 40, -60); K.popSprite(lblBurn, t, tb);
    lblImp.visible = false; K.look(0, 3, 14, -3, 24, -60, 45);
    return K.draw(ns, { strength: 0.8, threshold: 0.6, radius: 0.7, film: { ...FILM, lift: 0 } });
  }
  ball.visible = false; ballG.material.opacity = 0; ballL.intensity = 0; trail.forEach((s) => (s.material.opacity = 0)); lblBurn.visible = false;
  crater.visible = rockN.visible = true; lblImp.visible = false; rockGl.material.opacity = 0.8 * (1 - smooth((t - tr) / 3)) + 0.2;
  smoke.forEach((s, i) => { const u = ((t - tr) * 0.25 + i / 16) % 1; s.position.set(1.5 + 0.3 * Math.sin(i * 2 + t * 0.5), 0.3 + u * 2.5, 6 + 0.2 * Math.cos(i)); s.scale.setScalar(0.4 + u * 1.5); s.material.opacity = 0.25 * Math.sin(u * Math.PI); });
  lblMet.position.set(1.5, 1.35, 6); K.popSprite(lblMet, t, tm);
  const k = smooth((t - tr + 0.4) / (T.s3 - tr + 0.4));
  K.orbit(lerp(-0.4, 0.3, k), lerp(4.5, 3.2, k), lerp(1.6, 1.2, k), 1.5, 0.4, 6, 40);
  K.draw(ns, { strength: 0.6, threshold: 0.7, radius: 0.6, film: { ...FILM, lift: flashLift(t, tr - 0.4, 9) } });
}

// ============================================================ studio (s3, s5, s7, s8)
const ST = podiumStudio({ sky: [[0, '#05060a'], [0.45, '#161a24'], [1, '#05060a']], bok: [0xffffff, 0xbfd8ff, 0xffb070], seed: 71 });
const studio = ST.scene, BASE = ST.base;
const widT = K.canvasTex(1024, 1024, (g, w, h) => { const R = rng(3301); g.fillStyle = '#9aa0a8'; g.fillRect(0, 0, w, h); const dirs = [0, Math.PI / 3, -Math.PI / 3]; for (let i = 0; i < 260; i++) { const a = dirs[i % 3] + (R() - 0.5) * 0.05; const x = R() * w, y = R() * h, L = 200 + R() * 600, wd = 4 + R() * 18; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = R() < 0.5 ? 'rgba(210,216,224,0.85)' : 'rgba(70,74,82,0.8)'; g.fillRect(-L / 2, -wd / 2, L, wd); g.restore(); } });
const sliceTop = new THREE.Mesh(new THREE.CircleGeometry(0.22, 64), K.phys(0xffffff, { map: widT, metalness: 0.9, roughness: 0.25 })); sliceTop.rotation.x = -Math.PI / 2; sliceTop.position.y = 0.081;
const plainTop = new THREE.Mesh(new THREE.CircleGeometry(0.221, 64), K.phys(0xc8ccd2, { metalness: 1, roughness: 0.12, transparent: true }));  plainTop.rotation.x = -Math.PI / 2; plainTop.position.y = 0.0815;
const slice = new THREE.Group(); { const side = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 0.16, 64, 1, true), crustM); side.geometry = K.displace(side.geometry, 0.012, 3302); slice.add(side, sliceTop, plainTop); const bot = new THREE.Mesh(rough(0.23, 3303, 2), crustM); bot.scale.set(1, 0.6, 1); bot.position.y = -0.08; slice.add(bot); K.shadowAll(slice); studio.add(slice); }
const ironRock = new THREE.Mesh(rough(0.22, 3304, 3), crustM); ironRock.scale.set(1, 0.8, 1); ironRock.castShadow = true; studio.add(ironRock);
const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.006, 64), K.phys(0xd0d4da, { metalness: 1, roughness: 0.3 })); blade.rotation.x = Math.PI / 2; studio.add(blade);
const sparks = []; for (let i = 0; i < 24; i++) { const s = glow(0xffb040, 0.03, 0); studio.add(s); sparks.push(s); }
const drops = []; for (let i = 0; i < 12; i++) { const s = glow(0x9aff6a, 0.04, 0); studio.add(s); drops.push(s); }
const bottle = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 24), K.phys(0xd8ffe0, { transmission: 0.9, roughness: 0.05, thickness: 0.02 })); bottle.add(b); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.05, 16), K.std(0x2a2a2a)); tip.position.y = 0.085; bottle.add(tip); studio.add(bottle); }
const lblCut = K.labelSprite('КЕСИП…', { size: 0.05 }), lblAcid = K.labelSprite('+ КИСЛОТА', { size: 0.05, color: '#b0ff90' }), lblLines = K.labelSprite('КООЗ СЫЗЫКТАР', { size: 0.055, color: '#ffd76a' }), lblCool = K.labelSprite('МИЛЛИОНДОГОН ЖЫЛ МУЗДАГАН', { size: 0.04 });
// pallasite (s5)
const olM = K.phys(0x9acb2a, { transmission: 0.85, thickness: 0.05, roughness: 0.08, ior: 1.65, attenuationColor: new THREE.Color(0x6a9a10), attenuationDistance: 0.05, emissive: new THREE.Color(0x1a2a00) });
const pall = new THREE.Group(); { const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.025, 72), K.phys(0xb8bcc2, { metalness: 1, roughness: 0.2 })); pall.add(disc); const R = rng(3310); for (let i = 0; i < 46; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * 0.23; const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.022 + R() * 0.02, 1), olM); c.scale.set(1, 0.42, 1 + R() * 0.4); c.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); c.rotation.y = R() * 3; pall.add(c); } pall.rotation.x = Math.PI / 2 - 0.15; studio.add(pall); }
const backL = glow(0xfff4d0, 1.2, 0); studio.add(backL);
const lblPall = K.labelSprite('ПАЛЛАСИТ', { size: 0.06 }), lblOl = K.labelSprite('ХРИЗОЛИТ', { size: 0.06, color: '#b8e04a' }), lblGem = K.labelSprite('КОСМОСТОН КЕЛГЕН АСЫЛ ТАШ', { size: 0.042, color: '#ffd76a' });
// moldavite (s6 part B)
const moldM = K.phys(0x3a7a2a, { transmission: 0.9, thickness: 0.08, roughness: 0.25, ior: 1.5, attenuationColor: new THREE.Color(0x1a5a10), attenuationDistance: 0.06, flatShading: true });
const molds = new THREE.Group(); { const R = rng(3320); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(K.displace(new THREE.IcosahedronGeometry(0.07 + R() * 0.03, 3), 0.025, 3321 + i), moldM); m.scale.set(1.3, 0.6, 0.9); const a = i * 1.57 + 0.3; m.position.set(Math.cos(a) * 0.13, 0.04, Math.sin(a) * 0.11); m.rotation.y = R() * 3; molds.add(m); } K.shadowAll(molds); studio.add(molds); }
const lblMold = K.labelSprite('МОЛДАВИТ', { size: 0.06, color: '#9ad86a' }), lblGlass = K.labelSprite('ЖАШЫЛ АЙНЕК', { size: 0.055 });
// magnet test (s7)
const mRock = new THREE.Mesh(rough(0.13, 3330, 3), crustM); mRock.scale.set(1.25, 0.8, 1); mRock.castShadow = true; studio.add(mRock);
const magnet = new THREE.Group(); { const red = K.phys(0xc82020, { roughness: 0.35, clearcoat: 0.8 }); const arc = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.025, 20, 48, Math.PI), red); magnet.add(arc); for (const x of [-0.07, 0.07]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.05), red); leg.position.set(x, -0.05, 0); magnet.add(leg); const tip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.05), K.phys(0xd8dce0, { metalness: 1, roughness: 0.25 })); tip.position.set(x, -0.115, 0); magnet.add(tip); } K.shadowAll(magnet); studio.add(magnet); }
const lblMag = K.labelSprite('МАГНИТКЕ ТАРТЫЛАТ', { size: 0.042 }), chkMag = CHECK(0.06), lblCrust = K.labelSprite('КАРА ЖУКА КАБЫК', { size: 0.042 }), chkCr = CHECK(0.06), lblExp = K.labelSprite('АДИС ГАНА АНЫКТАЙТ', { size: 0.05, color: '#ffd76a' });
const lblCom = K.labelSprite('КОММЕНТАРИЙГЕ ЖАЗ', { size: 0.045, color: '#ffd76a' }), qIcon = QUEST(0.11);
const LBL = [lblCut, lblAcid, lblLines, lblCool, lblPall, lblOl, lblGem, lblMold, lblGlass, lblMag, chkMag, lblCrust, chkCr, lblExp, lblCom, qIcon]; studio.add(...LBL);
const ST_ALL = [slice, ironRock, blade, bottle, pall, backL, molds, mRock, magnet, ...sparks, ...drops, ...LBL];
const stDraw = (t, d, lift = 0, o = {}) => K.draw(studio, { strength: 0.4, threshold: 0.85, radius: 0.6, dof: { focus: d, aperture: 0.005, maxblur: 0.011 }, film: { ...FILM, lift }, ...o });

function s3(t) {
  const tc = mark('cut', 3, 1), ta = mark('acid', 3, 1.8), tl = mark('lines', 3, 4.2), tco = mark('cool', 3, 8.4);
  ST.bokeh(t); ST.dust.userData.update(t, 1);
  const cutDone = t > ta - 0.2;
  only(ST_ALL, cutDone ? [slice, bottle, lblAcid, lblLines, lblCool, ...drops] : [ironRock, blade, lblCut, ...sparks]);
  ironRock.position.set(0, BASE + 0.16, 0); ironRock.rotation.y = t * 0.2;
  const kb = clamp((t - tc + 0.5) / 1.2); blade.position.set(0, BASE + lerp(0.6, 0.18, kb), 0); blade.rotation.y = 0; blade.rotateOnAxis(new THREE.Vector3(0, 1, 0), 0); blade.rotation.z = t * 20;
  sparks.forEach((s, i) => { const R = rng(3400 + i); const u = (t * 2 + R()) % 1; s.position.set(0.2 + u * 0.4 * R(), BASE + 0.2 + u * 0.2 * (R() - 0.3), (R() - 0.5) * 0.1); s.material.opacity = kb > 0.1 ? 0.9 * (1 - u) : 0; });
  lblCut.position.set(0, BASE + 0.5, 0); K.popSprite(lblCut, t, tc, ta - 0.2);
  slice.position.set(0, BASE + 0.1, 0); slice.rotation.y = t * 0.1;
  const kE = smooth((t - tl + 1.2) / 2); plainTop.material.opacity = 1 - kE;
  bottle.position.set(0.12, BASE + 0.42, 0.02); bottle.rotation.z = 2.4; bottle.visible = cutDone && t < tl;
  drops.forEach((d, i) => { const u = ((t - ta) * 1.5 + i / 12) % 1; d.position.set(0.05 + 0.03 * Math.sin(i), BASE + lerp(0.38, 0.19, u), 0.02 + 0.03 * Math.cos(i * 2)); d.material.opacity = t > ta && t < tl ? 0.9 : 0; });
  lblAcid.position.set(0, BASE + 0.55, 0); K.popSprite(lblAcid, t, ta, tl - 0.1);
  lblLines.position.set(0, BASE + 0.55, 0); K.popSprite(lblLines, t, tl);
  lblCool.position.set(0, BASE + 0.47, 0); K.popSprite(lblCool, t, tco);
  const k = smooth((t - T.s3) / (T.s4 - T.s3));
  K.orbit(lerp(-0.3, 0.3, k), cutDone ? lerp(1.1, 0.8, k) : 1.1, BASE + (cutDone ? 0.65 : 0.45), 0, BASE + 0.15, 0, 40);
  stDraw(t, 1, flashLift(t, T.s3, 7) + flashLift(t, ta - 0.2, 6));
}

// ============================================================ Hoba, Namibia (s4)
const nam = new THREE.Scene(); nam.environment = K.envTex; nam.environmentIntensity = 0.5;
K.backdrop(nam, [[0, '#3a7ac0'], [0.42, '#a8d0f0'], [0.5, '#f0dcb0'], [0.52, '#b08a50'], [1, '#5a4020']], 300);
nam.fog = new THREE.Fog(0xe0d0b0, 50, 250);
const nT = K.canvasTex(1024, 1024, (g, w, h) => { const R = rng(3501); g.fillStyle = '#a8804a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 18000; i++) { const c = R() * 50; g.fillStyle = `rgba(${150 + c},${110 + c},${60 + c * 0.5},0.45)`; g.fillRect(R() * w, R() * h, 2, 2); } }, [20, 20]);
const nGd = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), K.std(0xffffff, { map: nT, roughness: 1 })); nGd.rotation.x = -Math.PI / 2; nGd.receiveShadow = true; nam.add(nGd);
{ const R = rng(3502); for (let i = 0; i < 20; i++) { const tr = new THREE.Group(); const tk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 2.2, 8), K.std(0x4a3420)); tk.position.y = 1.1; tr.add(tk); const cr = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 10), K.std(0x5a6a2a, { roughness: 1 })); cr.scale.set(1.4, 0.35, 1.4); cr.position.y = 2.4; tr.add(cr); const a = R() * 6.28, d = 14 + R() * 40; tr.position.set(Math.cos(a) * d, 0, Math.sin(a) * d - 10); K.shadowAll(tr); nam.add(tr); } }
const pitW = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.2, 48), K.std(0x8a7a6a, { roughness: 0.9, map: rockTex })); pitW.rotation.x = -Math.PI / 2; pitW.position.y = 0.02; nam.add(pitW);
const hoba = new THREE.Mesh(K.displace(new K.RoundedBoxGeometry(2.7, 0.9, 2.7, 6, 0.25), 0.05, 3503), K.phys(0x8a6a50, { metalness: 0.5, roughness: 0.7, map: rockTex })); hoba.position.y = 0.4; hoba.castShadow = hoba.receiveShadow = true; nam.add(hoba);
const pers = K.makePerson({ shirt: 0x3a6a9a, h: 1.7 }); pers.position.set(2.2, 0, 0.8); pers.rotation.y = -0.8; nam.add(pers);
const nSun = new THREE.DirectionalLight(0xfff0d8, 3); nSun.position.set(20, 30, 15); nSun.castShadow = true; Object.assign(nSun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 }); nam.add(nSun, new THREE.HemisphereLight(0xbfd8ff, 0x8a6a40, 0.6));
const lblHoba = K.labelSprite('ГОБА · НАМИБИЯ', { size: 0.4, color: '#ffd76a' }), lbl60 = K.labelSprite('≈ 60 ТОННА', { size: 0.5 }), lblMoved = K.labelSprite('ОРДУНАН ЖЫЛГЫРЫЛГАН ЭМЕС', { size: 0.26 }), xMoved = CROSS(0.3); nam.add(lblHoba, lbl60, lblMoved);
function s4(t) {
  const th = mark('hoba', 4, 2.4), t6 = mark('t60', 4, 4.2), tm = mark('moved', 4, 7.4);
  lblHoba.position.set(0, 2.9, 0); K.popSprite(lblHoba, t, th, t6 - 0.1);
  lbl60.position.set(0, 2.9, 0); K.popSprite(lbl60, t, t6, tm - 0.1);
  lblMoved.position.set(0, 2.9, 0); K.popSprite(lblMoved, t, tm);
  const k = smooth((t - T.s4) / (T.s5 - T.s4));
  K.look(lerp(-7, 4, k), lerp(5, 2.6, k), lerp(9, 7, k), 0, 1.0, 0, 42);
  K.draw(nam, { strength: 0.3, threshold: 0.9, radius: 0.5, film: { ...FILM, warm: 0.05, lift: flashLift(t, T.s4, 7) } });
}

function s5(t) {
  const tp = mark('pall', 5, 0.2), to = mark('olivine', 5, 2.8), tg = mark('gem', 5, 5.8);
  ST.bokeh(t); ST.dust.userData.update(t, 1);
  only(ST_ALL, [pall, backL, lblPall, lblOl, lblGem]);
  pall.position.set(0, BASE + 0.3, 0); pall.rotation.set(Math.PI / 2 - 0.15, t * 0.15, 0);
  backL.position.set(0, BASE + 0.3, -0.15); backL.material.opacity = 0.7 + 0.3 * smooth((t - to) / 1);
  lblPall.position.set(0, BASE + 0.66, 0); K.popSprite(lblPall, t, tp, to - 0.1);
  lblOl.position.set(0, BASE + 0.66, 0); K.popSprite(lblOl, t, to, tg - 0.1);
  lblGem.position.set(0, BASE + 0.66, 0); K.popSprite(lblGem, t, tg);
  const k = smooth((t - T.s5) / (T.s6 - T.s5)); const zoom = smooth((t - to) / 2);
  K.orbit(lerp(-0.25, 0.25, k), lerp(1.25, 0.85, zoom), BASE + 0.4, 0, BASE + 0.32, 0, 40);
  stDraw(t, lerp(1.25, 0.85, zoom), flashLift(t, T.s5, 7), { strength: 0.6, threshold: 0.75 });
}

// moldavite: impact flash on landscape, then glass pieces
const lblImp = K.labelSprite('УРУНГАНДА ЭРИГЕН ТОО ТЕКТЕР', { size: 1.8, color: '#ffb070' }); ns.add(lblImp);
const flash = glow(0xffe0a0, 30, 0); flash.position.set(0, 2, -40); ns.add(flash);
const shock = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 96), K.basic(0xffd0a0, { transparent: true, opacity: 0, side: THREE.DoubleSide })); shock.rotation.x = -Math.PI / 2; shock.position.set(0, 0.3, -40); ns.add(shock);
function s6(t) {
  const tmo = mark('mold', 6, 0.7), ti = mark('impact', 6, 2.1), tg = mark('glass', 6, 5.4);
  if (t >= ti - 0.6 && t < tg - 0.8) {
    lblMet.visible = lblBurn.visible = false; ball.visible = false; trail.forEach((s) => (s.material.opacity = 0)); ballG.material.opacity = 0; rockN.visible = crater.visible = false; rockGl.material.opacity = 0; smoke.forEach((s) => (s.material.opacity = 0));
    const u = clamp((t - ti) / 1.5); flash.material.opacity = t < ti ? 0 : 1 - u; flash.scale.setScalar(20 + 40 * u);
    shock.material.opacity = t < ti ? 0 : 0.8 * (1 - u); shock.scale.setScalar(1 + u * 40);
    lblImp.position.set(0, 20, -40); K.popSprite(lblImp, t, ti + 0.2);
    K.look(0, 4, 20, 0, 6, -40, 45);
    return K.draw(ns, { strength: 0.9, threshold: 0.6, radius: 0.7, film: { ...FILM, lift: flashLift(t, ti, 10) } });
  }
  ST.bokeh(t); ST.dust.userData.update(t, 1);
  only(ST_ALL, [molds, lblMold, lblGlass]);
  molds.position.set(0, BASE, 0); molds.rotation.y = t * 0.25;
  lblMold.position.set(0, BASE + 0.32, 0); K.popSprite(lblMold, t, tmo, ti - 0.6);
  lblGlass.position.set(0, BASE + 0.32, 0); K.popSprite(lblGlass, t, tg - 0.6);
  K.orbit(0.3 * Math.sin(t * 0.3), 0.75, BASE + 0.35, 0, BASE + 0.06, 0, 40);
  stDraw(t, 0.8, flashLift(t, T.s6, 7) + flashLift(t, tg - 0.8, 7), { strength: 0.5, threshold: 0.8 });
}

function s7(t) {
  const th = mark('how', 7, 1), tm = mark('magnet', 7, 3), tc = mark('crust', 7, 5.6), te = mark('expert', 7, 8.2);
  ST.bokeh(t); ST.dust.userData.update(t, 1);
  only(ST_ALL, [mRock, magnet, lblMag, chkMag, lblCrust, chkCr, lblExp]);
  const km = smooth((t - tm + 0.4) / 1.0); const stick = t > tm + 0.6 ? 1 : 0;
  magnet.position.set(lerp(0.45, 0.0, km), BASE + 0.36 + 0.02 * Math.sin(t * 2), 0); magnet.rotation.z = lerp(0.6, 0, km);
  const lift = stick * smooth((t - tm - 0.6) / 0.4) * (t < tc ? 1 : 1 - smooth((t - tc) / 0.6));
  mRock.position.set(magnet.position.x * lift, BASE + 0.1 + lift * 0.12, 0); mRock.rotation.set(0.2, t * 0.3, lift * 0.2);
  lblMag.position.set(-0.03, BASE + 0.6, 0); K.popSprite(lblMag, t, tm + 0.6, tc - 0.1);
  chkMag.position.set(0.22, BASE + 0.6, 0); K.popSprite(chkMag, t, tm + 0.9, tc - 0.1);
  lblCrust.position.set(-0.03, BASE + 0.6, 0); K.popSprite(lblCrust, t, tc, te - 0.1);
  chkCr.position.set(0.2, BASE + 0.6, 0); K.popSprite(chkCr, t, tc + 0.3, te - 0.1);
  lblExp.position.set(0, BASE + 0.6, 0); K.popSprite(lblExp, t, te);
  const k = smooth((t - T.s7) / (T.s8 - T.s7)); const zc = smooth((t - tc) / 1.2) * (1 - smooth((t - te) / 1));
  K.orbit(lerp(-0.3, 0.3, k), lerp(1.1, 0.75, zc), BASE + 0.45, 0, BASE + 0.25, 0, 40);
  stDraw(t, 1, flashLift(t, T.s7, 7));
}

function s8(t) {
  const tc = mark('comment', 8, 2.4);
  ST.bokeh(t); ST.dust.userData.update(t, 1);
  only(ST_ALL, [pall, backL, mRock, qIcon, lblCom]);
  pall.position.set(0.12, BASE + 0.27, -0.1); pall.rotation.set(Math.PI / 2 - 0.1, t * 0.2, 0); backL.position.set(0.12, BASE + 0.27, -0.25); backL.material.opacity = 0.7;
  mRock.position.set(-0.17, BASE + 0.1, 0.12); mRock.rotation.set(0.2, t * 0.3, 0);
  qIcon.position.set(0, BASE + 0.56, 0); K.popSprite(qIcon, t, T.s8 + 0.3);
  lblCom.position.set(0, BASE + 0.68, 0); K.popSprite(lblCom, t, tc);
  const k = smooth((t - T.s8) / (T.card - T.s8));
  K.orbit(lerp(-0.25, 0.25, k), lerp(1.25, 1.4, k), BASE + 0.5, 0, BASE + 0.3, 0, 40);
  stDraw(t, 1.3, flashLift(t, T.s8, 6), { strength: 0.55, threshold: 0.78 });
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
