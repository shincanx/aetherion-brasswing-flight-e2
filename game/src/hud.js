// hud.js — everything the pilot reads: compass strip, speed and altitude
// tapes, the lit brass instrument panel (airspeed, attitude, altimeter,
// heading gyro, vertical speed), mission card, radar minimap, throttle
// quadrant, target marker and warnings. Altitude, speed and heading are
// always on screen, big enough to read in a thumbnail.

import { ISLANDS, RINGS, RUNWAY } from './world.js';
import { headingDeg, altitudeFt } from './physics.js';

const INK = '#ffeecb';
const DIM = 'rgba(255,238,203,0.66)';
const PANEL = 'rgba(16,20,34,0.62)';
const BRASS = '#d9a84e';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = 'rgba(217,168,78,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function label(ctx, text, x, y, size = 12, color = DIM, align = 'left', weight = 600) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function drawCompass(ctx, W, f) {
  const cx = W / 2, y = 30, half = 250;
  panel(ctx, cx - half - 14, 10, half * 2 + 28, 44, 10);
  const hdg = headingDeg(f);
  ctx.save();
  ctx.beginPath(); ctx.rect(cx - half, 12, half * 2, 40); ctx.clip();
  const pxPerDeg = 4.4;
  for (let d = -70; d <= 70; d += 5) {
    const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const x = cx + (Math.round(hdg / 5) * 5 + d - hdg) * pxPerDeg;
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? INK : DIM;
    ctx.lineWidth = major ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x, 16);
    ctx.lineTo(x, major ? 28 : 23);
    ctx.stroke();
    if (major) {
      const name = { 0: 'N', 30: '03', 60: '06', 90: 'E', 120: '12', 150: '15', 180: 'S', 210: '21', 240: '24', 270: 'W', 300: '30', 330: '33' }[deg];
      label(ctx, name, x, 41, deg % 90 === 0 ? 17 : 13, deg === 0 ? '#ffd977' : INK, 'center', 800);
    }
  }
  ctx.restore();
  // heading readout box + lubber line
  ctx.fillStyle = '#ffd977';
  ctx.beginPath();
  ctx.moveTo(cx - 7, 54); ctx.lineTo(cx + 7, 54); ctx.lineTo(cx, 64);
  ctx.closePath(); ctx.fill();
  panel(ctx, cx - 44, 62, 88, 30, 8);
  label(ctx, `HDG ${String(Math.round(hdg)).padStart(3, '0')}°`, cx, 78, 17, '#ffd977', 'center', 800);
}

function drawTape(ctx, x, y, h, value, step, title, unit, fmt) {
  panel(ctx, x, y, 92, h, 12);
  label(ctx, title, x + 46, y + 17, 12, BRASS, 'center', 800);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 4, y + 30, 84, h - 78); ctx.clip();
  const pxPerUnit = (h - 90) / (step * 4);
  const base = Math.round(value / step) * step;
  for (let i = -3; i <= 3; i++) {
    const v = base + i * step;
    if (v < 0) continue;
    const ty = y + h / 2 - (v - value) * pxPerUnit;
    ctx.strokeStyle = DIM;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + 12, ty); ctx.lineTo(x + 30, ty);
    ctx.stroke();
    if (Math.abs(v - value) > step * 0.58) label(ctx, fmt(v), x + 60, ty, 14, INK, 'center', 700);
  }
  ctx.restore();
  // current value window
  ctx.fillStyle = 'rgba(255,217,119,0.16)';
  ctx.beginPath(); ctx.roundRect(x + 8, y + h / 2 - 17, 76, 34, 7); ctx.fill();
  ctx.strokeStyle = '#ffd977'; ctx.lineWidth = 1.6; ctx.stroke();
  label(ctx, fmt(Math.round(value)), x + 46, y + h / 2 + 1, 21, '#ffd977', 'center', 800);
  label(ctx, unit, x + 46, y + h - 15, 11, DIM, 'center', 700);
}

