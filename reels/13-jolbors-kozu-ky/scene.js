// "Жолборс көзү" (tiger's eye) for Melek Tash — chatoyancy band shader, fibres inside the stone, vein growth,
// light reflection, cat's-eye cabochon, hawk's eye / heated red, globe with South Africa, real vs fibre-optic glass, bracelet finale.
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
const FILM = { vig: 0.55, warm: 0.06, ca: 0.0016 };

// ------------------------------------------------------------ tiger's eye: striped texture + moving light band (chatoyancy)
const PAL = {
  gold: ['#1f1106', '#4f2c0e', '#8f5a1c', '#cf9a45'],
  cat: ['#4a2a0c', '#6a3e12', '#875418', '#a46c22'],
  blue: ['#10161f', '#2b3a52', '#5a7899', '#b3c9de'],
  red: ['#260a05', '#64200e', '#a94126', '#e2875a'],
  fake: ['#6a3a04', '#c8860a', '#f4b52a', '#ffe08a'],
};
const BAND = { cat: 0xffe2a0, gold: 0xffdc96, blue: 0xcfe2ff, red: 0xffaa80, fake: 0xffe6a0 };
function tigerTex(seed, pal, regular = false) {
  return K.canvasTex(1024, 512, (g, w, h) => {
    const R = rng(seed), img = g.createImageData(w, h), C = pal.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
    const ph = [R() * 6, R() * 6, R() * 6], nb = regular ? 9 : 5 + R() * 3;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w * 6.2832, v = y / h;
      let f = v * nb;
      if (!regular) f += 0.55 * Math.sin(u * 2 + ph[0] + v * 3) + 0.25 * Math.sin(u * 5 + ph[1]) + 0.12 * Math.sin(u * 11 + ph[2] + v * 9);
      let t = f - Math.floor(f);
      t = regular ? (t < 0.5 ? 0.2 : 0.85) : 0.5 + 0.5 * Math.sin(t * 6.2832 + 0.6 * Math.sin(f * 1.7));
      const fib = 0.08 * Math.sin((y + 3 * Math.sin(x / 40)) * 2.1) + (regular ? 0 : 0.05 * Math.sin(y * 0.37 + x * 0.002));
      t = clamp(t + fib);
      const k = t * 3, i0 = Math.min(2, Math.floor(k)), a = k - i0, o = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) img.data[o + c] = C[i0][c] * (1 - a) + C[i0 + 1][c] * a;
      img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
}
const CH = { uLP: { value: new THREE.Vector3(2, 3, 3) } };
const CH_VS = `uniform vec3 uAx; varying vec3 vN; varying vec3 vP; varying vec3 vA;
void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vP = wp.xyz; mat3 m = mat3(modelMatrix);
  vN = normalize(transpose(inverse(m)) * normal); vA = normalize(m * uAx);
  gl_Position = projectionMatrix * viewMatrix * wp; }`;
const CH_FS = `uniform vec3 uLP; uniform vec3 uC; uniform float uK; uniform float uW; varying vec3 vN; varying vec3 vP; varying vec3 vA;
void main(){ vec3 N = normalize(vN); vec3 Vd = normalize(cameraPosition - vP); vec3 L = normalize(uLP - vP); vec3 H = normalize(L + Vd);
  vec3 li = refract(-L, N, 1.0 / 1.54), vi = refract(-Vd, N, 1.0 / 1.54);
  float d = dot(normalize(li + vi + 1e-5), vA);
  float b = exp(-pow(d * uW, 2.0)) + 0.12 * exp(-pow(d * uW * 0.25, 2.0));
  float facing = smoothstep(0.05, 0.4, dot(N, Vd)) * smoothstep(-0.1, 0.3, dot(N, L));
  gl_FragColor = vec4(uC * b * uK * facing * 0.75, 1.0); }`;
function chatMat(color, k = 1.0, w = 14, ax = [0, 1, 0]) {
  return new THREE.ShaderMaterial({ uniforms: { uLP: CH.uLP, uC: { value: new THREE.Color(color) }, uK: { value: k }, uW: { value: w }, uAx: { value: new THREE.Vector3(...ax) } }, vertexShader: CH_VS, fragmentShader: CH_FS, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
}
const sphGeo = new THREE.SphereGeometry(1, 96, 64);
const texCache = {};
function tigerStone(kind = 'gold', seed = 1, geo = sphGeo, k = 1.0, ax = [0, 1, 0]) {
  const g = new THREE.Group();
  const key = kind + (seed % 4);
  const map = texCache[key] ??= tigerTex(10 + (seed % 4), PAL[kind], kind === 'fake');
  const base = new THREE.Mesh(geo, K.phys(0xffffff, { map, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.7 }));
  base.castShadow = true; base.receiveShadow = true;
  const over = new THREE.Mesh(geo, chatMat(BAND[kind], k, kind === 'fake' ? 22 : 12, ax)); over.scale.setScalar(1.004);
  g.add(base, over); g.userData = { base, over };
  return g;
}
function setKind(stone, kind, mix = 1) {   // used for colour changes (heating): blend texture via colour multiply + band colour
  stone.userData.over.material.uniforms.uC.value.set(BAND.gold).lerp(new THREE.Color(BAND[kind]), mix);
}

// ------------------------------------------------------------ A: green velvet showcase (s1, s2 zoom, s4 cat's eye, s5, s8)
const vel = new THREE.Scene();
vel.environment = K.envTex; vel.environmentIntensity = 0.35;
vel.background = new THREE.Color(0x050b07);
const velvetTex = K.canvasTex(1024, 512, (g, w, h) => {
  const R = rng(4);
  for (let x = 0; x < w; x++) { const f = 0.5 + 0.5 * Math.sin(x / 38 + Math.sin(x / 97) * 2); const v = 30 + 26 * f; g.fillStyle = `rgb(${v * 0.35},${v * 0.75 + 6},${v * 0.5})`; g.fillRect(x, 0, 1, h); }
  for (let i = 0; i < 40000; i++) { g.fillStyle = `rgba(220,255,230,${R() * 0.05})`; g.fillRect(R() * w, R() * h, 1, 1); }
});
{
  const geo = new THREE.PlaneGeometry(14, 8, 160, 40);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.12 * Math.sin(x * 2.2 + Math.sin(y * 0.8)) + 0.05 * Math.sin(x * 6.3 + y)); }
  geo.computeVertexNormals();
  const cyc = new THREE.Mesh(geo, K.phys(0xffffff, { map: velvetTex, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0x7fd6a0), sheenRoughness: 0.35 }));
  cyc.position.set(0, 3.2, -3.2); cyc.receiveShadow = true; vel.add(cyc);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), K.phys(0x0d1a12, { roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2 }));
  fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; vel.add(fl);
}
vel.add(new THREE.HemisphereLight(0xfff2dc, 0x07120b, 0.35));
const vKey = new THREE.SpotLight(0xfff0dc, 10, 14, 0.42, 0.7, 1.4); vKey.position.set(1.6, 5.2, 2.4); vKey.target.position.set(0, 0.8, 0);
vKey.castShadow = true; vKey.shadow.mapSize.set(2048, 2048); vKey.shadow.bias = -0.0004; vel.add(vKey, vKey.target);
const vRim = new THREE.SpotLight(0xf2c14e, 28, 10, 0.5, 0.8, 1.5); vRim.position.set(-2.5, 2.6, -2.2); vRim.target.position.set(0, 0.9, 0); vel.add(vRim, vRim.target);
const vShaft = shaft(0xfff0d0, 0.05, 1.1, 5.2, 0.06); vShaft.position.set(1.6, 5.2, 2.4); vShaft.lookAt(0, 0.8, 0); vShaft.rotateX(-Math.PI / 2); vel.add(vShaft);
const velBokeh = bokehField(vel, { n: 46, colors: [0xf2c97a, 0xffe2a8, 0x9fe0b4, 0xffffff], center: [0, 2.2, -2.6], box: [8, 4.5, 0.6] });
const velDust = K.makeDust({ n: 110, color: 0xffeccc, size: 0.008, box: [3, 3, 2.5], center: [0.3, 1.6, 0.6], seed: 12 }); vel.add(velDust);
const pod = K.makePodium(0.7, 0.5); vel.add(pod); pod.children[0].material.color.setHex(0x8f8a80);
// hero sphere on a gold stand
const hero = new THREE.Group(); vel.add(hero);
const heroStone = tigerStone('gold', 1); heroStone.scale.setScalar(0.42); hero.add(heroStone);
function goldStand(parent, y) {
  const stand = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 16, 64), K.goldMat()); stand.rotation.x = Math.PI / 2; stand.position.y = y; parent.add(stand);
  for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.16, 8), K.goldMat()); leg.position.set(Math.cos(a) * 0.2, y - 0.08, Math.sin(a) * 0.2); parent.add(leg); }
}
goldStand(hero, -0.39); K.shadowAll(hero, true, false);
// torch (flashlight) that sweeps
const torch = new THREE.Group(); vel.add(torch);
{
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.42, 24), K.phys(0x1c1c1c, { metalness: 0.8, roughness: 0.3 })); body.rotation.x = Math.PI / 2; body.position.z = -0.21; torch.add(body);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.08, 24), K.goldMat()); head.rotation.x = Math.PI / 2; head.position.z = 0.0; torch.add(head);
  const lensT = new THREE.Mesh(new THREE.CircleGeometry(0.048, 24), K.basic(0xfff6e0)); lensT.position.z = 0.041; torch.add(lensT);
  const hal = glow(0xfff0d0, 0.4, 0.8); hal.position.z = 0.06; torch.add(hal);
}
const torchLight = new THREE.SpotLight(0xfff4e0, 0, 6, 0.35, 0.6, 1.2); vel.add(torchLight, torchLight.target);
const torchBeam = shaft(0xfff0d0, 0.04, 0.45, 1.6, 0.07); vel.add(torchBeam);
// loose beads + cabochon in the background
const loose = [];
{
  const R = rng(8);
  for (let i = 0; i < 9; i++) { const s = tigerStone('gold', 20 + i, sphGeo, 0.8); s.scale.setScalar(0.07 + R() * 0.03); const a = R() * 6.283, d = 0.95 + R() * 0.9; s.userData.p = new THREE.Vector3(Math.cos(a) * d, s.scale.x, Math.sin(a) * d - 0.2); s.rotation.set(R() * 3, R() * 3, R() * 3); vel.add(s); loose.push(s); }
}
// cat's-eye cabochon (oval dome; local Y = long axis, fibres wrap around it -> band runs along the long axis)
const cabGeo = new THREE.SphereGeometry(1, 96, 48, 0, Math.PI);
const cab = new THREE.Group(); vel.add(cab);
const cabStone = tigerStone('cat', 2, cabGeo, 2.6, [1, 0, 0]); cabStone.scale.set(0.17, 0.26, 0.13); cabStone.rotation.set(-Math.PI / 2, 0, Math.PI / 2); cab.add(cabStone);
{ const bezel = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 16, 96), K.goldMat()); bezel.scale.set(0.5, 0.34, 0.5); bezel.rotation.x = Math.PI / 2; bezel.scale.set(0.265, 0.18, 0.3); cab.add(bezel); }
K.shadowAll(cab, true, false);
// trio for s5: hawk's eye (blue), tiger (gold), heated (red)
const trio = ['blue', 'gold', 'gold'].map((k, i) => { const g = new THREE.Group(); const s = tigerStone(k, 3 + i); s.scale.setScalar(0.24); g.add(s); goldStand(g, -0.26); g.children.slice(1).forEach((c) => c.scale.multiplyScalar(0.8)); g.userData.stone = s; vel.add(g); return g; });
const redStone = tigerStone('red', 5); redStone.scale.setScalar(0.24); trio[2].add(redStone);
const burner = new THREE.Group(); vel.add(burner);
const flames = [];
{
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.22, 24), K.phys(0x8a8f96, { metalness: 0.9, roughness: 0.3 })); b.position.y = 0.11; burner.add(b);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 8, 32), K.goldMat()); ring.rotation.x = Math.PI / 2; ring.position.y = 0.22; burner.add(ring);
  const fl1 = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.22, 24, 1, true), K.basic(0x6fa8ff, { transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); fl1.position.y = 0.33; burner.add(fl1);
  const fl2 = glow(0xff9a3a, 0.4, 0.8); fl2.position.y = 0.4; burner.add(fl2); flames.push(fl1, fl2);
}
const fireLight = new THREE.PointLight(0xff8a3a, 0, 2, 1.5); vel.add(fireLight);
// bracelet for the finale
const brac = new THREE.Group(); vel.add(brac);
{
  const n = 19, Rr = 0.36, r = Math.PI * Rr / n * 0.96;
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.2832;
    let b;
    if (i === 0) { b = new THREE.Mesh(sphGeo, K.goldMat()); b.scale.setScalar(r * 0.72); }
    else { b = tigerStone('gold', 30 + i, sphGeo, 1.2); b.scale.setScalar(r); b.rotation.set(0, -a, 0); }
    b.position.set(Math.cos(a) * Rr, 0, Math.sin(a) * Rr); brac.add(b);
  }
  const cord = new THREE.Mesh(new THREE.TorusGeometry(Rr, r * 0.12, 8, 96), K.std(0x2a1a0a, { roughness: 0.8 })); cord.rotation.x = Math.PI / 2; brac.add(cord);
  K.shadowAll(brac, true, false);
}
const lblCat = K.labelSprite('МЫШЫКТЫН КӨЗҮ', { size: 0.085, color: '#F2C14E' });
const lblTiger = K.labelSprite('ЖОЛБОРС КӨЗҮ', { size: 0.1, color: '#F2C14E' }), lblHawk = K.labelSprite('ШУМКАР КӨЗҮ', { size: 0.1, color: '#b8d4f2' }), lblRed = K.labelSprite('КЫЗЫЛ', { size: 0.1, color: '#ff9a7a' });
vel.add(lblCat, lblTiger, lblHawk, lblRed);
const VEL_ALL = [pod, hero, torch, torchBeam, ...loose, cab, ...trio, burner, brac, lblCat, lblTiger, lblHawk, lblRed];
function velOnly(objs) { for (const o of VEL_ALL) o.visible = objs.includes(o); }

