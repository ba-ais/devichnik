// "Ай ташы" (moonstone) for Melek Tash — adularescence shader, moonlit lake + Roman column, cooling feldspar splitting into layers,
// layer optics (thin -> blue), Alps / Mount Adula, globe (Sri Lanka, India, Florida), the Moon, rainbow moonstone vs real, opalite test, finale.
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
const FILM = { vig: 0.55, warm: 0.0, ca: 0.0016 };
const MOONC = '#bfe0ff', GLOWC = '#6fa8ff';

// ------------------------------------------------------------ moonstone: milky body + adularescence (Bragg-like glow off internal layers)
const veilTex = K.canvasTex(512, 256, (g, w, h) => {
  const R = rng(5); g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 220; i++) { const r = 20 + R() * 70; const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, `rgba(255,255,255,${0.08 + R() * 0.18})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.save(); g.translate(R() * w, R() * h); g.scale(2.2, 1); g.fillStyle = gr; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); }
});
veilTex.wrapS = veilTex.wrapT = THREE.RepeatWrapping;
const bodyTex = K.canvasTex(512, 256, (g, w, h) => {
  const R = rng(8); g.fillStyle = '#e9edf2'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) { const r = 10 + R() * 50; const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, R() < 0.6 ? `rgba(255,255,255,${0.2 * R()})` : `rgba(190,200,215,${0.2 * R()})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.save(); g.translate(R() * w, R() * h); g.scale(2.5, 1); g.fillStyle = gr; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); }
  for (let i = 0; i < 30; i++) { g.strokeStyle = `rgba(255,255,255,${0.15 + R() * 0.2})`; g.lineWidth = 1; g.beginPath(); const y = R() * h; g.moveTo(0, y); g.lineTo(w, y + (R() - 0.5) * 20); g.stroke(); }
});
const CH = { uLP: { value: new THREE.Vector3(2, 3, 3) }, uT: { value: 0 } };
const MS_VS = `uniform vec3 uAx; varying vec3 vN; varying vec3 vP; varying vec3 vA; varying vec2 vUv;
void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vP = wp.xyz; mat3 m = mat3(modelMatrix);
  vN = normalize(transpose(inverse(m)) * normal); vA = normalize(m * uAx); gl_Position = projectionMatrix * viewMatrix * wp; }`;
const MS_FS = `uniform vec3 uLP, uC; uniform float uK, uW, uRain, uT, uEven; uniform sampler2D uVeil; varying vec3 vN; varying vec3 vP; varying vec3 vA; varying vec2 vUv;
vec3 hue(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
void main(){ vec3 N = normalize(vN); vec3 Vd = normalize(cameraPosition - vP); vec3 L = normalize(uLP - vP);
  vec3 li = refract(-L, N, 1.0 / 1.52), vi = refract(-Vd, N, 1.0 / 1.52);
  float a = abs(dot(normalize(li + vi + 1e-5), vA));
  float g = pow(a, uW) * 1.0 + 0.15 * pow(a, uW * 0.15);
  vec3 Hd = normalize(L + Vd); vec3 Hx = normalize(Hd + vA * 0.9);
  float spotG = pow(max(dot(N, Hx), 0.0), 5.0) * smoothstep(0.15, 0.6, dot(N, Vd));
  g = max(g, spotG * 0.9);
  g = mix(g, 0.55, uEven);
  float veil = texture2D(uVeil, vUv * vec2(1.0, 1.0) + vec2(uT * 0.01, 0.0)).r;
  float facing = smoothstep(0.0, 0.5, dot(N, Vd));
  vec3 c = mix(uC, hue(a * 1.6 + vUv.x * 0.8 + uT * 0.05), uRain);
  gl_FragColor = vec4(c * g * uK * facing * (0.35 + 1.4 * veil), 1.0); }`;
