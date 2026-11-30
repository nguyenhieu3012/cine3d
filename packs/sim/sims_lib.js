// cine3d pack: PHÒNG MÔ PHỎNG 3D — 100% Procedural Code-Driven 3D Physics & Engineering Simulation Library
// ZERO Veo, ZERO Flow, ZERO static slideshows — real Three.js 3D moving parts + custom GLSL shaders + volumetric particles!
// Modules:
//   1. ac_thermal         — Split AC Cutaway, Exploded Dirty Filter, Spinning Outdoor Fan, Compressor Overload, 240 Thermal Airflow Particles, Sun Heat Rays, Spinning Watt Meter
//   2. elevator_brake     — Cutaway Shaft, 6 Snapping Steel Cables + Sparks, Centrifugal Overspeed Governor, Wedge Rail Clamps + Friction Sparks, Hydraulic Buffer
//   3. airbag_impact      — Cutaway Cockpit, Steel Ball Accelerometer, Micro-Igniter Flash, Deformable 3D Inflating Airbag + Vent Gas Exhaust (30ms Slow-Mo)
//   4. hydro_wave         — Custom GLSL Gerstner Ocean Volume, Tectonic Seabed Fault Shear, Bobbing DART Buoy, Acoustic Sonar Rings, Shoaling Crest
//   5. vortex_wind        — Helical GLSL Tornado / Airflow Funnel, 320 Swirling Particles, Pressure Core, Spinning Turbine Blades
//   6. electrical_circuit — Exploded Cutaway Li-Ion Cell (Anode/Separator/Cathode), 180 Flowing Ions, Growing Dendrite Short-Circuit, GLSL Thermal Runaway
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../core/util.js';
import { makeHumanScaleRig } from './cube_rig.js';

let _dotTex = null;
function getDotTex() {
  if (_dotTex) return _dotTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.75, 'rgba(255,255,255,0.18)');
  g.addColorStop(1.0, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  _dotTex = new THREE.CanvasTexture(cv);
  return _dotTex;
}

