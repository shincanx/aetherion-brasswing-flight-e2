// main.js — Aetherion Brasswing: Sky-Island Ring Run.
// Thread eight brass rings over the floating archipelago before the light
// fails, then land the steam-prop Brasswing on the runway island.
// Keyboard and mouse, one static page, no network: every island, gauge
// and note of the engine is drawn or synthesised by this code.

import { RINGS, RUNWAY } from './world.js';
import { newFlight, stepFlight, checkGround } from './physics.js';
import { drawWorld } from './render.js';
import { drawAircraft } from './aircraft.js';
import { drawHud } from './hud.js';
import { FlightAudio } from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
if (!ctx) document.getElementById('fallback').style.display = 'grid';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const audio = new FlightAudio();

let W = 1280, H = 720;
function resize() {
  const dpr = SHOT ? 1 : Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const COURSE_TIME = 240;
let mode = 'menu'; // menu | fly | pause | help | end
let f = newFlight();
let state = freshState();
let bestScore = 0;
let endInfo = null;
let closeCooldown = 0;

function freshState() {
  return {
    t: 0, dusk: 0.06, nextRing: 0, passed: RINGS.map(() => false),
    ringsDone: 0, score: 0, timeLeft: COURSE_TIME,
    objective: 'Fly through Ring 1 — follow the gold marker',
    banner: '', bannerSub: '', bannerUntil: 0, particles: [],
    f: null,
  };
}

function banner(text, sub = '', seconds = 2.4) {
  state.banner = text;
  state.bannerSub = sub;
  state.bannerUntil = state.t + seconds;
}

function resetFlight() {
  f = newFlight();
  state = freshState();
  state.f = f;
  endInfo = null;
}
state.f = f;

// ---- deterministic screenshot scenes (real renders of this same code) ----
function applyShot(name) {
  resetFlight();
  mode = 'fly';
  const scenes = {
    hero: () => {
      Object.assign(f, { x: -16, y: 648, z: 74, heading: 0.47, roll: -0.14, pitch: 0.03, speed: 128, throttle: 0.68, propAngle: 1.2 });
      state.t = 12.4; state.dusk = 0.07; state.timeLeft = 228;
    },
    ring: () => {
      Object.assign(f, { x: 415, y: 812, z: -1605, heading: 0.65, roll: 0.44, pitch: 0.05, speed: 142, throttle: 0.78, propAngle: 2.6 });
      state.t = 47.8; state.dusk = 0.24; state.timeLeft = 164; state.score = 1850;
      state.passed = [true, true, true, false, false, false, false, false];
      state.nextRing = 3; state.ringsDone = 3;
      state.objective = 'Bank through Ring 4';
    },
    runway: () => {
      Object.assign(f, { x: 165, y: 492, z: -3225, heading: 1.8, roll: 0.16, pitch: -0.055, speed: 94, throttle: 0.34, gear: true, flaps: true, propAngle: 0.7 });
      state.t = 88.2; state.dusk = 0.4; state.timeLeft = 96; state.score = 5200;
      state.passed = RINGS.map(() => true);
      state.nextRing = 8; state.ringsDone = 8;
      state.objective = 'Final approach — land eastbound';
    },
    dusk: () => {
      Object.assign(f, { x: 1175, y: 702, z: -2025, heading: 1.34, roll: -0.26, pitch: 0.02, speed: 118, throttle: 0.6, fuel: 38, propAngle: 4.1 });
      state.t = 151.6; state.dusk = 0.86; state.timeLeft = 71; state.score = 3400;
      state.passed = [true, true, true, true, true, false, false, false];
      state.nextRing = 5; state.ringsDone = 5;
      state.objective = 'Dusk run — Ring 6 over the town';
    },
  };
  (scenes[name] || scenes.hero)();
  // a short steam trail behind the aircraft
  for (let i = 0; i < 26; i++) {
    const back = 14 + i * 7;
    state.particles.push({
      x: f.x - Math.sin(f.heading) * back + Math.sin(i * 2.7) * 2.4,
      y: f.y - 2 - i * 0.55,
      z: f.z + Math.cos(f.heading) * back + Math.cos(i * 2.1) * 2.4,
      life: 1 - i / 30, size: 3.4 + i * 0.5, kind: 'steam', vx: 0, vy: 0, vz: 0,
    });
  }
}
if (SHOT) applyShot(SHOT);

// ---- input ----
const keys = new Set();
const mouse = { x: 0.5, y: 0.47, active: false, lastMove: -9 };
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  keys.add(k);
  audio.start();
  if (k === 'enter' || k === ' ') {
    if (mode === 'menu' || mode === 'end') startSortie();
  }
  if (k === 'r' && mode !== 'menu') startSortie();
  if (k === 'p' || k === 'escape') {
    if (mode === 'fly') mode = 'pause';
    else if (mode === 'pause' || mode === 'help') mode = 'fly';
  }
  if (k === 'h') mode = mode === 'help' ? 'fly' : 'help';
  if (k === 'm') { audio.start(); banner(audio.toggleMute() ? 'SOUND OFF' : 'SOUND ON', '', 1.2); }
  if (mode === 'fly') {
    if (k === 'g') { f.gear = !f.gear; audio.click(); banner(f.gear ? 'GEAR DOWN' : 'GEAR UP', '', 1.1); }
    if (k === 'f') { f.flaps = !f.flaps; audio.click(); banner(f.flaps ? 'FLAPS DOWN' : 'FLAPS UP', '', 1.1); }
    if (k === 'b') f.brake = !f.brake;
    if (k === 'c') planeScale = planeScale > 1 ? 0.82 : 1.14;
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('mousemove', (e) => {
  mouse.x = e.clientX / W;
  mouse.y = e.clientY / H;
  mouse.active = true;
  mouse.lastMove = state.t;
});
window.addEventListener('mousedown', () => {
  audio.start();
  if (mode === 'menu' || mode === 'end') startSortie();
});
let planeScale = 1.02;

function startSortie() {
  resetFlight();
  mode = 'fly';
  audio.start();
  banner('RING RUN', 'Eight rings, then land before dark. Good hunting, pilot.', 3);
}

function readInput(dt) {
  let pitch = 0, roll = 0, throttleDelta = 0;
  if (keys.has('w') || keys.has('arrowup')) pitch += 1;
  if (keys.has('s') || keys.has('arrowdown')) pitch -= 1;
  if (keys.has('a') || keys.has('arrowleft')) roll -= 1;
  if (keys.has('d') || keys.has('arrowright')) roll += 1;
  if (keys.has('shift')) throttleDelta += 0.55;
  if (keys.has('control')) throttleDelta -= 0.55;
  if (keys.has('+') || keys.has('=')) throttleDelta += 0.55;
  if (keys.has('-')) throttleDelta -= 0.55;
  if (keys.has('q')) f.heading -= dt * 0.32;
  if (keys.has('e')) f.heading += dt * 0.32;
  // mouse steering blends in when the pilot is using it
  if (mouse.active && state.t - mouse.lastMove < 4 && pitch === 0 && roll === 0) {
    roll = Math.max(-1, Math.min(1, (mouse.x - 0.5) * 2.6));
    pitch = Math.max(-1, Math.min(1, (0.47 - mouse.y) * 2.2));
    if (Math.abs(roll) < 0.06) roll = 0;
    if (Math.abs(pitch) < 0.06) pitch = 0;
  }
  return { pitch, roll, throttleDelta, boost: keys.has(' ') };
}

// ---- gameplay updates ----
let steamTimer = 0;
function spawnSteam(dt) {
  steamTimer -= dt;
  if (steamTimer > 0 || f.grounded) return;
  steamTimer = 0.045;
  const back = 16;
  state.particles.push({
    x: f.x - Math.sin(f.heading) * back + (Math.random() - 0.5) * 3,
    y: f.y - 2.4, z: f.z + Math.cos(f.heading) * back + (Math.random() - 0.5) * 3,
    life: 1, size: 3 + f.throttle * 3.4, kind: f.hull < 40 ? 'smoke' : 'steam',
    vx: 0, vy: 1.6, vz: 0,
  });
}

function burst(x, y, z, kind = 'spark', n = 42) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 12 + Math.random() * 30;
    state.particles.push({
      x, y, z, life: 1, size: 5 + Math.random() * 6, kind,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7, vz: Math.sin(a) * sp,
    });
  }
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.life -= dt * (p.kind === 'spark' ? 0.85 : 0.5);
    p.x += (p.vx || 0) * dt;
    p.y += (p.vy || 0) * dt;
    p.z += (p.vz || 0) * dt;
    if (p.kind === 'spark') p.vy -= 26 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0).slice(-340);
}