function glowMat(color = GLOWC, k = 1.2, w = 18, ax = [0, 1, 0], rain = 0) {
  return new THREE.ShaderMaterial({ uniforms: { uLP: CH.uLP, uT: CH.uT, uC: { value: new THREE.Color(color) }, uK: { value: k }, uW: { value: w }, uAx: { value: new THREE.Vector3(...ax).normalize() }, uRain: { value: rain }, uEven: { value: 0 }, uVeil: { value: veilTex } }, vertexShader: MS_VS, fragmentShader: MS_FS, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
}
const sphGeo = new THREE.SphereGeometry(1, 96, 64);
const msBodyMat = () => K.phys(0xd2d7e0, { map: bodyTex, transmission: 0.3, thickness: 1.2, roughness: 0.32, ior: 1.52, attenuationColor: new THREE.Color(0xa8b6cc), attenuationDistance: 0.9, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.45 });
function moonStone({ geo = sphGeo, k = 2.4, w = 6, ax = [0, 0.5, 1], color = GLOWC, rain = 0, body = null } = {}) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(geo, body ?? msBodyMat()); base.castShadow = true; base.receiveShadow = true;
  const over = new THREE.Mesh(geo, glowMat(color, k, w, ax, rain)); over.scale.setScalar(1.004);
  g.add(base, over); g.userData = { base, over, u: over.material.uniforms };
  return g;
}

// ------------------------------------------------------------ A: moonlit lake (s1)
const night = new THREE.Scene();
night.environment = K.envTex; night.environmentIntensity = 0.12;
K.backdrop(night, [[0, '#010208'], [0.42, '#08122a'], [0.5, '#1b2c4e'], [0.52, '#0a1426'], [1, '#010208']], 90);
night.fog = new THREE.Fog(0x0a1426, 25, 85);
const starsP = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: 2400 * 3 }, (_, i) => { const R = rng(9000 + Math.floor(i / 3)); const a = R() * 6.283, e = 0.05 + R() * 1.4, r = 80; return [Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r][i % 3]; }), 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 0.25, transparent: true, opacity: 0.85, fog: false }));
night.add(starsP);
const craterTex = K.canvasTex(512, 256, (g, w, h) => { const R = rng(3); g.fillStyle = '#d8dce2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { const r = 4 + R() * 30; g.fillStyle = `rgba(120,128,140,${0.2 + R() * 0.3})`; g.beginPath(); g.arc(R() * w, R() * h, r, 0, 6.28); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.25)'; g.stroke(); } for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(100,108,122,0.25)'; g.beginPath(); g.ellipse(R() * w, R() * h, 40 + R() * 60, 20 + R() * 30, R(), 0, 6.28); g.fill(); } });
const moon = new THREE.Mesh(new THREE.SphereGeometry(3.2, 64, 48), new THREE.MeshBasicMaterial({ map: craterTex, fog: false, toneMapped: false })); moon.position.set(-5, 15, -60); night.add(moon);
const moonHalo = glow(0xbfd8ff, 22, 0.35); moonHalo.material.fog = false; moonHalo.position.copy(moon.position); night.add(moonHalo);
function mountains(scene, { w = 140, d = 40, z = -45, amp = 9, seed = 2, snow = 6.5, col = [0.08, 0.1, 0.14], snowCol = [0.75, 0.8, 0.9] } = {}) {
  const geo = new THREE.PlaneGeometry(w, d, 220, 70); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), zz = p.getZ(i);
    let hgt = 0, f = 0.04, a = 1; for (let o = 0; o < 5; o++) { hgt += a * Math.abs(K.noise3(x * f, zz * f, seed + o, 0)); f *= 2.1; a *= 0.48; }
    hgt = Math.pow(hgt, 1.3) * amp * smooth((d / 2 - zz) / (d * 0.6) + 0.2);
    p.setY(i, hgt);
    const s = smooth((hgt - snow) / 1.5) * (0.7 + 0.3 * K.noise3(x * 0.5, zz * 0.5, 9, 0));
    for (let k = 0; k < 3; k++) c[i * 3 + k] = col[k] * (0.7 + 0.3 * Math.random()) * (1 - s) + snowCol[k] * s;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, K.std(0xffffff, { vertexColors: true, roughness: 0.95 })); m.position.z = z; m.receiveShadow = true; scene.add(m); return m;
}
mountains(night, { seed: 3, amp: 10, snow: 7.5 });
const lake = new THREE.Mesh(new THREE.PlaneGeometry(200, 120), K.phys(0x0a1626, { roughness: 0.06, metalness: 0.6, clearcoat: 1, envMapIntensity: 0.6 })); lake.rotation.x = -Math.PI / 2; lake.position.y = 0; night.add(lake);
const moonPath = []; { const R = rng(4); for (let i = 0; i < 90; i++) { const s = glow(0xcfe2ff, 0.4 + R() * 1.2, 0.3); s.material.fog = false; const z = -55 + Math.pow(R(), 0.6) * 55; s.userData = { z, x: lerp(-4.6, 0.4, (z + 55) / 55) + (R() - 0.5) * lerp(1.5, 0.4, (z + 55) / 55), p: R() * 6.28, o: 0.15 + R() * 0.35 }; s.scale.set(s.scale.x * 2.6, s.scale.y * 0.25, 1); night.add(s); moonPath.push(s); } }
const shore = new THREE.Group(); night.add(shore);
{
  const rock = new THREE.Mesh(rough(0.8, 12, 4), K.std(0x2a2e36, { roughness: 0.9, map: rockTex })); rock.scale.set(1.4, 0.55, 1.1); rock.position.set(0, 0.15, 0); rock.castShadow = rock.receiveShadow = true; shore.add(rock);
  const R = rng(7);
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(rough(0.2 + R() * 0.25, 20 + i, 2), K.std(0x23262c, { roughness: 0.95 })); const a = R() * 6.28, d = 1.2 + R() * 1.3; m.position.set(Math.cos(a) * d, 0.02, Math.sin(a) * d); m.castShadow = true; shore.add(m); }
  const reeds = new THREE.InstancedMesh(new THREE.ConeGeometry(0.012, 1, 4), K.std(0x1a2418, { roughness: 1 }), 160);
  for (let i = 0; i < 160; i++) { const a = R() * 3.2 + 1.6, d = 1.6 + R() * 1.6, h = 0.5 + R() * 0.9; M4.compose(V.set(Math.cos(a) * d - 0.6, h / 2 - 0.05, Math.sin(a) * d * 0.6 + 0.6), Q.setFromEuler(new THREE.Euler((R() - 0.5) * 0.3, 0, (R() - 0.5) * 0.3)), S.set(1, h, 1)); reeds.setMatrixAt(i, M4); }
  shore.add(reeds);
}
const heroS = moonStone({ ax: [0.3, 0.6, 1] }); heroS.scale.setScalar(0.3); heroS.position.set(0, 0.95, 0); night.add(heroS);
const heroGlow = glow(0x9fc8ff, 1.4, 0.25); night.add(heroGlow);
const moonSpot = new THREE.SpotLight(0xbfd8ff, 40, 30, 0.12, 0.6, 1.0); moonSpot.position.set(-2.5, 9, -14); moonSpot.target.position.set(0, 0.6, 0); moonSpot.castShadow = true; moonSpot.shadow.mapSize.set(2048, 2048); night.add(moonSpot, moonSpot.target);
const moonBeam = shaft(0xbfd8ff, 0.05, 0.9, 17, 0.06); moonBeam.position.copy(moonSpot.position); moonBeam.lookAt(0, 0.7, 0); moonBeam.rotateX(-Math.PI / 2); night.add(moonBeam);
night.add(new THREE.HemisphereLight(0x6a86c0, 0x05070c, 0.35));
const nightDust = K.makeDust({ n: 120, color: 0xbfe0ff, size: 0.012, box: [5, 3, 5], center: [0, 1.4, 0], seed: 31 }); night.add(nightDust);
const romeCol = new THREE.Group(); night.add(romeCol);
{
  const geo = new THREE.CylinderGeometry(0.32, 0.36, 3.2, 96, 1); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const a = Math.atan2(V.z, V.x), r = Math.hypot(V.x, V.z); const k = 1 - 0.05 * Math.pow(Math.abs(Math.sin(a * 10)), 0.5); p.setXYZ(i, V.x * k, V.y, V.z * k); }
  geo.computeVertexNormals();
  const marble = K.phys(0xe8e4dc, { map: K.marbleTex, roughness: 0.35, clearcoat: 0.3 });
  const sh = new THREE.Mesh(geo, marble); sh.position.y = 1.6; romeCol.add(sh);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 0.9), marble); cap.position.y = 3.3; romeCol.add(cap);
  const cap2 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.18, 48), marble); cap2.position.y = 3.13; romeCol.add(cap2);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.25, 48), marble); base.position.y = 0.1; romeCol.add(base);
  K.shadowAll(romeCol);
}
romeCol.position.set(-2.2, 0, -2.2);
const lblRome = K.labelSprite('БАЙЫРКЫ РИМ', { size: 0.22 }), lblFrozen = K.labelSprite('«ТОҢГОН АЙ НУРУ»', { size: 0.2, color: MOONC });
night.add(lblRome, lblFrozen);
const frozenSparks = []; for (let i = 0; i < 40; i++) { const s = glow(0xdff0ff, 0.06, 0); s.userData = { a: rng(60 + i)() * 6.28, h: rng(160 + i)() * 3 }; night.add(s); frozenSparks.push(s); }

