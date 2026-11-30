// cine3d pack: PHÒNG MÔ PHỎNG 3D — Signature 3D Glass Chamber Rig (100% Procedural Three.js)
// Features:
//  - Dark Luxury Obsidian Beveled Plinth + Translucent Isometric Glass Chamber
//  - 4 Laser-Etched Gold Corner Clamps (#FACC15 — uncopyable channel IP signature)
//  - Exploded Cutaway controller (smoothly slides glass panels outward for 70/20/10 framing)
//  - Architectural 1.7m Human Scale Silhouette (frosted geometric figure, ZERO eyes/mouth — 100% COPPA-safe!)
//  - Optional Brand/Sponsor Clean 3D Plinth Badge Mount
import * as THREE from 'three';
import { clamp, lerp } from '../../core/util.js';

// Generate crisp etched-metal micro-grid canvas texture once
let _gridTex = null;
function getGridTex() {
  if (_gridTex) return _gridTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 512;
  const c = cv.getContext('2d');
  c.fillStyle = '#071122';
  c.fillRect(0, 0, 512, 512);
  c.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  c.lineWidth = 1.5;
  for (let i = 0; i <= 16; i++) {
    const p = (i / 16) * 512;
    c.beginPath(); c.moveTo(p, 0); c.lineTo(p, 512); c.stroke();
    c.beginPath(); c.moveTo(0, p); c.lineTo(512, p); c.stroke();
  }
  c.strokeStyle = 'rgba(250, 204, 21, 0.34)';
  c.lineWidth = 3;
  c.strokeRect(8, 8, 496, 496);
  _gridTex = new THREE.CanvasTexture(cv);
  _gridTex.colorSpace = THREE.SRGBColorSpace;
  _gridTex.anisotropy = 4;
  return _gridTex;
}

// Generate crisp 1.7M laser scale label sprite texture
let _scaleLabelTex = null;
function getScaleLabelTex(text = '1,7M') {
  if (_scaleLabelTex && text === '1,7M') return _scaleLabelTex;
  const cv = document.createElement('canvas');
  cv.width = 160; cv.height = 64;
  const c = cv.getContext('2d');
  c.fillStyle = 'rgba(4, 14, 28, 0.88)';
  c.beginPath(); c.roundRect(6, 8, 148, 48, 14); c.fill();
  c.strokeStyle = '#facc15';
  c.lineWidth = 3;
  c.stroke();
  c.fillStyle = '#fef08a';
  c.font = '900 30px Inter, Roboto, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, 80, 33);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (text === '1,7M') _scaleLabelTex = tex;
  return tex;
}