let hornTimer = 0;
function update(dt) {
  state.t += dt;
  if (mode === 'menu') {
    // gentle autopilot circuit behind the title
    f.heading += dt * 0.07;
    f.roll = -0.34;
    f.pitch = 0.02;
    f.propAngle += dt * 34;
    f.x += Math.sin(f.heading) * 58 * dt;
    f.z -= Math.cos(f.heading) * 58 * dt;
    f.y = 655 + Math.sin(state.t * 0.24) * 26;
    state.dusk = 0.1 + 0.05 * Math.sin(state.t * 0.05);
    spawnSteam(dt);
    updateParticles(dt);
    return;
  }
  if (mode !== 'fly') return;

  const events = [];
  stepFlight(f, readInput(dt), dt, events);
  // north-west wind, gentle but always there
  if (!f.grounded) { f.x += 1.7 * dt; f.z += 1.7 * dt; }
  if (events.includes('stall')) {
    hornTimer -= dt;
    if (hornTimer <= 0) { audio.horn(); hornTimer = 0.55; }
  }
  audio.update(f);
  spawnSteam(dt);
  updateParticles(dt);
  closeCooldown = Math.max(0, closeCooldown - dt);

  state.timeLeft -= dt;
  state.dusk = Math.min(0.92, 0.06 + (1 - Math.max(0, state.timeLeft) / COURSE_TIME) * 0.86);
  if (state.timeLeft <= 0 && !f.grounded) {
    finishSortie(false, 'Darkness caught the Brasswing', 'The lamps of Aetherion fade below. Fly again at dawn.');
    return;
  }

  // ring threading
  if (state.nextRing < RINGS.length) {
    const ring = RINGS[state.nextRing];
    const d = Math.hypot(f.x - ring.x, f.y - ring.y, f.z - ring.z);
    if (d < ring.r * 0.92) {
      const accuracy = Math.max(0, 1 - d / (ring.r * 0.92));
      const points = 500 + Math.round(accuracy * 250);
      state.score += points;
      state.passed[state.nextRing] = true;
      state.ringsDone += 1;
      state.nextRing += 1;
      state.timeLeft += 6;
      burst(ring.x, ring.y, ring.z);
      audio.ringChime();
      if (state.nextRing >= RINGS.length) {
        banner('ALL RINGS THREADED', 'Now bring her home — land on the runway island. Gear: G', 3.4);
        state.objective = 'Land on the runway — gear down, gentle and slow';
      } else {
        banner(`RING ${state.ringsDone} OF 8`, `+${points} points · +6 seconds of light`, 2);
        state.objective = `Fly through Ring ${state.nextRing + 1}`;
      }
    }
  }

  const verdict = checkGround(f);
  if (verdict) {
    if (verdict.kind === 'landed') {
      audio.thump();
      burst(f.x, f.y + 4, f.z, 'steam', 26);
      const landingPoints = Math.round(600 + verdict.quality * 1400);
      const timeBonus = Math.round(Math.max(0, state.timeLeft) * 8);
      const fuelBonus = Math.round(f.fuel * 4);
      state.score += landingPoints + timeBonus + fuelBonus;
      finishSortie(true, 'Touchdown at Aetherion Field',
        `${verdict.reason} Landing +${landingPoints} · light left +${timeBonus} · fuel +${fuelBonus}`);
    } else {
      f.hull = Math.max(0, f.hull - (verdict.kind === 'scraped' ? 55 : 100));
      audio.crash();
      burst(f.x, f.y + 6, f.z, 'smoke', 50);
      finishSortie(false, verdict.kind === 'scraped' ? 'Wingtip strike' : 'The Brasswing is down', verdict.reason);
    }
  }
}