// ------------------------------------------------------------ B: cooling feldspar -> two minerals in thin layers (s2) + C: optics (s3)
const lab = new THREE.Scene();
lab.environment = K.envTex; lab.environmentIntensity = 0.3;
lab.background = new THREE.Color(0x05070d);
const labBg = glow(0xff7a2a, 18, 0.35); labBg.position.set(0, 1, -8); lab.add(labBg);
const labBokeh = bokehField(lab, { n: 40, colors: [0xbfe0ff, 0xf2c97a, 0xffffff], center: [0, 1.2, -4], box: [8, 5, 1.2], size: [0.2, 0.6], seed: 14 });
const labDust = K.makeDust({ n: 120, color: 0xffd8b0, size: 0.007, box: [3, 3, 2], center: [0, 1.1, 0.5], seed: 6 }); lab.add(labDust);
lab.add(new THREE.HemisphereLight(0xdfe8ff, 0x0a0c12, 0.4));
const labKey = new THREE.SpotLight(0xffffff, 16, 10, 0.5, 0.7, 1.3); labKey.position.set(1.5, 3.5, 2.5); labKey.target.position.set(0, 1, 0); labKey.castShadow = true; labKey.shadow.mapSize.set(1024, 1024); lab.add(labKey, labKey.target);
{ const fl = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), K.phys(0x0c0e14, { roughness: 0.3, clearcoat: 0.8 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; lab.add(fl); }
const crystal = new THREE.Group(); lab.add(crystal); crystal.position.set(0, 1.0, 0);
const shellMat = K.phys(0xffffff, { transmission: 0.7, thickness: 0.8, roughness: 0.15, clearcoat: 1, emissive: new THREE.Color(0xff6a1a), emissiveIntensity: 1, transparent: true });
const shell = new THREE.Mesh(new K.RoundedBoxGeometry(1.1, 0.8, 0.7, 4, 0.05), shellMat); crystal.add(shell);
const NL = 22, plates = [];
for (let i = 0; i < NL; i++) {
  const a = i % 2 === 0;
  const m = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7 / NL * 0.9, 0.6), K.phys(a ? 0xf3e7d2 : 0xd6e6ff, { roughness: 0.25, transparent: true, opacity: 0, emissive: new THREE.Color(a ? 0x0a0804 : 0x081220), depthWrite: false }));
  m.userData = { y: -0.35 + (i + 0.5) * 0.7 / NL, a }; crystal.add(m); plates.push(m);
}
const thermo = new THREE.Group(); lab.add(thermo); thermo.position.set(0.95, 0.9, 0.3);
const thermoLiq = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 16), K.basic(0xff4a2a)); thermoLiq.geometry.translate(0, 0.5, 0);
{ const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 24, 1, true), K.phys(0xffffff, { transparent: true, opacity: 0.25, roughness: 0, clearcoat: 1, depthWrite: false })); tube.position.y = 0.45; thermo.add(tube); const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 16), K.basic(0xff4a2a)); thermo.add(bulb); thermoLiq.position.y = 0.02; thermo.add(thermoLiq); for (let i = 0; i < 8; i++) { const tk = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.006, 0.006), K.basic(0xffffff)); tk.position.set(-0.05, 0.1 + i * 0.1, 0.03); thermo.add(tk); } }
const lblFeld = K.labelSprite('ТАЛАА ШПАТЫ', { size: 0.12 }), lblCool = K.labelSprite('АКЫРЫН МУЗДАЙТ', { size: 0.1, color: '#9fd0ff' }), lblTwo = K.labelSprite('ЭКИ МИНЕРАЛ', { size: 0.12, color: GOLD() }), lblLay = K.labelSprite('ӨТӨ ИЧКЕ КАТМАРЛАР', { size: 0.1, color: MOONC });
function GOLD() { return '#F2C14E'; }
lab.add(lblFeld, lblCool, lblTwo, lblLay);
// optics: two stacks, rays in and out
const stacks = [0, 1].map((j) => {
  const g = new THREE.Group(); lab.add(g); const n = j ? 5 : 14;
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5 / n * 0.86, 0.5), K.phys(i % 2 ? 0xd6e6ff : 0xf3e7d2, { roughness: 0.2, transparent: true, opacity: 0.55, depthWrite: false })); m.position.y = -0.25 + (i + 0.5) * 0.5 / n; g.add(m); }
  g.position.set(j ? 0.6 : -0.6, 0.6, 0); return g;
});
const rays = [];
{
  const mk = (c, r = 0.012) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 10), K.basic(c, { transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); m.geometry.translate(0, 0.5, 0); lab.add(m); return m; };
  for (const j of [0, 1]) for (let i = 0; i < 4; i++) rays.push({ j, i, inn: mk(0xffffff), out: mk(j ? 0xffffff : 0x6aaaff, 0.016) });
}
const lblThin = K.labelSprite('ИЧКЕ → КӨК', { size: 0.07, color: '#8fc0ff' }), lblThick = K.labelSprite('КАЛЫҢ → АК', { size: 0.07 });
lab.add(lblThin, lblThick);

// ------------------------------------------------------------ D: Alps (s4)
const alps = new THREE.Scene();
alps.environment = K.envTex; alps.environmentIntensity = 0.3;
K.backdrop(alps, [[0, '#0d1d3a'], [0.35, '#3a5a8a'], [0.48, '#f2b38a'], [0.52, '#d8c0b0'], [1, '#1a1a24']], 120);
alps.fog = new THREE.Fog(0xb8a8b8, 30, 110);
mountains(alps, { w: 160, d: 90, z: -30, amp: 14, seed: 7, snow: 6, col: [0.22, 0.2, 0.22], snowCol: [0.95, 0.95, 1.0] });
const sun = new THREE.DirectionalLight(0xffd0a8, 2.4); sun.position.set(30, 18, -40); alps.add(sun);
alps.add(new THREE.HemisphereLight(0xa8c0ff, 0x302830, 0.6));
const sunGlow = glow(0xffc890, 30, 0.5); sunGlow.material.fog = false; sunGlow.position.set(40, 14, -95); alps.add(sunGlow);
const clouds = []; { const R = rng(12); for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xfff0f0, transparent: true, opacity: 0.35 + R() * 0.3, depthWrite: false, fog: true })); s.scale.set(8 + R() * 12, 2 + R() * 3, 1); s.userData = { x: (R() - 0.5) * 120, y: 6 + R() * 10, z: -20 - R() * 70, v: 0.3 + R() * 0.6 }; alps.add(s); clouds.push(s); } }
const flag = new THREE.Group(); alps.add(flag);
{ const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4, 12), K.goldMat()); pole.position.y = 2; flag.add(pole); const cloth = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4, 20, 4), K.std(0xd52b1e, { side: THREE.DoubleSide, roughness: 0.8, map: K.canvasTex(256, 160, (g, w, h) => { g.fillStyle = '#d52b1e'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(w / 2 - 14, h / 2 - 44, 28, 88); g.fillRect(w / 2 - 44, h / 2 - 14, 88, 28); }) })); cloth.position.set(1.1, 3.2, 0); flag.add(cloth); flag.userData.cloth = cloth; }
const lblAdul = K.textSprite('АДУЛЯРЕСЦЕНЦИЯ', { size: 0.62, color: '#dff0ff', font: '800 96px Lora', lw: 10 }), lblSwiss = K.labelSprite('ШВЕЙЦАРИЯ', { size: 0.9 }), lblAdula = K.labelSprite('АДУЛА ТООСУ', { size: 1.3, color: '#F2C14E' });
alps.add(lblAdul, lblSwiss, lblAdula);