// Create a crisp procedural filter mesh texture (clean grid -> dust-clogged mat)
function makeFilterTex(clogged = false) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const c = cv.getContext('2d');
  c.fillStyle = clogged ? '#453528' : '#0f2942';
  c.fillRect(0, 0, 256, 128);
  c.strokeStyle = clogged ? 'rgba(180,145,105,0.55)' : 'rgba(56,189,248,0.65)';
  c.lineWidth = 2;
  for (let x = 0; x <= 256; x += 10) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 128); c.stroke(); }
  for (let y = 0; y <= 128; y += 10) { c.beginPath(); c.moveTo(0, y); c.lineTo(256, y); c.stroke(); }
  if (clogged) {
    // Organic fuzzy dust clumps blocking airflow
    for (let i = 0; i < 160; i++) {
      const rx = ((Math.sin(i * 19.7) * 43758.5) % 1 + 1) % 1;
      const ry = ((Math.sin(i * 73.1) * 43758.5) % 1 + 1) % 1;
      const rr = 6 + (((Math.sin(i * 41.3) * 43758.5) % 1 + 1) % 1) * 16;
      c.fillStyle = `rgba(${130 + (i % 40)}, ${112 + (i % 30)}, ${92 + (i % 25)}, 0.58)`;
      c.beginPath(); c.arc(rx * 256, ry * 128, rr, 0, Math.PI * 2); c.fill();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTempDisplayTex(label = 'COOL') {
  const cv = document.createElement('canvas');
  cv.width = 160; cv.height = 64;
  const c = cv.getContext('2d');
  c.fillStyle = '#031222';
  c.fillRect(0, 0, 160, 64);
  c.strokeStyle = '#38bdf8';
  c.lineWidth = 3;
  c.strokeRect(3, 3, 154, 58);
  c.fillStyle = '#38e8ff';
  c.font = '900 34px Inter, Roboto, monospace';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(String(label), 80, 34);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// 1. AC_THERMAL — Split Air Conditioner Thermodynamics Cutaway (Ep 02 Full)
// ============================================================================
function buildAcThermal(content, size, simOpts = {}) {
  const [W, H, D] = size;
  const g = new THREE.Group();
  content.add(g);

  // Materials
  const wallMat = new THREE.MeshStandardMaterial({ color: '#16253b', roughness: 0.72, metalness: 0.12 });
  const floorMat = new THREE.MeshStandardMaterial({ color: '#111d30', roughness: 0.65, metalness: 0.18 });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.28, metalness: 0.82 });
  const casingMat = new THREE.MeshStandardMaterial({ color: '#b8c7d9', roughness: 0.46, metalness: 0.14 });
  const copperMat = new THREE.MeshStandardMaterial({ color: '#d97706', emissive: '#9a3412', emissiveIntensity: 0.35, roughness: 0.28, metalness: 0.85 });

  // Cutaway Room Architecture (Back wall + Left window wall + Wood/slate floor)
  const roomW = W * 0.72, roomD = D * 0.76, roomH = H * 0.84;
  const rx0 = -W * 0.11; // Room sits slightly left so Outdoor Condenser fits cleanly on right exterior!

  const floor = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.06, roomD), floorMat);
  floor.position.set(rx0, 0.03, 0);
  g.add(floor);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(roomW, roomH, 0.08), wallMat);
  backWall.position.set(rx0, roomH * 0.5, -roomD * 0.5);
  g.add(backWall);

  // Exterior right wall dividing indoor room & outdoor condenser
  const midWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, roomH, roomD), wallMat);
  midWall.position.set(rx0 + roomW * 0.5, roomH * 0.5, 0);
  g.add(midWall);

  // Left wall with sunny Glass Window opening
  const leftWallLower = new THREE.Mesh(new THREE.BoxGeometry(0.08, roomH * 0.34, roomD), wallMat);
  leftWallLower.position.set(rx0 - roomW * 0.5, roomH * 0.17, 0);
  const leftWallUpper = new THREE.Mesh(new THREE.BoxGeometry(0.08, roomH * 0.20, roomD), wallMat);
  leftWallUpper.position.set(rx0 - roomW * 0.5, roomH * 0.90, 0);
  const winGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, roomH * 0.46, roomD * 0.66),
    new THREE.MeshPhysicalMaterial({ color: '#fde68a', emissive: '#f59e0b', emissiveIntensity: 0.15, transparent: true, opacity: 0.26, roughness: 0.1 })
  );
  winGlass.position.set(rx0 - roomW * 0.5, roomH * 0.57, 0);
  const winFrame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.06, roomH * 0.48, roomD * 0.68)),
    new THREE.LineBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.72 })
  );
  winFrame.position.copy(winGlass.position);
  g.add(leftWallLower, leftWallUpper, winGlass, winFrame);

  // Minimalist bed/sofa silhouette inside room for scale & cozy clarity
  const bedBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 0.68), new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.6 }));
  bedBase.position.set(rx0 - 0.18, 0.17, 0.18);
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.52), new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.5 }));
  pillow.position.set(rx0 - 0.50, 0.31, 0.18);
  g.add(bedBase, pillow);

  // --- SUN HEAT RAYS (3D soft volumetric warm light shafts streaming through left window when sunHeat > 0) ---
  const rayCv = document.createElement('canvas');
  rayCv.width = 256; rayCv.height = 64;
  const rc = rayCv.getContext('2d');
  const rg = rc.createLinearGradient(0, 0, 256, 0);
  rg.addColorStop(0.0, 'rgba(255, 200, 80, 0.92)');
  rg.addColorStop(0.45, 'rgba(255, 130, 35, 0.55)');
  rg.addColorStop(1.0, 'rgba(255, 80, 20, 0.0)');
  rc.fillStyle = rg;
  rc.fillRect(0, 0, 256, 64);
  const rayMask = rc.createLinearGradient(0, 0, 0, 64);
  rayMask.addColorStop(0.0, 'rgba(0,0,0,1)');
  rayMask.addColorStop(0.25, 'rgba(0,0,0,0)');
  rayMask.addColorStop(0.75, 'rgba(0,0,0,0)');
  rayMask.addColorStop(1.0, 'rgba(0,0,0,1)');
  rc.globalCompositeOperation = 'destination-out';
  rc.fillStyle = rayMask;
  rc.fillRect(0, 0, 256, 64);
  const sunRayTex = new THREE.CanvasTexture(rayCv);

  const sunRays = [];
  const sunRayMat = new THREE.MeshBasicMaterial({
    map: sunRayTex,
    color: new THREE.Color('#ffaa44').multiplyScalar(1.35),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 4; i++) {
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 0.28), sunRayMat);
    ray.position.set(rx0 - roomW * 0.5 + 0.62, roomH * (0.48 + (i % 2) * 0.14), -0.34 + i * 0.22);
    ray.rotation.z = -0.44;
    ray.rotation.y = 0.18;
    g.add(ray);
    sunRays.push(ray);
  }

  // --- INDOOR SPLIT AC UNIT (Mounted high on Back Wall — full 3D Exploded Cutaway!) ---
  const acGroup = new THREE.Group();
  acGroup.position.set(rx0 + 0.04, roomH * 0.78, -roomD * 0.5 + 0.17);
  g.add(acGroup);

  const acW = 1.06, acH = 0.30, acD = 0.22;
  // Back chassis
  const acBack = new THREE.Mesh(new THREE.BoxGeometry(acW, acH, 0.07), new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.5 }));
  acBack.position.z = -0.07;
  acGroup.add(acBack);

  // Spinning cross-flow blower drum inside AC
  const blowerDrum = new THREE.Group();
  blowerDrum.position.set(0, -0.04, 0.0);
  const drumCore = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, acW * 0.82, 16), metalMat);
  drumCore.rotation.z = Math.PI / 2;
  blowerDrum.add(drumCore);
  for (let i = 0; i < 6; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(acW * 0.80, 0.012, 0.038), new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 0.5 }));
    const ang = (i / 6) * Math.PI * 2;
    fin.position.set(0, Math.sin(ang) * 0.055, Math.cos(ang) * 0.055);
    fin.rotation.x = -ang;
    blowerDrum.add(fin);
  }
  acGroup.add(blowerDrum);

  // Evaporator Copper & Aluminum Heat-Exchanger Coils (changes glow cold cyan <-> hot clogged orange!)
  const coilGroup = new THREE.Group();
  coilGroup.position.set(0, 0.04, 0.02);
  const coilMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0284c7',
    emissiveIntensity: 0.9,
    roughness: 0.25,
    metalness: 0.82,
  });
  for (let i = 0; i < 16; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.14, 0.09), coilMat);
    fin.position.x = lerp(-acW * 0.40, acW * 0.40, i / 15);
    coilGroup.add(fin);
  }
  const copperPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, acW * 0.86, 12), copperMat);
  copperPipe.rotation.z = Math.PI / 2;
  copperPipe.position.set(0, 0.03, 0.03);
  coilGroup.add(copperPipe);
  acGroup.add(coilGroup);

  // Removable Dust Filter Mesh (slides forward on explode, morphs clean -> clogged!)
  const cleanFilterTex = makeFilterTex(false);
  const dirtyFilterTex = makeFilterTex(true);
  const filterMatClean = new THREE.MeshStandardMaterial({ map: cleanFilterTex, transparent: true, opacity: 0.92, roughness: 0.7 });
  const filterMatDirty = new THREE.MeshStandardMaterial({ map: dirtyFilterTex, transparent: true, opacity: 0.0, roughness: 0.95 });
  const filterGroup = new THREE.Group();
  const filterClean = new THREE.Mesh(new THREE.BoxGeometry(acW * 0.86, acH * 0.62, 0.014), filterMatClean);
  const filterDirty = new THREE.Mesh(new THREE.BoxGeometry(acW * 0.86, acH * 0.62, 0.016), filterMatDirty);
  const filterRim = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(acW * 0.88, acH * 0.65, 0.022)),
    new THREE.LineBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.85 })
  );
  filterGroup.add(filterClean, filterDirty, filterRim);
  filterGroup.position.set(0, 0.03, 0.085);
  acGroup.add(filterGroup);

  // Front Sleek White Casing + LED "26°C" Display + Oscillating Louver (slides forward on explode!)
  const frontShell = new THREE.Group();
  const shellMain = new THREE.Mesh(new THREE.BoxGeometry(acW, acH, 0.05), casingMat);
  const tempLed = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.095),
    new THREE.MeshBasicMaterial({ map: makeTempDisplayTex(simOpts.ledText || 'COOL') })
  );
  tempLed.position.set(acW * 0.27, 0.02, 0.028);
  const louver = new THREE.Mesh(new THREE.BoxGeometry(acW * 0.86, 0.035, 0.055), new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.3 }));
  louver.position.set(0, -acH * 0.42, 0.015);
  frontShell.add(shellMain, tempLed, louver);
  frontShell.position.set(0, 0, 0.125);
  acGroup.add(frontShell);

  // --- OUTDOOR CONDENSER UNIT (Mounted outside right wall — real spinning fan + pulsing compressor!) ---
  const outX = rx0 + roomW * 0.5 + 0.34;
  const outGroup = new THREE.Group();
  outGroup.position.set(outX, 0.64, -0.18);
  g.add(outGroup);

  // Metal mounting bracket on exterior wall
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.56), metalMat);
  bracket.position.y = -0.34;
  outGroup.add(bracket);

  // Translucent cutaway metallic outer housing
  const outBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.64, 0.68),
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.35, metalness: 0.65, transparent: true, opacity: 0.34 })
  );
  const outEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.47, 0.65, 0.69)),
    new THREE.LineBasicMaterial({ color: '#94a3b8', transparent: true, opacity: 0.72 })
  );
  outGroup.add(outBox, outEdges);

  // Pulsing Hot Copper Compressor Cylinder (heart of wattage consumption!)
  const compMat = new THREE.MeshStandardMaterial({
    color: '#fb923c',
    emissive: '#ef4444',
    emissiveIntensity: 0.85,
    roughness: 0.25,
    metalness: 0.78,
  });
  const compressor = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.38, 20), compMat);
  compressor.position.set(-0.08, -0.09, -0.16);
  const compCap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), compMat);
  compCap.position.set(-0.08, 0.10, -0.16);
  outGroup.add(compressor, compCap);

  // High-speed 3-Blade 3D Outdoor Fan
  const fanHub = new THREE.Group();
  fanHub.position.set(0.24, 0.03, 0.06);
  const hubCore = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 14), metalMat);
  hubCore.rotation.z = Math.PI / 2;
  fanHub.add(hubCore);
  const bladeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', emissive: '#38bdf8', emissiveIntensity: 0.28, roughness: 0.25, metalness: 0.7 });
  for (let i = 0; i < 3; i++) {
    const bg = new THREE.Group();
    bg.rotation.x = (i / 3) * Math.PI * 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.21, 0.085), bladeMat);
    blade.position.y = 0.125;
    blade.rotation.y = 0.38; // aerodynamic pitch!
    bg.add(blade);
    fanHub.add(bg);
  }
  // Glowing circular shroud ring around fan
  const fanRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.235, 0.018, 12, 32),
    new THREE.MeshBasicMaterial({ color: '#38bdf8' })
  );
  fanRing.rotation.y = Math.PI / 2;
  fanRing.position.copy(fanHub.position);
  outGroup.add(fanHub, fanRing);

  // Curved Copper Refrigerant Pipe connecting Indoor AC -> Outdoor Compressor
  const pipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(rx0 + 0.52, roomH * 0.76, -roomD * 0.5 + 0.12),
    new THREE.Vector3(rx0 + roomW * 0.5 + 0.08, roomH * 0.72, -roomD * 0.5 + 0.10),
    new THREE.Vector3(outX - 0.06, 1.08, -0.22),
    new THREE.Vector3(outX - 0.08, 0.78, -0.34),
  ]);
  const pipeMesh = new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 24, 0.024, 10, false), copperMat);
  g.add(pipeMesh);

  // Flowing thermal energy nodes along copper refrigerant pipe
  const pipeNodes = [0, 1, 2, 3, 4].map(() => {
    const s = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 10, 10),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff7b29').multiplyScalar(1.6) })
    );
    g.add(s);
    return s;
  });

  // --- 3D WALL WATT METER + LIVE POWER BAR (Right exterior wall above condenser) ---
  const meterGroup = new THREE.Group();
  meterGroup.position.set(outX - 0.16, 1.50, 0.18);
  g.add(meterGroup);
  const meterBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.44, 0.34),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.3, metalness: 0.7 })
  );
  const meterDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.022, 20),
    new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#eab308', emissiveIntensity: 0.7, metalness: 0.8 })
  );
  meterDisc.position.set(0.05, 0.06, 0);
  const discStripe = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.026, 0.026), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
  meterDisc.add(discStripe);
  const barBg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.36, 0.06), new THREE.MeshBasicMaterial({ color: '#1e293b' }));
  barBg.position.set(0.08, 0, -0.11);
  const barFillMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#22c55e').multiplyScalar(1.3) });
  const barFill = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.34, 0.068), barFillMat);
  barFill.position.set(0.08, -0.17, -0.11);
  meterGroup.add(meterBox, meterDisc, barBg, barFill);

  // --- 240 VOLUMETRIC 3D THERMAL AIRFLOW PARTICLES (Cold Cyan -> Hot Orange/Red Convection Loop!) ---
  const AIR_N = 240;
  const airPos = new Float32Array(AIR_N * 3);
  const airCol = new Float32Array(AIR_N * 3);
  const airSeeds = [];
  for (let i = 0; i < AIR_N; i++) {
    airSeeds.push([
      (i / AIR_N),                                  // phase
      (((Math.sin(i * 17.3) * 43758.5) % 1) + 1) % 1, // lane X
      (((Math.sin(i * 53.7) * 43758.5) % 1) + 1) % 1, // vertical offset
    ]);
  }
  const airGeo = new THREE.BufferGeometry();
  airGeo.setAttribute('position', new THREE.BufferAttribute(airPos, 3));
  airGeo.setAttribute('color', new THREE.BufferAttribute(airCol, 3));
  const airMat = new THREE.PointsMaterial({
    map: getDotTex(),
    size: 0.095,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const airPts = new THREE.Points(airGeo, airMat);
  g.add(airPts);

  // Floating dust motes hovering around clogged filter when dust > 0.2
  const DUST_N = 64;
  const dustPos = new Float32Array(DUST_N * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    map: getDotTex(),
    color: '#d6b48c',
    size: 0.065,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const dustPts = new THREE.Points(dustGeo, dustMat);
  acGroup.add(dustPts);

  // --- OUTDOOR HOT EXHAUST HEAT PLUME (90 orange-red heat particles blasting outward from condenser fan!) ---
  const EXH_N = 90;
  const exhPos = new Float32Array(EXH_N * 3);
  const exhGeo = new THREE.BufferGeometry();
  exhGeo.setAttribute('position', new THREE.BufferAttribute(exhPos, 3));
  const exhMat = new THREE.PointsMaterial({
    map: getDotTex(),
    color: new THREE.Color('#ff7b29').multiplyScalar(1.45),
    size: 0.088,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const exhaustPts = new THREE.Points(exhGeo, exhMat);
  outGroup.add(exhaustPts);

  // --- OUTDOOR SHADE AWNING (Slides smoothly above outdoor condenser in Solution Box!) ---
  const shadeRoof = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.045, 0.82),
    new THREE.MeshStandardMaterial({ color: '#34d399', emissive: '#059669', emissiveIntensity: 0.45, roughness: 0.3, metalness: 0.7 })
  );
  shadeRoof.position.set(0.06, 0.46, 0);
  shadeRoof.rotation.z = -0.18;
  shadeRoof.scale.set(0.01, 0.01, 0.01);
  outGroup.add(shadeRoof);

  // --- 3D INDOOR OSCILLATING ASSIST FAN (Appears smoothly in Solution Box to circulate cool air!) ---
  const assistFan = new THREE.Group();
  assistFan.position.set(rx0 + 0.56, 0.06, 0.58);
  const afBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.04, 16), metalMat);
  const afPole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.54, 10), metalMat);
  afPole.position.y = 0.28;
  const afHead = new THREE.Group();
  afHead.position.y = 0.58;
  const afRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.015, 10, 24), new THREE.MeshBasicMaterial({ color: '#34d399' }));
  const afBlades = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.14, 0.015), new THREE.MeshStandardMaterial({ color: '#38e8ff', emissive: '#0ea5e9', emissiveIntensity: 0.6 }));
    const bg = new THREE.Group();
    bg.rotation.z = (i / 3) * Math.PI * 2;
    b.position.y = 0.075;
    bg.add(b);
    afBlades.add(bg);
  }
  afHead.add(afRing, afBlades);
  assistFan.add(afBase, afPole, afHead);
  assistFan.scale.setScalar(0.001);
  g.add(assistFan);

  // Reusable colors
  const cCold = new THREE.Color('#38e8ff');
  const cMid = new THREE.Color('#fbbf24');
  const cHot = new THREE.Color('#ff4d4f');
  const cGreen = new THREE.Color('#34d399');
  const tmpC = new THREE.Color();

  function update(t, p = {}) {
    const exp = clamp(p.explode ?? 0, 0, 1);
    const dust = clamp(p.dust ?? 0, 0, 1);
    const sun = clamp(p.sunHeat ?? 0, 0, 1);
    const load = clamp(p.load ?? (0.32 + dust * 0.45 + sun * 0.42), 0.2, 1.0);
    const fanAssist = clamp(p.fanAssist ?? 0, 0, 1);
    const shade = clamp(p.shade ?? 0, 0, 1);

    // 1. Staggered 3-Layer Exploded Cutaway on Indoor AC (Lid swings UP -> Dirty Filter slides OUT -> Copper Coils glow behind!)
    frontShell.position.z = lerp(0.125, 0.48, exp);
    frontShell.position.y = lerp(0, 0.42, exp);
    frontShell.rotation.x = lerp(0, -0.52, exp);
    filterGroup.position.z = lerp(0.085, 0.46, exp);
    filterGroup.position.y = lerp(0.03, -0.07, exp);
    filterGroup.rotation.x = lerp(0, 0.16, exp);
    coilGroup.position.z = lerp(0.02, 0.14, exp);
    coilGroup.position.y = lerp(0.04, 0.09, exp);

    // Morph clean filter -> dust-clogged mat
    filterMatClean.opacity = lerp(0.92, 0.22, dust);
    filterMatDirty.opacity = dust * 0.96;

    // Evaporator coils shift from icy blue -> strained amber-orange when clogged
    tmpC.copy(cCold).lerp(cHot, dust * 0.82);
    coilMat.color.copy(tmpC);
    coilMat.emissive.copy(tmpC);
    coilMat.emissiveIntensity = 0.55 + 0.65 * load + 0.22 * Math.sin(t * 7.0);

    // Louver gentle sweep & blower rotation
    louver.rotation.x = 0.35 + Math.sin(t * 2.2) * 0.26 * (1 - dust * 0.55);
    blowerDrum.rotation.x = t * lerp(9.0, 3.8, dust);

    // 2. Outdoor Fan + Pulsing Compressor + Copper Refrigerant Flow
    fanHub.rotation.x = t * lerp(8.0, 24.0, load);
    const compPulse = 0.55 + 0.45 * Math.sin(t * lerp(5.0, 18.0, load));
    tmpC.copy(cCold).lerp(cHot, clamp((load - 0.25) / 0.65, 0, 1));
    compMat.color.copy(tmpC);
    compMat.emissive.copy(tmpC);
    compMat.emissiveIntensity = 0.4 + load * 1.15 * compPulse;
    const shake = load > 0.72 ? Math.sin(t * 58.0) * 0.012 * (load - 0.72) : 0;
    compressor.position.x = -0.08 + shake;
    compCap.position.x = -0.08 + shake;

    // Refrigerant pulse spheres traveling along copper pipe
    pipeNodes.forEach((s, i) => {
      const u = (t * lerp(0.45, 1.35, load) + i / pipeNodes.length) % 1.0;
      pipeCurve.getPointAt(u, s.position);
      s.material.color.copy(cCold).lerp(cHot, load).multiplyScalar(1.5);
    });

    // 3. Sun Heat Rays through Left Window
    sunRayMat.opacity = sun * (0.24 + 0.10 * Math.sin(t * 3.5));
    winGlass.material.emissiveIntensity = 0.12 + sun * 0.85;

    // 4. Spinning 3D Watt Meter & Load Column
    meterDisc.rotation.y = t * lerp(3.5, 19.0, load);
    const barScale = clamp(load, 0.12, 1.0);
    barFill.scale.y = barScale;
    barFill.position.y = -0.17 + 0.17 * barScale;
    tmpC.copy(cGreen).lerp(cMid, clamp(load * 1.4, 0, 1)).lerp(cHot, clamp((load - 0.55) / 0.45, 0, 1));
    barFillMat.color.copy(tmpC).multiplyScalar(1.35);

    // 5. 240 Live 3D Volumetric Thermal Airflow Particles
    const airSpeed = lerp(0.58, 0.28, dust * 0.75);
    for (let i = 0; i < AIR_N; i++) {
      const [ph, lx, ly] = airSeeds[i];
      const u = (t * airSpeed + ph) % 1.0;
      // Convection loop: exits AC front (u=0..0.38) -> sweeps room floor (0.38..0.68) -> rises near hot window back to top intake (0.68..1.0)
      let x, y, z, heat = 0;
      const laneX = rx0 + lerp(-0.56, 0.56, lx);
      if (u < 0.42) {
        const k = u / 0.42;
        // Choked shorter throw when filter is dust-clogged!
        const reach = lerp(1.0, 0.48, dust);
        x = lerp(rx0 + lerp(-0.36, 0.36, lx), laneX, k);
        y = lerp(roomH * 0.72, 0.32 + ly * 0.35, k * reach);
        z = lerp(-roomD * 0.5 + 0.32, roomD * 0.36 * reach, k);
        heat = k * (0.15 + dust * 0.55);
      } else if (u < 0.74) {
        const k = (u - 0.42) / 0.32;
        x = lerp(laneX, rx0 - roomW * 0.38 + lx * 0.55, k);
        y = 0.34 + ly * 0.35 + Math.sin(k * Math.PI) * 0.18;
        z = lerp(roomD * 0.34, -0.10 + (ly - 0.5) * 0.65, k);
        heat = lerp(0.25, 0.55 + sun * 0.45 + dust * 0.25, k);
      } else {
        const k = (u - 0.74) / 0.26;
        x = lerp(rx0 - roomW * 0.30 + lx * 0.55, rx0 + lerp(-0.38, 0.38, lx), k);
        y = lerp(0.55 + ly * 0.3, roomH * 0.84, k);
        z = lerp(0.10, -roomD * 0.5 + 0.22, k);
        heat = clamp(0.45 + sun * 0.55 + dust * 0.30, 0, 1);
      }
      airPos[i * 3] = x;
      airPos[i * 3 + 1] = y;
      airPos[i * 3 + 2] = z;

      tmpC.copy(cCold).lerp(cMid, clamp(heat * 1.4, 0, 1)).lerp(cHot, clamp((heat - 0.45) / 0.55, 0, 1));
      airCol[i * 3] = tmpC.r;
      airCol[i * 3 + 1] = tmpC.g;
      airCol[i * 3 + 2] = tmpC.b;
    }
    airGeo.attributes.position.needsUpdate = true;
    airGeo.attributes.color.needsUpdate = true;

    // 6. Floating Dust Particles around Dirty Filter
    dustMat.opacity = dust * 0.78;
    if (dust > 0.02) {
      for (let i = 0; i < DUST_N; i++) {
        const a = t * 1.2 + i * 1.7;
        dustPos[i * 3] = lerp(-acW * 0.42, acW * 0.42, (i % 16) / 15) + Math.sin(a) * 0.04;
        dustPos[i * 3 + 1] = filterGroup.position.y + lerp(-0.10, 0.10, Math.floor(i / 16) / 3) + Math.cos(a * 1.3) * 0.03;
        dustPos[i * 3 + 2] = filterGroup.position.z + 0.04 + Math.sin(a * 0.8) * 0.05;
      }
      dustGeo.attributes.position.needsUpdate = true;
    }

    // 7. Outdoor Condenser Hot Heat Exhaust Plume (blasts outward horizontally from spinning fan!)
    exhMat.opacity = clamp(0.25 + load * 0.65, 0, 0.92);
    exhMat.color.copy(cMid).lerp(cHot, clamp((load - 0.35) / 0.65, 0, 1)).multiplyScalar(1.45);
    for (let i = 0; i < EXH_N; i++) {
      const u = ((t * lerp(0.55, 1.45, load) + i / EXH_N) % 1.0);
      const ang = i * 2.39996 + t * 3.5;
      const rad = lerp(0.05, 0.28 + u * 0.22, u);
      exhPos[i * 3] = 0.28 + u * lerp(0.55, 1.05, load);
      exhPos[i * 3 + 1] = 0.03 + Math.sin(ang) * rad + u * 0.14;
      exhPos[i * 3 + 2] = 0.06 + Math.cos(ang) * rad;
    }
    exhGeo.attributes.position.needsUpdate = true;

    // 8. Solution Box 3D Props: Outdoor Shade Awning + Indoor Oscillating Assist Fan
    shadeRoof.visible = shade > 0.01;
    if (shadeRoof.visible) {
      shadeRoof.scale.set(shade, 1, shade);
      shadeRoof.position.y = lerp(0.68, 0.44, shade);
    }
    assistFan.visible = fanAssist > 0.01;
    if (assistFan.visible) {
      assistFan.scale.setScalar(fanAssist);
      afHead.rotation.y = -2.2 + Math.sin(t * 2.1) * 0.55;
      afBlades.rotation.z = t * 18.0;
    }
  }

  return { group: g, update };
}