// ------------------------------------------------------------ B: inside the stone — fibres (s2, s3, s4)
const fib = new THREE.Scene();
fib.background = new THREE.Color(0x0a0705);
fib.environment = K.envTex; fib.environmentIntensity = 0.25;
fib.add(new THREE.HemisphereLight(0xfff0d8, 0x140c06, 0.6));
const fKey = new THREE.DirectionalLight(0xfff2dc, 1.6); fKey.position.set(2, 3, 3); fib.add(fKey);
const fibBg = glow(0xc88a2c, 16, 0.1); fibBg.position.set(0, 0, -8); fib.add(fibBg);
const fibBokeh = bokehField(fib, { n: 40, colors: [0xf2c97a, 0xffe2a8, 0xffffff], center: [0, 0, -4.5], box: [8, 9, 1.5], size: [0.2, 0.6], seed: 21 });
const fibDust = K.makeDust({ n: 140, color: 0xffe6b8, size: 0.007, box: [4, 5, 3], center: [0, 0, 0.5], seed: 5 }); fib.add(fibDust);
const fg = new THREE.Group(); fib.add(fg);      // everything that rotates together (fibres vertical in s3, horizontal in s2/s4)
const NFIB = 2200, SEG = 36;
const fibU = { uGain: { value: 1 }, uGrow: { value: 1 }, uMix: { value: 2 }, uPar: { value: 0 }, uBand: { value: 0 }, uBandT: { value: 0.5 }, uBlue: { value: new THREE.Color(0x3f6fb0) }, uGold: { value: new THREE.Color(0xe0a548) } };
{
  const pos = new Float32Array(NFIB * SEG * 2 * 3), aT = new Float32Array(NFIB * SEG * 2), aR = new Float32Array(NFIB * SEG * 2);
  const R = rng(77); let o = 0;
  for (let f = 0; f < NFIB; f++) {
    const x0 = (R() - 0.5) * 3.4, z0 = (R() - 0.5) * 1.8, ph = R() * 6.28, rr = R();
    const P = (t) => { const y = -1 + 2 * t; return [x0 + 0.05 * Math.sin(y * 4 + ph) + 0.18 * Math.sin(y * 1.3 + x0 * 0.8 + z0), y, z0 + 0.03 * Math.sin(y * 3 + ph * 2)]; };
    for (let s = 0; s < SEG; s++) for (const t of [s / SEG, (s + 1) / SEG]) { pos.set(P(t), o * 3); aT[o] = t; aR[o] = rr; o++; }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aT', new THREE.BufferAttribute(aT, 1)); geo.setAttribute('aR', new THREE.BufferAttribute(aR, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: fibU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `attribute float aT; attribute float aR; varying float vT; varying float vR; varying float vX; varying float vD;
      void main(){ vT = aT; vR = aR; vX = (position.x + 1.7) / 3.4; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uGrow, uMix, uPar, uBand, uBandT, uGain; uniform vec3 uBlue, uGold; varying float vT; varying float vR; varying float vX; varying float vD;
      void main(){ if (vT > uGrow) discard;
        float g = 1.0 - smoothstep(uMix - 0.12, uMix + 0.12, vX + vR * 0.08);
        vec3 c = mix(uBlue, uGold, g) * (0.05 + 0.07 * vR);
        if (fract(vR * 37.0) < 0.04) c += uPar * vec3(0.8, 0.6, 0.3);
        c *= 1.0 + uBand * 8.0 * exp(-pow((vT - uBandT) / 0.05, 2.0));
        float tip = smoothstep(uGrow, uGrow - 0.03, vT);
        gl_FragColor = vec4(c * uGain * tip * smoothstep(0.4, 1.2, vD), 1.0); }`,
  });
  fg.add(new THREE.LineSegments(geo, mat));
}
// host rock walls (s3) and quartz filling
const rockTex = K.canvasTex(512, 256, (g, w, h) => { const R = rng(6); g.fillStyle = '#2b2622'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { const c = 30 + R() * 50; g.fillStyle = `rgba(${c + 20},${c + 8},${c},${0.5})`; g.fillRect(R() * w, R() * h, 2 + R() * 4, 1 + R() * 3); } for (let y = 0; y < h; y += 6 + R() * 10) { g.fillStyle = `rgba(120,60,40,${R() * 0.25})`; g.fillRect(0, y, w, 2); } });
const slabs = [1, -1].map((s) => { const m = new THREE.Mesh(new K.RoundedBoxGeometry(3.8, 0.6, 2.2, 3, 0.05), K.std(0xffffff, { map: rockTex, bumpMap: rockTex, bumpScale: 3, roughness: 0.9 })); m.userData.s = s; fg.add(m); return m; });
const quartz = new THREE.Group(); fg.add(quartz);
{
  const qb = new THREE.BoxGeometry(3.5, 2, 1.9);
  quartz.add(new THREE.Mesh(qb, K.phys(0xf4f8ff, { transparent: true, opacity: 0.04, roughness: 0.08, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide })));
  quartz.add(new THREE.LineSegments(new THREE.EdgesGeometry(qb), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })));
}
const sparks = [];
{ const R = rng(31); for (let i = 0; i < 26; i++) { const s = glow(0xffffff, 0.06 + R() * 0.06, 0); s.userData = { p: new THREE.Vector3((R() - 0.5) * 3.3, (R() - 0.5) * 1.9, (R() - 0.5) * 1.8), t: R() }; quartz.add(s); sparks.push(s); } }
// iron particles drifting into the vein
const NI = 220, iron = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.018, 1), K.basic(0xd2602a), NI); fib.add(iron);
const ironD = [...Array(NI)].map((_, i) => { const R = rng(900 + i); return { a: R() * 6.28, r: 2 + R() * 2, y: (R() - 0.5) * 2, z: (R() - 0.5) * 1.6, d: R() * 0.6 }; });
// light rays (s4): incoming + reflected
const rays = [];
{
  const mk = (c) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 10), K.basic(c, { transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); m.geometry.translate(0, 0.5, 0); fib.add(m); return m; };
  for (let i = 0; i < 6; i++) rays.push({ inn: mk(0xfff6e0), out: mk(0xffd27a), x: -0.9 + i * 0.36 });
}
const lblFib = K.labelSprite('ЖИПЧЕЛЕР', { size: 0.12, color: '#F2C14E' }), lblPar = K.labelSprite('ЖАРЫШ', { size: 0.1 });
const lblCrack = K.labelSprite('ЖАРАКА', { size: 0.17 }), lblQ = K.labelSprite('КВАРЦ', { size: 0.17, color: '#e8f2ff' }), lblBlue = K.labelSprite('КӨК МИНЕРАЛ', { size: 0.17, color: '#8fb6ea' }), lblFe = K.labelSprite('ТЕМИР', { size: 0.17, color: '#ff9a6a' });
const lblBand = K.labelSprite('ЖАРЫК ТИЛКЕ', { size: 0.17, color: '#F2C14E' });
fib.add(lblFib, lblPar, lblCrack, lblQ, lblBlue, lblFe, lblBand);

// ------------------------------------------------------------ C: globe (s6)
const geoS = new THREE.Scene();
geoS.background = new THREE.Color(0x040805);
geoS.environment = K.envTex; geoS.environmentIntensity = 0.4;
geoS.add(new THREE.HemisphereLight(0xfff2dc, 0x081008, 0.5));
const gKey = new THREE.DirectionalLight(0xfff0d8, 2.2); gKey.position.set(-2, 2, 3); geoS.add(gKey);
const geoBokeh = bokehField(geoS, { n: 30, colors: [0xf2c97a, 0x9fe0b4, 0xffffff], center: [0, 0, -4], box: [7, 9, 1], size: [0.2, 0.5], seed: 41 });
const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: 1500 }, (_, i) => { const R = rng(5000 + i); return (R() - 0.5) * 30; }), 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 0.03, transparent: true, opacity: 0.6 }));
stars.position.z = -10; geoS.add(stars);
const AFR = [[-17, 21], [-16, 12], [-12, 7], [-8, 4.5], [-3, 5], [5, 4], [9, 4], [9.5, 1], [12, -5], [13, -12], [12, -18], [15, -27], [18, -34.5], [20, -34.8], [26, -34], [32, -29], [35, -24], [35.5, -20], [40, -15], [40, -11], [39, -5], [42, -1], [48, 5], [51, 11.5], [44, 11], [43, 12.5], [39, 16], [37, 20], [35, 24], [33, 28], [32, 31], [25, 32], [20, 31], [15, 32.5], [11, 33.5], [10, 37], [3, 37], [-2, 35.5], [-6, 35.8], [-10, 30], [-13, 27]];
const EUR = [[-9, 43], [-9, 37], [-6, 36.5], [0, 39], [3, 42.5], [8, 44], [12, 44], [16, 38], [18, 40], [13, 45.5], [20, 42], [24, 38], [27, 41], [30, 45], [38, 47], [40, 55], [30, 60], [22, 60], [18, 56], [10, 54], [5, 52], [-2, 48], [-5, 48]];
const ARB = [[35, 29], [39, 21], [43, 13], [52, 16], [57, 21], [56, 26], [51, 26], [48, 30], [43, 32], [36, 33]];
const globeTex = K.canvasTex(2048, 1024, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0e2a1c'); gr.addColorStop(0.5, '#16402a'); gr.addColorStop(1, '#0e2a1c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const R = rng(3); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(160,220,190,${R() * 0.05})`; g.fillRect(R() * w, R() * h, 2, 2); }
  g.strokeStyle = 'rgba(201,164,92,0.25)'; g.lineWidth = 2;
  for (let lon = -180; lon <= 180; lon += 15) { const x = (lon + 180) / 360 * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let lat = -75; lat <= 75; lat += 15) { const y = (90 - lat) / 180 * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  const poly = (pts, fill, stroke) => { g.beginPath(); pts.forEach(([lo, la], i) => { const x = (lo + 180) / 360 * w, y = (90 - la) / 180 * h; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = stroke; g.lineWidth = 4; g.stroke(); };
  poly(EUR, 'rgba(239,233,223,0.25)', 'rgba(239,233,223,0.5)'); poly(ARB, 'rgba(239,233,223,0.25)', 'rgba(239,233,223,0.5)');
  poly(AFR, '#c9a45c', '#f2d38a');
  g.beginPath(); g.ellipse((47 + 180) / 360 * w, (90 + 19) / 180 * h, 10, 30, 0.3, 0, 6.28); g.fillStyle = '#c9a45c'; g.fill();
  // South Africa highlight
  poly([[17, -29], [20, -25], [25, -22], [31, -22.5], [32.5, -26.8], [30, -31], [26, -34], [20, -34.8], [18, -33]], '#f6dfa0', '#ffffff');
});
const globe = new THREE.Group(); geoS.add(globe);
const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), K.phys(0xffffff, { map: globeTex, roughness: 0.45, clearcoat: 0.6 })); globe.add(earth);
const atm = glow(0x9fe0b4, 2.9, 0.18); geoS.add(atm);
const llPos = (lon, lat, r = 1) => { const ph = (lon + 180) * Math.PI / 180, la = lat * Math.PI / 180; return new THREE.Vector3(-Math.cos(ph) * Math.cos(la) * r, Math.sin(la) * r, Math.sin(ph) * Math.cos(la) * r); };
const pin = new THREE.Group(); globe.add(pin);
{
  const p = llPos(23, -28.5);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.04, 24, 16), K.phys(0xd8453a, { roughness: 0.3, clearcoat: 1 })); head.position.y = 0.16; pin.add(head);
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.002, 0.16, 8), K.goldMat()); needle.position.y = 0.08; pin.add(needle);
  pin.position.copy(p); pin.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize());
}
const pulse = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.06, 48), K.basic(0xffe6a0, { transparent: true, side: THREE.DoubleSide, depthWrite: false })); globe.add(pulse);
{ const p = llPos(23, -28.5, 1.002); pulse.position.copy(p); pulse.lookAt(p.clone().multiplyScalar(2)); }
const lblAfr = K.labelSprite('ТҮШТҮК АФРИКА', { size: 0.13, color: '#F2C14E' }); geoS.add(lblAfr);