// ------------------------------------------------------------ E: globe (s5 India/Sri Lanka, s6 Florida) + lunar surface (s6)
const geoS = new THREE.Scene();
geoS.background = new THREE.Color(0x03050a);
geoS.environment = K.envTex; geoS.environmentIntensity = 0.4;
geoS.add(new THREE.HemisphereLight(0xfff2dc, 0x081008, 0.5));
const gKey = new THREE.DirectionalLight(0xfff0d8, 2.2); gKey.position.set(-2, 2, 3); geoS.add(gKey);
const geoBokeh = bokehField(geoS, { n: 30, colors: [0xbfe0ff, 0xf2c97a, 0xffffff], center: [0, 0, -4], box: [7, 9, 1], size: [0.2, 0.5], seed: 41 });
const gStars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: 1500 }, (_, i) => (rng(5000 + i)() - 0.5) * 30), 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 0.03, transparent: true, opacity: 0.6 })); gStars.position.z = -10; geoS.add(gStars);
const AFR = [[-17, 21], [-16, 12], [-12, 7], [-8, 4.5], [-3, 5], [5, 4], [9, 4], [9.5, 1], [12, -5], [13, -12], [12, -18], [15, -27], [18, -34.5], [20, -34.8], [26, -34], [32, -29], [35, -24], [35.5, -20], [40, -15], [40, -11], [39, -5], [42, -1], [48, 5], [51, 11.5], [44, 11], [43, 12.5], [39, 16], [37, 20], [35, 24], [33, 28], [32, 31], [25, 32], [20, 31], [15, 32.5], [11, 33.5], [10, 37], [3, 37], [-2, 35.5], [-6, 35.8], [-10, 30], [-13, 27]];
const ARB = [[35, 29], [39, 21], [43, 13], [52, 16], [57, 21], [56, 26], [51, 26], [48, 30], [43, 32], [36, 33]];
const ASIA = [[48, 30], [56, 27], [62, 25], [67, 24.5], [68, 23.5], [72, 22], [73, 17], [74.5, 13], [76.5, 8.3], [78, 8.1], [80, 13], [80.3, 15.5], [82, 17], [85, 19.5], [87, 21.5], [89, 22], [92, 22.5], [94, 18], [97, 16], [98, 10], [100, 6], [103, 1.5], [104, 10], [106, 10], [109, 12], [108, 18], [110, 21], [117, 23], [121, 28], [122, 31], [120, 35], [122, 40], [125, 40], [129, 35], [130, 43], [135, 48], [141, 53], [140, 60], [160, 62], [180, 68], [180, 72], [140, 73], [110, 77], [80, 73], [60, 69], [45, 68], [30, 70], [20, 60], [10, 55], [5, 52], [-2, 48], [-9, 43], [-9, 37], [0, 39], [3, 42.5], [8, 44], [12, 44], [16, 38], [18, 40], [20, 42], [24, 38], [27, 41], [36, 36], [36, 33]];
const IND = [[68, 23.5], [70, 21], [73, 17], [74.5, 13], [76.5, 8.3], [78, 8.1], [80, 13], [80.3, 15.5], [82, 17], [85, 19.5], [87, 21.5], [89, 22], [92, 22.5], [97, 28], [95, 29], [88, 27], [84, 28], [80, 30], [78, 32], [75, 35], [74, 34], [71, 30], [69, 27]];
const NAM = [[-168, 66], [-140, 70], [-110, 72], [-85, 70], [-80, 63], [-65, 60], [-55, 52], [-66, 45], [-70, 42], [-76, 38], [-76, 35], [-81, 31], [-80, 27], [-80.5, 25.2], [-82, 26.5], [-83, 29.5], [-85, 30], [-89, 30], [-94, 29.5], [-97, 27], [-97.5, 22], [-95, 18.5], [-91, 18.5], [-88, 21], [-87, 16], [-83, 10], [-79, 9], [-80, 7.5], [-83, 8.5], [-86, 12], [-92, 14.5], [-96, 16], [-105, 20], [-109, 24], [-112, 29], [-115, 30], [-117, 32.5], [-121, 35], [-124, 40], [-124, 46], [-125, 49], [-131, 54], [-138, 59], [-150, 60], [-157, 58], [-165, 60]];
const SAM = [[-79, 9], [-72, 12], [-62, 10.5], [-52, 5], [-35, -5], [-39, -15], [-48, -26], [-58, -38], [-65, -42], [-68, -52], [-74, -52], [-73, -40], [-71, -30], [-70, -18], [-76, -13], [-81, -5], [-80, 1]];
const FLA = [[-87.5, 31], [-85, 31], [-81.5, 30.7], [-80.5, 28.5], [-80, 26.5], [-80.5, 25.2], [-81.5, 25.5], [-82.5, 27.5], [-82.8, 29], [-84, 30], [-87.5, 30.4]];
const globeTex = K.canvasTex(2048, 1024, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b1d33'); gr.addColorStop(0.5, '#133457'); gr.addColorStop(1, '#0b1d33'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const R = rng(3); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(160,200,240,${R() * 0.05})`; g.fillRect(R() * w, R() * h, 2, 2); }
  g.strokeStyle = 'rgba(201,164,92,0.22)'; g.lineWidth = 2;
  for (let lon = -180; lon <= 180; lon += 15) { const x = (lon + 180) / 360 * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let lat = -75; lat <= 75; lat += 15) { const y = (90 - lat) / 180 * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  const poly = (pts, fill, stroke) => { g.beginPath(); pts.forEach(([lo, la], i) => { const x = (lo + 180) / 360 * w, y = (90 - la) / 180 * h; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = stroke; g.lineWidth = 3; g.stroke(); };
  const land = 'rgba(223,232,242,0.3)', edge = 'rgba(223,232,242,0.6)';
  [AFR, ARB, ASIA, NAM, SAM].forEach((p) => poly(p, land, edge));
  poly(IND, '#c9a45c', '#f2d38a'); poly(FLA, '#c9a45c', '#f2d38a');
  g.beginPath(); g.ellipse((80.7 + 180) / 360 * w, (90 - 7.8) / 180 * h, 8, 13, 0.2, 0, 6.28); g.fillStyle = '#f6dfa0'; g.fill();
});
const globe = new THREE.Group(); geoS.add(globe);
globe.add(new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), K.phys(0xffffff, { map: globeTex, roughness: 0.45, clearcoat: 0.6 })));
const atm = glow(0x9fc8ff, 2.9, 0.18); geoS.add(atm);
const llPos = (lon, lat, r = 1) => { const ph = (lon + 180) * Math.PI / 180, la = lat * Math.PI / 180; return new THREE.Vector3(-Math.cos(ph) * Math.cos(la) * r, Math.sin(la) * r, Math.sin(ph) * Math.cos(la) * r); };
function makePin(lon, lat, color = 0xd8453a) {
  const pin = new THREE.Group(); globe.add(pin);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.035, 24, 16), K.phys(color, { roughness: 0.3, clearcoat: 1 })); head.position.y = 0.14; pin.add(head);
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.002, 0.14, 8), K.goldMat()); needle.position.y = 0.07; pin.add(needle);
  const p = llPos(lon, lat); pin.position.copy(p); pin.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize());
  const pulse = new THREE.Mesh(new THREE.RingGeometry(0.04, 0.05, 48), K.basic(0xffe6a0, { transparent: true, side: THREE.DoubleSide, depthWrite: false })); globe.add(pulse);
  const q = llPos(lon, lat, 1.002); pulse.position.copy(q); pulse.lookAt(q.clone().multiplyScalar(2));
  return { pin, pulse };
}
const pins = { lanka: makePin(80.7, 7.8), india: makePin(78, 21), fla: makePin(-81.5, 28.2) };
const lblLanka = K.labelSprite('ШРИ-ЛАНКА', { size: 0.12, color: '#F2C14E' }), lblIndia = K.labelSprite('ИНДИЯ', { size: 0.12, color: '#F2C14E' }), lblFla = K.labelSprite('ФЛОРИДА', { size: 0.14, color: '#F2C14E' }), lblFla2 = K.labelSprite('РАСМИЙ ТАШЫ: АЙ ТАШЫ', { size: 0.085, color: MOONC }), lblNot = K.labelSprite('ТАБЫЛБАЙТ', { size: 0.1, color: '#ff9a8a' });
const xNot = K.iconSprite(K.ICON.cross, 0.12);
geoS.add(lblLanka, lblIndia, lblFla, lblFla2, lblNot, xNot);
function pinAnim(P, t, t0) { const k = easeBack((t - t0) / 0.5); P.pin.scale.setScalar(Math.max(0.001, k)); P.pin.visible = t > t0; const pp = ((t - t0) * 0.8) % 1; P.pulse.visible = t > t0; P.pulse.scale.setScalar(1 + pp * 5); P.pulse.material.opacity = 0.9 * (1 - pp); }
function faceLonLat(lon, lat) { globe.rotation.set(lat * Math.PI / 180 * 0.8, Math.PI / 2 - (lon + 180) * Math.PI / 180, 0); }
// lunar surface
const luna = new THREE.Scene();
luna.background = new THREE.Color(0x000000);
luna.environment = K.envTex; luna.environmentIntensity = 0.15;
const lunaStars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: 3000 * 3 }, (_, i) => { const R = rng(7000 + Math.floor(i / 3)); const a = R() * 6.283, e = 0.02 + R() * 1.4, r = 60; return [Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r][i % 3]; }), 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 0.15 })); luna.add(lunaStars);
{
  const geo = new THREE.PlaneGeometry(80, 80, 260, 260); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position; const R = rng(21);
  const cr = [...Array(70)].map(() => [(R() - 0.5) * 60, (R() - 0.5) * 60 - 10, 0.4 + Math.pow(R(), 3) * 5]);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); let y = K.noise3(x * 0.15, z * 0.15, 3, 0) * 0.6 + K.noise3(x * 1.2, z * 1.2, 4, 0) * 0.08; for (const [cx, cz, r] of cr) { const d = Math.hypot(x - cx, z - cz) / r; if (d < 1.6) y += d < 1 ? -0.35 * r * (1 - d * d) * 0.4 : 0.12 * r * Math.exp(-Math.pow((d - 1) * 5, 2)) * 0.6; } p.setY(i, y); }
  geo.computeVertexNormals();
  const surf = new THREE.Mesh(geo, K.std(0x9a9a98, { roughness: 1, map: K.canvasTex(512, 512, (g, w) => { const R = rng(2); g.fillStyle = '#8a8a88'; g.fillRect(0, 0, w, w); for (let i = 0; i < 30000; i++) { const c = 100 + R() * 80; g.fillStyle = `rgba(${c},${c},${c},0.4)`; g.fillRect(R() * w, R() * w, 2, 2); } }, [12, 12]) })); surf.receiveShadow = true; luna.add(surf);
}
const lander = new THREE.Group(); luna.add(lander); lander.position.set(0.6, 0.3, -3);
{
  const foil = K.phys(0xd8a040, { metalness: 1, roughness: 0.35, map: K.canvasTex(256, 256, (g, w) => { const R = rng(4); g.fillStyle = '#c89030'; g.fillRect(0, 0, w, w); for (let i = 0; i < 200; i++) { g.strokeStyle = `rgba(255,230,150,${R() * 0.5})`; g.beginPath(); g.moveTo(R() * w, R() * w); g.lineTo(R() * w, R() * w); g.stroke(); } }) });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.6, 8), foil); base.position.y = 0.9; lander.add(base);
  const top = new THREE.Mesh(new K.RoundedBoxGeometry(0.9, 0.7, 0.8, 3, 0.08), K.phys(0xcfd2d6, { metalness: 0.6, roughness: 0.4 })); top.position.y = 1.55; lander.add(top);
  const win = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), K.phys(0x101820, { roughness: 0, clearcoat: 1 })); win.position.set(0, 1.6, 0.41); lander.add(win);
  const ant = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 12, 0, 6.28, 0, 1.2), K.phys(0xe8e8e8, { side: THREE.DoubleSide })); ant.position.set(0.35, 2.05, 0); ant.rotation.z = -0.6; lander.add(ant);
  for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + 0.785; const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 8), K.phys(0xb8b8b8, { metalness: 0.8 })); leg.position.set(Math.cos(a) * 0.85, 0.45, Math.sin(a) * 0.85); leg.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45); lander.add(leg); const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.05, 20), K.phys(0xb8b8b8, { metalness: 0.8 })); pad.position.set(Math.cos(a) * 1.1, 0.0, Math.sin(a) * 1.1); lander.add(pad); }
  const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.9, 0.03), K.phys(0xb8b8b8, { metalness: 0.8 })); ladder.position.set(0, 0.6, 0.78); ladder.rotation.x = 0.4; lander.add(ladder);
  K.shadowAll(lander);
}
const steps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.01, 0.24), K.std(0x5a5a58), 14); luna.add(steps);
for (let i = 0; i < 14; i++) { M4.compose(V.set(0.6 + (i % 2 ? 0.12 : -0.12), 0.32, -1.9 + i * 0.32), Q.identity(), S.setScalar(1)); steps.setMatrixAt(i, M4); }
const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshStandardMaterial({ map: globeTex, roughness: 0.6 })); earth.scale.setScalar(2.2); earth.position.set(-4, 9, -30); luna.add(earth);
const earthGlow = glow(0x7fb0ff, 7, 0.3); earthGlow.position.copy(earth.position); luna.add(earthGlow);
const lunaSun = new THREE.DirectionalLight(0xffffff, 3); lunaSun.position.set(8, 6, 4); lunaSun.castShadow = true; lunaSun.shadow.mapSize.set(2048, 2048); Object.assign(lunaSun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); luna.add(lunaSun);
luna.add(new THREE.HemisphereLight(0x8090a0, 0x000000, 0.15));
const lunaStone = moonStone({ ax: [0.5, 0.6, 1] }); lunaStone.scale.setScalar(0.14); luna.add(lunaStone);
const lunaGlow = glow(0x9fc8ff, 0.8, 0.35); luna.add(lunaGlow);
const lblMoon = K.labelSprite('АЙГА КОНУУНУН УРМАТЫНА', { size: 0.1, color: MOONC }); luna.add(lblMoon);