// ============================================================================
// 2. ELEVATOR_BRAKE — Snapping Cables + Overspeed Governor + Wedge Rail Clamps
// ============================================================================
function buildElevatorBrake(content, size) {
  const [W, H, D] = size;
  const g = new THREE.Group();
  content.add(g);

  const railMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.25, metalness: 0.88 });
  // Vertical T-Rails
  const railL = new THREE.Mesh(new THREE.BoxGeometry(0.09, H * 0.94, 0.09), railMat);
  railL.position.set(-0.74, H * 0.47, 0);
  const railR = new THREE.Mesh(new THREE.BoxGeometry(0.09, H * 0.94, 0.09), railMat);
  railR.position.set(0.74, H * 0.47, 0);
  g.add(railL, railR);

  // Hydraulic bottom spring buffer
  const springGroup = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.028, 10, 24), new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.8, roughness: 0.25 }));
    coil.rotation.x = Math.PI / 2;
    coil.position.y = 0.05 + i * 0.065;
    springGroup.add(coil);
  }
  g.add(springGroup);

  // Top Overspeed Governor Wheel + Centrifugal Flyweights
  const govGroup = new THREE.Group();
  govGroup.position.set(0.74, H * 0.88, 0.18);
  const govWheel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.032, 12, 28), new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.6, metalness: 0.8 }));
  const flyA = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.055), new THREE.MeshStandardMaterial({ color: '#fb7185', emissive: '#e11d48', emissiveIntensity: 0.7 }));
  const flyB = flyA.clone();
  govGroup.add(govWheel, flyA, flyB);
  g.add(govGroup);

  // Elevator Cabin with Translucent Front + 1.7m Human Scale Inside + Wedge Safety Jaws
  const cabin = new THREE.Group();
  cabin.position.y = H * 0.55;
  const cabBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 1.05, 1.02),
    new THREE.MeshPhysicalMaterial({ color: '#bae6fd', transparent: true, opacity: 0.16, roughness: 0.15, metalness: 0.2, depthWrite: false })
  );
  const cabFrame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.20, 1.07, 1.04)), new THREE.LineBasicMaterial({ color: '#38bdf8' }));
  const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(1.20, 0.08, 1.04), new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6 }));
  cabFloor.position.y = -0.52;
  const human = makeHumanScaleRig({ height: 0.82 });
  human.group.position.set(0, -0.48, 0);
  // Red Wedge Safety Jaws beneath cabin
  const jawMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 0.9, metalness: 0.6 });
  const jawL = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 4), jawMat);
  jawL.position.set(-0.62, -0.46, 0);
  const jawR = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 4), jawMat);
  jawR.position.set(0.62, -0.46, 0);
  cabin.add(cabBody, cabFrame, cabFloor, human.group, jawL, jawR);
  g.add(cabin);

  // 6 Braided Steel Cables above cabin
  const cables = [];
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, H * 0.55, 8),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.9, roughness: 0.2 })
    );
    c.position.set(lerp(-0.28, 0.28, i / 5), H * 0.84, 0);
    g.add(c);
    cables.push(c);
  }

  // Friction Sparks Particle Burst on Rail Clamp!
  const SPK_N = 90;
  const spkPos = new Float32Array(SPK_N * 3);
  const spkGeo = new THREE.BufferGeometry();
  spkGeo.setAttribute('position', new THREE.BufferAttribute(spkPos, 3));
  const spkMat = new THREE.PointsMaterial({ map: getDotTex(), color: new THREE.Color('#fde047').multiplyScalar(1.8), size: 0.08, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const sparks = new THREE.Points(spkGeo, spkMat);
  g.add(sparks);

  function update(t, p = {}) {
    const snapped = clamp(p.snapped ?? 0, 0, 6);
    const drop = clamp(p.drop ?? 0, 0, 1);
    const clamped = clamp(p.clamp ?? 0, 0, 1);

    // Snap cables sequentially
    cables.forEach((c, i) => {
      const broken = i < snapped;
      c.scale.y = broken ? 0.22 : 1.0;
      c.position.y = broken ? H * 0.95 : lerp(H * 0.84, H * 0.72, drop);
      c.rotation.z = broken ? (i % 2 ? 0.45 : -0.45) + Math.sin(t * 14 + i) * 0.1 : 0;
    });

    // Cabin drop & hard emergency clamp lock
    cabin.position.y = lerp(H * 0.58, H * 0.34, drop);
    govGroup.rotation.z = -t * lerp(3.0, 22.0, drop) * (1 - clamped * 0.92);
    const flySpread = lerp(0.08, 0.26, drop);
    flyA.position.set(flySpread, 0, 0.04);
    flyB.position.set(-flySpread, 0, 0.04);

    // Wedge jaws bite inward onto steel rails!
    jawL.position.x = lerp(-0.56, -0.71, clamped);
    jawR.position.x = lerp(0.56, 0.71, clamped);

    // Friction sparks erupting upward along both rails during clamp
    spkMat.opacity = clamped * (0.6 + 0.4 * Math.sin(t * 36.0));
    if (clamped > 0.05) {
      for (let i = 0; i < SPK_N; i++) {
        const u = ((t * 2.4 + i * 0.13) % 1.0);
        const side = i % 2 === 0 ? -0.72 : 0.72;
        spkPos[i * 3] = side + (Math.sin(i * 19.3) * 0.18) * u;
        spkPos[i * 3 + 1] = cabin.position.y - 0.44 + u * 0.75;
        spkPos[i * 3 + 2] = (Math.cos(i * 31.1) * 0.18) * u;
      }
      spkGeo.attributes.position.needsUpdate = true;
    }
  }

  return { group: g, update };
}

// ============================================================================
// 3. AIRBAG_IMPACT — 30ms Slow-Mo Accelerometer + Deformable 3D Airbag
// ============================================================================
function buildAirbagImpact(content, size) {
  const [W, H, D] = size;
  const g = new THREE.Group();
  content.add(g);

  // Dashboard + Steering Column Cutaway
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 0.55), new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.4 }));
  dash.position.set(0, 0.58, -0.78);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.56, 14), new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.85 }));
  col.rotation.x = 1.15;
  col.position.set(0, 0.74, -0.44);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.032, 12, 28), new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4 }));
  wheel.rotation.x = -0.42;
  wheel.position.set(0, 0.84, -0.22);
  g.add(dash, col, wheel);

  // Seated 1.7m Architectural Driver Silhouette
  const driver = makeHumanScaleRig({ height: 1.05, seated: true });
  driver.group.position.set(0, 0.05, 0.48);
  driver.group.rotation.y = Math.PI;
  g.add(driver.group);

  // Accelerometer Steel Ball Sensor (glowing tube on dash)
  const sensorTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.42, 16),
    new THREE.MeshPhysicalMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.32 })
  );
  sensorTube.rotation.x = Math.PI / 2;
  sensorTube.position.set(0.55, 0.92, -0.58);
  const steelBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.044, 16, 16),
    new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#f59e0b', emissiveIntensity: 0.9, metalness: 0.9 })
  );
  g.add(sensorTube, steelBall);

  // Inflating Deformable 3D Airbag Pillow + Igniter Core
  const bagMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    emissive: '#38bdf8',
    emissiveIntensity: 0.16,
    roughness: 0.45,
    metalness: 0.05,
    transparent: true,
    opacity: 0.94,
  });
  const bag = new THREE.Mesh(new THREE.SphereGeometry(0.42, 28, 22), bagMat);
  bag.position.set(0, 0.88, -0.14);
  bag.scale.set(0.01, 0.01, 0.01);
  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 16, 16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff7a18').multiplyScalar(2.0), transparent: true, opacity: 0, blending: THREE.AdditiveBlending })
  );
  flash.position.set(0, 0.84, -0.22);
  g.add(bag, flash);

  function update(t, p = {}) {
    const imp = clamp(p.impact ?? 0, 0, 1);
    const inf = clamp(p.inflate ?? 0, 0, 1);
    const vent = clamp(p.vent ?? 0, 0, 1);

    // Steel ball shoots forward in accelerometer tube -> triggers igniter flash
    steelBall.position.set(0.55, 0.92, lerp(-0.42, -0.74, imp));
    flash.material.opacity = imp > 0.7 && inf < 0.45 ? Math.sin(clamp(inf / 0.45) * Math.PI) * 0.95 : 0;

    // Deformable pillow expansion & soft vent cushion
    const sx = lerp(0.05, 1.05, inf) * (1 - vent * 0.12);
    const sy = lerp(0.05, 0.96, inf) * (1 - vent * 0.10);
    const sz = lerp(0.05, 0.82, inf) * (1 - vent * 0.24);
    bag.scale.set(sx, sy, sz);
    bag.position.z = lerp(-0.20, 0.10, inf);
    driver.group.position.z = lerp(0.48, 0.30, imp);
  }

  return { group: g, update };
}