function gauge(ctx, x, y, r, title, drawFace) {
  const rim = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.2, x, y, r);
  rim.addColorStop(0, '#f0c06a');
  rim.addColorStop(0.8, '#a8742c');
  rim.addColorStop(1, '#6e4517');
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = rim; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r * 0.86, 0, Math.PI * 2);
  const face = ctx.createRadialGradient(x, y - r * 0.3, r * 0.1, x, y, r * 0.9);
  face.addColorStop(0, '#2c3448');
  face.addColorStop(1, '#12172a');
  ctx.fillStyle = face; ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r * 0.86, 0, Math.PI * 2); ctx.clip();
  drawFace(x, y, r * 0.86);
  ctx.restore();
  // glass sheen + title
  ctx.beginPath();
  ctx.ellipse(x - r * 0.34, y - r * 0.42, r * 0.4, r * 0.2, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.fill();
  label(ctx, title, x, y + r + 13, 11, BRASS, 'center', 800);
}

function needle(ctx, x, y, r, angle, color = '#ffd977') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-r * 0.09, r * 0.22);
  ctx.lineTo(0, -r * 0.78);
  ctx.lineTo(r * 0.09, r * 0.22);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r * 0.13, 0, Math.PI * 2);
  ctx.fillStyle = '#e8b64c'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r * 0.06, 0, Math.PI * 2);
  ctx.fillStyle = '#3a2a10'; ctx.fill();
}

function ticks(ctx, x, y, r, from, to, count, labels) {
  for (let i = 0; i <= count; i++) {
    const a = from + (to - from) * (i / count);
    const major = i % Math.ceil(count / 6) === 0 || i === count;
    ctx.strokeStyle = major ? INK : DIM;
    ctx.lineWidth = major ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.sin(a) * r * 0.78, y - Math.cos(a) * r * 0.78);
    ctx.lineTo(x + Math.sin(a) * r * 0.92, y - Math.cos(a) * r * 0.92);
    ctx.stroke();
    if (labels && labels[i] !== undefined) {
      label(ctx, labels[i], x + Math.sin(a) * r * 0.6, y - Math.cos(a) * r * 0.6, 12.5, INK, 'center', 700);
    }
  }
}