// ------------------------------------------------------------ F: velvet (s5 rainbow vs real, s7 real vs opalite, s8 finale)
const vel = new THREE.Scene();
vel.environment = K.envTex; vel.environmentIntensity = 0.3;
vel.background = new THREE.Color(0x04060c);
const velvetTex = K.canvasTex(1024, 512, (g, w, h) => { const R = rng(4); for (let x = 0; x < w; x++) { const f = 0.5 + 0.5 * Math.sin(x / 38 + Math.sin(x / 97) * 2); const v = 26 + 24 * f; g.fillStyle = `rgb(${v * 0.35},${v * 0.42 + 4},${v * 0.85 + 10})`; g.fillRect(x, 0, 1, h); } for (let i = 0; i < 40000; i++) { g.fillStyle = `rgba(220,230,255,${R() * 0.05})`; g.fillRect(R() * w, R() * h, 1, 1); } });
{
  const geo = new THREE.PlaneGeometry(14, 8, 160, 40); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.12 * Math.sin(x * 2.2 + Math.sin(y * 0.8)) + 0.05 * Math.sin(x * 6.3 + y)); }
  geo.computeVertexNormals();
  const cyc = new THREE.Mesh(geo, K.phys(0xffffff, { map: velvetTex, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0x8fa8ff), sheenRoughness: 0.35 })); cyc.position.set(0, 3.2, -3.2); cyc.receiveShadow = true; vel.add(cyc);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), K.phys(0x0b0e1a, { roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; vel.add(fl);
}
vel.add(new THREE.HemisphereLight(0xdfe8ff, 0x05070c, 0.3));
const vKey = new THREE.SpotLight(0xf2f4ff, 10, 14, 0.42, 0.7, 1.4); vKey.position.set(1.6, 5.2, 2.4); vKey.target.position.set(0, 0.8, 0); vKey.castShadow = true; vKey.shadow.mapSize.set(2048, 2048); vKey.shadow.bias = -0.0004; vel.add(vKey, vKey.target);
const vRim = new THREE.SpotLight(0x9fc0ff, 26, 10, 0.5, 0.8, 1.5); vRim.position.set(-2.5, 2.6, -2.2); vRim.target.position.set(0, 0.9, 0); vel.add(vRim, vRim.target);
const vShaft = shaft(0xdfe8ff, 0.05, 1.1, 5.2, 0.05); vShaft.position.set(1.6, 5.2, 2.4); vShaft.lookAt(0, 0.8, 0); vShaft.rotateX(-Math.PI / 2); vel.add(vShaft);
const velBokeh = bokehField(vel, { n: 46, colors: [0xbfe0ff, 0xf2c97a, 0x9fb0ff, 0xffffff], center: [0, 2.2, -2.6], box: [8, 4.5, 0.6] });
const velDust = K.makeDust({ n: 110, color: 0xeef4ff, size: 0.008, box: [3, 3, 2.5], center: [0.3, 1.6, 0.6], seed: 12 }); vel.add(velDust);
const pod = K.makePodium(0.7, 0.5); vel.add(pod); pod.children[0].material.color.setHex(0x8a8c94);
const pairL = moonStone({ ax: [0.2, 0.5, 1] }); pairL.scale.setScalar(0.22); vel.add(pairL);
const rainbow = moonStone({ k: 2.6, w: 4, ax: [0.4, 0.4, 1], rain: 1, body: K.phys(0xffffff, { map: bodyTex, transmission: 0.2, roughness: 0.15, clearcoat: 1, color: new THREE.Color(0xf4f4f2) }) }); rainbow.scale.setScalar(0.22); vel.add(rainbow);
const opal = new THREE.Group(); vel.add(opal);
const opalBody = K.phys(0xdfeaff, { transmission: 0.95, roughness: 0, thickness: 0.4, ior: 1.5, clearcoat: 1, attenuationColor: new THREE.Color(0x9fc0ff), attenuationDistance: 1.5, emissive: new THREE.Color(0x000000) });
{
  const s = new THREE.Mesh(sphGeo, opalBody); opal.add(s);
  const o = new THREE.Mesh(sphGeo, glowMat('#7fb0ff', 0.6, 2)); o.scale.setScalar(1.004); o.material.uniforms.uEven.value = 1; opal.add(o); opal.userData.over = o;
  const R = rng(23); for (let i = 0; i < 22; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.04 + R() * 0.07, 16, 12), K.phys(0xffffff, { roughness: 0, transparent: true, opacity: 0.5, clearcoat: 1, depthWrite: false })); V.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(Math.cbrt(R()) * 0.8); b.position.copy(V); opal.add(b); }
  opal.scale.setScalar(0.22);
}
const torch = new THREE.Group(); vel.add(torch);
{ const body = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.42, 24), K.phys(0x1c1c1c, { metalness: 0.8, roughness: 0.3 })); body.rotation.x = Math.PI / 2; body.position.z = -0.21; torch.add(body); const head = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.08, 24), K.goldMat()); head.rotation.x = Math.PI / 2; torch.add(head); const l = new THREE.Mesh(new THREE.CircleGeometry(0.048, 24), K.basic(0xfff6e0)); l.position.z = 0.041; torch.add(l); const hal = glow(0xfff0d0, 0.4, 0.8); hal.position.z = 0.06; torch.add(hal); }
const torchL = new THREE.PointLight(0xffd8a0, 0, 2, 1.5); vel.add(torchL);
const opalBack = glow(0xffa050, 0.9, 0); vel.add(opalBack);
const brac = new THREE.Group(); vel.add(brac);
{ const n = 19, Rr = 0.36, r = Math.PI * Rr / n * 0.96, R = rng(3); for (let i = 0; i < n; i++) { const a = i / n * 6.2832; let b; if (i === 0) { b = new THREE.Mesh(sphGeo, K.goldMat()); b.scale.setScalar(r * 0.72); } else { b = moonStone({ k: 2.6, w: 5, ax: [R() - 0.5, R() - 0.2, 1] }); b.scale.setScalar(r); } b.position.set(Math.cos(a) * Rr, 0, Math.sin(a) * Rr); brac.add(b); } const cord = new THREE.Mesh(new THREE.TorusGeometry(Rr, r * 0.12, 8, 96), K.std(0xe8e2d6, { roughness: 0.8 })); cord.rotation.x = Math.PI / 2; brac.add(cord); brac.userData.r = r; K.shadowAll(brac, true, false); }
const lblReal = K.labelSprite('АЙ ТАШЫ', { size: 0.075, color: MOONC }), lblRain = K.labelSprite('«КАМАЛАК АЙ ТАШЫ»', { size: 0.07 }), lblLab = K.labelSprite('= АК ЛАБРАДОРИТ', { size: 0.07, color: '#F2C14E' });
const lblReal2 = K.labelSprite('ЧЫНЫГЫ', { size: 0.075, color: MOONC }), lblBub = K.labelSprite('КӨБҮКЧӨЛӨР', { size: 0.07 }), lblEven = K.labelSprite('БИРДЕЙ ЖАНАТ', { size: 0.07 }), lblOpal = K.labelSprite('ОПАЛИТ = АЙНЕК', { size: 0.07, color: '#ff9a8a' });
const okReal = K.iconSprite(K.ICON.check, 0.1), xOpal = K.iconSprite(K.ICON.cross, 0.1);
vel.add(lblReal, lblRain, lblLab, lblReal2, lblBub, lblEven, lblOpal, okReal, xOpal);
const VEL_ALL = [pod, pairL, rainbow, opal, torch, opalBack, brac, lblReal, lblRain, lblLab, lblReal2, lblBub, lblEven, lblOpal, okReal, xOpal];
function velOnly(objs) { for (const o of VEL_ALL) o.visible = objs.includes(o); }
const ambient = (t) => { velBokeh(t); velDust.userData.update(t, 1); };

