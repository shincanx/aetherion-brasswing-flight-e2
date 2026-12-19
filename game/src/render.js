// render.js — painting the Aetherion sky: a gold-to-violet sunset, a sea
// of clouds far below, floating islands with layered cliffs, pine forests,
// lamp-lit towns, waterfalls and lighthouses, the glowing brass ring
// course and the runway strip. A small perspective camera projects the
// world; everything is drawn with canvas paths, no images, no network.

import { ISLANDS, RINGS, RUNWAY, SEA_PUFFS, SKY_CLOUDS } from './world.js';

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
}
function rgba(hex, alpha) {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export class Camera {
  constructor(f, W, H) {
    this.W = W; this.H = H;
    this.focal = H * 1.14;
    const camPitch = f.pitch * 0.52;
    const back = 36, up = 12.5;
    const fx = Math.sin(f.heading), fz = -Math.cos(f.heading);
    this.x = f.x - fx * back;
    this.y = f.y + up - Math.sin(camPitch) * back;
    this.z = f.z - fz * back;
    const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
    this.f = [fx * cp, sp, fz * cp];
    this.r = [Math.cos(f.heading), 0, Math.sin(f.heading)];
    this.u = [
      this.r[1] * this.f[2] - this.r[2] * this.f[1],
      this.r[2] * this.f[0] - this.r[0] * this.f[2],
      this.r[0] * this.f[1] - this.r[1] * this.f[0],
    ];
    this.roll = f.roll;
    this.cx = W / 2; this.cy = H * 0.47;
  }

  project(x, y, z) {
    const dx = x - this.x, dy = y - this.y, dz = z - this.z;
    const cz = dx * this.f[0] + dy * this.f[1] + dz * this.f[2];
    if (cz < 2) return null;
    let sx = (dx * this.r[0] + dy * this.r[1] + dz * this.r[2]) / cz * this.focal;
    let sy = -(dx * this.u[0] + dy * this.u[1] + dz * this.u[2]) / cz * this.focal;
    const rot = -this.roll * 0.52;
    const cos = Math.cos(rot), sin = Math.sin(rot);
    const rx = sx * cos - sy * sin, ry = sx * sin + sy * cos;
    return { x: this.cx + rx, y: this.cy + ry, z: cz, scale: this.focal / cz };
  }
}

const SUN_AZ = 0.02; // radians: just west of north, low over the cloud sea
function sunDirection() {
  return [Math.sin(SUN_AZ) * 0.99, 0.14, -Math.cos(SUN_AZ) * 0.99];
}

function drawSky(ctx, W, H, cam, dusk, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, mix('#2b2a6e', '#120e33', dusk));
  grad.addColorStop(0.34, mix('#6a4a9e', '#33245e', dusk));
  grad.addColorStop(0.55, mix('#c65d7b', '#7a3a63', dusk));
  grad.addColorStop(0.72, mix('#f08a4b', '#b3543f', dusk));
  grad.addColorStop(0.86, mix('#ffc46b', '#e08a4e', dusk));
  grad.addColorStop(1, mix('#ffe3a3', '#c97a4a', dusk));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  if (dusk > 0.25) {
    ctx.fillStyle = `rgba(255,246,220,${(dusk - 0.25) * 0.9})`;
    for (let i = 0; i < 90; i++) {
      const sx = ((i * 137.5) % W), sy = ((i * 89.3) % (H * 0.42));
      const tw = 0.6 + 0.4 * Math.sin(t * 2 + i * 1.7);
      ctx.globalAlpha = tw * dusk;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // The sun: layered glow + disc, placed by projecting its direction.
  const sd = sunDirection();
  const sun = cam.project(cam.x + sd[0] * 9000, cam.y + sd[1] * 9000, cam.z + sd[2] * 9000);
  if (sun) {
    const R = H * 0.62;
    const glow = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, R);
    glow.addColorStop(0, 'rgba(255,224,150,0.85)');
    glow.addColorStop(0.18, 'rgba(255,180,92,0.45)');
    glow.addColorStop(0.5, 'rgba(240,120,80,0.16)');
    glow.addColorStop(1, 'rgba(240,120,80,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sun.x - R, sun.y - R, R * 2, R * 2);
    const disc = ctx.createRadialGradient(sun.x, sun.y, 2, sun.x, sun.y, H * 0.085);
    disc.addColorStop(0, '#fffbe8');
    disc.addColorStop(0.75, '#ffe9a8');
    disc.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = disc;
    ctx.beginPath(); ctx.arc(sun.x, sun.y, H * 0.085, 0, Math.PI * 2); ctx.fill();
  }
  return sun;
}

function wrapDelta(v, spread) {
  return ((v + spread / 2) % spread + spread) % spread - spread / 2;
}

function drawClouds(ctx, cam, dusk, t) {
  // High sky clouds, pink underneath.
  const sky = [];
  for (const c of SKY_CLOUDS) {
    const x = cam.x + wrapDelta(c.x - cam.x, 7000);
    const z = cam.z + wrapDelta(c.z - cam.z, 7000);
    const p = cam.project(x, c.y, z);
    if (p && p.z > 500) sky.push({ p, r: c.r * p.scale, tone: c.tone });
  }
  sky.sort((a, b) => b.p.z - a.p.z);
  for (const c of sky) {
    if (c.r < 6) continue;
    for (let i = 0; i < 5; i++) {
      const shade = i % 2 ? 0.07 : 0.12;
      ctx.fillStyle = `rgba(${Math.round(252 - dusk * 96)},${Math.round(198 - dusk * 74)},${Math.round(196 - dusk * 34)},${shade})`;
      ctx.beginPath();
      ctx.ellipse(c.p.x + (i - 2) * c.r * 0.34, c.p.y + Math.sin(i * 2.2 + c.tone * 9) * c.r * 0.05,
        c.r * (0.52 - Math.abs(i - 2) * 0.07), c.r * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The cloud sea below, with a deep ocean tint at the horizon.
  const horizon = cam.project(cam.x + cam.f[0] * 9000, cam.y, cam.z + cam.f[2] * 9000);
  const hy = horizon ? horizon.y : cam.H * 0.62;
  const sea = ctx.createLinearGradient(0, hy, 0, cam.H);
  sea.addColorStop(0, `rgba(232,144,122,${0.34 - dusk * 0.14})`);
  sea.addColorStop(0.35, `rgba(184,106,138,${0.62 - dusk * 0.2})`);
  sea.addColorStop(1, mix('#5a4a8e', '#241a44', dusk));
  ctx.fillStyle = sea;
  ctx.fillRect(0, Math.max(0, hy), cam.W, cam.H);

  const puffs = [];
  for (const c of SEA_PUFFS) {
    const x = cam.x + wrapDelta(c.x - cam.x, 5200);
    const z = cam.z + wrapDelta(c.z - cam.z, 5200);
    const p = cam.project(x, 26, z);
    if (p) puffs.push({ p, r: c.r * p.scale, tone: c.tone });
  }
  puffs.sort((a, b) => b.p.z - a.p.z);
  for (const c of puffs) {
    if (c.r < 4) continue;
    const warm = 1 - Math.min(1, c.p.z / 4200);
    const base = `rgba(${Math.round(238 - dusk * 80)},${Math.round(196 - dusk * 66)},${Math.round(196 - dusk * 26)},${0.5 + warm * 0.42})`;
    const shade = `rgba(${Math.round(150 - dusk * 60)},${Math.round(104 - dusk * 40)},${Math.round(150 - dusk * 30)},${0.34 + warm * 0.3})`;
    ctx.fillStyle = shade;
    ctx.beginPath(); ctx.ellipse(c.p.x, c.p.y + c.r * 0.10, c.r, c.r * 0.30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = base;
    ctx.beginPath(); ctx.ellipse(c.p.x - c.r * 0.18, c.p.y - c.r * 0.05, c.r * 0.72, c.r * 0.27, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(c.p.x + c.r * 0.34, c.p.y - c.r * 0.10, c.r * 0.5, c.r * 0.22, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function shadeRock(angle, dusk) {
  const sun = Math.cos(angle - SUN_AZ);
  const lit = 0.5 + sun * 0.5;
  const base = [92 + lit * 74, 66 + lit * 46, 62 + lit * 26];
  const night = [44, 34, 62];
  const c = base.map((v, i) => Math.round(v + (night[i] - v) * dusk * 0.72));
  return `rgb(${c.join(',')})`;
}

function pathOf(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

function drawTree(ctx, p, h, tone, dusk) {
  const s = p.scale;
  const th = h * s;
  if (th < 3) return;
  const w = th * 0.34;
  ctx.fillStyle = '#4a3018';
  ctx.fillRect(p.x - w * 0.08, p.y - th * 0.16, w * 0.16, th * 0.16);
  const greens = ['#17573c', '#1e6b47', '#2a7d4f'];
  for (let i = 0; i < 3; i++) {
    const ty = p.y - th * (0.12 + i * 0.27);
    const tw = w * (1 - i * 0.26);
    ctx.fillStyle = dusk > 0.4 ? mix(greens[i], '#0e2e2a', dusk * 0.6) : greens[i];
    ctx.beginPath();
    ctx.moveTo(p.x - tw, ty);
    ctx.lineTo(p.x + tw, ty);
    ctx.lineTo(p.x, ty - th * 0.42);
    ctx.closePath();
    ctx.fill();
  }
  if (tone > 0.82) { // a few amber autumn pines
    ctx.fillStyle = 'rgba(232,150,60,0.75)';
    ctx.beginPath();
    ctx.moveTo(p.x - w * 0.5, p.y - th * 0.55);
    ctx.lineTo(p.x + w * 0.5, p.y - th * 0.55);
    ctx.lineTo(p.x, p.y - th * 0.95);
    ctx.closePath();
    ctx.fill();
  }
}

function drawHouse(ctx, p, house, dusk) {
  const s = p.scale;
  const w = house.w * s, h = house.h * s;
  if (w < 3) return;
  const walls = ['#f2e2c4', '#e8cfa8', '#f6ead2', '#dfc09a'][Math.floor(house.tone * 4) % 4];
  ctx.fillStyle = dusk > 0.3 ? mix(walls, '#6a5570', dusk * 0.55) : walls;
  ctx.fillRect(p.x - w / 2, p.y - h, w, h);
  ctx.fillStyle = house.tone > 0.5 ? '#a84a38' : '#2a6f6a';
  ctx.beginPath();
  ctx.moveTo(p.x - w * 0.62, p.y - h);
  ctx.lineTo(p.x + w * 0.62, p.y - h);
  ctx.lineTo(p.x, p.y - h - w * 0.42);
  ctx.closePath();
  ctx.fill();
  // lamp-lit windows
  const cols = Math.max(1, Math.floor(w / 13));
  const rows = Math.max(1, Math.floor(h / 15));
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      if ((i * 7 + j * 13 + Math.floor(house.tone * 40)) % 3 === 0) continue;
      ctx.fillStyle = `rgba(255,196,92,${0.55 + dusk * 0.45})`;
      const ww = Math.max(1.6, w * 0.14);
      ctx.fillRect(p.x - w / 2 + (i + 0.5) * (w / cols) - ww / 2,
        p.y - h + (j + 0.5) * (h / rows) - ww / 2, ww, ww * 1.25);
    }
  }
  if (dusk > 0.35 && w > 10) {
    const glow = ctx.createRadialGradient(p.x, p.y - h * 0.5, 1, p.x, p.y - h * 0.5, w * 1.1);
    glow.addColorStop(0, `rgba(255,190,100,${0.20 * dusk})`);
    glow.addColorStop(1, 'rgba(255,190,100,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(p.x - w * 1.1, p.y - h * 0.5 - w * 1.1, w * 2.2, w * 2.2);
  }
}

function drawLighthouse(ctx, cam, isl, dusk, t) {
  const base = cam.project(isl.x, isl.top, isl.z);
  const topP = cam.project(isl.x, isl.top + 118, isl.z);
  if (!base || !topP) return;
  const w = Math.max(3, 17 * base.scale);
  const bands = 5;
  for (let i = 0; i < bands; i++) {
    const y0 = base.y + (topP.y - base.y) * (i / bands);
    const y1 = base.y + (topP.y - base.y) * ((i + 1) / bands);
    const w0 = w * (1 - i * 0.09), w1 = w * (1 - (i + 1) * 0.09);
    ctx.fillStyle = i % 2 ? '#f2e6ce' : '#c0392b';
    ctx.beginPath();
    ctx.moveTo(base.x - w0, y0); ctx.lineTo(base.x + w0, y0);
    ctx.lineTo(base.x + w1, y1); ctx.lineTo(base.x - w1, y1);
    ctx.closePath(); ctx.fill();
  }
  // lamp room + roof
  ctx.fillStyle = '#22303a';
  ctx.fillRect(topP.x - w * 0.62, topP.y - w * 0.9, w * 1.24, w * 0.95);
  ctx.fillStyle = '#ffd977';
  ctx.fillRect(topP.x - w * 0.42, topP.y - w * 0.78, w * 0.84, w * 0.68);
  ctx.fillStyle = '#a84a38';
  ctx.beginPath();
  ctx.moveTo(topP.x - w * 0.8, topP.y - w * 0.9);
  ctx.lineTo(topP.x + w * 0.8, topP.y - w * 0.9);
  ctx.lineTo(topP.x, topP.y - w * 1.7);
  ctx.closePath(); ctx.fill();
  const lampGlow = ctx.createRadialGradient(topP.x, topP.y - w * 0.45, 1, topP.x, topP.y - w * 0.45, w * 4.2);
  lampGlow.addColorStop(0, `rgba(255,220,140,${0.5 + dusk * 0.4})`);
  lampGlow.addColorStop(1, 'rgba(255,220,140,0)');
  ctx.fillStyle = lampGlow;
  ctx.fillRect(topP.x - w * 4.2, topP.y - w * 4.65, w * 8.4, w * 8.4);
  // rotating beam
  const beamA = t * 0.55 + isl.seed;
  const end = cam.project(isl.x + Math.cos(beamA) * 620, isl.top + 96, isl.z + Math.sin(beamA) * 620);
  if (end && dusk > 0.12) {
    ctx.fillStyle = `rgba(255,226,150,${0.13 * dusk + 0.03})`;
    ctx.beginPath();
    ctx.moveTo(topP.x, topP.y - w * 0.45);
    ctx.lineTo(end.x, end.y - 55 * end.scale);
    ctx.lineTo(end.x, end.y + 55 * end.scale);
    ctx.closePath(); ctx.fill();
  }
}

function drawWaterfall(ctx, cam, isl, dusk, t) {
  const a = isl.fallAngle;
  const rimX = isl.x + Math.cos(a) * isl.radius * 0.88;
  const rimZ = isl.z + Math.sin(a) * isl.radius * 0.88;
  const tx = -Math.sin(a), tz = Math.cos(a);
  const wHalf = 17;
  const corners = [
    cam.project(rimX - tx * wHalf, isl.top + 2, rimZ - tz * wHalf),
    cam.project(rimX + tx * wHalf, isl.top + 2, rimZ + tz * wHalf),
    cam.project(rimX + tx * wHalf * 1.5, isl.top - 350, rimZ + tz * wHalf * 1.5),
    cam.project(rimX - tx * wHalf * 1.5, isl.top - 350, rimZ - tz * wHalf * 1.5),
  ];
  if (corners.some((c) => !c)) return;
  const grad = ctx.createLinearGradient(0, corners[0].y, 0, corners[2].y);
  grad.addColorStop(0, 'rgba(210,245,255,0.92)');
  grad.addColorStop(0.7, 'rgba(140,215,245,0.66)');
  grad.addColorStop(1, 'rgba(180,235,255,0.12)');
  pathOf(ctx, corners);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = Math.max(1, 2.2 * corners[0].scale);
  for (let i = 0; i < 4; i++) {
    const u = 0.18 + i * 0.21;
    const drift = ((t * 0.55 + i * 0.27) % 1) * 0.16;
    const x0 = corners[0].x + (corners[1].x - corners[0].x) * u;
    const y0 = corners[0].y + (corners[1].y - corners[0].y) * u;
    const x1 = corners[3].x + (corners[2].x - corners[3].x) * u;
    const y1 = corners[3].y + (corners[2].y - corners[3].y) * u;
    ctx.beginPath();
    ctx.moveTo(x0 + (x1 - x0) * drift, y0 + (y1 - y0) * drift);
    ctx.lineTo(x0 + (x1 - x0) * (drift + 0.72), y0 + (y1 - y0) * (drift + 0.72));
    ctx.stroke();
  }
  const mist = corners[2];
  const mr = Math.max(6, 64 * mist.scale);
  const mistGrad = ctx.createRadialGradient(mist.x, mist.y, 1, mist.x, mist.y, mr);
  mistGrad.addColorStop(0, `rgba(240,250,255,${0.55 - dusk * 0.2})`);
  mistGrad.addColorStop(1, 'rgba(240,250,255,0)');
  ctx.fillStyle = mistGrad;
  ctx.beginPath(); ctx.ellipse(mist.x, mist.y, mr, mr * 0.42, 0, 0, Math.PI * 2); ctx.fill();
}

function drawRunway(ctx, cam, dusk, t) {
  const { x, z, y, length, width } = RUNWAY;
  const hl = length / 2, hw = width / 2;
  const corners = [
    cam.project(x - hl, y, z - hw), cam.project(x + hl, y, z - hw),
    cam.project(x + hl, y, z + hw), cam.project(x - hl, y, z + hw),
  ];
  if (corners.some((c) => !c)) return;
  pathOf(ctx, corners);
  ctx.fillStyle = dusk > 0.3 ? mix('#3d4149', '#23242e', dusk) : '#3d4149';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,0.8)';
  ctx.lineWidth = Math.max(1, 2.4 * corners[0].scale);
  ctx.stroke();
  const lerpP = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  // centreline dashes
  ctx.fillStyle = 'rgba(255,246,220,0.92)';
  for (let i = 0; i < 14; i++) {
    const u0 = 0.06 + i * 0.066, u1 = u0 + 0.034;
    const a = lerpP(lerpP(corners[0], corners[3], 0.5), lerpP(corners[1], corners[2], 0.5), u0);
    const b = lerpP(lerpP(corners[0], corners[3], 0.5), lerpP(corners[1], corners[2], 0.5), u1);
    const wpx = Math.max(1, 3.4 * corners[0].scale);
    ctx.strokeStyle = 'rgba(255,246,220,0.92)';
    ctx.lineWidth = wpx;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  // threshold piano keys at both ends
  for (const endU of [0.012, 0.962]) {
    for (let i = 0; i < 6; i++) {
      const v = 0.1 + i * 0.16;
      const a = lerpP(lerpP(corners[0], corners[1], endU), lerpP(corners[3], corners[2], endU), v);
      const b = lerpP(lerpP(corners[0], corners[1], endU + 0.026), lerpP(corners[3], corners[2], endU + 0.026), v);
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = Math.max(1, 4.4 * corners[0].scale);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  // edge lights, amber, brighter at dusk
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    for (const v of [-0.04, 1.04]) {
      const p = lerpP(lerpP(corners[0], corners[1], u), lerpP(corners[3], corners[2], u), v);
      const r = Math.max(1.1, 3.6 * corners[0].scale);
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.4);
      glow.addColorStop(0, `rgba(255,196,92,${0.75 + dusk * 0.25})`);
      glow.addColorStop(1, 'rgba(255,196,92,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd977';
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2); ctx.fill();
    }
  }
  // control tower + hangars north of the strip
  const tower = cam.project(x - 120, y, z - 150);
  const towerTop = cam.project(x - 120, y + 86, z - 150);
  if (tower && towerTop) {
    const w = Math.max(3, 22 * tower.scale);
    ctx.fillStyle = '#e8dcc2';
    ctx.fillRect(tower.x - w * 0.32, towerTop.y, w * 0.64, tower.y - towerTop.y);
    ctx.fillStyle = '#22303a';
    ctx.fillRect(tower.x - w * 0.62, towerTop.y - w * 0.52, w * 1.24, w * 0.56);
    ctx.fillStyle = `rgba(255,214,120,${0.65 + dusk * 0.35})`;
    ctx.fillRect(tower.x - w * 0.5, towerTop.y - w * 0.44, w, w * 0.36);
    ctx.fillStyle = '#a84a38';
    ctx.beginPath();
    ctx.moveTo(tower.x - w * 0.75, towerTop.y - w * 0.52);
    ctx.lineTo(tower.x + w * 0.75, towerTop.y - w * 0.52);
    ctx.lineTo(tower.x, towerTop.y - w * 1.05);
    ctx.closePath(); ctx.fill();
    const beacon = Math.sin(t * 3.2) > 0 ? 1 : 0.15;
    ctx.fillStyle = `rgba(255,80,60,${beacon})`;
    ctx.beginPath(); ctx.arc(tower.x, towerTop.y - w * 1.12, Math.max(1.4, w * 0.13), 0, Math.PI * 2); ctx.fill();
  }
  for (const hx of [60, 230]) {
    const base = cam.project(x + hx, y, z - 165);
    if (!base) continue;
    const w = Math.max(4, 96 * base.scale), h = Math.max(3, 40 * base.scale);
    ctx.fillStyle = '#7a8a92';
    ctx.beginPath();
    ctx.moveTo(base.x - w / 2, base.y);
    ctx.lineTo(base.x - w / 2, base.y - h * 0.55);
    ctx.quadraticCurveTo(base.x, base.y - h * 1.25, base.x + w / 2, base.y - h * 0.55);
    ctx.lineTo(base.x + w / 2, base.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(34,48,58,0.85)';
    ctx.fillRect(base.x - w * 0.3, base.y - h * 0.62, w * 0.6, h * 0.62);
  }
  // windsock
  const sockBase = cam.project(x - hl + 40, y, z + hw + 46);
  const sockTop = cam.project(x - hl + 40, y + 34, z + hw + 46);
  if (sockBase && sockTop) {
    ctx.strokeStyle = '#e8e2d2';
    ctx.lineWidth = Math.max(1, 2 * sockBase.scale);
    ctx.beginPath(); ctx.moveTo(sockBase.x, sockBase.y); ctx.lineTo(sockTop.x, sockTop.y); ctx.stroke();
    const flutter = Math.sin(t * 6) * 3 * sockBase.scale;
    ctx.fillStyle = '#e8762c';
    ctx.beginPath();
    ctx.moveTo(sockTop.x, sockTop.y);
    ctx.lineTo(sockTop.x + 30 * sockBase.scale, sockTop.y + 4 * sockBase.scale + flutter);
    ctx.lineTo(sockTop.x, sockTop.y + 9 * sockBase.scale);
    ctx.closePath(); ctx.fill();
  }
}

function drawIsland(ctx, cam, isl, dusk, t) {
  const centre = cam.project(isl.x, isl.top, isl.z);
  const dist = Math.hypot(isl.x - cam.x, isl.z - cam.z);
  if (!centre && dist > isl.radius) return;
  if (dist > 5600) return;

  const rimP = isl.rim.map((p) => cam.project(p.x, p.y, p.z));
  const lowerP = isl.rim.map((p) => cam.project(
    isl.x + (p.x - isl.x) * 0.56, isl.top - 215, isl.z + (p.z - isl.z) * 0.56));
  const bottomP = cam.project(isl.x, isl.top - 395, isl.z);

  // cliff faces, far side first
  const faces = [];
  for (let i = 0; i < isl.rim.length; i++) {
    const j = (i + 1) % isl.rim.length;
    if (!rimP[i] || !rimP[j] || !lowerP[i] || !lowerP[j]) continue;
    faces.push({ i, j, z: (rimP[i].z + rimP[j].z) / 2 });
  }
  faces.sort((a, b) => b.z - a.z);
  for (const { i, j } of faces) {
    const midAngle = isl.rim[i].a;
    pathOf(ctx, [rimP[i], rimP[j], lowerP[j], lowerP[i]]);
    ctx.fillStyle = shadeRock(midAngle, dusk);
    ctx.fill();
    if (bottomP) {
      pathOf(ctx, [lowerP[i], lowerP[j], bottomP]);
      ctx.fillStyle = shadeRock(midAngle + 0.4, Math.min(1, dusk + 0.25));
      ctx.fill();
    }
    // strata bands across the cliff face
    for (const u of [0.3, 0.55, 0.8]) {
      const a = { x: rimP[i].x + (lowerP[i].x - rimP[i].x) * u, y: rimP[i].y + (lowerP[i].y - rimP[i].y) * u };
      const b = { x: rimP[j].x + (lowerP[j].x - rimP[j].x) * u, y: rimP[j].y + (lowerP[j].y - rimP[j].y) * u };
      ctx.strokeStyle = u === 0.55 ? 'rgba(255,196,140,0.34)' : 'rgba(46,30,34,0.30)';
      ctx.lineWidth = u === 0.55 ? 2.4 : 1.6;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }

  // grassy top
  if (rimP.every(Boolean)) {
    pathOf(ctx, rimP);
    const ys = rimP.map((p) => p.y);
    const grad = ctx.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys));
    grad.addColorStop(0, mix('#7ec850', '#2c5a44', dusk));
    grad.addColorStop(0.55, mix('#4da34e', '#1f4a3a', dusk));
    grad.addColorStop(1, mix('#2f7d46', '#173c30', dusk));
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = `rgba(255,226,160,${0.5 - dusk * 0.25})`;
    ctx.lineWidth = 2;
    ctx.stroke();
    // meadow patches
    for (let i = 0; i < 4; i++) {
      const a = isl.seed + i * 1.9;
      const px = isl.x + Math.cos(a) * isl.radius * 0.42;
      const pz = isl.z + Math.sin(a) * isl.radius * 0.42;
      const p = cam.project(px, isl.top + 2, pz);
      if (!p) continue;
      ctx.fillStyle = i % 2 ? 'rgba(255,220,130,0.20)' : 'rgba(20,90,50,0.22)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, isl.radius * 0.3 * p.scale, isl.radius * 0.1 * p.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (isl.kind === 'runway') drawRunway(ctx, cam, dusk, t);
  if (isl.kind === 'waterfall') drawWaterfall(ctx, cam, isl, dusk, t);

  // trees, houses, rocks sorted far to near
  const items = [];
  for (const tree of isl.trees) items.push({ kind: 'tree', o: tree });
  for (const house of isl.houses) items.push({ kind: 'house', o: house });
  for (const rock of isl.rocks) items.push({ kind: 'rock', o: rock });
  const projected = [];
  for (const item of items) {
    const p = cam.project(item.o.x, item.o.y, item.o.z);
    if (p) projected.push({ ...item, p });
  }
  projected.sort((a, b) => b.p.z - a.p.z);
  for (const { kind, o, p } of projected) {
    if (kind === 'tree') drawTree(ctx, p, o.h, o.tone, dusk);
    else if (kind === 'house') drawHouse(ctx, p, o, dusk);
    else {
      const w = o.s * p.scale;
      if (w < 2) continue;
      ctx.fillStyle = shadeRock(o.tone * 6, dusk);
      ctx.beginPath();
      ctx.moveTo(p.x - w, p.y);
      ctx.lineTo(p.x - w * 0.4, p.y - w * 0.8);
      ctx.lineTo(p.x + w * 0.5, p.y - w * 0.62);
      ctx.lineTo(p.x + w, p.y);
      ctx.closePath(); ctx.fill();
    }
  }
  if (isl.kind === 'lighthouse') drawLighthouse(ctx, cam, isl, dusk, t);
}

function drawRing(ctx, cam, ring, state, t) {
  const pts = [];
  const ux = -ring.nz, uz = ring.nx;
  for (let i = 0; i <= 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    const p = cam.project(
      ring.x + ux * Math.cos(a) * ring.r,
      ring.y + Math.sin(a) * ring.r,
      ring.z + uz * Math.cos(a) * ring.r);
    pts.push(p);
  }
  const centre = cam.project(ring.x, ring.y, ring.z);
  if (!centre) return null;
  const width = Math.max(2.2, Math.min(17, ring.r * centre.scale * 0.14));
  const styles = {
    next: { glow: 'rgba(255,190,70,0.55)', core: '#ffd977', inner: '#fff6da' },
    todo: { glow: 'rgba(64,220,205,0.16)', core: 'rgba(63,201,187,0.72)', inner: 'rgba(200,255,244,0.7)' },
    done: { glow: 'rgba(120,255,150,0.18)', core: 'rgba(110,230,140,0.75)', inner: 'rgba(220,255,225,0.8)' },
  }[state];
  ctx.lineCap = 'round';
  for (const [style, w] of [[styles.glow, width * 2.6], [styles.core, width], [styles.inner, width * 0.42]]) {
    ctx.strokeStyle = style;
    ctx.lineWidth = w;
    ctx.beginPath();
    let pen = false;
    for (const p of pts) {
      if (!p) { pen = false; continue; }
      if (!pen) { ctx.moveTo(p.x, p.y); pen = true; } else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  if (state === 'next') {
    // orbiting sparkles + a pulsing halo so the target reads at a glance
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.4);
    ctx.strokeStyle = `rgba(255,220,140,${0.25 + pulse * 0.3})`;
    ctx.lineWidth = width * 0.8;
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, ring.r * centre.scale * (1.14 + pulse * 0.05), 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 10; i++) {
      const a = t * 1.6 + (i * Math.PI * 2) / 10;
      const p = cam.project(
        ring.x + ux * Math.cos(a) * ring.r * 1.12,
        ring.y + Math.sin(a) * ring.r * 1.12,
        ring.z + uz * Math.cos(a) * ring.r * 1.12);
      if (!p) continue;
      ctx.fillStyle = 'rgba(255,238,180,0.95)';
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.4, width * 0.24), 0, Math.PI * 2); ctx.fill();
    }
  }
  return centre;
}

function drawBirds(ctx, cam, t) {
  ctx.strokeStyle = 'rgba(30,20,44,0.8)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const a = t * 0.11 + i * 0.55;
    const bx = 760 + Math.cos(a) * (240 + i * 26);
    const bz = -520 + Math.sin(a) * (240 + i * 26);
    const p = cam.project(bx, 640 + Math.sin(t * 0.7 + i) * 18, bz);
    if (!p || p.scale < 0.02) continue;
    const w = Math.max(3, 15 * p.scale);
    const flap = Math.sin(t * 7 + i * 1.3) * w * 0.45;
    ctx.beginPath();
    ctx.moveTo(p.x - w, p.y - flap);
    ctx.quadraticCurveTo(p.x - w * 0.4, p.y + w * 0.25, p.x, p.y);
    ctx.quadraticCurveTo(p.x + w * 0.4, p.y + w * 0.25, p.x + w, p.y - flap);
    ctx.stroke();
  }
}

export function drawWorld(ctx, W, H, f, state, t) {
  const dusk = state.dusk;
  const cam = new Camera(f, W, H);
  if (f.shake > 0.02) {
    cam.cx += Math.sin(t * 61) * f.shake * 5;
    cam.cy += Math.cos(t * 53) * f.shake * 4;
  }
  drawSky(ctx, W, H, cam, dusk, t);
  drawClouds(ctx, cam, dusk, t);

  const islands = [...ISLANDS].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
  for (const isl of islands) drawIsland(ctx, cam, isl, dusk, t);
  drawBirds(ctx, cam, t);

  let nextRingScreen = null;
  const ringOrder = RINGS.map((ring, i) => ({ ring, i }))
    .sort((a, b) => Math.hypot(b.ring.x - cam.x, b.ring.z - cam.z)
      - Math.hypot(a.ring.x - cam.x, a.ring.z - cam.z));
  for (const { ring, i } of ringOrder) {
    if (state.passed[i] && Math.hypot(ring.x - cam.x, ring.z - cam.z) > 950) continue;
    if (!state.passed[i] && i > state.nextRing + 2) continue;
    const st = state.passed[i] ? 'done' : (i === state.nextRing ? 'next' : 'todo');
    const centre = drawRing(ctx, cam, ring, st, t);
    if (i === state.nextRing) nextRingScreen = centre;
  }

  // steam / spark particles in world space
  for (const p of state.particles) {
    const s = cam.project(p.x, p.y, p.z);
    if (!s) continue;
    const r = Math.max(1, p.size * s.scale * (1.6 - p.life));
    if (p.kind === 'steam') {
      ctx.fillStyle = `rgba(246,240,232,${0.5 * p.life})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.fillStyle = `rgba(255,214,110,${0.9 * p.life})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, Math.max(1.2, r * 0.22), 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(70,58,60,${0.4 * p.life})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.fill();
    }
  }

  const runwayScreen = cam.project(RUNWAY.x, RUNWAY.y + 10, RUNWAY.z);
  return { cam, nextRingScreen, runwayScreen };
}