function drawInstrumentPanel(ctx, W, H, f, t) {
  const pw = 560, ph = 142;
  const px = W / 2 - pw / 2, py = H - ph - 8;
  // brass-rimmed dark panel with a soft lamp glow
  const glow = ctx.createRadialGradient(W / 2, py + 40, 30, W / 2, py + 40, pw * 0.62);
  glow.addColorStop(0, 'rgba(255,190,100,0.20)');
  glow.addColorStop(1, 'rgba(255,190,100,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - 60, py - 50, pw + 120, ph + 70);
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 20);
  const panelGrad = ctx.createLinearGradient(0, py, 0, py + ph);
  panelGrad.addColorStop(0, '#3a2c1c');
  panelGrad.addColorStop(0.5, '#241a12');
  panelGrad.addColorStop(1, '#171008');
  ctx.fillStyle = panelGrad;
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 2;
  ctx.stroke();
  // panel screws + indicator lamps
  for (const [sx, sy] of [[px + 16, py + 16], [px + pw - 16, py + 16], [px + 16, py + ph - 16], [px + pw - 16, py + ph - 16]]) {
    ctx.beginPath(); ctx.arc(sx, sy, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#c9973f'; ctx.fill();
    ctx.strokeStyle = '#5d3a14'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(sx - 3.4, sy); ctx.lineTo(sx + 3.4, sy); ctx.stroke();
  }
  const lamps = [
    { on: f.gear, color: '#5aff8a', text: 'GEAR' },
    { on: f.flaps, color: '#ffd977', text: 'FLAP' },
    { on: f.fuel < 25, color: '#ff5a4a', text: 'FUEL' },
    { on: f.stalled, color: '#ff5a4a', text: 'STALL' },
  ];
  lamps.forEach((lamp, i) => {
    const lx = px + pw / 2 - 108 + i * 72;
    const lit = lamp.on && (lamp.text !== 'STALL' || Math.sin(t * 9) > -0.2);
    ctx.beginPath(); ctx.arc(lx - 22, py + 17, 6, 0, Math.PI * 2);
    ctx.fillStyle = lit ? lamp.color : 'rgba(120,110,90,0.4)';
    ctx.fill();
    if (lit) {
      const g = ctx.createRadialGradient(lx - 22, py + 17, 1, lx - 22, py + 17, 17);
      g.addColorStop(0, lamp.color + '88'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(lx - 22, py + 17, 17, 0, Math.PI * 2); ctx.fill();
    }
    label(ctx, lamp.text, lx + 2, py + 18, 11.5, lit ? INK : DIM, 'left', 800);
  });

  const gy = py + 80, gr = 40;
  const xs = [px + 78, px + 182, px + 280, px + 378, px + 482];
  // airspeed
  gauge(ctx, xs[0], gy, gr, 'AIRSPEED KT', (x, y, r) => {
    ticks(ctx, x, y, r, -2.35, 2.35, 18, { 0: '0', 3: '40', 6: '80', 9: '120', 12: '160', 15: '200', 18: '240' });
    ctx.strokeStyle = 'rgba(90,255,138,0.8)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, r * 0.85, -Math.PI / 2 + (-2.35 + 4.7 * (62 / 240)), -Math.PI / 2 + (-2.35 + 4.7 * (150 / 240))); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,90,74,0.9)';
    ctx.beginPath(); ctx.arc(x, y, r * 0.85, -Math.PI / 2 + (-2.35 + 4.7 * (195 / 240)), -Math.PI / 2 + 2.35); ctx.stroke();
    needle(ctx, x, y, r, -2.35 + 4.7 * Math.min(1, f.speed / 240));
  });
  // attitude indicator
  gauge(ctx, xs[1], gy, gr, 'ATTITUDE', (x, y, r) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-f.roll * 0.9);
    const pitchPx = f.pitch * r * 1.15;
    ctx.fillStyle = '#3d7ea8';
    ctx.fillRect(-r, -r + pitchPx, r * 2, r - pitchPx);
    ctx.fillStyle = '#8a5a2e';
    ctx.fillRect(-r, pitchPx, r * 2, r);
    ctx.fillStyle = '#ffeecb';
    ctx.fillRect(-r, pitchPx - 1.4, r * 2, 2.8);
    ctx.strokeStyle = 'rgba(255,238,203,0.75)';
    ctx.lineWidth = 1.6;
    for (const d of [-0.42, -0.21, 0.21, 0.42]) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.34, pitchPx + d * r);
      ctx.lineTo(r * 0.34, pitchPx + d * r);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = '#ffd977';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x - r * 0.2, y + r * 0.14);
    ctx.moveTo(x + r * 0.62, y); ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.2, y + r * 0.14);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd977'; ctx.fill();
  });
  // altimeter (big centre gauge)
  gauge(ctx, xs[2], gy - 4, 46, 'ALTITUDE FT', (x, y, r) => {
    ticks(ctx, x, y, r, 0, Math.PI * 2, 20, { 0: '0', 2: '1', 4: '2', 6: '3', 8: '4', 10: '5', 12: '6', 14: '7', 16: '8', 18: '9' });
    const alt = altitudeFt(f);
    needle(ctx, x, y, r * 0.72, ((alt % 10000) / 10000) * Math.PI * 2, '#c8d8e8');
    needle(ctx, x, y, r, ((alt % 1000) / 1000) * Math.PI * 2);
    ctx.fillStyle = 'rgba(10,14,26,0.85)';
    ctx.beginPath(); ctx.roundRect(x - 24, y + r * 0.4, 48, 19, 5); ctx.fill();
    label(ctx, String(alt), x, y + r * 0.4 + 10, 13, '#ffd977', 'center', 800);
  });
  // heading gyro
  gauge(ctx, xs[3], gy, gr, 'HEADING', (x, y, r) => {
    const hdg = headingDeg(f);
    for (let d = 0; d < 360; d += 30) {
      const a = ((d - hdg) * Math.PI) / 180;
      const name = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[d] || String(d / 10);
      label(ctx, name, x + Math.sin(a) * r * 0.66, y - Math.cos(a) * r * 0.66, 12.5,
        d === 0 ? '#ffd977' : INK, 'center', 800);
      ctx.strokeStyle = DIM; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + Math.sin(a) * r * 0.84, y - Math.cos(a) * r * 0.84);
      ctx.lineTo(x + Math.sin(a) * r * 0.94, y - Math.cos(a) * r * 0.94);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd977';
    ctx.beginPath();
    ctx.moveTo(x - 6, y - r * 0.98); ctx.lineTo(x + 6, y - r * 0.98); ctx.lineTo(x, y - r * 0.8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd977'; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.34); ctx.lineTo(x, y - r * 0.3);
    ctx.moveTo(x - r * 0.4, y + r * 0.16); ctx.lineTo(x + r * 0.4, y + r * 0.16);
    ctx.stroke();
  });
  // vertical speed + fuel arc
  gauge(ctx, xs[4], gy, gr, 'VERT SPEED', (x, y, r) => {
    ticks(ctx, x, y, r, -2.2, 2.2, 12, { 0: '-2', 3: '-1', 6: '0', 9: '1', 12: '2' });
    const vs = Math.max(-1, Math.min(1, f.vy / 14));
    needle(ctx, x, y, r, vs * 2.2);
    label(ctx, `${f.vy >= 0 ? '+' : ''}${Math.round(f.vy * 197)}`, x, y + r * 0.55, 11.5, DIM, 'center', 700);
  });
}