// ------------------------------------------------------------ D: jeweller's desk (s7)
const jew = new THREE.Scene();
jew.environment = K.envTex; jew.environmentIntensity = 0.45;
jew.background = new THREE.Color(0x0a0f0c);
jew.add(new THREE.HemisphereLight(0xfff4e8, 0x0c140f, 0.3));
const jKey = new THREE.SpotLight(0xfff2e0, 16, 8, 0.45, 0.7, 1.3); jKey.position.set(0.8, 2.6, 1.2); jKey.target.position.set(0, 0, 0); jKey.castShadow = true; jKey.shadow.mapSize.set(2048, 2048); jew.add(jKey, jKey.target);
const jBokeh = bokehField(jew, { n: 36, colors: [0xf2c97a, 0xffe2a8, 0xffffff], center: [0, 1.2, -3], box: [6, 2.5, 0.6], size: [0.18, 0.5], seed: 19 });
{
  const leather = K.canvasTex(512, 512, (g, w, h) => { const R = rng(7); g.fillStyle = '#1d3a2a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 20000; i++) { g.fillStyle = `rgba(0,0,0,${R() * 0.12})`; g.fillRect(R() * w, R() * h, 2, 2); } g.strokeStyle = 'rgba(201,164,92,0.7)'; g.setLineDash([10, 8]); g.lineWidth = 3; g.strokeRect(24, 24, w - 48, h - 48); }, 1);
  const mat = new THREE.Mesh(new K.RoundedBoxGeometry(2.2, 0.02, 1.4, 3, 0.01), K.phys(0xffffff, { map: leather, roughness: 0.6, sheen: 0.4 })); mat.position.y = 0.01; mat.receiveShadow = true; jew.add(mat);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(5, 0.1, 3), K.std(0x3a2414, { roughness: 0.5 })); desk.position.y = -0.05; desk.receiveShadow = true; jew.add(desk);
  const tw = new THREE.Group(); for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.006, 0.02), K.phys(0xdfe3e6, { metalness: 1, roughness: 0.2 })); arm.position.z = s * 0.012; arm.rotation.y = s * 0.03; tw.add(arm); } tw.position.set(0.55, 0.03, 0.4); tw.rotation.y = 0.5; jew.add(tw);
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 48), K.phys(0x16211a, { roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0x3a6a4a) })); tray.position.set(-0.7, 0.035, -0.35); jew.add(tray);
  const R = rng(3);
  for (let i = 0; i < 12; i++) { const b = tigerStone('gold', 50 + i, sphGeo, 0.8); b.scale.setScalar(0.028); const a = R() * 6.28, d = Math.sqrt(R()) * 0.17; b.position.set(-0.7 + Math.cos(a) * d, 0.078, -0.35 + Math.sin(a) * d); b.rotation.set(R() * 3, R() * 3, 0); jew.add(b); }
}
const realS = tigerStone('gold', 7); realS.scale.setScalar(0.22); realS.position.set(-0.32, 0.24, 0.1); jew.add(realS);
const fakeS = tigerStone('fake', 8, sphGeo, 1.6); fakeS.scale.setScalar(0.22); fakeS.position.set(0.34, 0.24, 0.1); jew.add(fakeS);
const honeyTex = K.canvasTex(512, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h); const r = 16, dx = r * Math.sqrt(3);
  for (let y = -r, row = 0; y < h + r; y += r * 1.5, row++) for (let x = -dx + (row % 2) * dx / 2; x < w + dx; x += dx) {
    g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g.lineTo(x + Math.cos(a) * (r - 1.5), y + Math.sin(a) * (r - 1.5)); } g.closePath();
    g.fillStyle = 'rgba(255,200,90,0.28)'; g.fill(); g.strokeStyle = 'rgba(70,30,0,0.85)'; g.lineWidth = 2.5; g.stroke();
  }
  const v = g.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w / 2); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.6)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
});
const loupe = new THREE.Group(); jew.add(loupe);
const honey = new THREE.Mesh(new THREE.CircleGeometry(0.158, 64), new THREE.MeshBasicMaterial({ map: honeyTex, transparent: true, opacity: 0, depthWrite: false }));
{
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 16, 80), K.goldMat()); loupe.add(ring);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.012, 64), K.phys(0xeaf4ff, { roughness: 0, transparent: true, opacity: 0.12, clearcoat: 1, depthWrite: false })); lens.rotation.x = Math.PI / 2; loupe.add(lens);
  honey.position.z = 0.008; loupe.add(honey);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.36, 24), K.phys(0x16211a, { roughness: 0.3, clearcoat: 1 })); handle.position.set(0.25, -0.25, 0); handle.rotation.z = Math.PI / 4; loupe.add(handle);
  const coll = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 24), K.goldMat()); coll.position.set(0.135, -0.135, 0); coll.rotation.z = Math.PI / 4; loupe.add(coll);
  K.shadowAll(loupe, true, false);
}
const lblReal = K.labelSprite('ЧЫНЫГЫ', { size: 0.12, color: '#F2C14E' }), lblGlass = K.labelSprite('АЙНЕК', { size: 0.12 });
const okReal = K.iconSprite(K.ICON.check, 0.12), xGlass = K.iconSprite(K.ICON.cross, 0.12);
jew.add(lblReal, lblGlass, okReal, xGlass);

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
const ambient = (t) => { velBokeh(t); velDust.userData.update(t, 1); vShaft.material.opacity = 0.06 * (0.85 + 0.15 * Math.sin(t * 0.7)); };
function placeLoose(t) { loose.forEach((s) => { s.position.copy(s.userData.p); s.rotation.y += 0; }); }