// ------------------------------------------------------------ timeline
function renderAt(t) {
  CH.uT.value = t;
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
  const tf = mark('float', 1, 1.8), tr = mark('rome', 1, 3.5), tz = mark('frozen', 1, 4.6);
  moonPath.forEach((s) => { const u = s.userData; s.position.set(u.x + 0.1 * Math.sin(t * 0.8 + u.p), 0.02, u.z); s.material.opacity = u.o * (0.6 + 0.4 * Math.sin(t * 2.2 + u.p * 3)); });
  heroS.rotation.y = t * 0.35; heroS.rotation.x = 0.2 * Math.sin(t * 0.4);
  CH.uLP.value.copy(moonSpot.position);
  heroGlow.position.copy(heroS.position); heroGlow.material.opacity = 0.18 + 0.08 * Math.sin(t * 1.5) + 0.15 * smooth((t - tz) / 0.6);
  moonBeam.material.opacity = 0.06 * (0.85 + 0.15 * Math.sin(t * 0.7));
  nightDust.userData.update(t, 1);
  // a Roman column rises out of the dark water
  const rc = easeOut((t - tr + 0.3) / 1.0); romeCol.position.y = lerp(-3.6, 0, rc); romeCol.visible = rc > 0.001;
  // "frozen moonlight": sparks fall along the beam into the stone
  frozenSparks.forEach((s, i) => { const u = s.userData, ph = ((t - tz) * 0.7 + u.h / 3) % 1; const on = t > tz ? 1 : 0; V.copy(moonSpot.position).lerp(heroS.position, ph); s.position.set(V.x + Math.cos(u.a) * 0.15 * (1 - ph), V.y, V.z + Math.sin(u.a) * 0.15 * (1 - ph)); s.material.opacity = on * 0.9 * Math.sin(ph * Math.PI); });
  lblRome.position.set(-1.6, 2.2, -1.4); K.popSprite(lblRome, t, tr, T.s2);
  lblFrozen.position.set(0.15, 1.45, 0.2); K.popSprite(lblFrozen, t, tz + 0.2, T.s2);
  // camera: from the moon over the lake down to the stone
  const k = easeInOut((t - 0.2) / (tf + 1.2));
  const cam = new THREE.Vector3(lerp(1.2, 1.1, k), lerp(2.8, 1.25, k), lerp(9.0, 2.6, k));
  const tgt = new THREE.Vector3(lerp(-2, 0, k), lerp(5.5, 0.85, k), lerp(-20, 0, k));
  K.look(cam.x + 0.05 * Math.sin(t * 0.5), cam.y, cam.z, tgt.x, tgt.y, tgt.z, 44);
  K.draw(night, { strength: 0.6, threshold: 0.6, radius: 0.7, dof: { focus: cam.distanceTo(heroS.position), aperture: k * 0.004, maxblur: 0.01 }, film: { vig: 0.7, warm: -0.04, ca: 0.002 } });
}