function drawMission(ctx, state) {
  const x = 18, y = 16, w = 292, h = 118;
  panel(ctx, x, y, w, h, 14);
  label(ctx, 'AETHERION BRASSWING', x + 16, y + 20, 15, '#ffd977', 'left', 800);
  label(ctx, state.objective, x + 16, y + 43, 14.5, INK, 'left', 700);
  // ring pips
  for (let i = 0; i < RINGS.length; i++) {
    const px = x + 22 + i * 23, py = y + 68;
    ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2);
    ctx.strokeStyle = state.passed[i] ? '#5aff8a' : (i === state.nextRing ? '#ffd977' : 'rgba(120,220,205,0.7)');
    ctx.lineWidth = i === state.nextRing ? 3.4 : 2.2;
    ctx.stroke();
    if (state.passed[i]) {
      ctx.strokeStyle = '#5aff8a'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(px - 4.5, py); ctx.lineTo(px - 1, py + 4); ctx.lineTo(px + 5, py - 4.5);
      ctx.stroke();
    }
  }
  const mm = Math.floor(Math.max(0, state.timeLeft) / 60);
  const ss = String(Math.floor(Math.max(0, state.timeLeft) % 60)).padStart(2, '0');
  label(ctx, `⏱ ${mm}:${ss}`, x + w - 16, y + 68, 18, state.timeLeft < 45 ? '#ff8a76' : INK, 'right', 800);
  // fuel + hull bars
  const bar = (by, frac, color, text) => {
    label(ctx, text, x + 16, by, 10.5, DIM, 'left', 800);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.roundRect(x + 58, by - 5, 150, 10, 5); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(x + 58, by - 5, Math.max(0, 150 * frac), 10, 5); ctx.fill();
  };
  bar(y + 96, state.f.fuel / 100, state.f.fuel < 25 ? '#ff5a4a' : '#ffb84e', 'FUEL');
  label(ctx, `HULL ${Math.round(state.f.hull)}%`, x + w - 16, y + 96, 11.5,
    state.f.hull < 45 ? '#ff8a76' : DIM, 'right', 800);
}

function drawScore(ctx, W, state) {
  const w = 196, x = W - w - 18, y = 16;
  panel(ctx, x, y, w, 74, 14);
  label(ctx, 'SCORE', x + 16, y + 20, 11.5, BRASS, 'left', 800);
  label(ctx, String(state.score).padStart(6, '0'), x + w - 16, y + 24, 25, '#ffd977', 'right', 800);
  label(ctx, `RINGS ${state.ringsDone}/8   WIND NW 12`, x + 16, y + 52, 12.5, DIM, 'left', 700);
}