function s1(t, zoom = 0) {
  velOnly([pod, hero, torch, torchBeam, ...loose]);
  const tt = mark('turn', 1, 1.5), tb = mark('band1', 1, 3.5);
  hero.position.set(0, 0.5 + 0.55, 0);
  const spin = t * 0.35 + 1.4 * smooth((t - tt) / 1.2) + 0.9 * smooth((t - tb) / 1.5);
  heroStone.rotation.set(0.15, spin, 0);
  // torch sweeps in an arc in front, the band follows it
  const a = lerp(-0.9, 0.9, smooth((t - 0.3) / (T.s2 - 0.3))) + 0.12 * Math.sin(t * 1.4);
  torch.position.set(Math.sin(a) * 1.2, 1.25 + 0.12 * Math.sin(t * 0.9), Math.cos(a) * 1.2 + 0.1);
  torch.lookAt(0, 1.05, 0);
  CH.uLP.value.copy(torch.position);
  torchLight.intensity = 5; torchLight.position.copy(torch.position); torchLight.target.position.set(0, 1.05, 0);
  torchBeam.position.copy(torch.position); torchBeam.lookAt(0, 1.05, 0); torchBeam.rotateX(-Math.PI / 2);
  placeLoose(t); ambient(t);
  const k = easeInOut(t / T.s2);
  const r = lerp(3.0, 2.4, k) - zoom * 2.0;
  K.orbit(lerp(0.35, -0.1, k), r, lerp(1.3, 1.12, k) - zoom * 0.05, 0, 1.05, 0, 40);
  K.draw(vel, { strength: 0.45, threshold: 0.78, radius: 0.6, dof: { focus: r, aperture: 0.004, maxblur: 0.01 }, film: { ...FILM, lift: zoom * 14 } });
}

