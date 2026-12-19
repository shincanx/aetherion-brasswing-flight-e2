// physics.js — the Brasswing flight model: throttle and steam boost drive
// airspeed, banked turns trade speed for heading, the wing stalls if you
// haul the nose up too slow, fuel and hull damage turn the sortie into
// decisions, and the runway judges your touchdown.

import { ISLANDS, RUNWAY, runwayLocal } from './world.js';

export const STALL_SPEED = 58; // knots

export function newFlight() {
  return {
    x: -60, y: 655, z: 460,
    heading: 0.32, // radians, 0 = north, clockwise
    pitch: 0.02, roll: 0,
    speed: 126, // knots
    vy: 0, throttle: 0.62, boost: 1,
    fuel: 100, hull: 100,
    gear: false, flaps: false, brake: false,
    stalled: false, grounded: false,
    shake: 0, propAngle: 0,
  };
}

export function headingDeg(f) {
  return ((f.heading * 180) / Math.PI % 360 + 360) % 360;
}

export function altitudeFt(f) { return Math.max(0, Math.round(f.y * 3.281)); }

// input: { pitch: -1..1 (nose up +), roll: -1..1 (bank right +),
//          throttleDelta, boost: bool }
export function stepFlight(f, input, dt, events) {
  if (f.grounded) {
    f.speed = Math.max(0, f.speed - 26 * dt);
    f.propAngle += dt * (2 + f.throttle * 30);
    return;
  }
  f.throttle = clamp(f.throttle + input.throttleDelta * dt, 0, 1);
  const boosting = input.boost && f.boost > 0.02 && f.fuel > 0;
  f.boost = clamp(f.boost + (boosting ? -0.16 : 0.07) * dt, 0, 1);
  if (f.fuel > 0) f.fuel = Math.max(0, f.fuel - dt * (0.32 + f.throttle * 0.85 + (boosting ? 0.9 : 0)));

  const engine = f.fuel > 0 ? f.throttle : 0;
  const targetSpeed = 34 + engine * 138 + (boosting ? 42 : 0)
    - Math.sin(f.pitch) * 46 - (f.gear ? 7 : 0) - (f.flaps ? 9 : 0) - (f.brake ? 22 : 0);
  f.speed += (targetSpeed - f.speed) * Math.min(1, dt * 0.55);

  const authority = clamp(f.speed / 110, 0.35, 1.15);
  f.stalled = f.speed < STALL_SPEED && f.pitch > -0.05;
  if (f.stalled) {
    f.pitch -= dt * 0.85; // nose drops through the stall
    f.shake = Math.min(1, f.shake + dt * 3);
    events.push('stall');
  } else {
    f.shake = Math.max(0, f.shake - dt * 2.2);
  }
  f.pitch = clamp(f.pitch + input.pitch * dt * 0.62 * authority - f.pitch * dt * 0.14, -0.58, 0.52);

  const targetRoll = input.roll * 1.08;
  f.roll += (targetRoll - f.roll) * Math.min(1, dt * 3.4);
  const turnRate = Math.tan(f.roll) * 9.81 / Math.max(28, f.speed * 0.514) * 1.9;
  f.heading += turnRate * dt;

  const liftSink = f.speed < 72 ? (72 - f.speed) * 0.16 : 0;
  f.vy = Math.sin(f.pitch) * f.speed * 0.514 * 0.92 - liftSink - (f.stalled ? 7.5 : 0);
  const groundSpeed = Math.cos(f.pitch) * f.speed * 0.514;
  f.x += Math.sin(f.heading) * groundSpeed * dt;
  f.z -= Math.cos(f.heading) * groundSpeed * dt;
  f.y += f.vy * dt;
  f.propAngle += dt * (4 + engine * 46 + (boosting ? 16 : 0));
  f.boosting = boosting;
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// Returns null while flying free, or a verdict object:
// { kind: 'landed'|'crashed'|'scraped', reason, quality }
export function checkGround(f) {
  const local = runwayLocal(f.x, f.z);
  const onStrip = Math.abs(local.along) < RUNWAY.length / 2 && Math.abs(local.across) < RUNWAY.width / 2;
  if (onStrip && f.y <= RUNWAY.y + 4) {
    const hdg = headingDeg(f);
    const align = Math.min(Math.abs(hdg - 90), Math.abs(hdg - 270));
    const centre = 1 - Math.abs(local.across) / (RUNWAY.width / 2);
    if (!f.gear) return { kind: 'crashed', reason: 'Belly landing — the gear was still up.' };
    if (align > 26) return { kind: 'crashed', reason: 'Touched down across the strip.' };
    if (f.speed > 128) return { kind: 'crashed', reason: 'Far too fast at touchdown.' };
    if (f.vy < -9.5) return { kind: 'crashed', reason: 'Slammed into the runway.' };
    if (Math.abs(f.roll) > 0.42) return { kind: 'scraped', reason: 'Wingtip struck the strip.' };
    const quality = clamp(0.45 + centre * 0.35 + (1 - Math.abs(f.vy) / 9.5) * 0.2, 0, 1);
    f.y = RUNWAY.y + 4; f.pitch = 0; f.roll = 0; f.grounded = true;
    return { kind: 'landed', reason: 'Wheels on the brass strip.', quality };
  }
  for (const isl of ISLANDS) {
    const d = Math.hypot(f.x - isl.x, f.z - isl.z);
    if (d < isl.radius * 0.9 && f.y <= isl.top + 3) {
      if (isl.kind === 'runway' && f.gear && f.speed < 96 && f.vy > -6) {
        f.y = isl.top + 3; f.grounded = true; f.pitch = 0; f.roll = 0;
        return { kind: 'landed', reason: 'Rolled out on the grass beside the strip.', quality: 0.35 };
      }
      return { kind: 'crashed', reason: 'Flew into the island.' };
    }
    // Cliff face: inside the rock cone below the rim.
    if (d < isl.radius * 0.62 && f.y < isl.top - 6 && f.y > isl.top - 420) {
      return { kind: 'crashed', reason: 'Struck the cliff face.' };
    }
  }
  if (f.y <= 46) return { kind: 'crashed', reason: 'Down into the cloud sea.' };
  return null;
}
