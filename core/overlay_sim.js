// cine3d core: PHÒNG MÔ PHỎNG / THE SIM CUBE — Safe-Zone STEM Education HUD, Rulers, Callouts, Zero-Bug Karaoke & Monetization End-Card.
// Opt-in overlay module registered via OVERLAY_HANDLERS in core/overlay.js; zero impact on legacy trada/goat episodes.
// Designed for 1080x1920 mobile Safe-Zone (top y>=192, right x<=900, bottom y<=1516) and adapts natively to 16:9 Long-Form!
import { clamp, lerp, smooth, easeOut } from './util.js';

const DISP = '"Inter Display", Inter, Roboto, Display, sans-serif';
const UI = 'Inter, Roboto, UI, sans-serif';

const ACCENTS = {
  cyan: { main: '#38bdf8', soft: '#bae6fd', glow: 'rgba(56,189,248,0.35)', bg: 'rgba(6,22,42,0.88)' },
  emerald: { main: '#34d399', soft: '#a7f3d0', glow: 'rgba(52,211,153,0.35)', bg: 'rgba(6,26,30,0.88)' },
  amber: { main: '#fbbf24', soft: '#fef08a', glow: 'rgba(251,191,36,0.38)', bg: 'rgba(28,20,8,0.90)' },
  crimson: { main: '#fb7185', soft: '#fecdd3', glow: 'rgba(251,113,133,0.40)', bg: 'rgba(32,10,18,0.90)' },
};

function fitFont(ctx, text, maxW, startPx, weight = 800, minPx = 20, fam = UI) {
  let sz = startPx;
  while (sz > minPx) {
    ctx.font = `${weight} ${sz}px ${fam}`;
    if (ctx.measureText(text).width <= maxW) break;
    sz -= 2;
  }
  return sz;
}

function drawGlassBox(ctx, x, y, w, h, r, { fill = 'rgba(6,15,32,0.86)', border = 'rgba(125,211,252,0.34)', lw = 1.6, shadow = 24 } = {}) {
  ctx.save();
  if (shadow > 0) {
    ctx.shadowColor = 'rgba(0,0,0,0.62)';
    ctx.shadowBlur = shadow;
    ctx.shadowOffsetY = 8;
  }
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = border;
  ctx.lineWidth = lw;
  ctx.stroke();
  ctx.restore();
}

// Interpolate mission clock string cleanly synchronized with narration (never contradicts voice!)
function evalClock(clockSegs, t) {
  if (!clockSegs?.length) return 'T+00:00';
  let cur = clockSegs[0];
  for (const s of clockSegs) {
    if (t >= s.t0) cur = s;
  }
  if (cur.label) return cur.label;
  const u = clamp((t - cur.t0) / Math.max(0.01, (cur.t1 ?? cur.t0 + 1) - cur.t0));
  const sec = Math.floor(lerp(cur.s0 ?? 0, cur.s1 ?? 0, u));
  if (cur.fmt === 'hms') {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s2 = sec % 60;
    return `T+${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s2).padStart(2, '0')}`;
  }
  const m = Math.floor(sec / 60), s2 = sec % 60;
  return `T+${String(m).padStart(2, '0')}:${String(s2).padStart(2, '0')}`;
}

function isFbPreset(o) {
  if (o?.preset === 'fb') return true;
  if (typeof location !== 'undefined') {
    return new URLSearchParams(location.search).get('preset') === 'fb';
  }
  return false;
}

