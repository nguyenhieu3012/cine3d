// cine3d pack: PHÒNG MÔ PHỎNG / THE SIM CUBE — Real-Time 3D Glass Diorama Studio Stage.
// Combines tight-framed 2K isometric dark-luxury diorama plates (loaded synchronously via core/media.js)
// with custom GLSL shaders (obsidian void feathering, localized seabed seismic tremor, water caustics shimmer)
// and live HDR Three.js 3D volumetric physics FX (UnrealBloomPass-ready) pixel-locked to diorama landmarks.
import * as THREE from 'three';
import { getMedia } from '../../core/media.js';
import { clamp, lerp, smooth, easeOut, easeInOut } from '../../core/util.js';
import { buildSimCubeRig } from './cube_rig.js';
import { SIM_MODULES } from './sims_lib.js';

// Smooth keyframe interpolation for declarative 100% code-driven 3D scenes
// keyframes: [{ t, yaw, pitch, zoom, xOff, yOff, explode, dust, sunHeat, load, ... }]
function evalKeyframes(kfs, t) {
  if (!kfs || !kfs.length) return {};
  if (t <= kfs[0].t) return { ...kfs[0] };
  if (t >= kfs[kfs.length - 1].t) return { ...kfs[kfs.length - 1] };
  let a = kfs[0], b = kfs[kfs.length - 1];
  for (let i = 0; i < kfs.length - 1; i++) {
    if (t >= kfs[i].t && t <= kfs[i + 1].t) { a = kfs[i]; b = kfs[i + 1]; break; }
  }
  const u = easeInOut(clamp((t - a.t) / Math.max(0.001, b.t - a.t)));
  const out = {};
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if (k === 't') continue;
    const va = a[k], vb = b[k];
    if (typeof va === 'number' && typeof vb === 'number') out[k] = lerp(va, vb, u);
    else if (typeof va === 'number') out[k] = va;
    else if (typeof vb === 'number') out[k] = vb;
    else out[k] = vb ?? va;
  }
  return out;
}

const PLANE_W = 3.32;
const PLANE_H = PLANE_W * (1200 / 896); // 4.4464 world units (~1042 x 1396 px at dist=10, f=58.9mm)

const DIORAMA_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DIORAMA_FRAG = `
  uniform sampler2D uMap;
  uniform float uAlpha;
  uniform float uTime;
  uniform float uQuake;
  uniform float uShimmer;
  uniform float uPulse;
  uniform vec2 uPulseCenter;
  uniform vec3 uPulseColor;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void main() {
    vec2 uv = vUv;

    // Localized seabed seismic tremor: affects ONLY bottom tectonic crust (vUv.y < 0.44),
    // leaving surface ship & upper ocean eerily calm!
    if (uQuake > 0.001) {
      float mask = smoothstep(0.47, 0.25, uv.y);
      float sx = sin(uTime * 54.0 + uv.y * 32.0) * 0.0075 + sin(uTime * 89.0) * 0.004;
      float sy = cos(uTime * 61.0 + uv.x * 24.0) * 0.0055;
      uv += vec2(sx, sy) * uQuake * mask;
    }

    vec3 col = texture2D(uMap, clamp(uv, 0.001, 0.999)).rgb;

    // Subtle animated ocean caustics shimmer in cyan-blue translucent water areas
    if (uShimmer > 0.001) {
      float blueRatio = clamp((col.b - col.r) * 2.2, 0.0, 1.0);
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float waterMask = blueRatio * smoothstep(0.06, 0.26, luma);
      float c1 = sin(uv.x * 36.0 + uTime * 2.6 + sin(uv.y * 22.0 - uTime * 1.9));
      float c2 = cos(uv.x * 24.0 - uTime * 2.1 + uv.y * 30.0);
      float caust = pow(max(0.0, (c1 * c2) * 0.5 + 0.5), 4.0);
      col += vec3(0.06, 0.20, 0.28) * caust * waterMask * uShimmer;
    }

    // Subtle localized energy illumination on landmark (e.g. fault flash, sensor lock, beacon glow)
    if (uPulse > 0.001) {
      float d = length((uv - uPulseCenter) * vec2(1.0, 1.34));
      float glow = exp(-d * d * 28.0) * uPulse;
      col += uPulseColor * glow;
    }

    // Seamless edge alpha feathering into the obsidian studio void (#020813)
    float fx = smoothstep(0.0, 0.075, vUv.x) * smoothstep(1.0, 0.925, vUv.x);
    float fy = smoothstep(0.0, 0.065, vUv.y) * smoothstep(1.0, 0.935, vUv.y);
    // Also gently soften very dark void pixels near border so transitions never reveal a card box
    float borderDark = smoothstep(0.015, 0.085, dot(col, vec3(0.3, 0.4, 0.3)));
    float edgeMask = mix(borderDark, 1.0, smoothstep(0.04, 0.16, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y))));
    float alpha = uAlpha * fx * fy * edgeMask;

    gl_FragColor = vec4(col, alpha);
  }
`;