// Architectural 1.7m Human Scale Silhouette (strictly NO eyes, NO mouth, NO cartoon mascot — COPPA-safe!)
export function makeHumanScaleRig({ height = 0.88, color = '#dbeafe', accent = '#facc15', seated = false } = {}) {
  const g = new THREE.Group();
  const s = height / 1.7; // world units per meter

  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    emissive: new THREE.Color('#38bdf8'),
    emissiveIntensity: 0.24,
    roughness: 0.28,
    metalness: 0.15,
  });

  const rimMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#7dd3fc'),
    transparent: true,
    opacity: 0.35,
    wireframe: false,
  });

  // Head (smooth architectural ellipsoid — zero facial features)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115 * s, 20, 16), bodyMat);
  head.scale.set(0.92, 1.12, 0.95);

  // Neck + Torso (tapered architectural prism/capsule)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * s, 0.055 * s, 0.09 * s, 12), bodyMat);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19 * s, 0.145 * s, 0.56 * s, 16), bodyMat);
  torso.scale.set(1.0, 1.0, 0.58);
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.145 * s, 0.135 * s, 0.16 * s, 14), bodyMat);
  pelvis.scale.set(1.0, 1.0, 0.62);

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.048 * s, 0.46 * s, 8, 12);
  const armL = new THREE.Mesh(armGeo, bodyMat);
  const armR = new THREE.Mesh(armGeo, bodyMat);

  // Legs
  const legGeo = new THREE.CapsuleGeometry(0.062 * s, 0.66 * s, 8, 12);
  const legL = new THREE.Mesh(legGeo, bodyMat);
  const legR = new THREE.Mesh(legGeo, bodyMat);

  if (seated) {
    // Seated pose (for car cockpit / airbag simulations)
    pelvis.position.set(0, 0.44 * s, 0);
    torso.position.set(0, 0.78 * s, -0.04 * s);
    torso.rotation.x = -0.14;
    neck.position.set(0, 1.09 * s, -0.07 * s);
    head.position.set(0, 1.24 * s, -0.07 * s);
    armL.position.set(-0.22 * s, 0.80 * s, 0.14 * s); armL.rotation.x = 1.05;
    armR.position.set(0.22 * s, 0.80 * s, 0.14 * s); armR.rotation.x = 1.05;
    legL.position.set(-0.095 * s, 0.36 * s, 0.28 * s); legL.rotation.x = 1.42;
    legR.position.set(0.095 * s, 0.36 * s, 0.28 * s); legR.rotation.x = 1.42;
  } else {
    // Standing architectural pose (total height = 1.70 * s)
    legL.position.set(-0.095 * s, 0.39 * s, 0);
    legR.position.set(0.095 * s, 0.39 * s, 0);
    pelvis.position.set(0, 0.79 * s, 0);
    torso.position.set(0, 1.13 * s, 0);
    neck.position.set(0, 1.44 * s, 0);
    head.position.set(0, 1.575 * s, 0);
    armL.position.set(-0.24 * s, 1.09 * s, 0); armL.rotation.z = 0.08;
    armR.position.set(0.24 * s, 1.09 * s, 0); armR.rotation.z = -0.08;
  }

  g.add(head, neck, torso, pelvis, armL, armR, legL, legR);

  // Glowing floor footprint ring
  const footRing = new THREE.Mesh(
    new THREE.RingGeometry(0.17 * s, 0.21 * s, 32),
    new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.68, side: THREE.DoubleSide })
  );
  footRing.rotation.x = -Math.PI / 2;
  footRing.position.y = 0.008;
  g.add(footRing);

  // Vertical laser 1.7M measurement ruler beside figure (when standing)
  const measureGroup = new THREE.Group();
  if (!seated) {
    const mx = 0.36 * s;
    const lineMat = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.85 });
    const vBar = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, height, 8), lineMat);
    vBar.position.set(mx, height * 0.5, 0);
    const tickTop = new THREE.Mesh(new THREE.BoxGeometry(0.11 * s, 0.012, 0.012), lineMat);
    tickTop.position.set(mx, height, 0);
    const tickBot = new THREE.Mesh(new THREE.BoxGeometry(0.11 * s, 0.012, 0.012), lineMat);
    tickBot.position.set(mx, 0.01, 0);
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: getScaleLabelTex('1,7M'), transparent: true }));
    badge.scale.set(0.32, 0.13, 1);
    badge.position.set(mx + 0.17, height * 0.82, 0);
    measureGroup.add(vBar, tickTop, tickBot, badge);
    g.add(measureGroup);
  }

  return { group: g, head, torso, armL, armR, measureGroup, footRing, bodyMat };
}

// Build one L-shaped Laser-Etched Gold Corner Clamp (#FACC15)
function makeGoldClamp(sx, sy, sz, armLen = 0.34, thick = 0.042, goldMat) {
  const g = new THREE.Group();
  const bx = new THREE.Mesh(new THREE.BoxGeometry(armLen, thick, thick), goldMat);
  bx.position.set(-sx * (armLen * 0.5 - thick * 0.5), 0, 0);
  const by = new THREE.Mesh(new THREE.BoxGeometry(thick, armLen, thick), goldMat);
  by.position.set(0, -sy * (armLen * 0.5 - thick * 0.5), 0);
  const bz = new THREE.Mesh(new THREE.BoxGeometry(thick, thick, armLen), goldMat);
  bz.position.set(0, 0, -sz * (armLen * 0.5 - thick * 0.5));
  // Small glowing laser rivet at corner joint
  const rivet = new THREE.Mesh(
    new THREE.BoxGeometry(thick * 1.28, thick * 1.28, thick * 1.28),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#fef08a').multiplyScalar(1.35) })
  );
  g.add(bx, by, bz, rivet);
  return g;
}