function fibCommon(t) { fibBokeh(t); fibDust.userData.update(t, 1); }
function s2(t) {
  const tz = T.s2 + 0.9;
  if (t < tz) return s1(t, easeIn((t - T.s2) / 0.9));
  const tf = mark('fibers', 2, 1), tp = mark('parallel', 2, 5.5);
  fg.rotation.set(0, 0, Math.PI / 2); fg.position.set(0, 0, 0);
  slabs.forEach((s) => (s.visible = false)); quartz.visible = false; iron.visible = false; rays.forEach((r) => (r.inn.visible = r.out.visible = false));
  fibU.uGain.value = 1; fibU.uGrow.value = 1; fibU.uMix.value = 2; fibU.uBand.value = 0.35 + 0.25 * Math.sin(t * 1.3); fibU.uBandT.value = 0.5 + 0.25 * Math.sin(t * 0.6);
  fibU.uPar.value = 1.5 * smooth((t - tp) / 0.5);
  lblFib.position.set(0, 0.6, 0.9); K.popSprite(lblFib, t, tf, T.s3);
  lblPar.position.set(0, 0.32, 0.9); K.popSprite(lblPar, t, tp, T.s3);
  [lblCrack, lblQ, lblBlue, lblFe, lblBand].forEach((l) => (l.visible = false));
  fibCommon(t);
  const kin = smooth((t - tz) / 0.5), k = smooth((t - tz) / (T.s3 - tz));
  K.look(lerp(0.8, -0.5, k), lerp(0.5, 0.2, k), lerp(1.6, 2.6, k), 0, 0, 0, 46);
  K.draw(fib, { strength: 0.6, threshold: 0.5, radius: 0.7, dof: { focus: lerp(1.7, 2.6, k), aperture: 0.006, maxblur: 0.012 }, film: { ...FILM, vig: 0.8, lift: 14 * (1 - kin) } });
}