function drawRadar(ctx, W, H, f, state) {
  const r = 84;
  const cx = W - r - 24, cy = H - r - 24;
  ctx.beginPath(); ctx.arc(cx, cy, r + 7, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,16,10,0.85)'; ctx.fill();
  ctx.strokeStyle = BRASS; ctx.lineWidth = 2; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
  grad.addColorStop(0, '#14342e');
  grad.addColorStop(1, '#0a1f24');
  ctx.fillStyle = grad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.strokeStyle = 'rgba(120,255,205,0.28)';
  ctx.lineWidth = 1.2;
  for (const rr of [r * 0.36, r * 0.68, r]) {
    ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
  }
  const range = 2600;
  const plot = (wx, wz) => {
    let dx = (wx - f.x) / range * r;
    let dz = (wz - f.z) / range * r;
    // heading-up: rotate world into the pilot's frame
    const cos = Math.cos(f.heading), sin = Math.sin(f.heading);
    const rx = dx * cos - dz * sin;
    const ry = dx * sin + dz * cos;
    return { x: cx + rx, y: cy + ry, d: Math.hypot(rx, ry) };
  };
  for (const isl of ISLANDS) {
    const p = plot(isl.x, isl.z);
    if (p.d > r) continue;
    ctx.fillStyle = isl.kind === 'runway' ? 'rgba(255,217,119,0.85)' : 'rgba(110,220,150,0.42)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(2.2, isl.radius / range * r * 0.72), 0, Math.PI * 2);
    ctx.fill();
  }
  const rp = plot(RUNWAY.x, RUNWAY.z);
  if (rp.d <= r) {
    ctx.strokeStyle = '#ffd977'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rp.x - 11, rp.y); ctx.lineTo(rp.x + 11, rp.y);
    ctx.stroke();
  }
  RINGS.forEach((ring, i) => {
    const p = plot(ring.x, ring.z);
    if (p.d > r) return;
    ctx.beginPath(); ctx.arc(p.x, p.y, i === state.nextRing ? 6 : 4, 0, Math.PI * 2);
    ctx.strokeStyle = state.passed[i] ? '#5aff8a' : (i === state.nextRing ? '#ffd977' : '#3fc9bb');
    ctx.lineWidth = i === state.nextRing ? 2.8 : 1.8;
    ctx.stroke();
  });
  // sweep
  const sweep = (state.t * 0.9) % (Math.PI * 2);
  const sweepGrad = ctx.createConicGradient ? ctx.createConicGradient(sweep, cx, cy) : null;
  if (sweepGrad) {
    sweepGrad.addColorStop(0, 'rgba(120,255,205,0.20)');
    sweepGrad.addColorStop(0.14, 'rgba(120,255,205,0)');
    sweepGrad.addColorStop(1, 'rgba(120,255,205,0)');
    ctx.fillStyle = sweepGrad;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  ctx.restore();
  // own aircraft arrow + N marker
  ctx.fillStyle = '#ffd977';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 10); ctx.lineTo(cx + 6.5, cy + 7); ctx.lineTo(cx, cy + 3.4); ctx.lineTo(cx - 6.5, cy + 7);
  ctx.closePath(); ctx.fill();
  label(ctx, 'RADAR', cx, cy - r - 16, 10.5, BRASS, 'center', 800);
}

function drawThrottle(ctx, H, f) {
  const x = 26, y = H - 232, h = 138;
  panel(ctx, x - 8, y - 34, 76, h + 66, 12);
  label(ctx, 'THR', x + 30, y - 18, 11.5, BRASS, 'center', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x + 22, y, 16, h, 8); ctx.fill();
  const fillH = h * f.throttle;
  const grad = ctx.createLinearGradient(0, y + h, 0, y);
  grad.addColorStop(0, '#2a9184');
  grad.addColorStop(0.7, '#ffb84e');
  grad.addColorStop(1, '#ff5a4a');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(x + 22, y + h - fillH, 16, fillH, 8); ctx.fill();
  ctx.fillStyle = '#ffeecb';
  ctx.beginPath(); ctx.roundRect(x + 13, y + h - fillH - 6, 34, 12, 5); ctx.fill();
  label(ctx, `${Math.round(f.throttle * 100)}%`, x + 30, y + h + 18, 13, INK, 'center', 800);
  // steam boost reserve
  label(ctx, 'BOOST', x + 30, y + h + 40, 10, DIM, 'center', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x + 2, y + h + 48, 56, 8, 4); ctx.fill();
  ctx.fillStyle = '#7ad7ff';
  ctx.beginPath(); ctx.roundRect(x + 2, y + h + 48, 56 * f.boost, 8, 4); ctx.fill();
}