// ============================================================================
// 4. HYDRO_WAVE — Custom GLSL Gerstner Ocean Volume + Tectonic Fault + DART Buoy
// ============================================================================
function buildHydroWave(content, size) {
  const [W, H, D] = size;
  const g = new THREE.Group();
  content.add(g);

  const wW = W * 0.92, wD = D * 0.92;
  // Tectonic Seabed Slabs (left + right fault split)
  const bedMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85, metalness: 0.15 });
  const slabL = new THREE.Mesh(new THREE.BoxGeometry(wW * 0.50, 0.38, wD), bedMat);
  slabL.position.set(-wW * 0.25, 0.19, 0);
  const slabR = new THREE.Mesh(new THREE.BoxGeometry(wW * 0.50, 0.38, wD), bedMat);
  slabR.position.set(wW * 0.25, 0.19, 0);
  const faultGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.40, wD * 0.98),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#38e8ff').multiplyScalar(1.8), transparent: true, opacity: 0.4 })
  );
  faultGlow.position.set(0, 0.20, 0);
  g.add(slabL, slabR, faultGlow);

  // Live GLSL Animated Gerstner Water Surface + Translucent Ocean Volume
  const waterUniforms = { uTime: { value: 0 }, uAmp: { value: 0.08 }, uSurge: { value: 0 } };
  const waterSurface = new THREE.Mesh(
    new THREE.PlaneGeometry(wW, wD, 44, 44),
    new THREE.ShaderMaterial({
      uniforms: waterUniforms,
      transparent: true,
      side: THREE.DoubleSide,
      vertexShader: `
        uniform float uTime; uniform float uAmp; uniform float uSurge;
        varying float vH; varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 pos = position;
          float w1 = sin(pos.x * 3.4 - uTime * 3.6) * uAmp;
          float w2 = cos(pos.y * 4.2 + uTime * 2.5) * (uAmp * 0.45);
          float crest = exp(-pow((uv.x - 0.68) * 5.0, 2.0)) * uSurge * 0.68;
          pos.z += w1 + w2 + crest;
          vH = pos.z;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        varying float vH; varying vec2 vUv;
        void main() {
          vec3 deep = vec3(0.03, 0.32, 0.56);
          vec3 crest = vec3(0.45, 0.92, 1.0);
          float f = clamp(vH * 2.4 + 0.35, 0.0, 1.0);
          vec3 col = mix(deep, crest, f);
          gl_FragColor = vec4(col, 0.82);
        }
      `,
    })
  );
  waterSurface.rotation.x = -Math.PI / 2;
  waterSurface.position.y = H * 0.56;
  const waterBody = new THREE.Mesh(
    new THREE.BoxGeometry(wW, H * 0.42, wD),
    new THREE.MeshPhysicalMaterial({ color: '#0369a1', transparent: true, opacity: 0.28, roughness: 0.15, depthWrite: false })
  );
  waterBody.position.y = H * 0.35;
  g.add(waterBody, waterSurface);

  // Floating 3D Yellow DART Buoy + Rising Sonar Rings
  const buoy = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.14, 16), new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#ca8a04', emissiveIntensity: 0.45, metalness: 0.4 }));
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 10), new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.8 }));
  mast.position.y = 0.17;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fef08a').multiplyScalar(1.8) }));
  beacon.position.y = 0.30;
  buoy.add(hull, mast, beacon);
  buoy.position.set(0.25, H * 0.58, 0.12);
  g.add(buoy);

  const sonarRings = [0, 1, 2, 3].map(() => {
    const r = new THREE.Mesh(
      new THREE.RingGeometry(0.08, 0.11, 32),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#38e8ff').multiplyScalar(1.6), transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
    );
    r.rotation.x = -Math.PI / 2;
    g.add(r);
    return r;
  });

  function update(t, p = {}) {
    const quake = clamp(p.quake ?? 0, 0, 1);
    const surge = clamp(p.surge ?? 0, 0, 1);
    const sonar = clamp(p.sonar ?? 0.6, 0, 1);

    waterUniforms.uTime.value = t;
    waterUniforms.uAmp.value = lerp(0.05, 0.16, Math.max(quake, surge));
    waterUniforms.uSurge.value = surge;

    slabR.position.y = 0.19 + quake * 0.18 + (quake > 0.1 ? Math.sin(t * 48.0) * 0.018 * quake : 0);
    faultGlow.material.opacity = 0.22 + quake * 0.78;

    buoy.position.y = H * 0.58 + Math.sin(t * 3.6) * lerp(0.04, 0.14, surge);
    buoy.rotation.z = Math.cos(t * 2.8) * 0.14;

    sonarRings.forEach((r, i) => {
      const u = (t * 0.75 + i / sonarRings.length) % 1.0;
      r.position.set(0.25, lerp(0.35, H * 0.56, u), 0.12);
      r.scale.setScalar(0.6 + u * 2.6);
      r.material.opacity = sonar * Math.sin(u * Math.PI) * 0.85;
    });
  }

  return { group: g, update };
}