function s3(t) {
  const tc = mark('cracks', 3, 1.5), tq = mark('quartz', 3, 2.3), tb = mark('blue', 3, 3.5), ti = mark('iron', 3, 6.4), tg = mark('gold', 3, 8.4);
  fg.rotation.set(0, 0.3 * Math.sin(t * 0.2), 0); fg.position.set(0, 0, 0);
  const gap = lerp(0.0, 1.0, easeInOut((t - tc + 0.3) / 1.4));
  slabs.forEach((s) => { s.visible = true; s.position.y = s.userData.s * (0.3 + gap); });
  quartz.visible = t > tq; const qk = easeOut((t - tq) / 1.2); quartz.scale.set(1, Math.max(0.001, qk * gap), 1);
  sparks.forEach((s) => { s.position.copy(s.userData.p); const ph = ((t * 0.5 + s.userData.t) % 1); s.material.opacity = qk * Math.max(0, Math.sin(ph * Math.PI)) * 0.9; });
  fibU.uGain.value = 3.0; fibU.uGrow.value = smooth((t - tb + 0.2) / 2.2);
  fibU.uMix.value = lerp(-0.2, 1.3, smooth((t - tg + 0.3) / 2.0));
  fibU.uPar.value = 0; fibU.uBand.value = 0.4 * smooth((t - tg - 1) / 1);
  fg.scale.set(1, Math.max(0.001, gap), 1);
  // iron flows in from the sides, then fades as the colour turns gold
  iron.visible = t > ti - 0.2;
  const ik = smooth((t - ti) / 1.6), ifade = 1 - smooth((t - tg - 0.8) / 1.2);
  for (let i = 0; i < NI; i++) { const d = ironD[i]; const r = lerp(d.r, 0.2 + d.d, ik); M4.compose(V.set(Math.cos(d.a) * r, d.y * gap * 0.9, d.z + Math.sin(d.a) * 0.2), Q.identity(), S.setScalar(ifade * smooth((t - ti + 0.2) / 0.3))); iron.setMatrixAt(i, M4); }
  iron.instanceMatrix.needsUpdate = true;
  rays.forEach((r) => (r.inn.visible = r.out.visible = false));
  lblFib.visible = lblPar.visible = lblBand.visible = false;
  lblCrack.position.set(0, 1.0, 1.25); K.popSprite(lblCrack, t, tc, tq - 0.1);
  lblQ.position.set(-0.2, 1.0, 1.25); K.popSprite(lblQ, t, tq, tb - 0.1);
  lblBlue.position.set(0.1, 0.8, 1.25); K.popSprite(lblBlue, t, tb, ti - 0.2);
  lblFe.position.set(0.3, 0.72, 1.25); K.popSprite(lblFe, t, ti, T.s4);
  fibCommon(t);
  const k = smooth((t - T.s3) / (T.s4 - T.s3));
  K.look(lerp(-1.6, 1.4, k), lerp(0.6, 0.3, k), lerp(4.6, 4.2, k), 0, 0, 0, 44);
  K.draw(fib, { strength: 0.6, threshold: 0.5, radius: 0.7, dof: { focus: 4.6, aperture: 0.004, maxblur: 0.01 }, film: { ...FILM, vig: 0.75 } });
}

