// cine3d demo: PHÒNG MÔ PHỎNG 3D (pack: 'sim' v2) — 6 Reusable 100% Code-Driven 3D Physics Modules Showcase
// Zero Veo, Zero Flow, Zero static plates — every scene is live procedural Three.js + custom GLSL shaders!
//   t = 0..2s : ac_thermal         (Split AC Exploded Cutaway + 240 Thermal Airflow Particles + Spinning Outdoor Fan)
//   t = 2..4s : elevator_brake     (6 Snapping Cables + Centrifugal Governor + Wedge Rail Clamps + Friction Sparks)
//   t = 4..6s : airbag_impact      (30ms Accelerometer Steel Ball + Deformable 3D Inflating Airbag)
//   t = 6..8s : hydro_wave         (Custom GLSL Gerstner Ocean + Tectonic Fault Shear + DART Buoy + Sonar Rings)
//   t = 8..10s: vortex_wind        (Helical GLSL Tornado Funnel + 320 Swirling Particles)
//   t = 10..12s: electrical_circuit (Exploded Li-Ion Battery Cell + Growing Dendrite + 180 Flowing Ions)

export default {
  id: 'sim_v2_showcase',
  pack: 'sim',
  set: 'sim',
  fps: 30,
  dur: 12.0,
  ss: 0.72,
  msaa: 1,
  dof: 0,
  assets: [],
  setOpts: {
    bg: '#020813',
    cxWorld: -0.20,
    cyWorld: 0.14,
    scenes: [
      {
        sim: 'ac_thermal', t0: 0, t1: 2, framing: 'explode',
        cubeOpts: { size: [2.85, 2.30, 2.85], clamps: true, glass: true, human: { pos: [-0.82, 0.06, 0.68], height: 0.84, yaw: 0.55 } },
        params: { explode: 0.95, dust: 0.95, sunHeat: 0.90, load: 0.96, yaw: -0.32, pitch: 0.25, zoom: 0.86 },
      },
      {
        sim: 'elevator_brake', t0: 2, t1: 4, framing: 'cube',
        cubeOpts: { size: [2.5, 2.55, 2.5], clamps: true, glass: true, human: false },
        params: { snapped: 6, drop: 0.78, clamp: 0.95, yaw: -0.42, pitch: 0.22, zoom: 0.84 },
      },
      {
        sim: 'airbag_impact', t0: 4, t1: 6, framing: 'cube',
        cubeOpts: { size: [2.6, 2.15, 2.6], clamps: true, glass: true, human: false },
        params: { impact: 0.95, inflate: 0.92, vent: 0.18, yaw: -0.58, pitch: 0.24, zoom: 0.86 },
      },
      {
        sim: 'hydro_wave', t0: 6, t1: 8, framing: 'cube',
        cubeOpts: { size: [2.8, 2.3, 2.8], clamps: true, glass: true, human: false },
        params: { quake: 0.88, surge: 0.85, sonar: 0.95, yaw: -0.52, pitch: 0.32, zoom: 0.82 },
      },
      {
        sim: 'vortex_wind', t0: 8, t1: 10, framing: 'cube',
        cubeOpts: { size: [2.6, 2.5, 2.6], clamps: true, glass: true, human: { pos: [-0.85, 0.04, 0.72], height: 0.62, yaw: 0.5 } },
        params: { power: 0.92, yaw: -0.48, pitch: 0.24, zoom: 0.84 },
      },
      {
        sim: 'electrical_circuit', t0: 10, t1: 12, framing: 'explode',
        cubeOpts: { size: [2.6, 2.2, 2.6], clamps: true, glass: true, human: false },
        params: { explode: 0.88, shortCircuit: 0.90, yaw: -0.62, pitch: 0.24, zoom: 0.86 },
      },
    ],
  },
  shots: [
    { t0: 0, t1: 12.0, cam: 'wide', free: { from: [0, 0, 10], to: [0, 0, 10], at: [0, 0, 0], f: 58.9, dof: 0 } },
  ],
  lines: [],
  overlays: [
    {
      kind: 'simHud',
      t0: 0, t1: 12.0,
      brand: 'PHÒNG MÔ PHỎNG 3D · ENGINE V2',
      totalSteps: 6,
      clocks: [
        { t0: 0, t1: 2, label: 'AC_THERMAL' },
        { t0: 2, t1: 4, label: 'ELEVATOR' },
        { t0: 4, t1: 6, label: 'AIRBAG 30MS' },
        { t0: 6, t1: 8, label: 'HYDRO_WAVE' },
        { t0: 8, t1: 10, label: 'VORTEX_WIND' },
        { t0: 10, t1: 12, label: 'LI-ION CELL' },
      ],
      beats: [
        { t0: 0, step: 1, theme: 'amber', left: { value: 'AC 3D', sub: 'Mổ xẻ dàn lạnh' }, right: { value: '240 HẠT', sub: 'Luồng khí nhiệt' } },
        { t0: 2, step: 2, theme: 'crimson', left: { value: '6 CÁP ĐỨT', sub: 'Nêm phanh kẹp ray' }, right: { value: '0,5 GIÂY', sub: 'Chốt ly tâm khóa' } },
        { t0: 4, step: 3, theme: 'cyan', left: { value: '0,03 GIÂY', sub: 'Túi khí bung 3D' }, right: { value: 'BI THÉP', sub: 'Cảm biến gia tốc' } },
        { t0: 6, step: 4, theme: 'cyan', left: { value: 'GERSTNER', sub: 'Shader sóng GLSL' }, right: { value: 'PHAO DART', sub: 'Sóng âm đáy biển' } },
        { t0: 8, step: 5, theme: 'amber', left: { value: 'LỐC XOÁY', sub: 'Phễu xoắn GLSL' }, right: { value: '320 HẠT', sub: 'Lõi áp suất thấp' } },
        { t0: 10, step: 6, theme: 'crimson', left: { value: 'PIN 3 LỚP', sub: 'Tách Exploded 3D' }, right: { value: 'DENDRITE', sub: 'Đoản mạch nhiệt' } },
      ],
    },
  ],
};