function finishSortie(won, title, detail) {
  mode = 'end';
  bestScore = Math.max(bestScore, state.score);
  endInfo = { won, title, detail, score: state.score, rings: state.ringsDone };
}

// ---- overlays ----
function overlayPanel(w, h) {
  const x = W / 2 - w / 2, y = H / 2 - h / 2;
  ctx.fillStyle = 'rgba(12,10,26,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 22);
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, 'rgba(38,28,52,0.94)');
  grad.addColorStop(1, 'rgba(18,14,34,0.96)');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#d9a84e';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  return { x, y };
}

function text(str, x, y, size, color, align = 'center', weight = 700, font = '"Segoe UI", Arial, sans-serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawMenu() {
  const { x, y } = overlayPanel(760, 520);
  const cx = W / 2;
  text('AETHERION', cx, y + 66, 58, '#ffd977', 'center', 800, 'Georgia, serif');
  text('B R A S S W I N G', cx, y + 118, 30, '#ffeecb', 'center', 700, 'Georgia, serif');
  text('Sky-Island Ring Run', cx, y + 156, 19, '#9ad7c8', 'center', 600);
  text('Thread eight brass rings over the floating isles before dark,', cx, y + 196, 16.5, 'rgba(255,238,203,0.85)');
  text('then land the steam-prop Brasswing on the runway island.', cx, y + 220, 16.5, 'rgba(255,238,203,0.85)');
  const rows = [
    ['W A S D / Arrows', 'pitch and bank (or steer with the mouse)'],
    ['Shift / Ctrl', 'throttle up / down'],
    ['Space', 'steam boost'],
    ['G · F · B', 'landing gear · flaps · air brake'],
    ['Q / E · C', 'rudder · camera'],
    ['P · H · M · R', 'pause · help · mute · restart'],
  ];
  rows.forEach(([key, what], i) => {
    const ry = y + 262 + i * 30;
    text(key, cx - 40, ry, 15.5, '#ffd977', 'right', 800);
    text(what, cx - 18, ry, 15.5, 'rgba(255,238,203,0.9)', 'left', 600);
  });
  const pulse = 0.72 + 0.28 * Math.sin(state.t * 3.4);
  ctx.globalAlpha = pulse;
  text('CLICK OR PRESS ENTER TO FLY', cx, y + 478, 20, '#ffd977', 'center', 800);
  ctx.globalAlpha = 1;
  if (bestScore > 0) text(`Best sortie: ${bestScore}`, cx, y + 448, 14, 'rgba(255,238,203,0.7)');
}