function s4(t) {
  const tr = mark('reflect', 4, 1.5), tbd = mark('band', 4, 2.4), tcat = mark('cat', 4, 5.0), tcut = tcat - 0.9;
  if (t >= tcut) return s4cat(t, tcut, tcat);
  fg.rotation.set(0, 0, Math.PI / 2); fg.scale.set(1, 1, 1);
  slabs.forEach((s) => (s.visible = false)); quartz.visible = false; iron.visible = false;
  fibU.uGain.value = 1; fibU.uGrow.value = 1; fibU.uMix.value = 2; fibU.uPar.value = 0;
  fibU.uBand.value = 1.4 * smooth((t - tbd + 0.3) / 0.6); fibU.uBandT.value = 0.5;
  // rays: come down from upper left, bounce off the fibres, all leave toward the camera in one line
  rays.forEach((r, i) => {
    const k1 = easeOut((t - tr - i * 0.08) / 0.5), k2 = easeOut((t - tr - 0.45 - i * 0.08) / 0.5);
    r.inn.visible = k1 > 0.01; r.out.visible = k2 > 0.01;
    const hit = new THREE.Vector3(0, r.x * 0.35, 0.95);
    r.inn.position.set(-1.6, r.x * 0.35 + 1.6, 1.6); r.inn.lookAt(hit); r.inn.rotateX(Math.PI / 2); r.inn.scale.set(1, r.inn.position.distanceTo(hit) * k1, 1);
    r.out.position.copy(hit); r.out.lookAt(0.6, 0.0, 3.2); r.out.rotateX(Math.PI / 2); r.out.scale.set(1, 1.8 * k2, 1);
  });
  lblFib.visible = lblPar.visible = lblCrack.visible = lblQ.visible = lblBlue.visible = lblFe.visible = false;
  lblBand.position.set(0, 0.5, 1.2); K.popSprite(lblBand, t, tbd + 0.3);
  fibCommon(t);
  const k = smooth((t - T.s4) / (tcut - T.s4));
  K.look(lerp(0.6, 0.2, k), lerp(0.3, 0.1, k), lerp(3.4, 3.0, k), 0, 0.05, 0, 46);
  K.draw(fib, { strength: 0.6, threshold: 0.5, radius: 0.7, dof: { focus: 2.4, aperture: 0.004, maxblur: 0.01 }, film: { ...FILM, vig: 0.8 } });
}
function s4cat(t, tcut, tcat) {
  velOnly([pod, cab, lblCat, ...loose]);
  cab.position.set(0, 0.5 + 0.005, 0); cab.rotation.y = 0.25 * Math.sin(t * 0.8);
  // light moves left-right above: the eye "looks around"
  CH.uLP.value.set(0.6 * Math.sin((t - tcut) * 1.6), 2.4, -0.45);
  lblCat.position.set(0, 0.84, 0); K.popSprite(lblCat, t, tcat);
  placeLoose(t); ambient(t);
  const kin = smooth((t - tcut) / 0.4), k = smooth((t - tcut) / (T.s5 - tcut));
  K.look(0, lerp(1.35, 1.2, k), lerp(1.4, 1.2, k), 0, 0.58, 0, 40);
  K.draw(vel, { strength: 0.5, threshold: 0.75, radius: 0.6, dof: { focus: 1.2, aperture: 0.005, maxblur: 0.012 }, film: { ...FILM, lift: 10 * (1 - kin) } });
}