export function buildSimCubeRig(opts = {}) {
  const [W, H, D] = opts.size || [2.85, 2.35, 2.85];
  const root = new THREE.Group();

  // 1. Beveled Dark Obsidian Plinth (Base Slab)
  const plinthH = 0.24;
  const plinthMat = new THREE.MeshStandardMaterial({
    color: '#091529',
    roughness: 0.35,
    metalness: 0.65,
    emissive: '#071c36',
    emissiveIntensity: 0.35,
  });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.14, plinthH, D + 0.14), plinthMat);
  plinth.position.y = -H * 0.5 - plinthH * 0.5;
  root.add(plinth);

  // Top surface etched micro-grid deck
  const deck = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshStandardMaterial({
      map: getGridTex(),
      roughness: 0.45,
      metalness: 0.35,
    })
  );
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = -H * 0.5 + 0.005;
  root.add(deck);

  // Subtle cyan under-glow rim around plinth
  const rimGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(W + 0.15, plinthH + 0.01, D + 0.15));
  const plinthRim = new THREE.LineSegments(
    rimGeo,
    new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.58 })
  );
  plinthRim.position.copy(plinth.position);
  root.add(plinthRim);

  // 2. Translucent Glass Chamber Walls (expand outward cleanly on explode 0..1)
  const glassGroup = new THREE.Group();
  root.add(glassGroup);

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#7dd3fc',
    roughness: 0.12,
    metalness: 0.08,
    transparent: true,
    opacity: 0.09,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const edgeMat = new THREE.LineBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.38,
  });

  const makeWall = (w, h, pos, rotY, expDir) => {
    const wg = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, h)), edgeMat);
    wg.add(mesh, edges);
    wg.position.set(...pos);
    wg.rotation.y = rotY;
    wg.userData = { base: new THREE.Vector3(...pos), expDir: new THREE.Vector3(...expDir) };
    glassGroup.add(wg);
    return wg;
  };

  const walls = [];
  if (opts.glass !== false) {
    walls.push(makeWall(W, H, [0, 0, D * 0.5], 0, [0, 0, 0.72]));          // Front glass
    walls.push(makeWall(W, H, [0, 0, -D * 0.5], Math.PI, [0, 0, -0.55]));  // Back glass
    walls.push(makeWall(D, H, [W * 0.5, 0, 0], Math.PI / 2, [0.72, 0, 0])); // Right glass
    walls.push(makeWall(D, H, [-W * 0.5, 0, 0], -Math.PI / 2, [-0.55, 0, 0])); // Left glass
  }

  // Top wireframe rim (keeps cube silhouette crisp from isometric angle)
  const topRim = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(W, 0.02, D)),
    new THREE.LineBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.34 })
  );
  topRim.position.y = H * 0.5;
  root.add(topRim);

  // 3. Signature IP: 4 Laser-Etched Gold Corner Clamps (#FACC15) — front-top & front-bottom / diagonal isometric corners
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    emissive: '#d97706',
    emissiveIntensity: 0.45,
    roughness: 0.24,
    metalness: 0.88,
  });
  const clamps = [];
  if (opts.clamps !== false) {
    const cornerCoords = [
      [1, 1, 1],
      [-1, 1, 1],
      [1, -1, 1],
      [-1, -1, 1],
      [1, 1, -1],
      [-1, 1, -1],
    ];
    for (const [sx, sy, sz] of cornerCoords) {
      const c = makeGoldClamp(sx, sy, sz, 0.30, 0.036, goldMat);
      const basePos = new THREE.Vector3(sx * (W * 0.5 + 0.02), sy * (H * 0.5 + 0.02), sz * (D * 0.5 + 0.02));
      c.position.copy(basePos);
      c.userData = { base: basePos.clone(), dir: new THREE.Vector3(sx, sy * 0.5, sz).normalize() };
      root.add(c);
      clamps.push(c);
    }
  }

  // 4. Optional Clean 3D Brand / Sponsor Plinth Plaque (zero distortion!)
  if (opts.brandPlaque) {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 96;
    const c = cv.getContext('2d');
    c.fillStyle = '#061326';
    c.fillRect(0, 0, 512, 96);
    c.strokeStyle = '#facc15';
    c.lineWidth = 4;
    c.strokeRect(4, 4, 504, 88);
    c.fillStyle = '#fef08a';
    c.font = '900 34px Inter, Roboto, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(opts.brandPlaque, 256, 49);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 0.20),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    plaque.position.set(0, -H * 0.5 - plinthH * 0.5, D * 0.5 + 0.075);
    root.add(plaque);
  }

  // Content mount positioned with y = 0 at chamber floor!
  const content = new THREE.Group();
  content.position.y = -H * 0.5 + 0.01;
  root.add(content);

  // Optional 1.7m Architectural Human Silhouette on chamber floor
  let human = null;
  if (opts.human) {
    const hCfg = typeof opts.human === 'object' ? opts.human : {};
    human = makeHumanScaleRig({
      height: hCfg.height ?? 0.86,
      seated: !!hCfg.seated,
    });
    const hp = hCfg.pos || [-W * 0.30, 0, D * 0.24];
    human.group.position.set(...hp);
    human.group.rotation.y = hCfg.yaw ?? 0.45;
    content.add(human.group);
  }

  function setExplode(k) {
    const e = clamp(k, 0, 1);
    for (const w of walls) {
      w.position.copy(w.userData.base).addScaledVector(w.userData.expDir, e);
    }
    glassMat.opacity = lerp(0.09, 0.025, e);
    edgeMat.opacity = lerp(0.38, 0.15, e);
    topRim.position.y = H * 0.5 + e * 0.36;
    for (const c of clamps) {
      c.position.copy(c.userData.base).addScaledVector(c.userData.dir, e * 0.34);
    }
  }

  return {
    root,
    content,
    size: [W, H, D],
    human,
    clamps,
    walls,
    setExplode,
  };
}