function s2(t) {
  const tf = mark('feld', 2, 1.5), tc = mark('cool', 2, 3.4), tt = mark('two', 2, 4.8), tl = mark('layers', 2, 7.2);
  labKey.intensity = 16; const cool = smooth((t - tc + 0.4) / 3.0);
  shellMat.emissive.setHex(0xff6a1a).lerp(new THREE.Color(0x000000), cool); shellMat.emissiveIntensity = 0.45 * (1 - cool) + 0.0;
  shellMat.color.setHex(0xffd0a0).lerp(new THREE.Color(0xe8eef6), cool);
  labBg.material.color.setHex(0xff7a2a).lerp(new THREE.Color(0x3a6aaa), cool); labBg.material.opacity = 0.35 - 0.15 * cool;
  thermoLiq.scale.y = lerp(0.85, 0.15, cool);
  // the two minerals separate into thin layers inside
  const sep = smooth((t - tt + 0.2) / 1.6), spread = easeInOut((t - tl + 0.2) / 1.0);
  shellMat.opacity = lerp(1, 0.25, sep);
  plates.forEach((p, i) => { p.material.opacity = sep * 0.75; p.position.y = p.userData.y * (1 + spread * 0.9); p.position.x = (p.userData.a ? -1 : 1) * 0.02 * Math.sin(t * 2 + i) * spread; });
  crystal.rotation.y = 0.5 + t * 0.12; crystal.rotation.x = 0.15;
  thermo.visible = t < tt + 0.6;
  for (const r of rays) r.inn.visible = r.out.visible = false; stacks.forEach((s) => (s.visible = false)); crystal.visible = true; lblThin.visible = lblThick.visible = false;
  lblFeld.position.set(0, 1.78, 0); K.popSprite(lblFeld, t, tf, tc - 0.1);
  lblCool.position.set(0.3, 1.78, 0); K.popSprite(lblCool, t, tc, tt - 0.1);
  lblTwo.position.set(0, 1.78, 0); K.popSprite(lblTwo, t, tt, tl - 0.1);
  lblLay.position.set(0, 1.78, 0); K.popSprite(lblLay, t, tl);
  labBokeh(t); labDust.userData.update(t, 1);
  const k = smooth((t - T.s2) / (T.s3 - T.s2)), kz = easeInOut((t - tl + 0.4) / 1.2);
  const r = lerp(lerp(3.0, 2.7, k), 2.2, kz);
  K.orbit(0.3 * Math.sin(t * 0.25), r, 1.3, 0, 1.05, 0, 40);
  K.draw(lab, { strength: lerp(0.9, 0.4, cool), threshold: lerp(0.4, 0.75, cool), radius: 0.7, dof: { focus: r, aperture: 0.004, maxblur: 0.01 }, film: FILM });
}

function s3(t) {
  const tsc = mark('scatter', 3, 1.7), tb = mark('bluish', 3, 2.5), tth = mark('thin', 3, 5.4), tbl = mark('blue', 3, 7.4);
  crystal.visible = false; thermo.visible = false; lblFeld.visible = lblCool.visible = lblTwo.visible = lblLay.visible = false;
  labBg.material.color.setHex(0x3a6aaa); labBg.material.opacity = 0.2; labKey.intensity = 3;
  const ks = easeOut((t - T.s3 - 0.2) / 0.8), k2 = easeOut((t - tth + 0.3) / 0.8);
  stacks[0].visible = true; stacks[0].position.set(lerp(0, -0.6, k2), 0.6, 0); stacks[0].scale.setScalar(ks);
  stacks[1].visible = k2 > 0.01; stacks[1].position.set(0.6, 0.6, 0); stacks[1].scale.setScalar(k2);
  rays.forEach((r) => {
    const st = stacks[r.j]; const on = r.j ? k2 : 1;
    const k1 = easeOut((t - tsc + 0.6 - r.i * 0.08 - (r.j ? tth - tsc : 0)) / 0.5), kk = easeOut((t - tsc - r.i * 0.08 - (r.j ? tth - tsc + 0.3 : 0)) / 0.5);
    const hit = new THREE.Vector3(st.position.x - 0.25 + r.i * 0.16, 0.85, 0);
    r.inn.visible = on > 0.01 && k1 > 0.01; r.out.visible = on > 0.01 && kk > 0.01;
    r.inn.position.set(hit.x - 0.9, 2.1, 0.3); r.inn.lookAt(hit); r.inn.rotateX(Math.PI / 2); r.inn.scale.set(1, r.inn.position.distanceTo(hit) * k1, 1);
    r.out.position.copy(hit); r.out.lookAt(hit.x + 0.7, 2.2, 0.9); r.out.rotateX(Math.PI / 2); r.out.scale.set(1, 1.3 * kk, 1);
    r.out.material.color.setHex(r.j ? 0xffffff : 0x5a9aff).multiplyScalar(r.j ? 1 : 1 + 0.4 * smooth((t - tbl) / 0.5));
  });
  lblThin.position.set(stacks[0].position.x * 0.62, 0.12, 0.3); K.popSprite(lblThin, t, tb);
  lblThick.position.set(0.38, 0.12, 0.3); K.popSprite(lblThick, t, tth + 0.5);
  labBokeh(t); labDust.userData.update(t, 1);
  const k = smooth((t - T.s3) / (T.s4 - T.s3));
  K.look(lerp(0.4, 0.2, k), 1.3, lerp(2.6, 3.1, k2), lerp(0, 0, k), 0.9, 0, 44);
  K.draw(lab, { strength: 0.5, threshold: 0.85, radius: 0.7, dof: { focus: 2.8, aperture: 0.003, maxblur: 0.008 }, film: FILM });
}

function s4(t) {
  const ta = mark('adul', 4, 1.0), tsw = mark('swiss', 4, 3.0), tad = mark('adula', 4, 4.0);
  clouds.forEach((c) => { const u = c.userData; c.position.set(((u.x + t * u.v + 60) % 120) - 60, u.y, u.z); });
  const fk = easeBack((t - tad) / 0.6); flag.scale.setScalar(Math.max(0.001, fk)); flag.position.set(4, 14.6, -38);
  const cp = flag.userData.cloth.geometry.attributes.position; for (let i = 0; i < cp.count; i++) { const x = cp.getX(i) + 1.1; cp.setZ(i, 0.15 * x * Math.sin(x * 3 - t * 6)); } cp.needsUpdate = true;
  const k = smooth((t - T.s4) / (T.s5 - T.s4));
  const cam = new THREE.Vector3(lerp(-6, 2, k), lerp(9, 16, k), lerp(16, -18, k)), tgt = new THREE.Vector3(lerp(0, 4, k), lerp(8, 14, k), lerp(-20, -40, k));
  lblAdul.position.copy(cam).add(V.copy(tgt).sub(cam).normalize().multiplyScalar(9)).add(new THREE.Vector3(0, 1.3, 0)); K.popSprite(lblAdul, t, ta - 0.1, tsw - 0.2);
  lblSwiss.position.copy(cam).add(V.copy(tgt).sub(cam).normalize().multiplyScalar(9)).add(new THREE.Vector3(0, 1.3, 0)); K.popSprite(lblSwiss, t, tsw, tad - 0.1);
  lblAdula.position.set(4.5, 19.5, -38); K.popSprite(lblAdula, t, tad + 0.2);
  K.look(cam.x, cam.y, cam.z, tgt.x, tgt.y, tgt.z, 50);
  K.draw(alps, { strength: 0.45, threshold: 0.8, radius: 0.7, film: { vig: 0.45, warm: 0.06, ca: 0.0012 } });
}