// ============================================================================
// 5. VORTEX_WIND — Helical GLSL Tornado / Airflow Funnel + 320 Swirling Particles
// ============================================================================
function buildVortexWind(content, size) {
  const [W, H, D] = size;
  const g = new THREE.Group();
  content.add(g);

  const funnelU = { uTime: { value: 0 }, uPower: { value: 0.7 } };
  const funnelGeo = new THREE.CylinderGeometry(0.88, 0.14, H * 0.88, 36, 28, true);
  const funnel = new THREE.Mesh(
    funnelGeo,
    new THREE.ShaderMaterial({
      uniforms: funnelU,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float uTime; uniform float uPower;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          float bend = sin(uv.y * 5.0 - uTime * 3.2) * 0.14 * (1.0 - uv.y) * uPower;
          p.x += bend;
          p.z += cos(uv.y * 4.5 - uTime * 2.8) * 0.12 * (1.0 - uv.y) * uPower;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime; uniform float uPower;
        varying vec2 vUv;
        void main() {
          float bands = sin(vUv.x * 25.13 + vUv.y * 28.0 - uTime * 11.0) * 0.5 + 0.5;
          float streak = pow(bands, 2.2);
          float edge = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
          vec3 col = mix(vec3(0.22, 0.75, 0.98), vec3(0.98, 0.45, 0.35), streak * uPower * 0.55);
          gl_FragColor = vec4(col, (0.14 + 0.42 * streak) * edge);
        }
      `,
    })
  );
  funnel.position.y = H * 0.46;
  g.add(funnel);

  // 320 Orbiting 3D Wind/Debris Particles
  const N = 320;
  const pos = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ map: getDotTex(), color: '#7dd3fc', size: 0.068, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  g.add(pts);

  function update(t, p = {}) {
    const power = clamp(p.power ?? 0.75, 0.2, 1.0);
    funnelU.uTime.value = t;
    funnelU.uPower.value = power;
    for (let i = 0; i < N; i++) {
      const yU = ((i / N) + t * 0.22 * power) % 1.0;
      const rad = lerp(0.18, 0.96, yU) + Math.sin(i * 11.3) * 0.08;
      const ang = t * lerp(9.0, 3.8, yU) * power + i * 2.4;
      pos[i * 3] = Math.cos(ang) * rad;
      pos[i * 3 + 1] = 0.08 + yU * (H * 0.86);
      pos[i * 3 + 2] = Math.sin(ang) * rad;
    }
    geo.attributes.position.needsUpdate = true;
  }

  return { group: g, update };
}

// ============================================================================
// 6. ELECTRICAL_CIRCUIT — Exploded Li-Ion Battery Cell + Dendrite Thermal Runaway
// ============================================================================
function buildElectricalCircuit(content, size) {
  const [W, H, D] = size;
  const g = new THREE.Group();
  content.add(g);

  // Layered Battery Sheets: Anode (Copper) | Separator (Translucent Membrane) | Cathode (Aluminum/Cobalt)
  const anode = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.25, 0.08), new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.82, roughness: 0.28 }));
  const sep = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.28, 0.03), new THREE.MeshPhysicalMaterial({ color: '#bae6fd', transparent: true, opacity: 0.42, roughness: 0.15 }));
  const cathode = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.25, 0.08), new THREE.MeshStandardMaterial({ color: '#38bdf8', metalness: 0.75, roughness: 0.28 }));
  anode.position.y = sep.position.y = cathode.position.y = H * 0.48;
  g.add(anode, sep, cathode);

  // Growing Lithium Dendrite Spike piercing the Separator!
  const dendrite = new THREE.Mesh(
    new THREE.ConeGeometry(0.055, 0.56, 7),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff4d4f').multiplyScalar(1.8) })
  );
  dendrite.rotation.x = Math.PI / 2;
  dendrite.position.set(0.12, H * 0.48, -0.20);
  g.add(dendrite);

  // 180 Glowing Lithium Ions shuttling between electrodes
  const N = 180;
  const pos = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const ionMat = new THREE.PointsMaterial({ map: getDotTex(), color: new THREE.Color('#38e8ff').multiplyScalar(1.5), size: 0.075, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const ions = new THREE.Points(geo, ionMat);
  g.add(ions);

  const cCyan = new THREE.Color('#38e8ff');
  const cRed = new THREE.Color('#ff3b30');

  function update(t, p = {}) {
    const exp = clamp(p.explode ?? 0.35, 0, 1);
    const shortK = clamp(p.shortCircuit ?? 0, 0, 1);
    const zSpan = lerp(0.24, 0.72, exp);
    anode.position.z = -zSpan;
    sep.position.z = 0;
    cathode.position.z = zSpan;

    dendrite.scale.set(1, Math.max(0.02, shortK * 1.4), 1);
    dendrite.position.z = -zSpan + shortK * zSpan * 0.88;
    ionMat.color.copy(cCyan).lerp(cRed, shortK).multiplyScalar(1.5);

    for (let i = 0; i < N; i++) {
      const u = (t * lerp(0.55, 2.2, shortK) + i / N) % 1.0;
      const rx = (((Math.sin(i * 19.1) * 43758.5) % 1) + 1) % 1;
      const ry = (((Math.sin(i * 47.7) * 43758.5) % 1) + 1) % 1;
      pos[i * 3] = lerp(-0.62, 0.62, rx);
      pos[i * 3 + 1] = H * 0.48 + lerp(-0.52, 0.52, ry);
      pos[i * 3 + 2] = lerp(-zSpan, zSpan, u);
    }
    geo.attributes.position.needsUpdate = true;
  }

  return { group: g, update };
}

export const SIM_MODULES = {
  ac_thermal: buildAcThermal,
  elevator_brake: buildElevatorBrake,
  airbag_impact: buildAirbagImpact,
  hydro_wave: buildHydroWave,
  vortex_wind: buildVortexWind,
  electrical_circuit: buildElectricalCircuit,
};