function drawHelp() {
  const { y } = overlayPanel(680, 440);
  const cx = W / 2;
  text('PILOT NOTES', cx, y + 52, 30, '#ffd977', 'center', 800, 'Georgia, serif');
  const lines = [
    'Bank to turn: A/D or move the mouse. W climbs, S descends.',
    'Too slow with the nose high and the wing stalls — lower the',
    'nose, add power, let speed build before you climb again.',
    'Rings must be threaded in order; the gold ring is next.',
    'Each ring buys six more seconds of light. Fuel burns faster',
    'at full throttle and on boost — the sortie is a budget.',
    'Landing: gear down (G), flaps (F), under 128 knots, aligned',
    'with the strip, gentle sink. Centreline and softness pay.',
    'Mind the cliffs, the lighthouse beams and the north-west wind.',
  ];
  lines.forEach((line, i) => text(line, cx, y + 104 + i * 30, 16.5, 'rgba(255,238,203,0.92)'));
  text('H or Esc to return to the sky', cx, y + 404, 15, '#9ad7c8', 'center', 700);
}

function drawEnd() {
  const { y } = overlayPanel(680, 380);
  const cx = W / 2;
  text(endInfo.won ? 'SORTIE COMPLETE' : 'SORTIE OVER', cx, y + 58, 34,
    endInfo.won ? '#5aff8a' : '#ff8a76', 'center', 800, 'Georgia, serif');
  text(endInfo.title, cx, y + 108, 21, '#ffd977', 'center', 700);
  // wrap the detail line
  const words = endInfo.detail.split(' ');
  let line = '', ly = y + 146;
  for (const word of words) {
    if ((line + word).length > 56) { text(line, cx, ly, 16, 'rgba(255,238,203,0.9)'); ly += 26; line = ''; }
    line += word + ' ';
  }
  if (line) text(line, cx, ly, 16, 'rgba(255,238,203,0.9)');
  text(`Rings ${endInfo.rings}/8`, cx, y + 232, 17, '#9ad7c8', 'center', 700);
  text(`SCORE ${endInfo.score}`, cx, y + 272, 34, '#ffd977', 'center', 800);
  text(`Best ${bestScore} — click or press Enter to fly again`, cx, y + 326, 15.5, 'rgba(255,238,203,0.85)');
}

function drawPause() {
  const { y } = overlayPanel(440, 210);
  text('PAUSED', W / 2, y + 66, 36, '#ffd977', 'center', 800, 'Georgia, serif');
  text('The Brasswing holds her breath.', W / 2, y + 112, 16, 'rgba(255,238,203,0.9)');
  text('P or Esc to resume · R to restart', W / 2, y + 154, 15, '#9ad7c8', 'center', 700);
}

// ---- frame ----
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;
  if (!SHOT) update(dt);
  const view = drawWorld(ctx, W, H, f, state, state.t);
  const planeY = H * 0.575 + f.pitch * H * 0.05;
  drawAircraft(ctx, W / 2, planeY, (H / 720) * planeScale * 0.92, f, state.t);
  if (mode !== 'menu') drawHud(ctx, W, H, f, state, view);
  if (mode === 'menu') drawMenu();
  else if (mode === 'help') drawHelp();
  else if (mode === 'pause') drawPause();
  else if (mode === 'end') drawEnd();
}
requestAnimationFrame(frame);