// 1. TOP MISSION BAR + PRIMARY EDUCATION TELEMETRY CARD (Safe-Zone: y = 192..372, x = 36..894)
export function simHud(ctx, o, t) {
  const CW = ctx.canvas.width || 1080, CH = ctx.canvas.height || 1920;
  const wide = CW > CH;
  const x0 = wide ? 1060 : 36;
  const cardW = wide ? 800 : 858;
  const topY = wide ? 84 : 192;

  const beats = o.beats || [];
  let beatIdx = 0;
  for (let i = 0; i < beats.length; i++) {
    if (t >= beats[i].t0) beatIdx = i;
  }
  const b = beats[beatIdx];
  if (!b) return;

  const acc = ACCENTS[b.theme || 'cyan'] || ACCENTS.cyan;
  const clockStr = evalClock(o.clocks, t);
  const inA = smooth(clamp(t / 0.25));

  ctx.save();
  ctx.globalAlpha = inA;

  // Facebook Mute-First Top Hook Banner (?preset=fb only — zero impact on YT Shorts / TikTok!)
  if (!wide && isFbPreset(o) && o.fbHook) {
    const hookEnd = o.fbHookEnd ?? 6.0;
    const hookA = o.fbHookAlways ? 1.0 : smooth(clamp((hookEnd - t) / 0.35));
    if (hookA > 0.01) {
      ctx.save();
      ctx.globalAlpha = inA * hookA;
      const hbY = 118, hbH = 60;
      drawGlassBox(ctx, x0, hbY, cardW, hbH, 18, {
        fill: 'rgba(18,12,4,0.94)',
        border: '#facc15',
        lw: 2.2,
        shadow: 18,
      });
      const hSz = fitFont(ctx, o.fbHook, cardW - 44, 28, 900, 19, DISP);
      ctx.font = `900 ${hSz}px ${DISP}`;
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(o.fbHook, x0 + cardW / 2, hbY + hbH / 2 + 1);
      ctx.restore();
    }
  }

  // --- Row A: Compact Brand Pill + 6-Step Visual Progress Chain + Mission Clock (y = 192..238) ---
  const barH = 44;
  // Brand pill (left)
  const brandTxt = o.brand || 'PHÒNG MÔ PHỎNG 3D';
  ctx.font = `800 20px ${UI}`;
  const brandW = Math.min(370, ctx.measureText(brandTxt).width + 54);
  drawGlassBox(ctx, x0, topY, brandW, barH, 22, {
    fill: 'rgba(5,16,34,0.88)',
    border: 'rgba(56,189,248,0.42)',
    lw: 1.5,
    shadow: 12,
  });
  // Glowing cyan live indicator dot
  const pulse = 0.65 + 0.35 * Math.sin(t * 5.2);
  ctx.save();
  ctx.fillStyle = acc.main;
  ctx.shadowColor = acc.main;
  ctx.shadowBlur = 12 * pulse;
  ctx.beginPath();
  ctx.arc(x0 + 22, topY + barH / 2, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#e2f4ff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `800 19px ${UI}`;
  ctx.fillText(brandTxt, x0 + 38, topY + barH / 2 + 1);

  // Mission Clock pill (right-aligned inside x <= 894)
  ctx.font = `900 21px ${UI}`;
  const clkW = Math.max(150, ctx.measureText(clockStr).width + 38);
  const clkX = x0 + cardW - clkW;
  drawGlassBox(ctx, clkX, topY, clkW, barH, 22, {
    fill: 'rgba(5,16,34,0.88)',
    border: `${acc.main}88`,
    lw: 1.5,
    shadow: 12,
  });
  ctx.fillStyle = acc.main;
  ctx.textAlign = 'center';
  ctx.fillText(clockStr, clkX + clkW / 2, topY + barH / 2 + 1);

  // 6-Step Visual Progress Chain centered cleanly between Brand Pill and Clock
  const totalSteps = o.totalSteps || 6;
  const curStep = b.step ?? (beatIdx + 1);
  const progL = x0 + brandW + 14;
  const progR = clkX - 14;
  const progW = progR - progL;
  if (progW >= 150) {
    drawGlassBox(ctx, progL, topY, progW, barH, 22, {
      fill: 'rgba(5,14,28,0.78)',
      border: 'rgba(148,163,184,0.22)',
      lw: 1.2,
      shadow: 8,
    });
    const padX = 24;
    const stepSpan = (progW - padX * 2) / Math.max(1, totalSteps - 1);
    const cy = topY + barH / 2;
    // Connecting track line
    ctx.strokeStyle = 'rgba(148,163,184,0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(progL + padX, cy);
    ctx.lineTo(progL + progW - padX, cy);
    ctx.stroke();
    // Filled progress segment
    if (curStep > 1) {
      ctx.strokeStyle = acc.main;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(progL + padX, cy);
      ctx.lineTo(progL + padX + stepSpan * (Math.min(curStep, totalSteps) - 1), cy);
      ctx.stroke();
    }
    for (let s = 1; s <= totalSteps; s++) {
      const sx = progL + padX + stepSpan * (s - 1);
      const active = s === curStep;
      const done = s < curStep;
      ctx.save();
      if (active) {
        ctx.shadowColor = acc.main;
        ctx.shadowBlur = 12;
      }
      ctx.fillStyle = active ? acc.main : done ? '#34d399' : '#1e293b';
      ctx.strokeStyle = active ? '#ffffff' : done ? '#34d399' : '#475569';
      ctx.lineWidth = active ? 2.2 : 1.4;
      ctx.beginPath();
      ctx.arc(sx, cy, active ? 9.5 : 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (active) {
        ctx.fillStyle = '#04101f';
        ctx.font = `900 13px ${UI}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(s), sx, cy + 0.5);
      }
      ctx.restore();
    }
  }

  // --- Row B: Primary STEM Education Telemetry Card (y = 248..372, h = 124px — spacious 2-line layout!) ---
  const cardY = topY + barH + 12;
  const cardH = 124;
  const dtBeat = t - b.t0;
  const kIn = easeOut(clamp(dtBeat / 0.28));
  const slideY = (1 - kIn) * -10;

  ctx.save();
  ctx.translate(0, slideY);
  ctx.globalAlpha = inA * clamp(0.35 + 0.65 * kIn);

  drawGlassBox(ctx, x0, cardY, cardW, cardH, 24, {
    fill: acc.bg,
    border: `${acc.main}66`,
    lw: 1.6,
    shadow: 24,
  });

  // Subtle top accent hairline inside rounded clip
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x0, cardY, cardW, cardH, 24);
  ctx.clip();
  const barGrad = ctx.createLinearGradient(x0, cardY, x0 + cardW, cardY);
  barGrad.addColorStop(0, acc.main);
  barGrad.addColorStop(0.5, '#ffffff');
  barGrad.addColorStop(1, acc.main);
  ctx.fillStyle = barGrad;
  ctx.globalAlpha = 0.78;
  ctx.fillRect(x0, cardY, cardW, 3.5);
  ctx.restore();

  if (b.fullTitle) {
    // Full-width Interactive STEM Quiz Banner mode (spacious 2-line)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const cxCard = x0 + cardW / 2;
    ctx.font = `800 21px ${UI}`;
    ctx.fillStyle = acc.main;
    ctx.fillText(b.kicker || 'CÂU ĐỐ PHÒNG MÔ PHỎNG', cxCard, cardY + 34);
    const sz = fitFont(ctx, b.fullTitle, cardW - 56, 44, 900, 28, DISP);
    ctx.font = `900 ${sz}px ${DISP}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(b.fullTitle, cxCard, cardY + 84);
  } else {
    // Spacious 2-Column STEM Stat Card: strictly 2 lines per box (Giant Hero Value + Short 2-4 word Sub)
    const midX = x0 + cardW * 0.50;
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(midX, cardY + 22);
    ctx.lineTo(midX, cardY + cardH - 22);
    ctx.stroke();

    const drawCol = (colX, colW, col, isPrimary) => {
      if (!col) return;
      const cx = colX + colW / 2;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // Line 1: Giant crisp Hero Value (52px Display, generous padding)
      const valSz = fitFont(ctx, col.value || '', colW - 44, 52, 900, 32, DISP);
      ctx.font = `900 ${valSz}px ${DISP}`;
      ctx.fillStyle = isPrimary ? '#ffffff' : '#e2f4ff';
      ctx.fillText(col.value || '', cx, cardY + 46);
      // Line 2: Clean short sub-label / kid analogy (24px SemiBold, airy & uncrowded)
      const subTxt = col.sub || col.label || '';
      if (subTxt) {
        const subSz = fitFont(ctx, subTxt, colW - 36, 24, 700, 20, UI);
        ctx.font = `700 ${subSz}px ${UI}`;
        ctx.fillStyle = isPrimary ? acc.soft : '#cbd5e1';
        ctx.fillText(subTxt, cx, cardY + 95);
      }
    };
    drawCol(x0 + 10, cardW * 0.5 - 16, b.left, true);
    drawCol(midX + 6, cardW * 0.5 - 16, b.right, false);
  }

  ctx.restore();
  ctx.restore();
}

// 2. LEFT-SIDE VISUAL SCALE RULERS (100% LEFT x = 24..148, ZERO collision with right mobile icons!)
export function simRuler(ctx, o, t) {
  if (t < o.t0 || t > o.t1) return;
  const kIn = easeOut(clamp((t - o.t0) / 0.35));
  const kOut = smooth(clamp((o.t1 - t) / 0.28));
  const a = clamp(kIn * kOut);
  if (a <= 0.01) return;

  const rx = o.x ?? 34;
  const yTop = o.y0 ?? 490;
  const yBot = o.y1 ?? 1230;
  const h = yBot - yTop;

  ctx.save();
  ctx.globalAlpha = a;

  if (o.mode === 'depth') {
    // Graduated Ocean Depth Ruler (0M -> -4.000M) with animated diving indicator
    const prog = easeOut(clamp((t - o.t0 - 0.15) / (o.diveDur ?? 1.8)));
    const curY = lerp(yTop, yBot, prog);

    // Subtle backing rail pill
    drawGlassBox(ctx, rx - 8, yTop - 16, 118, h + 32, 18, {
      fill: 'rgba(4,12,26,0.68)',
      border: 'rgba(56,189,248,0.28)',
      lw: 1.2,
      shadow: 10,
    });

    // Vertical rail
    ctx.strokeStyle = 'rgba(148,163,184,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rx + 14, yTop);
    ctx.lineTo(rx + 14, yBot);
    ctx.stroke();

    // Lit depth progress rail
    const grad = ctx.createLinearGradient(0, yTop, 0, curY);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(1, '#22f5b8');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(rx + 14, yTop);
    ctx.lineTo(rx + 14, curY);
    ctx.stroke();

    // Tick marks (0m, -1000m, -2000m, -3000m, -4000m)
    const ticks = ['0M', '-1KM', '-2KM', '-3KM', '-4KM'];
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let i = 0; i <= 4; i++) {
      const ty = lerp(yTop, yBot, i / 4);
      const passed = curY >= ty - 2;
      ctx.strokeStyle = passed ? '#38bdf8' : 'rgba(148,163,184,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rx + 8, ty);
      ctx.lineTo(rx + 26, ty);
      ctx.stroke();
      ctx.font = `${passed ? 800 : 600} 18px ${UI}`;
      ctx.fillStyle = passed ? '#e0f2fe' : '#64748b';
      ctx.fillText(ticks[i], rx + 32, ty);
    }

    // Active glowing depth pointer pill
    const depthM = Math.round(prog * 4000);
    const lbl = depthM >= 3950 ? '-4.000M' : `-${depthM}M`;
    drawGlassBox(ctx, rx - 4, curY - 19, 114, 38, 12, {
      fill: 'rgba(6,32,48,0.95)',
      border: '#22f5b8',
      lw: 1.8,
      shadow: 10,
    });
    ctx.font = `900 20px ${UI}`;
    ctx.fillStyle = '#22f5b8';
    ctx.textAlign = 'center';
    ctx.fillText(lbl, rx + 53, curY + 1);
  } else if (o.mode === 'height10') {
    // Kid-Friendly 10-Story Building Height Scale (0M -> 30M ≈ 10 TẦNG NHÀ!)
    const prog = easeOut(clamp((t - o.t0 - 0.4) / 2.2));
    const floors = 10;
    const padX = rx - 10;
    const boxW = 108;
    drawGlassBox(ctx, padX, yTop - 52, boxW, h + 70, 18, {
      fill: 'rgba(12,10,22,0.84)',
      border: 'rgba(251,113,133,0.48)',
      lw: 1.5,
      shadow: 14,
    });

    // Header badge inside scale
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 20px ${DISP}`;
    ctx.fillStyle = '#fb7185';
    ctx.fillText('30 MÉT', padX + boxW / 2, yTop - 30);
    ctx.font = `800 15px ${UI}`;
    ctx.fillStyle = '#fde047';
    ctx.fillText('≈ 10 TẦNG', padX + boxW / 2, yTop - 8);

    const floorGap = 6;
    const floorH = (h - floorGap * (floors - 1)) / floors;
    const activeFloors = prog * floors;

    for (let f = 0; f < floors; f++) {
      // f=0 is ground floor (bottom), f=9 is 10th floor (top)
      const fy = yBot - (f + 1) * floorH - f * floorGap;
      const lit = clamp(activeFloors - f);
      const fillCol = lit > 0.05
        ? (f >= 7 ? `rgba(251,113,133,${0.25 + 0.75 * lit})` : f >= 4 ? `rgba(251,191,36,${0.25 + 0.72 * lit})` : `rgba(56,189,248,${0.25 + 0.72 * lit})`)
        : 'rgba(30,41,59,0.55)';
      ctx.fillStyle = fillCol;
      ctx.beginPath();
      ctx.roundRect(padX + 10, fy, boxW - 20, floorH, 7);
      ctx.fill();

      // Tiny lit building windows for kid-friendly intuition!
      if (lit > 0.3) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        for (let w = 0; w < 2; w++) {
          ctx.fillRect(padX + 18 + w * 18, fy + floorH * 0.32, 10, floorH * 0.36);
        }
        ctx.font = `800 14px ${UI}`;
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'right';
        ctx.fillText(`T${f + 1}`, padX + boxW - 14, fy + floorH / 2 + 1);
      }
    }
  }

  ctx.restore();
}

// 3. IN-SCENE EDUCATIONAL CALLOUTS & VISUAL ANALOGY TAGS (Jet plane, Barograph 1cm, Radio X, Node labels)
export function simCallouts(ctx, o, t) {
  for (const item of o.items || []) {
    if (t < item.t0 || t > item.t1) continue;
    const kIn = easeOut(clamp((t - item.t0) / 0.25));
    const kOut = smooth(clamp((item.t1 - t) / 0.22));
    const a = clamp(kIn * kOut);
    if (a <= 0.01) continue;

    ctx.save();
    ctx.globalAlpha = a;

    if (item.kind === 'pill') {
      const acc = ACCENTS[item.theme || 'cyan'] || ACCENTS.cyan;
      ctx.font = `800 ${item.size ?? 22}px ${UI}`;
      const tw = ctx.measureText(item.text).width;
      const pw = tw + 36, ph = (item.size ?? 22) + 22;
      const px = clamp((item.x ?? 470) - pw / 2, 24, 896 - pw);
      const py = (item.y ?? 520) - (1 - kIn) * 14;
      drawGlassBox(ctx, px, py, pw, ph, ph / 2, {
        fill: acc.bg,
        border: acc.main,
        lw: 1.8,
        shadow: 16,
      });
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.text, px + pw / 2, py + ph / 2 + 1);
    } else if (item.kind === 'barograph') {
      // Live 1cm Micro-Barograph Oscilloscope Card (Scene 02: "Chỉ cần cột nước lệch đúng 1 cm")
      const w = 324, h = 112;
      const x = item.x ?? 566; // right edge = 890 < 900 safe!
      const y = (item.y ?? 1252) + (1 - kIn) * 18;
      drawGlassBox(ctx, x, y, w, h, 18, {
        fill: 'rgba(4,18,28,0.92)',
        border: '#22f5b8',
        lw: 1.8,
        shadow: 18,
      });
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `800 16px ${UI}`;
      ctx.fillStyle = '#22f5b8';
      ctx.fillText('● ÁP SUẤT ĐÁY BIỂN', x + 16, y + 22);
      ctx.textAlign = 'right';
      ctx.font = `900 18px ${UI}`;
      ctx.fillStyle = '#fef08a';
      ctx.fillText('+1 CM!', x + w - 16, y + 22);

      // Oscilloscope grid & live animated pressure spike wave
      const gx = x + 16, gy = y + 40, gw = w - 32, gh = 56;
      ctx.strokeStyle = 'rgba(34,245,184,0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gx, gy + gh * 0.68);
      ctx.lineTo(gx + gw, gy + gh * 0.68);
      ctx.stroke();

      ctx.strokeStyle = '#22f5b8';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#22f5b8';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      const dt = t - item.t0;
      const spikePos = clamp((dt - 0.25) / 1.4, 0, 1);
      for (let i = 0; i <= 48; i++) {
        const fx = i / 48;
        const px2 = gx + fx * gw;
        const dist = Math.abs(fx - lerp(0.15, 0.78, spikePos));
        const spike = Math.exp(-dist * dist * 95) * (0.52 * smooth(clamp(dt / 0.35)));
        const ripple = Math.sin(fx * 28 - t * 9) * 0.04;
        const py2 = gy + gh * (0.68 - spike + ripple);
        if (i === 0) ctx.moveTo(px2, py2);
        else ctx.lineTo(px2, py2);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    } else if (item.kind === 'jet') {
      // Sleek Vector Jet Plane gliding across the sky (Scene 05: "800 km/h ngang máy bay phản lực")
      const u = clamp((t - item.t0) / Math.max(0.1, item.t1 - item.t0));
      const jx = lerp(110, 810, u);
      const jy = (item.y ?? 428) + Math.sin(u * Math.PI * 2) * 5;
      // Glowing contrail behind jet
      const grad = ctx.createLinearGradient(jx - 220, jy, jx - 10, jy);
      grad.addColorStop(0, 'rgba(56,189,248,0)');
      grad.addColorStop(1, 'rgba(125,211,252,0.85)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(Math.max(40, jx - 220), jy);
      ctx.lineTo(jx - 12, jy);
      ctx.stroke();

      // Clean vector jet icon pointing right
      ctx.save();
      ctx.translate(jx, jy);
      ctx.fillStyle = '#e0f2fe';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(28, 0);
      ctx.lineTo(8, -5);
      ctx.lineTo(-8, -22);
      ctx.lineTo(-14, -22);
      ctx.lineTo(-5, -5);
      ctx.lineTo(-20, -4);
      ctx.lineTo(-26, -12);
      ctx.lineTo(-30, -12);
      ctx.lineTo(-25, 0);
      ctx.lineTo(-30, 12);
      ctx.lineTo(-26, 12);
      ctx.lineTo(-20, 4);
      ctx.lineTo(-5, 5);
      ctx.lineTo(-14, 22);
      ctx.lineTo(-8, 22);
      ctx.lineTo(8, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Speed tag trailing beneath jet
      drawGlassBox(ctx, clamp(jx - 98, 44, 710), jy + 22, 168, 34, 17, {
        fill: 'rgba(6,24,46,0.90)',
        border: '#38bdf8',
        lw: 1.5,
        shadow: 10,
      });
      ctx.font = `900 18px ${UI}`;
      ctx.fillStyle = '#7dd3fc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('≈ 800 KM/H', clamp(jx - 98, 44, 710) + 84, jy + 40);
    } else if (item.kind === 'gauge') {
      // Live animated Telemetry Gauge / Cost / Wattage Meter (strictly Safe-Zone compliant)
      const w = item.w ?? 356, h = 104;
      const gx = clamp(item.x ?? 534, 36, 894 - w);
      const gy = (item.y ?? 1252) + (1 - kIn) * 16;
      const u = easeOut(clamp((t - item.t0 - 0.15) / Math.max(0.2, (item.ramp ?? (item.t1 - item.t0) * 0.65))));
      const val = lerp(item.v0 ?? 450, item.v1 ?? 1450, u);
      const frac = clamp(lerp(item.f0 ?? 0.25, item.f1 ?? 0.95, u), 0.05, 1.0);
      const barCol = frac > 0.72 ? '#fb7185' : frac > 0.45 ? '#fbbf24' : '#34d399';
      drawGlassBox(ctx, gx, gy, w, h, 18, {
        fill: 'rgba(6,16,32,0.92)',
        border: barCol,
        lw: 1.8,
        shadow: 18,
      });
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.font = `800 18px ${UI}`;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(item.label || 'CÔNG SUẤT TIÊU THỤ', gx + 18, gy + 28);
      ctx.textAlign = 'right';
      ctx.font = `900 24px ${DISP}`;
      ctx.fillStyle = barCol;
      const valTxt = `${Math.round(val).toLocaleString('vi-VN')} ${item.unit || 'W'}`;
      ctx.fillText(valTxt, gx + w - 18, gy + 28);

      // Bar track + glowing fill
      const bx = gx + 18, by = gy + 54, bw = w - 36, bh = 28;
      ctx.fillStyle = 'rgba(30,41,59,0.85)';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 14); ctx.fill();
      ctx.fillStyle = barCol;
      ctx.shadowColor = barCol; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.roundRect(bx, by, Math.max(24, bw * frac), bh, 14); ctx.fill();
      ctx.shadowBlur = 0;
    } else if (item.kind === 'pointer') {
      // Precision 3D-to-2D Laser Pointer Callout (target dot + clean elbow line + pill)
      const acc = ACCENTS[item.theme || 'amber'] || ACCENTS.amber;
      const tx = item.tx ?? 460, ty = item.ty ?? 780;
      const lx = item.x ?? 220, ly = item.y ?? 580;
      ctx.strokeStyle = acc.main;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(lx, ly);
      ctx.stroke();

      // Pulsing target reticle dot
      ctx.save();
      ctx.fillStyle = acc.main;
      ctx.shadowColor = acc.main;
      ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(tx, ty, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(tx, ty, 13 + Math.sin(t * 8) * 2.5, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();

      ctx.font = `800 ${item.size ?? 20}px ${UI}`;
      const tw = ctx.measureText(item.text).width;
      const pw = tw + 34, ph = (item.size ?? 20) + 22;
      const px = clamp(lx - pw / 2, 28, 894 - pw);
      const py = ly - ph / 2;
      drawGlassBox(ctx, px, py, pw, ph, ph / 2, {
        fill: acc.bg,
        border: acc.main,
        lw: 1.8,
        shadow: 16,
      });
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.text, px + pw / 2, py + ph / 2 + 1);
    } else if (item.kind === 'vs') {
      // Side-by-side comparison badge inside Safe-Zone (e.g. LỌC SẠCH vs LỌC BẨN)
      const w = item.w ?? 820, h = 72;
      const vx = clamp(item.x ?? 55, 36, 894 - w);
      const vy = (item.y ?? 1292) + (1 - kIn) * 14;
      const half = (w - 16) / 2;
      drawGlassBox(ctx, vx, vy, half, h, 18, {
        fill: 'rgba(6,28,32,0.92)',
        border: '#34d399',
        lw: 1.8,
        shadow: 14,
      });
      drawGlassBox(ctx, vx + half + 16, vy, half, h, 18, {
        fill: 'rgba(36,12,18,0.92)',
        border: '#fb7185',
        lw: 1.8,
        shadow: 14,
      });
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const szL = fitFont(ctx, item.left || 'SẠCH · 450W', half - 24, 24, 900, 17, UI);
      ctx.font = `900 ${szL}px ${UI}`;
      ctx.fillStyle = '#a7f3d0';
      ctx.fillText(item.left || 'SẠCH · 450W', vx + half / 2, vy + h / 2 + 1);
      const szR = fitFont(ctx, item.right || 'BẨN · 1.450W', half - 24, 24, 900, 17, UI);
      ctx.font = `900 ${szR}px ${UI}`;
      ctx.fillStyle = '#fecdd3';
      ctx.fillText(item.right || 'BẨN · 1.450W', vx + half + 16 + half / 2, vy + h / 2 + 1);
    }

    ctx.restore();
  }
}

// 4. ZERO-BUG KARAOKE SUBTITLES (Safe-Zone: y = 1418..1504, optical cx = 468 so x <= 896 clears right buttons!)
// Strictly ZERO horizontal scaling on active words -> 100% eliminates word-sticking & layout jitter!
export function simCaptions(ctx, o, t) {
  const cues = o.cues || [];
  let cur = null;
  for (const c of cues) {
    if (t >= c.t0 && t <= c.t1) { cur = c; break; }
  }
  if (!cur) return;

  const CW = ctx.canvas.width || 1080, CH = ctx.canvas.height || 1920;
  const wide = CW > CH;
  const maxW = wide ? 1100 : 842;
  const cx = wide ? CW / 2 : 466; // Optical center aligned with HUD & Cube -> x in [45..887] clears ALL right UI!
  const cy = wide ? CH - 110 : (o.y ?? 1460);

  const kIn = easeOut(clamp((t - cur.t0) / 0.12));
  const kOut = smooth(clamp((cur.t1 - t) / 0.10));
  const a = clamp(kIn * kOut);
  if (a <= 0.01) return;

  const words = cur.words || cur.text.split(/\s+/).filter(Boolean);
  if (!words.length) return;

  // Compute word highlight index smoothly by syllable/character weight across [t0..t1]
  const weights = words.map((w) => Math.max(2, w.replace(/[.,?!]/g, '').length));
  const sumW = weights.reduce((s, v) => s + v, 0);
  const progress = clamp((t - cur.t0) / Math.max(0.05, cur.t1 - cur.t0));
  let accW = 0, activeIdx = words.length - 1;
  for (let i = 0; i < words.length; i++) {
    accW += weights[i] / sumW;
    if (progress <= accW) { activeIdx = i; break; }
  }

  // Uniform fixed font size for EVERY word -> zero horizontal reflow, guaranteed clean spaces!
  const fullStr = words.join(' ');
  const fontSize = fitFont(ctx, fullStr, maxW - 56, 38, 800, 26, UI);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = `800 ${fontSize}px ${UI}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const spaceW = Math.max(11, ctx.measureText(' ').width * 1.12);
  const widths = words.map((w) => ctx.measureText(w).width);
  const totalW = widths.reduce((s, v) => s + v, 0) + spaceW * (words.length - 1);
  const padX = 28, padY = 18;
  const boxW = Math.min(maxW, totalW + padX * 2);
  const boxH = fontSize + padY * 2;
  const boxX = cx - boxW / 2;
  const boxY = cy - boxH / 2 + (1 - kIn) * 8;

  // Frosted obsidian subtitle pill (clean uniform neutral rim — zero multi-color jumping!)
  drawGlassBox(ctx, boxX, boxY, boxW, boxH, 22, {
    fill: 'rgba(4,10,22,0.88)',
    border: 'rgba(255,255,255,0.18)',
    lw: 1.4,
    shadow: 20,
  });

  // Draw each word at fixed deterministic X offset — ONE clean uniform style across the entire video
  let curX = cx - totalW / 2;
  const textY = boxY + boxH / 2 + 1;
  const hlColor = o.activeColor || '#facc15'; // Single consistent warm gold accent (no cyan/crimson/box clutter)

  for (let i = 0; i < words.length; i++) {
    const ww = widths[i];
    const isActive = i === activeIdx;
    const isPast = i < activeIdx;

    ctx.save();
    if (isActive) {
      ctx.fillStyle = hlColor;
      ctx.shadowColor = 'rgba(250,204,21,0.35)';
      ctx.shadowBlur = 8;
    } else if (isPast) {
      ctx.fillStyle = '#ffffff';
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
    }
    ctx.fillText(words[i], curX, textY);
    ctx.restore();

    curX += ww + spaceW;
  }

  ctx.restore();
}

// 5. FAMILY-STEM MONETIZATION & SERIES BINGE END-CARD (Safe-Zone: y = 1384..1516, x = 36..894)
// Built-in clean slot for Pinned Comment STEM Guide, Next Episode Binge, & Future STEM Book / Kit / EdTech Sponsor!
export function simEndCard(ctx, o, t) {
  if (t < o.t0 || t > o.t1) return;
  const kIn = easeOut(clamp((t - o.t0) / 0.35));
  const CW = ctx.canvas.width || 1080, CH = ctx.canvas.height || 1920;
  const wide = CW > CH;
  const w = wide ? 800 : 858;
  const h = 132;
  const x = wide ? 1060 : 36;
  const y = (wide ? 860 : 1384) + (1 - kIn) * 24;

  ctx.save();
  ctx.globalAlpha = kIn;

  drawGlassBox(ctx, x, y, w, h, 24, {
    fill: 'rgba(10,18,34,0.94)',
    border: 'rgba(251,191,36,0.72)',
    lw: 2.0,
    shadow: 26,
  });

  // Top gold highlight bar
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 24);
  ctx.clip();
  const g = ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, '#fbbf24');
  g.addColorStop(0.5, '#38bdf8');
  g.addColorStop(1, '#34d399');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, 4);
  ctx.restore();

  // Row 1: Comment Engagement + Pinned Survival/STEM Resource Funnel
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cx = x + w / 2;
  const sz1 = fitFont(ctx, o.line1 || 'BÌNH LUẬN ĐÁP ÁN · ĐÁP ÁN CHUẨN Ở GHIM BÌNH LUẬN', w - 44, 24, 900, 18, UI);
  ctx.font = `900 ${sz1}px ${UI}`;
  ctx.fillStyle = '#fef08a';
  ctx.fillText(o.line1 || 'BÌNH LUẬN ĐÁP ÁN · ĐÁP ÁN CHUẨN Ở GHIM BÌNH LUẬN', cx, y + 40);

  // Subtle divider
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + 32, y + 66);
  ctx.lineTo(x + w - 32, y + 66);
  ctx.stroke();

  // Row 2: Two monetization/binge pills (Next Episode + STEM Book/Kit Slot)
  const pillY = y + 78, pillH = 40;
  const halfW = (w - 56) / 2;
  // Left pill: Next Episode Binge
  drawGlassBox(ctx, x + 20, pillY, halfW, pillH, 20, {
    fill: 'rgba(56,189,248,0.16)',
    border: 'rgba(56,189,248,0.55)',
    lw: 1.4,
    shadow: 0,
  });
  const sz2 = fitFont(ctx, o.nextEp || '▶ TẬP 02: LỐC XOÁY 3D', halfW - 20, 20, 800, 15, UI);
  ctx.font = `800 ${sz2}px ${UI}`;
  ctx.fillStyle = '#bae6fd';
  ctx.fillText(o.nextEp || '▶ TẬP 02: LỐC XOÁY 3D', x + 20 + halfW / 2, pillY + pillH / 2 + 1);

  // Right pill: STEM Kit / Book / Sponsor Ready Funnel (or Facebook Save CTA under ?preset=fb)
  const fbMode = isFbPreset(o);
  drawGlassBox(ctx, x + 36 + halfW, pillY, halfW, pillH, 20, {
    fill: fbMode ? 'rgba(250,204,21,0.18)' : 'rgba(52,211,153,0.16)',
    border: fbMode ? 'rgba(250,204,21,0.70)' : 'rgba(52,211,153,0.55)',
    lw: 1.4,
    shadow: 0,
  });
  const rightTxt = fbMode
    ? (o.fbSaveSlot || 'LƯU LẠI ĐỂ KIỂM TRA · XEM GHIM')
    : (o.monetizeSlot || 'SỔ TAY KHOA HỌC 3D · LINK BIO');
  const sz3 = fitFont(ctx, rightTxt, halfW - 20, 20, 800, 15, UI);
  ctx.font = `800 ${sz3}px ${UI}`;
  ctx.fillStyle = fbMode ? '#fef08a' : '#a7f3d0';
  ctx.fillText(rightTxt, x + 36 + halfW + halfW / 2, pillY + pillH / 2 + 1);

  ctx.restore();
}

export const SIM_OVERLAYS = { simHud, simRuler, simCallouts, simCaptions, simEndCard };