function s5(t) {
  velOnly([pod, ...trio, burner, lblTiger, lblHawk, lblRed]);
  const th = mark('hawk', 5, 3.5), tht = mark('heat', 5, 7.0), tred = mark('red', 5, 8.0);
  const kh = easeOut((t - th + 0.5) / 0.8), kb = smooth((t - tht) / 0.5), kr = smooth((t - tred) / 1.6);
  // gold in the middle; blue slides in from the left; the right one sits over a burner and turns red
  trio[1].position.set(0, 0.5 + 0.34, 0);
  trio[0].position.set(lerp(-2.0, -0.6, kh), 0.5 + 0.34, 0.1); trio[0].visible = kh > 0.01;
  trio[2].position.set(lerp(2.0, 0.6, smooth((t - tht + 0.6) / 0.8)), 0.5 + 0.34, 0.1); trio[2].visible = t > tht - 0.6;
  trio.forEach((g, i) => (g.userData.stone.rotation.y = t * 0.4 + i));
  redStone.rotation.y = trio[2].userData.stone.rotation.y;
  const gs = trio[2].userData.stone; gs.visible = kr < 0.99; redStone.visible = kr > 0.01;
  gs.userData.base.material.transparent = true; gs.userData.base.material.opacity = 1 - kr; gs.userData.over.material.uniforms.uK.value = 1 - kr;
  redStone.userData.base.material.transparent = true; redStone.userData.base.material.opacity = kr; redStone.userData.over.material.uniforms.uK.value = kr;
  burner.visible = kb > 0.01; burner.position.set(trio[2].position.x, 0.5, 0.1 + 0.3); burner.scale.setScalar(kb);
  flames[0].scale.set(1, 0.8 + 0.25 * Math.sin(t * 23), 1); flames[1].material.opacity = 0.8 * (0.8 + 0.2 * Math.sin(t * 31));
  fireLight.position.set(burner.position.x, 0.85, burner.position.z); fireLight.intensity = 3 * kb * (0.85 + 0.15 * Math.sin(t * 19));
  CH.uLP.value.set(0.4, 2.0, 2.5);
  lblTiger.position.set(0, 1.3, 0); K.popSprite(lblTiger, t, T.s5 + 0.3, th - 0.2);
  lblHawk.position.set(-0.6, 1.3, 0.1); K.popSprite(lblHawk, t, th, tht - 0.2);
  lblRed.position.set(0.6, 1.3, 0.1); K.popSprite(lblRed, t, tred + 0.3);
  ambient(t);
  const k = smooth((t - T.s5) / (T.s6 - T.s5));
  const tx = lerp(lerp(0, -0.6, smooth((t - th + 0.4) / 0.9)), 0.6, smooth((t - tht + 0.4) / 0.9));
  const r = lerp(2.4, 2.1, k);
  K.look(tx + 0.25 * Math.sin(t * 0.3), 1.25, r, tx, 0.95, 0, 40);
  K.draw(vel, { strength: 0.45, threshold: 0.78, radius: 0.6, dof: { focus: r, aperture: 0.004, maxblur: 0.01 }, film: FILM });
}

function s6(t) {
  const ta = mark('africa', 6, 1.6);
  // spin from Asia side to Africa (lon ~20 facing the camera)
  const lon = lerp(110, 22, easeInOut((t - T.s6) / 1.8));
  globe.rotation.set(0.12, Math.PI / 2 - (lon + 180) * Math.PI / 180, 0);
  const pk = easeBack((t - ta) / 0.5);
  pin.scale.setScalar(Math.max(0.001, pk));
  const pp = ((t - ta) * 0.8) % 1; pulse.visible = t > ta; pulse.scale.setScalar(1 + pp * 5); pulse.material.opacity = 0.9 * (1 - pp);
  lblAfr.position.set(0, 0.45, 1.2); K.popSprite(lblAfr, t, ta + 0.2);
  geoBokeh(t); stars.rotation.y = t * 0.01;
  atm.position.set(0, 0, -0.2);
  const k = smooth((t - T.s6) / (T.s7 - T.s6)), kz = easeInOut((t - ta + 0.3) / 1.4);
  K.look(0, lerp(0.15, -0.2, kz), lerp(4.4, 3.5, kz), 0, lerp(0, -0.25, kz), 0, 40);
  K.draw(geoS, { strength: 0.5, threshold: 0.7, radius: 0.6, film: FILM });
}

function s7(t) {
  const tr = mark('real', 7, 0.0), tw = mark('wavy', 7, 1.4), tf = mark('fake', 7, 4.9), tl = mark('loupe', 7, 6.0), th = mark('honey', 7, 7.4);
  realS.rotation.y = t * 0.3; fakeS.rotation.y = -t * 0.3;
  CH.uLP.value.set(0.9 + 0.4 * Math.sin(t * 0.8), 2.4, 1.6);
  const mv = easeInOut((t - tf + 0.2) / 0.9);
  const fx = lerp(-0.32, 0.34, mv);
  loupe.position.set(fx + 0.04, 0.3 + 0.015 * Math.sin(t * 1.3), 0.5); loupe.rotation.set(-0.25, 0.15, 0.08 * Math.sin(t * 0.7)); loupe.scale.setScalar(lerp(0.85, 1.0, smooth((t - tl) / 0.6)));
  honey.material.opacity = 0.95 * smooth((t - th + 0.3) / 0.6);
  lblReal.position.set(-0.32, 0.62, 0.1); K.popSprite(lblReal, t, tr + 0.3);
  okReal.position.set(-0.32, 0.78, 0.1); K.popSprite(okReal, t, tw + 0.3);
  lblGlass.position.set(0.34, 0.62, 0.1); K.popSprite(lblGlass, t, tf);
  xGlass.position.set(0.34, 0.78, 0.1); K.popSprite(xGlass, t, th + 0.4);
  jBokeh(t);
  const k = smooth((t - T.s7) / (T.s8 - T.s7)), kl = smooth((t - tl) / 1.0);
  const cam = [fx + lerp(0.2, 0.08, k), lerp(0.85, 0.62, kl), lerp(1.75, 1.25, kl)];
  K.look(...cam, fx, lerp(0.42, 0.34, kl), 0.1, 40);
  K.draw(jew, { strength: 0.35, threshold: 0.8, radius: 0.6, dof: { focus: Math.hypot(cam[0] - fx, cam[1] - 0.3, cam[2] - 0.1), aperture: 0.007, maxblur: 0.012 }, film: FILM });
}

function s8(t) {
  velOnly([pod, brac, ...loose]);
  brac.position.set(0, 0.5 + 0.06, 0); brac.rotation.set(0.0, t * 0.35, 0);
  CH.uLP.value.set(1.4 * Math.sin(t * 0.9), 2.4, 1.8);
  placeLoose(t); ambient(t);
  const k = smooth((t - T.s8) / 3.0);
  const r = lerp(1.6, 1.9, k);
  K.orbit(lerp(-0.3, 0.3, k), r, lerp(1.15, 1.3, k), 0, 0.56, 0, 40);
  K.draw(vel, { strength: 0.45, threshold: 0.78, radius: 0.6, dof: { focus: r, aperture: 0.005, maxblur: 0.012 }, film: FILM });
}

window.renderAt = renderAt;
window.READY = true;
