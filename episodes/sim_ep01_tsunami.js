// PHÒNG MÔ PHỎNG — Tập 01 (v2): Chiếc phao nghe thấy sóng thần (NOAA DART 3D STEM Education)
// Rebuilt on cine3d pack: 'sim' with enlarged 3D glass diorama cubes (~82%W x 52%H),
// 100% mobile Safe-Zone compliance, live HDR Three.js 3D volumetric physics FX,
// kid-friendly visual analogies (1 cm ≈ ngón tay, 4.000m ≈ 10 Landmark 81, 30m ≈ 10 tầng nhà),
// zero-bug Karaoke subtitles locked to original voice timing, and built-in Series/Monetization end-card.

const ASSETS = [
  'packs/sim/assets/ep01/s01_quake.jpg',
  'packs/sim/assets/ep01/s02_sensor.jpg',
  'packs/sim/assets/ep01/s03_sonar.jpg',
  'packs/sim/assets/ep01/s04_satellite.jpg',
  'packs/sim/assets/ep01/s05_fastwave.jpg',
  'packs/sim/assets/ep01/s06_tsunami30m.jpg',
];

export default {
  id: 'sim_ep01_tsunami',
  pack: 'sim',
  set: 'sim',
  fps: 30,
  dur: 59.5,
  ss: 0.72,
  msaa: 1,
  dof: 0,
  assets: ASSETS,
  setOpts: {
    bg: '#020813',
    cxWorld: -0.17, // Optical center ~486px on 1080W -> solid 3D cube fills ~44..928px (82%W), keeping focal points clear of right buttons!
    cyWorld: 0.20,  // Cube spans ~390..1394px, leaving clean room for Top HUD (192..364) and Karaoke (1416..1504)!
    scenes: [
      {
        src: ASSETS[0],
        fxKind: 'quake',
        t0: 0.0, t1: 9.05,
        transIn: 'none', transOut: 'dive',
        scale0: 1.00, scale1: 1.07,
        yOff: 0.01,
        tiltY0: -0.04, tiltY1: 0.04,
      },
      {
        src: ASSETS[1],
        fxKind: 'sensor',
        t0: 9.05, t1: 18.50,
        transIn: 'dive', transOut: 'pullback',
        scale0: 1.02, scale1: 1.09,
        yOff: 0.00,
        tiltY0: 0.045, tiltY1: -0.04,
      },
      {
        src: ASSETS[2],
        fxKind: 'sonar',
        t0: 18.50, t1: 26.75,
        transIn: 'pullback', transOut: 'tiltup',
        scale0: 0.96, scale1: 1.02,
        yOff: -0.09, // Clean breathing gap between buoy beacon and Top Stat Card
        tiltY0: -0.035, tiltY1: 0.04,
      },
      {
        src: ASSETS[3],
        fxKind: 'satellite',
        t0: 26.75, t1: 35.38,
        transIn: 'tiltup', transOut: 'crashzoom',
        scale0: 0.96, scale1: 1.02,
        yOff: -0.10, // Keeps satellite solar panels cleanly below Top Stat Card (y=364)
        tiltY0: 0.03, tiltY1: -0.045,
      },
      {
        src: ASSETS[4],
        fxKind: 'fastwave',
        t0: 35.38, t1: 45.22,
        transIn: 'crashzoom', transOut: 'waverise',
        scale0: 1.03, scale1: 1.11,
        yOff: 0.02,
        tiltY0: -0.05, tiltY1: 0.05,
      },
      {
        src: ASSETS[5],
        fxKind: 'tsunami30m',
        t0: 45.22, t1: 59.50,
        transIn: 'waverise', transOut: 'none',
        scale0: 1.00, scale1: 1.07,
        xOff: 0.06, // Slight shift right gives the 10-story height scale clean separation on the left
        yOff: 0.04,
        tiltY0: 0.035, tiltY1: -0.035,
      },
    ],
  },

  // Fixed Perspective Camera at dist = 10, f = 58.9 mm (fov ≈ 34 deg) -> crisp 3D depth parallax for Volumetric FX
  shots: [
    {
      t0: 0, t1: 59.5,
      cam: 'wide',
      free: { from: [0, 0, 10], to: [0, 0, 10], at: [0, 0, 0], f: 58.9, dof: 0 },
    },
  ],

  lines: [], // Captions rendered exclusively by zero-bug simCaptions in Safe-Zone (y = 1416..1504)

  overlays: [
    // 1. TOP MISSION BAR + KID-FRIENDLY STEM EDUCATION TELEMETRY CARD (y = 192..364, x = 36..894)
    {
      kind: 'simHud',
      t0: 0, t1: 59.5,
      brand: 'PHÒNG MÔ PHỎNG · TẬP 01',
      totalSteps: 6,
      // Mission clocks 100% scientifically synchronized with narration (fixes T+01:03 contradiction!)
      clocks: [
        { t0: 0.00, t1: 9.05, s0: 0, s1: 4 },             // Giây thứ 0
        { t0: 9.05, t1: 18.50, s0: 5, s1: 14 },           // Giây thứ 5
        { t0: 18.50, t1: 26.75, s0: 15, s1: 35 },         // Giây thứ 15
        { t0: 26.75, t1: 35.38, s0: 40, s1: 56 },         // Giây thứ 40 -> "Chưa đầy 1 phút" (< 00:59!)
        { t0: 35.38, t1: 45.22, label: 'T+15 PHÚT' },     // Ngoài khơi 800 km/h
        { t0: 45.22, t1: 59.50, label: 'T+02 GIỜ' },      // Vào nước nông gần bờ
      ],
      beats: [
        {
          t0: 0.0, step: 1, theme: 'cyan',
          left: { value: 'M 9.0', sub: 'Động đất đáy biển' },
          right: { value: 'ÊM RU', sub: 'Mặt biển phía trên' },
        },
        {
          t0: 9.05, step: 2, theme: 'emerald',
          left: { value: '1 CM', sub: '≈ 1 đầu ngón tay' },
          right: { value: '4.000 M', sub: '≈ 10 Landmark 81' },
        },
        {
          t0: 18.50, step: 3, theme: 'cyan',
          left: { value: 'SÓNG ÂM', sub: 'Xuyên 4 km nước' },
          right: { value: 'RADIO TẮT', sub: 'Dưới biển sâu' },
        },
        {
          t0: 26.75, step: 4, theme: 'emerald',
          left: { value: '< 1 PHÚT', sub: 'Báo qua vệ tinh' },
          right: { value: 'KHÓA SÓNG', sub: 'Đo đúng tốc độ' },
        },
        {
          t0: 35.38, step: 5, theme: 'amber',
          left: { value: '800 KM/H', sub: '≈ Máy bay phản lực' },
          right: { value: '< 1 MÉT', sub: 'Tàu không nhận ra' },
        },
        {
          t0: 45.22, step: 6, theme: 'crimson',
          left: { value: '30 MÉT', sub: '≈ Nhà cao 10 tầng' },
          right: { value: 'BÁO SỚM', sub: 'Trước hàng tiếng' },
        },
        {
          t0: 53.75, step: 6, theme: 'amber',
          kicker: 'CÂU ĐỐ · CÒN 10 PHÚT SƠ TÁN',
          fullTitle: 'BẠN MANG GÌ ĐẦU TIÊN?',
        },
      ],
    },

    // 2. LEFT-SIDE VISUAL SCALE RULERS (100% LEFT x = 28..148 -> ZERO overlap with right UI x > 900!)
    {
      kind: 'simRuler',
      mode: 'depth',
      t0: 9.20, t1: 26.60,
      x: 34, y0: 480, y1: 1220,
      diveDur: 1.9,
    },
    {
      kind: 'simRuler',
      mode: 'height10',
      t0: 45.80, t1: 59.50,
      x: 34, y0: 550, y1: 1210,
    },

    // 3. IN-SCENE KID-FRIENDLY VISUAL CALLOUTS & LIVE TELEMETRY
    {
      kind: 'simCallouts',
      t0: 0, t1: 59.5,
      items: [
        // Scene 01: Highlight serene cruise ship contrast
        { kind: 'pill', t0: 5.40, t1: 8.85, x: 470, y: 495, text: 'MẶT BIỂN PHẲNG LẶNG · TÀU KHÔNG HỀ BIẾT', theme: 'cyan', size: 20 },
        // Scene 02: Live 1cm micro-barograph spike card (clear of right UI: x=566..890, y=1246..1358)
        { kind: 'barograph', t0: 15.10, t1: 18.40, x: 566, y: 1246 },
        // Scene 03: Why radio fails -> acoustic sonar wins! (Placed cleanly clear of the vertical rising sonar column!)
        { kind: 'pill', t0: 20.30, t1: 22.35, x: 490, y: 1275, text: '✕ SÓNG RADIO TẮT NGẤM DƯỚI NƯỚC SÂU', theme: 'crimson', size: 20 },
        { kind: 'pill', t0: 22.45, t1: 26.55, x: 675, y: 1275, text: '((•)) SÓNG ÂM XUYÊN 4 KM ↑', theme: 'cyan', size: 20 },
        { kind: 'pill', t0: 24.80, t1: 26.60, x: 700, y: 465, text: 'ĐÁNH THỨC PHAO VÀNG!', theme: 'amber', size: 19 },
        // Scene 04: Clean 3-node satellite relay labels
        { kind: 'pill', t0: 28.60, t1: 35.20, x: 645, y: 500, text: 'VỆ TINH NGOÀI QUỸ ĐẠO', theme: 'cyan', size: 19 },
        { kind: 'pill', t0: 31.80, t1: 35.25, x: 685, y: 1255, text: 'TRUNG TÂM ĐẤT LIỀN · ĐÃ KHÓA SÓNG!', theme: 'emerald', size: 19 },
        // Scene 05: Vector Jet Plane gliding across sky ("ngang máy bay phản lực!") + calm ship note
        { kind: 'jet', t0: 38.60, t1: 44.60, y: 432 },
        { kind: 'pill', t0: 41.70, t1: 45.00, x: 475, y: 1265, text: 'SÓNG CAO < 1 MÉT · TÀU ĐI QUA KHÔNG BIẾT', theme: 'amber', size: 21 },
        // Scene 06: Lighthouse siren warning badge
        { kind: 'pill', t0: 50.25, t1: 53.65, x: 595, y: 465, text: 'CÒI BÁO ĐỘNG HÚ SỚM HÀNG GIỜ!', theme: 'crimson', size: 21 },
      ],
    },

    // 4. ZERO-BUG KARAOKE SUBTITLES (Safe-Zone: y = 1460, x in [45..887], locked 100% to original voice timing!)
    {
      kind: 'simCaptions',
      t0: 0, t1: 57.10,
      y: 1460,
      cues: [
        // Scene 01 (0.00 - 9.05s)
        { t0: 0.56, t1: 1.32, words: ['Giây', 'thứ', 'không.'], accent: 'cyan' },
        { t0: 2.04, t1: 3.30, words: ['Trận', 'động', 'đất', '9,0', 'vừa', 'xé', 'toạc'], accent: 'amber' },
        { t0: 3.32, t1: 4.62, words: ['đáy', 'Thái', 'Bình', 'Dương.'], accent: 'amber' },
        { t0: 5.42, t1: 7.16, words: ['Trên', 'mặt', 'biển', 'vẫn', 'phẳng', 'lặng', 'đến', 'đáng', 'sợ,'], accent: 'cyan' },
        { t0: 7.40, t1: 8.85, words: ['không', 'ai', 'biết', 'thảm', 'họa', 'vừa', 'bắt', 'đầu.'], accent: 'amber' },

        // Scene 02 (9.05 - 18.50s)
        { t0: 9.18, t1: 10.08, words: ['Giây', 'thứ', 'năm.'], accent: 'cyan' },
        { t0: 10.86, t1: 12.14, words: ['Dưới', 'đáy', 'biển', 'sâu', '4.000', 'mét,'], accent: 'cyan' },
        { t0: 12.30, t1: 14.38, words: ['một', 'cảm', 'biến', 'nhỏ', 'bằng', 'chiếc', 'vali', 'đang', 'nằm', 'im.'], accent: 'cyan' },
        { t0: 15.18, t1: 16.92, words: ['Chỉ', 'cần', 'cột', 'nước', 'lệch', 'đúng', '1', 'cm,'], accent: 'amber' },
        { t0: 17.14, t1: 18.28, words: ['nó', 'phát', 'hiện', 'ngay', 'lập', 'tức.'], accent: 'cyan' },

        // Scene 03 (18.50 - 26.75s)
        { t0: 18.66, t1: 19.68, words: ['Giây', 'thứ', '15.'], accent: 'cyan' },
        { t0: 20.30, t1: 22.34, words: ['Vì', 'sóng', 'vô', 'tuyến', 'tắt', 'ngấm', 'dưới', 'nước', 'sâu,'], accent: 'crimson' },
        { t0: 22.36, t1: 24.66, words: ['cảm', 'biến', 'bắn', 'xung', 'sóng', 'âm', 'xuyên', 'qua', '4', 'km', 'nước,'], accent: 'cyan' },
        { t0: 24.90, t1: 26.36, words: ['đánh', 'thức', 'chiếc', 'phao', 'vàng', 'trên', 'mặt', 'biển.'], accent: 'amber' },

        // Scene 04 (26.75 - 35.38s)
        { t0: 26.94, t1: 27.90, words: ['Giây', 'thứ', '40.'], accent: 'cyan' },
        { t0: 28.64, t1: 29.88, words: ['Chiếc', 'phao', 'chiếu', 'tia', 'tín', 'hiệu', 'thẳng'], accent: 'cyan' },
        { t0: 29.90, t1: 31.14, words: ['lên', 'vệ', 'tinh', 'ngoài', 'quỹ', 'đạo.'], accent: 'cyan' },
        { t0: 31.92, t1: 32.62, words: ['Chưa', 'đầy', 'một', 'phút,'], accent: 'amber' },
        { t0: 32.76, t1: 33.86, words: ['trung', 'tâm', 'đất', 'liền', 'đã', 'có', 'đủ'], accent: 'cyan' },
        { t0: 33.88, t1: 35.06, words: ['tọa', 'độ', 'và', 'tốc', 'độ', 'sóng.'], accent: 'amber' },

        // Scene 05 (35.38 - 45.22s)
        { t0: 35.62, t1: 37.06, words: ['Điều', 'rùng', 'rợn', 'nhất', 'nằm', 'ở', 'đây.'], accent: 'crimson' },
        { t0: 37.78, t1: 38.44, words: ['Giữa', 'đại', 'dương,'], accent: 'cyan' },
        { t0: 38.52, t1: 40.36, words: ['sóng', 'thần', 'lao', '800', 'km/h,'], accent: 'amber' },
        { t0: 40.58, t1: 41.48, words: ['ngang', 'máy', 'bay', 'phản', 'lực,'], accent: 'cyan' },
        { t0: 41.70, t1: 42.90, words: ['nhưng', 'cao', 'chưa', 'tới', '1', 'mét.'], accent: 'amber' },
        { t0: 43.64, t1: 44.98, words: ['Tàu', 'đi', 'qua', 'chẳng', 'hề', 'hay', 'biết.'], accent: 'cyan' },

        // Scene 06 (45.22 - 57.10s)
        { t0: 45.46, t1: 46.70, words: ['Chỉ', 'khi', 'vào', 'nước', 'nông', 'gần', 'bờ,'], accent: 'cyan' },
        { t0: 46.88, t1: 48.38, words: ['năng', 'lượng', 'dồn', 'nén', 'mới', 'dựng', 'nó', 'thành'], accent: 'amber' },
        { t0: 48.40, t1: 49.46, words: ['bức', 'tường', 'nước', '30', 'mét.'], accent: 'crimson' },
        { t0: 50.20, t1: 51.08, words: ['Nhờ', 'chiếc', 'phao', 'ấy,'], accent: 'cyan' },
        { t0: 51.20, t1: 53.04, words: ['còi', 'báo', 'động', 'hú', 'sớm', 'hàng', 'tiếng', 'đồng', 'hồ.'], accent: 'amber' },
        { t0: 53.76, t1: 55.62, words: ['Đố', 'bạn,', 'nếu', 'chỉ', 'còn', '10', 'phút', 'sơ', 'tán,'], accent: 'amber' },
        { t0: 55.80, t1: 57.08, words: ['thứ', 'đầu', 'tiên', 'bạn', 'mang', 'theo', 'là', 'gì?'], accent: 'amber' },
      ],
    },

    // 5. BUILT-IN MONETIZATION & FAMILY-STEM SERIES END-CARD (57.05 - 59.50s, Safe-Zone y = 1384..1516)
    {
      kind: 'simEndCard',
      t0: 57.05, t1: 59.50,
      line1: 'BÌNH LUẬN ĐÁP ÁN · QUY TẮC SINH TỒN Ở GHIM BÌNH LUẬN',
      nextEp: '▶ TẬP 02: LỐC XOÁY 3D',
      monetizeSlot: 'SỔ TAY KHOA HỌC 3D · LINK BIO',
    },
  ],
};