export function drawHud(ctx, W, H, f, state, view) {
  drawCompass(ctx, W, f);
  drawTape(ctx, 18, H * 0.265, H * 0.315, f.speed, 20, 'SPEED', 'KNOTS', (v) => String(v));
  drawTape(ctx, W - 110, H * 0.265, H * 0.315, altitudeFt(f), 500, 'ALTITUDE', 'FEET', (v) => String(v));
  drawMission(ctx, state);
  drawScore(ctx, W, state);
  drawInstrumentPanel(ctx, W, H, f, state.t);
  drawRadar(ctx, W, H, f, state);
  drawThrottle(ctx, H, f);

  // crosshair + flight-path marker
  const cx = W / 2, cy = H * 0.47;
  ctx.strokeStyle = 'rgba(255,238,203,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy); ctx.lineTo(cx - 10, cy);
  ctx.moveTo(cx + 10, cy); ctx.lineTo(cx + 26, cy);
  ctx.moveTo(cx, cy - 26); ctx.lineTo(cx, cy - 10);
  ctx.moveTo(cx, cy + 10); ctx.lineTo(cx, cy + 26);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd977'; ctx.fill();

  // target diamond + range, or an edge arrow when it is off screen
  const target = state.nextRing < RINGS.length ? view.nextRingScreen : view.runwayScreen;
  const targetWorld = state.nextRing < RINGS.length ? RINGS[state.nextRing] : RUNWAY;
  if (targetWorld) {
    const dist = Math.round(Math.hypot(targetWorld.x - f.x, targetWorld.z - f.z));
    const onScreen = target && target.x > 60 && target.x < W - 60 && target.y > 60 && target.y < H - 160;
    if (onScreen) {
      const s = 17 + Math.sin(state.t * 4) * 2.4;
      ctx.strokeStyle = '#ffd977';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(target.x, target.y - s);
      ctx.lineTo(target.x + s, target.y);
      ctx.lineTo(target.x, target.y + s);
      ctx.lineTo(target.x - s, target.y);
      ctx.closePath(); ctx.stroke();
      const tag = state.nextRing < RINGS.length ? `RING ${state.nextRing + 1} · ${dist} m` : `RUNWAY · ${dist} m`;
      const tw = ctx.measureText(tag).width;
      panel(ctx, target.x - 58, target.y - s - 34, 116, 24, 7);
      label(ctx, tag, target.x, target.y - s - 21, 12.5, '#ffd977', 'center', 800);
    } else {
      // bearing arrow at the screen edge
      const bearing = Math.atan2(targetWorld.x - f.x, -(targetWorld.z - f.z));
      let rel = bearing - f.heading;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      const ax = cx + Math.sin(rel) * (W * 0.36);
      const ay = cy - Math.cos(rel) * (H * 0.30);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(rel);
      ctx.fillStyle = '#ffd977';
      ctx.beginPath();
      ctx.moveTo(0, -20); ctx.lineTo(13, 12); ctx.lineTo(0, 5); ctx.lineTo(-13, 12);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      label(ctx, `${dist} m`, ax, ay + 30, 13, '#ffd977', 'center', 800);
    }
  }

  // centre warnings
  const warnings = [];
  if (f.stalled) warnings.push(['STALL — NOSE DOWN, ADD POWER', '#ff5a4a']);
  else if (state.nextRing >= RINGS.length && !f.gear) warnings.push(['LOWER GEAR — G', '#ffd977']);
  else if (f.fuel <= 0) warnings.push(['ENGINE OUT — GLIDE TO THE STRIP', '#ff8a76']);
  else if (f.fuel < 22) warnings.push(['LOW FUEL', '#ffb84e']);
  warnings.forEach(([text, color], i) => {
    if (Math.sin(state.t * 7) < -0.55 && f.stalled) return;
    const y = H * 0.24 + i * 36;
    panel(ctx, W / 2 - 190, y - 17, 380, 34, 9);
    label(ctx, text, W / 2, y + 1, 16, color, 'center', 800);
  });

  if (state.banner && state.t < state.bannerUntil) {
    const a = Math.min(1, (state.bannerUntil - state.t) / 0.5);
    ctx.globalAlpha = a;
    label(ctx, state.banner, W / 2, H * 0.32, 40, '#ffd977', 'center', 800);
    if (state.bannerSub) label(ctx, state.bannerSub, W / 2, H * 0.32 + 38, 17, INK, 'center', 700);
    ctx.globalAlpha = 1;
  }

  // vignette
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, 'rgba(10,6,20,0)');
  vig.addColorStop(1, 'rgba(10,6,20,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}