// Helper: convert normalized plate coordinates (u: 0..1 left->right, v: 0..1 top->bottom) to local 3D plane space
function uv2pos(u, v, z = 0.08) {
  return new THREE.Vector3((u - 0.5) * PLANE_W, (0.5 - v) * PLANE_H, z);
}

// Helper: glowing HDR additive ring mesh (triggers UnrealBloomPass)
function makeRing(rIn, rOut, colorHex, intensity = 1.6, segs = 64) {
  const geo = new THREE.RingGeometry(rIn, rOut, segs);
  const col = new THREE.Color(colorHex).multiplyScalar(intensity);
  const mat = new THREE.MeshBasicMaterial({
    color: col,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  return new THREE.Mesh(geo, mat);
}

// Helper: glowing HDR additive laser beam cylinder between two 3D points
function makeBeam(pA, pB, radius, colorHex, intensity = 1.8) {
  const dir = new THREE.Vector3().subVectors(pB, pA);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, 12, 1, true);
  const col = new THREE.Color(colorHex).multiplyScalar(intensity);
  const mat = new THREE.MeshBasicMaterial({
    color: col,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(pA).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  mesh.userData = { pA: pA.clone(), pB: pB.clone(), len };
  return mesh;
}

// Helper: soft circular radial glow sprite texture generated once in-memory
let _glowTex = null;
function getGlowTex() {
  if (_glowTex) return _glowTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.65)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.14)');
  g.addColorStop(1.0, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  _glowTex = new THREE.CanvasTexture(cv);
  return _glowTex;
}

function makeHalo(size, colorHex, intensity = 1.5) {
  const mat = new THREE.SpriteMaterial({
    map: getGlowTex(),
    color: new THREE.Color(colorHex).multiplyScalar(intensity),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const s = new THREE.Sprite(mat);
  s.scale.set(size, size, 1);
  return s;
}

function makePlateTexture(src) {
  const img = getMedia(src);
  if (!img) return null;
  const tex = new THREE.Texture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function buildSimStage(scene, opts = {}) {
  const bgHex = opts.bg || '#020813';
  scene.background = new THREE.Color(bgHex);
  const group = new THREE.Group();
  scene.add(group);

  // Subtle ambient obsidian studio dust particles with real 3D parallax depth
  const ambCount = 220;
  const ambPos = new Float32Array(ambCount * 3);
  const ambSeeds = new Float32Array(ambCount * 3);
  for (let i = 0; i < ambCount; i++) {
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233 + 1.3) * 43758.5453;
    const s3 = Math.sin(i * 39.425 + 4.7) * 43758.5453;
    const rx = s1 - Math.floor(s1);
    const ry = s2 - Math.floor(s2);
    const rz = s3 - Math.floor(s3);
    ambPos[i * 3] = (rx - 0.5) * 6.0;
    ambPos[i * 3 + 1] = (ry - 0.5) * 8.0;
    ambPos[i * 3 + 2] = -2.2 + rz * 3.0;
    ambSeeds[i * 3] = rx;
    ambSeeds[i * 3 + 1] = ry;
    ambSeeds[i * 3 + 2] = 0.25 + rz * 0.75;
  }
  const ambGeo = new THREE.BufferGeometry();
  ambGeo.setAttribute('position', new THREE.BufferAttribute(ambPos, 3));
  const ambMat = new THREE.PointsMaterial({
    map: getGlowTex(),
    color: new THREE.Color('#5ce1ff'),
    size: 0.045,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ambPts = new THREE.Points(ambGeo, ambMat);
  group.add(ambPts);

  // Subtle volumetric cyan studio backlight glow behind the cube
  const studioGlow = makeHalo(5.4, '#0c4a7a', 0.85);
  studioGlow.position.set(-0.16, 0.20, -1.2);
  studioGlow.material.opacity = 0.42;
  group.add(studioGlow);

  // Build scene containers from opts.scenes + optional continuous 3D procedural rig (opts.sim)
  const sceneDefs = opts.scenes || [];
  const has3d = Boolean(opts.sim || sceneDefs.some((d) => d.sim));

  // Crisp 3-point Octane-style dark-luxury studio lighting ONLY when 3D procedural rigs are active
  if (has3d) {
    const hemi = new THREE.HemisphereLight('#bae6fd', '#0b1930', 1.15);
    const keyL = new THREE.DirectionalLight('#ffffff', 1.85);
    keyL.position.set(3.8, 6.2, 5.4);
    const rimCyan = new THREE.PointLight('#38bdf8', 5.2, 16, 1.4);
    rimCyan.position.set(-3.4, 2.4, -2.6);
    const rimGold = new THREE.PointLight('#facc15', 3.4, 14, 1.5);
    rimGold.position.set(3.2, -1.6, 3.4);
    const fillL = new THREE.DirectionalLight('#7dd3fc', 0.65);
    fillL.position.set(-4.0, 1.5, 4.0);
    group.add(hemi, keyL, rimCyan, rimGold, fillL);
  }

  // Optional single continuous 3D simulation world across the entire episode (smooth 70/20/10 camera + explode!)
  let continuous3d = null;
  if (opts.sim && SIM_MODULES[opts.sim]) {
    const cGroup = new THREE.Group();
    group.add(cGroup);
    const rig = buildSimCubeRig(opts.cubeOpts || { human: true, clamps: true, glass: true });
    cGroup.add(rig.root);
    const simMod = SIM_MODULES[opts.sim](rig.content, rig.size, opts.simOpts || {});
    continuous3d = { group: cGroup, rig, simMod, keyframes: opts.keyframes || [] };
  }

  const built = [];

  for (const def of sceneDefs) {
    const sg = new THREE.Group();
    sg.visible = false;
    group.add(sg);

    // Branch A: 100% Procedural 3D Simulation Scene (Three.js + GLSL — zero Veo/Flow/plates!)
    if (def.sim && SIM_MODULES[def.sim]) {
      const rig = buildSimCubeRig(def.cubeOpts || opts.cubeOpts || { human: true, clamps: true, glass: true });
      sg.add(rig.root);
      const simMod = SIM_MODULES[def.sim](rig.content, rig.size, def.simOpts || {});
      built.push({ def, sg, mode: '3d', rig, simMod });
      continue;
    }

    // Branch B: Backward-compatible Plate + Live HDR 3D Volumetric FX Scene (e.g. sim_ep01_tsunami.js)
    const tex = makePlateTexture(def.src);
    const uniforms = {
      uMap: { value: tex },
      uAlpha: { value: 0 },
      uTime: { value: 0 },
      uQuake: { value: 0 },
      uShimmer: { value: def.shimmer ?? 0.42 },
      uPulse: { value: 0 },
      uPulseCenter: { value: new THREE.Vector2(0.5, 0.5) },
      uPulseColor: { value: new THREE.Color('#38bdf8') },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: DIORAMA_VERT,
      fragmentShader: DIORAMA_FRAG,
      transparent: true,
      depthWrite: false,
      toneMapped: false, // preserve crisp true-obsidian Octane colors without AgX washout
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(PLANE_W, PLANE_H), mat);
    sg.add(plane);

    // Build real-time 3D volumetric FX layer registered directly to this scene's plate coordinates
    const fx = {};
    if (def.fxKind === 'quake') {
      fx.ringsA = [0, 1, 2, 3].map(() => {
        const r = makeRing(0.06, 0.11, '#38e8ff', 1.9);
        r.position.copy(uv2pos(0.38, 0.70, 0.08));
        r.rotation.x = 1.06; // isometric ground plane tilt
        r.rotation.z = -0.15;
        sg.add(r);
        return r;
      });
      fx.ringsB = [0, 1, 2].map(() => {
        const r = makeRing(0.05, 0.095, '#ffaa44', 1.8);
        r.position.copy(uv2pos(0.66, 0.72, 0.08));
        r.rotation.x = 1.06;
        r.rotation.z = 0.12;
        sg.add(r);
        return r;
      });
      fx.haloA = makeHalo(0.75, '#4eeeff', 1.4);
      fx.haloA.position.copy(uv2pos(0.38, 0.70, 0.10));
      sg.add(fx.haloA);
      fx.haloB = makeHalo(0.65, '#ffaa33', 1.3);
      fx.haloB.position.copy(uv2pos(0.66, 0.72, 0.10));
      sg.add(fx.haloB);
      // Rising abyssal silt / micro-bubbles from fault line
      const N = 48, arr = new Float32Array(N * 3);
      const bGeo = new THREE.BufferGeometry();
      bGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const bMat = new THREE.PointsMaterial({ map: getGlowTex(), color: new THREE.Color('#7ceeff').multiplyScalar(1.3), size: 0.055, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      fx.bubbles = new THREE.Points(bGeo, bMat);
      sg.add(fx.bubbles);
    } else if (def.fxKind === 'sensor') {
      // Descending 1cm water-column pressure wave rings + teal BPR lock-on pulse
      fx.pressRings = [0, 1, 2].map(() => {
        const r = makeRing(0.45, 0.50, '#38e8ff', 1.7);
        r.rotation.x = 1.08;
        sg.add(r);
        return r;
      });
      fx.lockRings = [0, 1, 2].map(() => {
        const r = makeRing(0.10, 0.128, '#22f5b8', 1.35);
        r.position.copy(uv2pos(0.50, 0.53, 0.12));
        r.rotation.x = 1.05;
        sg.add(r);
        return r;
      });
      fx.domeHalo = makeHalo(0.54, '#22f5b8', 0.95);
      fx.domeHalo.position.copy(uv2pos(0.50, 0.53, 0.13));
      sg.add(fx.domeHalo);
    } else if (def.fxKind === 'sonar') {
      // Blocked red radio arcs (early) + 6 rising 3D cyan acoustic sonar rings + amber buoy beacon wake-up
      fx.radioRings = [0, 1].map(() => {
        const r = makeRing(0.08, 0.11, '#ff4d5a', 1.5);
        r.position.copy(uv2pos(0.50, 0.56, 0.10));
        r.rotation.x = 1.06;
        sg.add(r);
        return r;
      });
      fx.sonarRings = [0, 1, 2, 3, 4, 5].map(() => {
        const r = makeRing(0.11, 0.145, '#38ecff', 1.65);
        r.rotation.x = 1.08;
        sg.add(r);
        return r;
      });
      fx.sonarCol = makeBeam(uv2pos(0.50, 0.57, 0.08), uv2pos(0.50, 0.30, 0.08), 0.018, '#22d3ee', 0.85);
      sg.add(fx.sonarCol);
      fx.buoyHalo = makeHalo(0.62, '#ffbf24', 1.35);
      fx.buoyHalo.position.copy(uv2pos(0.50, 0.175, 0.14));
      sg.add(fx.buoyHalo);
      fx.buoyRings = [0, 1, 2].map(() => {
        const r = makeRing(0.06, 0.088, '#facc15', 1.6);
        r.position.copy(uv2pos(0.50, 0.175, 0.13));
        sg.add(r);
        return r;
      });
    } else if (def.fxKind === 'satellite') {
      const pBuoy = uv2pos(0.335, 0.445, 0.12);
      const pSat = uv2pos(0.315, 0.225, 0.14);
      const pRadar = uv2pos(0.735, 0.465, 0.12);
      fx.pBuoy = pBuoy; fx.pSat = pSat; fx.pRadar = pRadar;
      fx.upBeam = makeBeam(pBuoy, pSat, 0.013, '#38ecff', 1.45);
      fx.upGlow = makeBeam(pBuoy, pSat, 0.036, '#0ea5e9', 0.55);
      fx.dnBeam = makeBeam(pSat, pRadar, 0.013, '#34f5a8', 1.45);
      fx.dnGlow = makeBeam(pSat, pRadar, 0.036, '#10b981', 0.55);
      sg.add(fx.upBeam, fx.upGlow, fx.dnBeam, fx.dnGlow);
      fx.upPackets = [0, 1, 2, 3].map(() => { const h = makeHalo(0.18, '#7df9ff', 1.65); sg.add(h); return h; });
      fx.dnPackets = [0, 1, 2, 3].map(() => { const h = makeHalo(0.18, '#6ee7b7', 1.65); sg.add(h); return h; });
      fx.satHalo = makeHalo(0.42, '#38ecff', 1.15);
      fx.satHalo.position.copy(pSat);
      sg.add(fx.satHalo);
      fx.radarHalo = makeHalo(0.48, '#34f5a8', 1.15);
      fx.radarHalo.position.copy(pRadar);
      sg.add(fx.radarHalo);
      fx.radarRings = [0, 1, 2].map(() => {
        const r = makeRing(0.08, 0.11, '#34f5a8', 1.5);
        r.position.copy(pRadar);
        r.rotation.x = 1.06;
        sg.add(r);
        return r;
      });
    } else if (def.fxKind === 'fastwave') {
      // 18 isometric hydrodynamic 800 km/h laminar energy streaks racing across the deep ocean volume
      fx.streaks = [];
      for (let i = 0; i < 18; i++) {
        const lane = i / 17;
        const geo = new THREE.PlaneGeometry(0.46 + (i % 3) * 0.18, 0.018 + (i % 2) * 0.009);
        const col = new THREE.Color(i % 3 === 0 ? '#7df9ff' : '#22d3ee').multiplyScalar(1.8);
        const m = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
        const mesh = new THREE.Mesh(geo, m);
        // isometric angle following the cube's left->upper-right face diagonal
        mesh.rotation.z = 0.44;
        mesh.userData = { lane, phase: (i * 0.37) % 1, depthV: 0.46 + lane * 0.25, speed: 0.72 + (i % 4) * 0.16 };
        sg.add(mesh);
        fx.streaks.push(mesh);
      }
      // Subtle surface speed wave sweep
      fx.surfSweep = makeHalo(1.15, '#38e8ff', 1.1);
      sg.add(fx.surfSweep);
    } else if (def.fxKind === 'tsunami30m') {
      // 140 animated 3D ocean spray / foam mist particles surging off the 30m bore crest + coastal lighthouse warning siren rings
      const N = 140;
      const arr = new Float32Array(N * 3);
      const seeds = [];
      for (let i = 0; i < N; i++) {
        const h1 = Math.sin(i * 19.19) * 43758.5453;
        const h2 = Math.sin(i * 73.13 + 2.1) * 43758.5453;
        const h3 = Math.sin(i * 41.71 + 5.7) * 43758.5453;
        seeds.push([h1 - Math.floor(h1), h2 - Math.floor(h2), h3 - Math.floor(h3)]);
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const pMat = new THREE.PointsMaterial({
        map: getGlowTex(),
        color: new THREE.Color('#d8f4ff').multiplyScalar(1.35),
        size: 0.075,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      fx.spray = new THREE.Points(pGeo, pMat);
      fx.spraySeeds = seeds;
      sg.add(fx.spray);

      // Lighthouse warning siren rings (crimson-amber HDR glow at exact lighthouse lantern 0.70, 0.39)
      const pLight = uv2pos(0.70, 0.39, 0.14);
      fx.sirenHalo = makeHalo(0.46, '#ff4d4f', 1.35);
      fx.sirenHalo.position.copy(pLight);
      sg.add(fx.sirenHalo);
      fx.sirenRings = [0, 1, 2, 3].map(() => {
        const r = makeRing(0.05, 0.075, '#ff5c4d', 1.65);
        r.position.copy(pLight);
        sg.add(r);
        return r;
      });
    }

    built.push({ def, sg, uniforms, fx });
  }

  function update(t) {
    // Animate ambient background specks smoothly
    const ap = ambGeo.attributes.position.array;
    for (let i = 0; i < ambCount; i++) {
      const sp = ambSeeds[i * 3 + 2];
      ap[i * 3 + 1] = (((ambSeeds[i * 3 + 1] + t * 0.014 * sp) % 1.0) - 0.5) * 8.0;
      ap[i * 3] = (ambSeeds[i * 3] - 0.5) * 6.0 + Math.sin(t * 0.4 + i) * 0.06;
    }
    ambGeo.attributes.position.needsUpdate = true;

    const transDur = 0.42;
    const baseCx = opts.cxWorld ?? -0.16; // optical center shifted slightly left so right mobile UI stays 100% clear
    const baseCy = opts.cyWorld ?? 0.20;

    // 1. Update continuous single-rig 3D procedural simulation world (if configured via opts.sim)
    if (continuous3d) {
      const { group: cGroup, rig, simMod, keyframes } = continuous3d;
      const kf = evalKeyframes(keyframes, t);
      const yaw = kf.yaw ?? (-0.54 + Math.sin(t * 0.25) * 0.14);
      const pitch = kf.pitch ?? 0.34;
      const zoom = kf.zoom ?? 0.88;
      const floatY = Math.sin(t * 1.15) * 0.028;
      cGroup.position.set(
        baseCx + (kf.xOff ?? 0),
        baseCy + (kf.yOff ?? -0.04) + floatY,
        kf.zOff ?? 0
      );
      cGroup.rotation.set(pitch, yaw, kf.roll ?? 0);
      cGroup.scale.setScalar(zoom);
      rig.setExplode(kf.explode ?? 0);
      simMod.update(t, kf);
    }

    for (let idx = 0; idx < built.length; idx++) {
      const entry = built[idx];
      const { def, sg } = entry;
      const t0 = def.t0, t1 = def.t1;
      const inA = idx === 0 ? smooth(clamp(t / 0.25)) : smooth(clamp((t - (t0 - transDur * 0.5)) / transDur));
      const outA = idx === built.length - 1 ? 1.0 : smooth(clamp((t1 + transDur * 0.5 - t) / transDur));
      const visA = clamp(inA * outA);

      sg.visible = visA > 0.002;
      if (!sg.visible) continue;

      const dur = Math.max(0.1, t1 - t0);
      const u = clamp((t - t0) / dur);
      const localT = t - t0;

      // Branch A: 100% Procedural 3D Simulation Scene
      if (entry.mode === '3d') {
        const kf = def.keyframes ? evalKeyframes(def.keyframes, localT) : (def.params || {});
        const framing = kf.framing || def.framing || 'cube';
        const baseZoom = framing === 'pov' ? 1.32 : framing === 'explode' ? 1.04 : 0.88;
        const basePitch = framing === 'pov' ? 0.16 : 0.34;
        const yaw = kf.yaw ?? lerp(def.yaw0 ?? -0.62, def.yaw1 ?? -0.34, u);
        const pitch = kf.pitch ?? basePitch;
        const zoom = (kf.zoom ?? baseZoom) * lerp(0.86, 1.0, inA) * lerp(1.0, 0.90, 1 - outA);
        const floatY = Math.sin(t * 1.15 + idx * 1.7) * 0.025;
        sg.position.set(baseCx + (kf.xOff ?? def.xOff ?? 0), baseCy + (kf.yOff ?? def.yOff ?? -0.04) + floatY, kf.zOff ?? 0);
        sg.rotation.set(pitch, yaw, kf.roll ?? 0);
        sg.scale.setScalar(zoom);
        entry.rig.setExplode(kf.explode ?? (framing === 'explode' ? 0.85 : 0));
        entry.simMod.update(t, kf);
        continue;
      }

      // Branch B: Backward-compatible Plate + Live HDR 3D Volumetric FX Scene
      const { uniforms, fx } = entry;

      // Spatial transition motion (motivated dive / pull-back / tilt / zoom-through instead of static crossfade)
      let dx = 0, dy = 0, dz = 0, rx = 0, ry = 0, rz = 0;
      const inK = 1 - inA;
      const outK = 1 - outA;
      if (inK > 0.001) {
        if (def.transIn === 'dive') { dy -= inK * 0.85; dz -= inK * 0.55; }
        else if (def.transIn === 'pullback') { dz += inK * 0.70; dy += inK * 0.35; }
        else if (def.transIn === 'tiltup') { dy -= inK * 0.75; rx += inK * 0.16; }
        else if (def.transIn === 'crashzoom') { dz -= inK * 1.10; }
        else if (def.transIn === 'waverise') { dy -= inK * 0.90; dz -= inK * 0.40; }
      }
      if (outK > 0.001) {
        if (def.transOut === 'dive') { dy += outK * 0.85; dz += outK * 0.65; }
        else if (def.transOut === 'pullback') { dz -= outK * 0.55; dy -= outK * 0.30; }
        else if (def.transOut === 'tiltup') { dy += outK * 0.70; rx -= outK * 0.14; }
        else if (def.transOut === 'crashzoom') { dz += outK * 1.25; }
        else if (def.transOut === 'waverise') { dy += outK * 0.65; dz += outK * 0.55; }
      }

      // Gentle 3D sculptural floating parallax & cinematic zoom curve
      const sc0 = def.scale0 ?? 1.00, sc1 = def.scale1 ?? 1.06;
      const sc = lerp(sc0, sc1, easeInOut(u));
      const floatY = Math.sin(t * 1.15 + idx * 1.7) * 0.025;
      const tiltY = lerp(def.tiltY0 ?? -0.045, def.tiltY1 ?? 0.045, u);
      const tiltX = lerp(def.tiltX0 ?? 0.015, def.tiltX1 ?? -0.015, u);

      // Subtle tsunami swell camera rumble on Scene 06 climax (46.8..50.0s)
      let rumbleX = 0, rumbleY = 0;
      if (def.fxKind === 'tsunami30m' && t >= 46.6 && t <= 50.4) {
        const rk = Math.sin(clamp((t - 46.6) / 3.8) * Math.PI);
        rumbleX = Math.sin(t * 34.0) * 0.018 * rk;
        rumbleY = Math.cos(t * 41.0) * 0.016 * rk;
      }

      sg.position.set(baseCx + (def.xOff ?? 0) + dx + rumbleX, baseCy + (def.yOff ?? 0) + dy + floatY + rumbleY, dz);
      sg.scale.setScalar(sc);
      sg.rotation.set(tiltX + rx, tiltY + ry, rz);

      uniforms.uAlpha.value = visA;
      uniforms.uTime.value = t;
      uniforms.uQuake.value = 0;
      uniforms.uPulse.value = 0;

      // Per-scene live 3D physics FX updates
      if (def.fxKind === 'quake') {
        // Tectonic earthquake strikes RIGHT ON "Trận động đất 9,0 vừa xé toạc" (2.05s..3.9s)
        const qEnv = t >= 2.0 && t <= 4.3 ? smooth(clamp((t - 2.0) / 0.14)) * smooth(clamp((4.3 - t) / 0.95)) : 0;
        uniforms.uQuake.value = qEnv;
        uniforms.uPulse.value = qEnv * 0.55;
        uniforms.uPulseCenter.value.set(0.44, 0.29); // GLSL vUv.y = 1 - 0.71
        uniforms.uPulseColor.value.set('#38e8ff');

        fx.haloA.material.opacity = visA * (0.28 + 0.72 * qEnv + 0.12 * Math.sin(t * 7.0));
        fx.haloB.material.opacity = visA * (0.22 + 0.65 * qEnv + 0.10 * Math.cos(t * 6.0));
        fx.ringsA.forEach((r, i) => {
          const ph = ((t - 2.05) * 0.95 - i * 0.25);
          if (ph > 0 && t >= 2.05) {
            const p = ph % 1.0;
            r.scale.setScalar(0.5 + p * 6.8);
            r.material.opacity = visA * (1 - p) * (1 - p) * (0.45 + 0.55 * qEnv);
          } else r.material.opacity = 0;
        });
        fx.ringsB.forEach((r, i) => {
          const ph = ((t - 2.18) * 0.85 - i * 0.33);
          if (ph > 0 && t >= 2.18) {
            const p = ph % 1.0;
            r.scale.setScalar(0.4 + p * 5.2);
            r.material.opacity = visA * (1 - p) * (1 - p) * (0.35 + 0.55 * qEnv);
          } else r.material.opacity = 0;
        });
        // Rising bubbles / seabed sediment particles
        const bp = fx.bubbles.geometry.attributes.position.array;
        const bN = bp.length / 3;
        for (let i = 0; i < bN; i++) {
          const p = ((t * (0.18 + (i % 5) * 0.04) + i * 0.17) % 1.0);
          const ox = (i % 2 === 0 ? 0.38 : 0.65) + Math.sin(i * 4.3 + t * 2.0) * 0.09;
          const oy = 0.72 - p * 0.36;
          const v3 = uv2pos(ox, oy, 0.09);
          bp[i * 3] = v3.x; bp[i * 3 + 1] = v3.y; bp[i * 3 + 2] = v3.z;
        }
        fx.bubbles.geometry.attributes.position.needsUpdate = true;
        fx.bubbles.material.opacity = visA * (0.25 + 0.55 * clamp((t - 2.0) / 0.8));
      } else if (def.fxKind === 'sensor') {
        // 1cm water column pressure wave descends & locks onto BPR suitcase (15.1s..18.4s)
        const alertK = smooth(clamp((t - 15.1) / 0.35));
        const flash = alertK * (0.55 + 0.45 * Math.sin((t - 15.1) * 10.0));
        uniforms.uPulse.value = 0.18 + flash * 0.42;
        uniforms.uPulseCenter.value.set(0.50, 0.47);
        uniforms.uPulseColor.value.set('#22f5b8');

        fx.domeHalo.material.opacity = visA * (0.28 + flash * 0.72);
        fx.domeHalo.scale.setScalar(0.75 + flash * 0.38);

        fx.pressRings.forEach((r, i) => {
          const p = ((localT * 0.52 + i * 0.33) % 1.0);
          const vPos = lerp(0.27, 0.53, p);
          r.position.copy(uv2pos(0.50, vPos, 0.09));
          r.scale.setScalar(lerp(1.45, 0.55, p));
          r.material.opacity = visA * Math.sin(p * Math.PI) * (0.28 + 0.55 * alertK);
        });
        fx.lockRings.forEach((r, i) => {
          if (alertK > 0.01) {
            const p = (((t - 15.1) * 1.05 + i * 0.33) % 1.0);
            r.scale.setScalar(0.8 + p * 4.4);
            r.material.opacity = visA * alertK * (1 - p) * 0.9;
          } else r.material.opacity = 0;
        });
      } else if (def.fxKind === 'sonar') {
        // 20.3..22.4s: Red radio wave fades out immediately; 22.2..26.8s: Rising 3D cyan acoustic sonar rings -> wakes up amber buoy at 24.9s!
        const radioEnv = t >= 20.3 && t <= 22.7 ? smooth(clamp((t - 20.3) / 0.2)) * smooth(clamp((22.7 - t) / 0.4)) : 0;
        fx.radioRings.forEach((r, i) => {
          const p = ((t * 1.4 + i * 0.5) % 1.0);
          r.scale.setScalar(0.6 + p * 1.7);
          r.material.opacity = visA * radioEnv * (1 - p) * 0.85;
        });

        const sonarOn = smooth(clamp((t - 22.1) / 0.35));
        fx.sonarCol.material.opacity = visA * sonarOn * 0.22;
        fx.sonarRings.forEach((r, i) => {
          if (sonarOn > 0.01) {
            const p = (((t - 22.1) * 0.72 + i / fx.sonarRings.length) % 1.0);
            const yV = lerp(0.57, 0.29, p);
            r.position.copy(uv2pos(0.50, yV, 0.11));
            r.scale.setScalar(0.75 + p * 2.5);
            r.material.opacity = visA * sonarOn * Math.sin(p * Math.PI) * 0.95;
          } else r.material.opacity = 0;
        });

        // Buoy amber beacon wakes up on "đánh thức chiếc phao vàng" (24.75s)
        const wake = smooth(clamp((t - 24.75) / 0.28));
        const bPulse = 0.65 + 0.35 * Math.sin(t * 11.0);
        fx.buoyHalo.material.opacity = visA * (0.25 + 0.75 * wake * bPulse);
        fx.buoyHalo.scale.setScalar(0.65 + wake * (0.55 + 0.25 * bPulse));
        fx.buoyRings.forEach((r, i) => {
          if (wake > 0.01) {
            const p = (((t - 24.75) * 1.2 + i * 0.33) % 1.0);
            r.scale.setScalar(0.6 + p * 5.2);
            r.material.opacity = visA * wake * (1 - p) * 0.9;
          } else r.material.opacity = 0;
        });
      } else if (def.fxKind === 'satellite') {
        // 28.6s: Buoy -> Satellite cyan uplink; 31.6s: Satellite -> Coastal Radar emerald downlink + radar lock rings!
        const upK = smooth(clamp((t - 28.5) / 0.35));
        const dnK = smooth(clamp((t - 31.5) / 0.35));
        const flicker = 0.85 + 0.15 * Math.sin(t * 28.0);

        fx.upBeam.material.opacity = visA * upK * 0.92 * flicker;
        fx.upGlow.material.opacity = visA * upK * 0.38;
        fx.dnBeam.material.opacity = visA * dnK * 0.92 * flicker;
        fx.dnGlow.material.opacity = visA * dnK * 0.38;

        fx.upPackets.forEach((h, i) => {
          const p = ((t * 1.45 + i * 0.25) % 1.0);
          h.position.lerpVectors(fx.pBuoy, fx.pSat, p);
          h.material.opacity = visA * upK * Math.sin(p * Math.PI) * 1.0;
        });
        fx.dnPackets.forEach((h, i) => {
          const p = ((t * 1.55 + i * 0.25) % 1.0);
          h.position.lerpVectors(fx.pSat, fx.pRadar, p);
          h.material.opacity = visA * dnK * Math.sin(p * Math.PI) * 1.0;
        });

        fx.satHalo.material.opacity = visA * (0.25 + 0.70 * upK * (0.7 + 0.3 * Math.sin(t * 9.0)));
        fx.radarHalo.material.opacity = visA * (0.25 + 0.75 * dnK * (0.7 + 0.3 * Math.sin(t * 10.0)));
        fx.radarRings.forEach((r, i) => {
          if (dnK > 0.01) {
            const p = (((t - 31.5) * 0.95 + i * 0.33) % 1.0);
            r.scale.setScalar(0.8 + p * 4.5);
            r.material.opacity = visA * dnK * (1 - p) * 0.88;
          } else r.material.opacity = 0;
        });
      } else if (def.fxKind === 'fastwave') {
        // 800 km/h laminar hydrodynamic energy ribbons racing through the entire 4km deep ocean column
        const boost = smooth(clamp((t - 38.2) / 0.5));
        const spdMul = lerp(0.55, 1.45, boost);
        for (const m of fx.streaks) {
          const d = m.userData;
          const p = ((localT * d.speed * spdMul + d.phase) % 1.0);
          // Isometric left-lower to right-upper glide inside the crystal water volume
          const uPos = lerp(0.16, 0.84, p);
          const vPos = d.depthV - (p - 0.5) * 0.14;
          m.position.copy(uv2pos(uPos, vPos, 0.09));
          m.material.opacity = visA * Math.sin(p * Math.PI) * (0.35 + 0.55 * boost);
        }
        const sp = ((localT * 0.65) % 1.0);
        fx.surfSweep.position.copy(uv2pos(lerp(0.22, 0.78, sp), lerp(0.43, 0.33, sp), 0.10));
        fx.surfSweep.material.opacity = visA * Math.sin(sp * Math.PI) * (0.20 + 0.28 * boost);
      } else if (def.fxKind === 'tsunami30m') {
        // Spray mist erupting off the 30m bore crest (slowing gracefully to Bullet-Time after 53.8s!)
        const slowFactor = t > 53.8 ? 0.25 : 1.0;
        const effT = t > 53.8 ? 53.8 + (t - 53.8) * slowFactor : t;
        const arr = fx.spray.geometry.attributes.position.array;
        for (let i = 0; i < fx.spraySeeds.length; i++) {
          const [s0, s1, s2] = fx.spraySeeds[i];
          const p = ((effT * (0.45 + s2 * 0.45) + s0) % 1.0);
          // Crest runs diagonally from (0.28, 0.44) -> (0.62, 0.32)
          const baseU = lerp(0.24, 0.63, s1);
          const baseV = lerp(0.45, 0.31, s1) + (s2 - 0.5) * 0.06;
          const uPos = baseU + p * 0.14;
          const vPos = baseV - Math.sin(p * Math.PI) * 0.055 + p * 0.06;
          const pos = uv2pos(uPos, vPos, 0.11);
          arr[i * 3] = pos.x; arr[i * 3 + 1] = pos.y; arr[i * 3 + 2] = pos.z;
        }
        fx.spray.geometry.attributes.position.needsUpdate = true;
        fx.spray.material.opacity = visA * (0.45 + 0.45 * smooth(clamp((t - 46.5) / 1.5)));

        // Coastal Lighthouse Warning Siren rings (50.2s+: "Nhờ chiếc phao ấy, còi báo động hú sớm hàng tiếng đồng hồ")
        const sirenK = smooth(clamp((t - 50.15) / 0.3));
        const sBeat = 0.55 + 0.45 * Math.sin(t * 8.5);
        fx.sirenHalo.material.opacity = visA * sirenK * (0.35 + 0.65 * sBeat);
        fx.sirenHalo.scale.setScalar(0.65 + sirenK * (0.45 + 0.35 * sBeat));
        fx.sirenRings.forEach((r, i) => {
          if (sirenK > 0.01) {
            const p = (((t - 50.15) * 0.85 + i * 0.25) % 1.0);
            r.scale.setScalar(0.5 + p * 5.8);
            r.material.opacity = visA * sirenK * (1 - p) * (1 - p) * 0.92;
          } else r.material.opacity = 0;
        });
      }
    }
  }

  return {
    group,
    seats: { anchor: { pos: [0, 0, 0], yaw: 0 } },
    light: 'cold_night',
    tune(lights) {
      scene.fog = null;
      if (lights?.key) lights.key.castShadow = false;
    },
    look: {
      exposure: 1.0,
      bloom: [0.52, 0.55, 0.88],
      grade: {
        contrast: 1.02,
        sat: 1.04,
        vig: 0.12,
        grain: 0.008,
        fringe: 0.0004,
        shadowTint: [0, 0, 0.008],
        hiTint: [0, 0, 0],
      },
    },
    update,
  };
}