function globeShot(t, lon, lat, dist, lift = 0) {
  faceLonLat(lon, lat);
  geoBokeh(t); gStars.rotation.y = t * 0.01; atm.position.set(0, 0, -0.2);
  K.look(0, 0.1, dist, 0, 0, 0, 40);
  K.draw(geoS, { strength: 0.5, threshold: 0.7, radius: 0.6, film: { ...FILM, lift } });
}
function s5(t) {
  const tla = mark('lanka', 5, 1.2), tin = mark('india', 5, 2.2), trb = mark('rainbow', 5, 3.9), tlb = mark('labr', 5, 7.2);
  if (t < trb - 0.3) {
    [pins.fla].forEach((p) => (p.pin.visible = p.pulse.visible = false));
    pinAnim(pins.lanka, t, tla); pinAnim(pins.india, t, tin);
    lblLanka.position.set(0, -0.3, 1.25); K.popSprite(lblLanka, t, tla + 0.1);
    lblIndia.position.set(0, 0.6, 1.25); K.popSprite(lblIndia, t, tin + 0.1);
    [lblFla, lblFla2, lblNot, xNot].forEach((l) => (l.visible = false));
    const k = easeInOut((t - T.s5) / 1.6);
    return globeShot(t, lerp(20, 80, k), lerp(0, 16, k), lerp(4.2, 3.0, k));
  }
  velOnly([pod, pairL, rainbow, lblReal, lblRain, lblLab]);
  pairL.position.set(-0.3, 0.5 + 0.22, 0); rainbow.position.set(0.3, 0.5 + 0.22, 0);
  pairL.rotation.y = t * 0.4; rainbow.rotation.y = -t * 0.4;
  CH.uLP.value.set(0.8 * Math.sin(t * 0.9), 2.2, 1.6);
  lblReal.position.set(-0.28, 1.05, 0); K.popSprite(lblReal, t, trb);
  lblRain.position.set(0.16, 1.18, 0); K.popSprite(lblRain, t, trb + 0.3, tlb - 0.1);
  lblLab.position.set(0.16, 1.18, 0); K.popSprite(lblLab, t, tlb);
  ambient(t);
  const k = smooth((t - trb) / (T.s6 - trb)), kin = smooth((t - trb + 0.3) / 0.4);
  K.orbit(lerp(-0.2, 0.2, k), lerp(2.7, 2.4, k), 1.15, 0, 0.82, 0, 40);
  K.draw(vel, { strength: 0.5, threshold: 0.7, radius: 0.6, dof: { focus: 1.9, aperture: 0.004, maxblur: 0.01 }, film: { ...FILM, lift: 10 * (1 - kin) } });
}

function s6(t) {
  const tfl = mark('florida', 6, 1.4), tnf = mark('notfound', 6, 5.7), tm = mark('moon', 6, 7.8);
  if (t < tm - 0.5) {
    pins.lanka.pin.visible = pins.lanka.pulse.visible = pins.india.pin.visible = pins.india.pulse.visible = false;
    pinAnim(pins.fla, t, tfl);
    [lblLanka, lblIndia].forEach((l) => (l.visible = false));
    lblFla.position.set(0, 0.62, 1.25); K.popSprite(lblFla, t, tfl + 0.1);
    lblFla2.position.set(0, 0.45, 1.25); K.popSprite(lblFla2, t, tfl + 1.2, tnf - 0.1);
    lblNot.position.set(0, 0.45, 1.25); K.popSprite(lblNot, t, tnf);
    xNot.position.set(0.05, 0.12, 1.2); K.popSprite(xNot, t, tnf + 0.2);
    const k = easeInOut((t - T.s6) / 1.8);
    return globeShot(t, lerp(80, -81, k), lerp(16, 26, k), lerp(4.2, 3.0, easeInOut((t - tfl) / 1.2)));
  }
  // the Moon: lander, footprints, Earth in the sky, a moonstone glowing in the dust
  lunaStone.position.set(0.4, 0.42, -0.6); lunaStone.rotation.y = t * 0.4;
  CH.uLP.value.copy(lunaSun.position);
  lunaGlow.position.copy(lunaStone.position); lunaGlow.material.opacity = 0.3 + 0.1 * Math.sin(t * 2);
  lblMoon.position.set(0.3, 1.55, -1.2); K.popSprite(lblMoon, t, tm + 0.1);
  earth.rotation.y = t * 0.05;
  const k = smooth((t - tm + 0.5) / (T.s7 - tm + 0.5)), kin = smooth((t - tm + 0.5) / 0.4);
  K.look(lerp(2.4, 1.8, k), lerp(1.5, 1.2, k), lerp(2.6, 2.0, k), 0.3, lerp(1.1, 0.8, k), -2.0, 46);
  K.draw(luna, { strength: 0.55, threshold: 0.7, radius: 0.6, dof: { focus: 2.0, aperture: 0.003, maxblur: 0.008 }, film: { vig: 0.6, warm: 0, ca: 0.002, lift: 10 * (1 - kin) } });
}

function s7(t) {
  velOnly([pod, pairL, opal, torch, opalBack, lblReal2, lblBub, lblEven, lblOpal, okReal, xOpal]);
  const tan = mark('angle', 7, 2.0), ttu = mark('turn', 7, 3.9), tbb = mark('bubbles', 7, 6.4), tev = mark('even', 7, 9.1), tfk = mark('fake', 7, 11.4);
  pairL.position.set(-0.3, 0.5 + 0.22, 0); opal.position.set(0.3, 0.5 + 0.22, 0);
  pairL.rotation.set(0.2, t * 0.3 + 1.6 * smooth((t - ttu) / 1.4), 0); opal.rotation.y = -t * 0.2;
  CH.uLP.value.set(-0.3 + 1.2 * Math.sin(t * 0.7), 2.0, 1.4);
  // torch swings behind the opalite: glass glows orange from behind
  const tb = smooth((t - tev - 0.6) / 0.8);
  torch.visible = tb > 0.01; torch.position.set(0.3 + 0.2 * Math.sin(t * 1.3), 0.75, -0.45); torch.lookAt(opal.position);
  torchL.position.copy(torch.position); torchL.intensity = 2 * tb;
  opalBody.attenuationColor.setHex(0x9fc0ff).lerp(new THREE.Color(0xffa040), tb); opalBody.emissive.setHex(0x000000).lerp(new THREE.Color(0x6a3000), tb);
  opal.userData.over.material.uniforms.uK.value = 0.6 * (1 - tb);
  opalBack.position.copy(opal.position).add(new THREE.Vector3(0, 0, -0.05)); opalBack.material.opacity = 0.5 * tb;
  lblReal2.position.set(-0.3, 1.12, 0); K.popSprite(lblReal2, t, T.s7 + 0.3);
  okReal.position.set(-0.3, 1.28, 0); K.popSprite(okReal, t, ttu + 0.4);
  lblBub.position.set(0.3, 1.12, 0); K.popSprite(lblBub, t, tbb, tev - 0.1);
  lblEven.position.set(0.3, 1.12, 0); K.popSprite(lblEven, t, tev, tfk - 0.1);
  lblOpal.position.set(0.3, 1.12, 0); K.popSprite(lblOpal, t, tfk);
  xOpal.position.set(0.3, 1.28, 0); K.popSprite(xOpal, t, tfk + 0.2);
  const kr = easeInOut((t - tan + 0.5) / 0.9) * (1 - easeInOut((t - tbb + 0.6) / 0.9)), kf = easeInOut((t - tbb + 0.6) / 0.9);
  if (kf > 0.15) lblReal2.visible = okReal.visible = false;
  if (kr > 0.15) for (const l of [lblBub, lblEven, lblOpal, xOpal]) l.visible = false;
  ambient(t);
  const fx = lerp(0, -0.3, kr) + lerp(0, 0.3, kf);
  const dist = lerp(2.5, 1.45, Math.max(kr, kf));
  K.look(fx + 0.12 * Math.sin(t * 0.4), 1.0, dist, fx, 0.8, 0, 40);
  K.draw(vel, { strength: 0.5, threshold: 0.7, radius: 0.6, dof: { focus: dist, aperture: 0.005, maxblur: 0.011 }, film: FILM });
}

function s8(t) {
  velOnly([pod, brac]);
  brac.position.set(0, 0.5 + brac.userData.r, 0); brac.rotation.set(0, t * 0.35, 0);
  CH.uLP.value.set(1.4 * Math.sin(t * 0.9), 2.4, 1.8);
  ambient(t);
  const k = smooth((t - T.s8) / 3.0), r = lerp(1.6, 1.9, k);
  K.orbit(lerp(-0.3, 0.3, k), r, lerp(1.15, 1.3, k), 0, 0.56, 0, 40);
  K.draw(vel, { strength: 0.5, threshold: 0.72, radius: 0.6, dof: { focus: r, aperture: 0.005, maxblur: 0.012 }, film: FILM });
}

window.renderAt = renderAt;
window.READY = true;
